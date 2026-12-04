// Package listing runs the part of a module's list endpoint that is the same
// for every module: filter parsing, the q search, sorting, pagination and
// loading custom values. A module keeps its own filter spec, its own default
// query and any narrowing only it needs, so the shared code stays mechanical
// and the per-module data stays in the module.
package listing

import (
	"errors"

	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/custom"
	"app/filters"
	"app/models"
)

// Query describes one module's list endpoint.
type Query[T any] struct {
	// Module is the custom-field module the list belongs to.
	Module string
	// Spec is the module's built-in filter spec; custom fields are merged in.
	Spec filters.Spec
	// Default builds the query before any filtering: relations, ordering.
	Default func() *model.Builder[T]
	// Search names the columns the q parameter matches, in order.
	Search []string
	// Narrow applies a module's own conditions, such as an open-activities
	// flag or a stage filter. It may return a response to refuse the request.
	Narrow func(*model.Builder[T]) (*model.Builder[T], *web.Response)
	// Attach loads each item's custom values.
	Attach func(*web.Request, []models.FieldDefinition, []T) error
}

// Handle answers a module's list request.
func Handle[T any](r *web.Request, q Query[T]) *web.Response {
	spec, defs, err := custom.FilterSpec(r, q.Module, q.Spec)
	if err != nil {
		return web.Fail(err)
	}

	clauses, err := filters.Parse(r.URL.Query(), spec)
	if err != nil {
		var invalid *filters.Error
		if errors.As(err, &invalid) {
			return web.Invalid(invalid.Field, invalid.Message)
		}
		return web.Fail(err)
	}

	query := q.Default()
	if term := r.URL.Query().Get("q"); term != "" && len(q.Search) > 0 {
		like := "%" + term + "%"
		query = query.WhereGroup(func(group *model.Builder[T]) *model.Builder[T] {
			for i, column := range q.Search {
				if i == 0 {
					group = group.WhereLike(column, like, false)
					continue
				}
				group = group.OrWhereLike(column, like, false)
			}
			return group
		})
	}
	if q.Narrow != nil {
		narrowed, fail := q.Narrow(query)
		if fail != nil {
			return fail
		}
		query = narrowed
	}

	query = filters.Apply(query, clauses)
	if sort := r.URL.Query().Get("sort"); sort != "" {
		var ok bool
		query = query.Reorder()
		if query, ok = filters.Order(query, q.Module, sort, spec); !ok {
			return web.Invalid("sort", "The sort field is not filterable on this module.")
		}
	}

	page, err := query.Paginate(r, r.Page(25))
	if err != nil {
		return web.Fail(err)
	}

	items := page.Items()
	if err := q.Attach(r, defs, items); err != nil {
		return web.Fail(err)
	}

	return web.JSON(page)
}

// Filters serves a module's filter builder metadata, custom fields included.
func Filters(r *web.Request, module string, spec filters.Spec) *web.Response {
	merged, _, err := custom.FilterSpec(r, module, spec)
	if err != nil {
		return web.Fail(err)
	}
	return web.JSON(map[string]any{"data": filters.Meta(merged)})
}
