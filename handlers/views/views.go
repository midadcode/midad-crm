package views

import (
	"fmt"
	"maps"
	"math"
	"net/http"
	"net/url"
	"slices"
	"strconv"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/custom"
	"app/filters"
	"app/handlers/activities"
	"app/handlers/companies"
	"app/handlers/contacts"
	"app/handlers/deals"
	"app/handlers/invoices"
	"app/handlers/products"
	"app/handlers/quotes"
	"app/models"
)

// moduleSpecs maps each view module to its list's built-in filter spec, so a
// saved view is only stored when its filters would pass the list endpoint's
// own validation. Custom fields join the spec per request, so a view can
// filter and sort by them too.
var moduleSpecs = map[string]filters.Spec{
	"contacts":   contacts.FilterSpec,
	"companies":  companies.FilterSpec,
	"deals":      deals.FilterSpec,
	"products":   products.FilterSpec,
	"quotes":     quotes.FilterSpec,
	"invoices":   invoices.FilterSpec,
	"activities": activities.FilterSpec,
}

type StoreView struct {
	Module  string         `json:"module"`
	Name    string         `json:"name"`
	Filters map[string]any `json:"filters"`
	Sort    *string        `json:"sort"`
	Shared  *bool          `json:"shared"`
}

func (f *StoreView) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Module, rule.Required, rule.In(slices.Collect(maps.Keys(moduleSpecs))...)),
		rule.Field(&f.Name, rule.Required, rule.Max(120)),
		rule.Field(&f.Sort, rule.Max(120)),
	)
}

type UpdateView struct {
	Name    validation.Sometimes[string]         `json:"name"`
	Filters validation.Sometimes[map[string]any] `json:"filters"`
	Sort    validation.Sometimes[*string]        `json:"sort"`
	Shared  validation.Sometimes[bool]           `json:"shared"`
}

func (f *UpdateView) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(120)),
		rule.Field(&f.Sort, rule.Max(120)),
	)
}

// Index returns the user's own views plus views others shared.
func Index(r *web.Request) *web.Response {
	user := r.User[models.User]()
	module := r.URL.Query().Get("module")
	if module != "" && moduleSpecs[module] == nil {
		return web.Invalid("module", "The selected module is invalid.")
	}

	query := model.Query[models.SavedView]().With("owner").OrderBy("module").OrderBy("name").OrderBy("id")
	query = query.WhereGroup(func(q *model.Builder[models.SavedView]) *model.Builder[models.SavedView] {
		return q.WhereEq("user_id", user.ID).OrWhereEq("shared", true)
	})
	if module != "" {
		query = query.WhereEq("module", module)
	}

	views, err := query.Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": views})
}

func notFound() *web.Response {
	return web.Fail(&web.Error{Status: http.StatusNotFound})
}

// visible loads the view when it belongs to the user or is shared, and hides
// other people's private views as 404.
func visible(r *web.Request) (*models.SavedView, *web.Response) {
	view, err := model.FromRoute[models.SavedView](r, "view")
	if err != nil {
		return nil, web.Fail(err)
	}
	if view.UserID != r.User[models.User]().ID && !view.Shared {
		return nil, notFound()
	}
	return &view, nil
}

// owned limits a view to its owner; shared views are readable by everyone
// but only the owner changes or deletes them.
func owned(r *web.Request) (*models.SavedView, *web.Response) {
	view, err := model.FromRoute[models.SavedView](r, "view")
	if err != nil {
		return nil, web.Fail(err)
	}
	if view.UserID != r.User[models.User]().ID {
		return nil, notFound()
	}
	return &view, nil
}

func Show(r *web.Request) *web.Response {
	view, fail := visible(r)
	if fail != nil {
		return fail
	}
	loaded, err := model.Query[models.SavedView]().With("owner").Find(r, view.ID)
	if err != nil {
		return web.Fail(err)
	}
	return web.JSON(map[string]any{"data": loaded})
}

// filterValues renders a filter payload as query values so the filters
// package can validate it against the module's spec exactly as the list
// endpoint would.
func filterValues(payload map[string]any) (url.Values, *web.Response) {
	values := url.Values{}
	for key, raw := range payload {
		switch value := raw.(type) {
		case string:
			values.Set(key, value)
		case float64:
			if value != math.Trunc(value) {
				return nil, web.Invalid("filters", fmt.Sprintf("The filter %q must be a whole number.", key))
			}
			values.Set(key, strconv.FormatInt(int64(value), 10))
		default:
			return nil, web.Invalid("filters", fmt.Sprintf("The filter %q must be a string or a number.", key))
		}
	}
	return values, nil
}

// validateDefinition checks the filter payload and the sort field against
// the module's spec and the name's uniqueness within the user's views for
// that module.
func validateDefinition(r *web.Request, module, name string, payload map[string]any, sort *string, excludeID int64) *web.Response {
	spec, _, err := custom.FilterSpec(r, module, moduleSpecs[module])
	if err != nil {
		return web.Fail(err)
	}
	if payload != nil {
		values, fail := filterValues(payload)
		if fail != nil {
			return fail
		}
		if _, err := filters.Parse(values, spec); err != nil {
			if invalid, ok := err.(*filters.Error); ok {
				return web.Invalid("filters", invalid.Message)
			}
			return web.Fail(err)
		}
	}
	if sort != nil {
		if _, _, ok := filters.SortField(spec, *sort); !ok {
			return web.Invalid("sort", "The sort field is not filterable on this module.")
		}
	}

	taken, err := model.Query[models.SavedView]().
		WhereEq("user_id", r.User[models.User]().ID).
		WhereEq("module", module).
		WhereEq("name", name).
		WhereNe("id", excludeID).
		Exists(r)
	if err != nil {
		return web.Fail(err)
	}
	if taken {
		return web.Invalid("name", "You already have a view with this name for this module.")
	}
	return nil
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreView]()
	if err != nil {
		return web.Fail(err)
	}
	if form.Filters == nil {
		form.Filters = map[string]any{}
	}
	if fail := validateDefinition(r, form.Module, form.Name, form.Filters, form.Sort, 0); fail != nil {
		return fail
	}

	view := models.SavedView{
		UserID:  r.User[models.User]().ID,
		Module:  form.Module,
		Name:    form.Name,
		Filters: db.NewJSON(form.Filters),
		Sort:    form.Sort,
		Shared:  form.Shared != nil && *form.Shared,
	}
	if err := model.Create(r, &view); err != nil {
		return web.Fail(err)
	}

	return web.Created(map[string]any{"data": view})
}

func Update(r *web.Request) *web.Response {
	view, fail := owned(r)
	if fail != nil {
		return fail
	}
	form, err := r.Validate[UpdateView]()
	if err != nil {
		return web.Fail(err)
	}

	name := view.Name
	if form.Name.Present {
		name = form.Name.Value
	}
	payload := view.Filters.V
	if form.Filters.Present {
		payload = form.Filters.Value
	}
	sort := view.Sort
	if form.Sort.Present {
		sort = form.Sort.Value
	}
	if fail := validateDefinition(r, view.Module, name, payload, sort, view.ID); fail != nil {
		return fail
	}

	view.Name = name
	view.Filters = db.NewJSON(payload)
	view.Sort = sort
	if form.Shared.Present {
		view.Shared = form.Shared.Value
	}
	if err := model.Save(r, view); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": view})
}

func Destroy(r *web.Request) *web.Response {
	view, fail := owned(r)
	if fail != nil {
		return fail
	}
	if err := model.Delete(r, view); err != nil {
		return web.Fail(err)
	}
	return web.NoContent()
}
