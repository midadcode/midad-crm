// Package fields manages a module's custom field definitions. Admins define
// fields here; every other module handler reads the active definitions through
// the custom package.
package fields

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/custom"
	"app/models"
)

// Active lists a module's active definitions for the UI's forms, list columns
// and detail panes. Every role can read it; only admins change definitions.
func Active(module string) func(*web.Request) *web.Response {
	return func(r *web.Request) *web.Response {
		definitions, err := custom.Definitions(r, module)
		if err != nil {
			return web.Fail(err)
		}
		return web.JSON(map[string]any{"data": definitions})
	}
}

// Index lists definitions, inactive ones included, for the admin screen.
func Index(r *web.Request) *web.Response {
	query := model.Query[models.FieldDefinition]().OrderBy("module").OrderBy("position").OrderBy("id")
	if module := r.URL.Query().Get("module"); module != "" {
		if !custom.ValidModule(module) {
			return web.Invalid("module", "The selected module is invalid.")
		}
		query = query.WhereEq("module", module)
	}

	definitions, err := query.Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": definitions})
}

func Show(r *web.Request) *web.Response {
	definition, err := model.FromRoute[models.FieldDefinition](r, "definition")
	if err != nil {
		return web.Fail(err)
	}
	return web.JSON(map[string]any{"data": definition})
}

type StoreField struct {
	Module       string               `json:"module"`
	Key          string               `json:"key"`
	LabelEn      string               `json:"label_en"`
	LabelAr      string               `json:"label_ar"`
	Type         string               `json:"type"`
	Required     bool                 `json:"required"`
	DefaultValue any                  `json:"default_value"`
	Options      []models.FieldOption `json:"options"`
	Position     *int64               `json:"position"`
	ShowInList   *bool                `json:"show_in_list"`
	ShowInDetail *bool                `json:"show_in_detail"`
	ShowInFilter *bool                `json:"show_in_filter"`
}

func (f *StoreField) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Module, rule.Required, rule.In(custom.Modules...)),
		rule.Field(&f.Key, rule.Max(64)),
		rule.Field(&f.LabelEn, rule.Required, rule.Max(120)),
		rule.Field(&f.LabelAr, rule.Required, rule.Max(120)),
		rule.Field(&f.Type, rule.Required, rule.In(models.FieldTypes...)),
		rule.Field(&f.Position, rule.Min(1)),
	)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreField]()
	if err != nil {
		return web.Fail(err)
	}

	key := strings.TrimSpace(form.Key)
	if key == "" {
		key = custom.Slug(form.LabelEn)
	}
	if problem := custom.KeyProblem(form.Module, key); problem != "" {
		return web.Invalid("key", problem)
	}
	taken, err := model.Query[models.FieldDefinition]().WhereEq("module", form.Module).WhereEq("key", key).Exists(r)
	if err != nil {
		return web.Fail(err)
	}
	if taken {
		return web.Invalid("key", "This module already has a field with this key.")
	}

	position := int64(1)
	if form.Position != nil {
		position = *form.Position
	} else {
		last, err := model.Query[models.FieldDefinition]().WhereEq("module", form.Module).OrderByDesc("position").First(r)
		switch {
		case errors.Is(err, sql.ErrNoRows):
		case err != nil:
			return web.Fail(err)
		default:
			position = last.Position + 1
		}
	}

	definition := models.FieldDefinition{
		Module:       form.Module,
		Key:          key,
		LabelEn:      form.LabelEn,
		LabelAr:      form.LabelAr,
		Type:         form.Type,
		Required:     form.Required,
		Position:     position,
		Active:       true,
		ShowInList:   form.ShowInList == nil || *form.ShowInList,
		ShowInDetail: form.ShowInDetail == nil || *form.ShowInDetail,
		ShowInFilter: form.ShowInFilter == nil || *form.ShowInFilter,
	}
	if form.DefaultValue != nil {
		value := db.NewJSON(form.DefaultValue)
		definition.DefaultValue = &value
	}
	if len(form.Options) > 0 {
		options := db.NewJSON(form.Options)
		definition.Options = &options
	}

	if errs := custom.CheckDefinition(r, definition); len(errs) > 0 {
		return web.InvalidErrors(errs)
	}

	if err := model.Create(r, &definition); err != nil {
		return web.Fail(err)
	}

	return web.Created(map[string]any{"data": definition})
}

type UpdateField struct {
	Key          validation.Sometimes[string]               `json:"key"`
	LabelEn      validation.Sometimes[string]               `json:"label_en"`
	LabelAr      validation.Sometimes[string]               `json:"label_ar"`
	Type         validation.Sometimes[string]               `json:"type"`
	Required     validation.Sometimes[bool]                 `json:"required"`
	DefaultValue validation.Sometimes[any]                  `json:"default_value"`
	Options      validation.Sometimes[[]models.FieldOption] `json:"options"`
	Position     validation.Sometimes[int64]                `json:"position"`
	Active       validation.Sometimes[bool]                 `json:"active"`
	ShowInList   validation.Sometimes[bool]                 `json:"show_in_list"`
	ShowInDetail validation.Sometimes[bool]                 `json:"show_in_detail"`
	ShowInFilter validation.Sometimes[bool]                 `json:"show_in_filter"`
}

func (f *UpdateField) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Key, rule.Max(64)),
		rule.Field(&f.LabelEn, rule.Required, rule.Max(120)),
		rule.Field(&f.LabelAr, rule.Required, rule.Max(120)),
		rule.Field(&f.Type, rule.Required, rule.In(models.FieldTypes...)),
		rule.Field(&f.Position, rule.Min(1)),
	)
}

func Update(r *web.Request) *web.Response {
	definition, err := model.FromRoute[models.FieldDefinition](r, "definition")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateField]()
	if err != nil {
		return web.Fail(err)
	}

	before := definition
	if form.Key.Present {
		key := strings.TrimSpace(form.Key.Value)
		if problem := custom.KeyProblem(definition.Module, key); problem != "" {
			return web.Invalid("key", problem)
		}
		taken, err := model.Query[models.FieldDefinition]().
			WhereEq("module", definition.Module).
			WhereEq("key", key).
			WhereNe("id", definition.ID).
			Exists(r)
		if err != nil {
			return web.Fail(err)
		}
		if taken {
			return web.Invalid("key", "This module already has a field with this key.")
		}
		definition.Key = key
	}
	if form.LabelEn.Present {
		definition.LabelEn = form.LabelEn.Value
	}
	if form.LabelAr.Present {
		definition.LabelAr = form.LabelAr.Value
	}
	if form.Type.Present {
		definition.Type = form.Type.Value
	}
	if form.Required.Present {
		definition.Required = form.Required.Value
	}
	if form.Position.Present {
		definition.Position = form.Position.Value
	}
	if form.Active.Present {
		definition.Active = form.Active.Value
	}
	if form.ShowInList.Present {
		definition.ShowInList = form.ShowInList.Value
	}
	if form.ShowInDetail.Present {
		definition.ShowInDetail = form.ShowInDetail.Value
	}
	if form.ShowInFilter.Present {
		definition.ShowInFilter = form.ShowInFilter.Value
	}
	if form.Options.Present {
		if len(form.Options.Value) == 0 {
			definition.Options = nil
		} else {
			options := db.NewJSON(form.Options.Value)
			definition.Options = &options
		}
	}
	if form.DefaultValue.Present {
		if form.DefaultValue.Value == nil {
			definition.DefaultValue = nil
		} else {
			value := db.NewJSON(form.DefaultValue.Value)
			definition.DefaultValue = &value
		}
	}

	if errs := custom.CheckDefinition(r, definition); len(errs) > 0 {
		return web.InvalidErrors(errs)
	}

	// Narrowing a select's options must not orphan values that name an option
	// it no longer has, so the change is refused while such a value exists.
	if definition.Type == before.Type && form.Options.Present {
		if err := custom.Verify(r, definition); err != nil {
			var conversion *custom.ConversionError
			if errors.As(err, &conversion) {
				return web.Invalid("options", conversion.Message)
			}
			return web.Fail(err)
		}
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if definition.Type != before.Type {
			if _, err := custom.Convert(ctx, before, definition); err != nil {
				return err
			}
		}
		if definition.Key != before.Key {
			if err := renameInViews(ctx, definition.Module, before.Key, definition.Key); err != nil {
				return err
			}
		}
		return model.Save(ctx, &definition)
	})
	if err != nil {
		var conversion *custom.ConversionError
		if errors.As(err, &conversion) {
			return web.Invalid("type", conversion.Message)
		}
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": definition})
}

// renameInViews keeps saved views working when a field key changes: their
// filter and sort keys move to the new name in the same transaction.
func renameInViews(ctx context.Context, module, from, to string) error {
	views, err := model.Query[models.SavedView]().WhereEq("module", module).Get(ctx)
	if err != nil {
		return err
	}
	for i := range views {
		changed := false
		if filters := views[i].Filters.V; filters != nil {
			if value, ok := filters[from]; ok {
				filters[to] = value
				delete(filters, from)
				views[i].Filters = db.NewJSON(filters)
				changed = true
			}
		}
		if sort := views[i].Sort; sort != nil {
			prefix := ""
			key := *sort
			if strings.HasPrefix(key, "-") {
				prefix, key = "-", strings.TrimPrefix(key, "-")
			}
			if key == from {
				renamed := prefix + to
				views[i].Sort = &renamed
				changed = true
			}
		}
		if !changed {
			continue
		}
		if err := model.Save(ctx, &views[i]); err != nil {
			return err
		}
	}
	return nil
}

// Destroy deactivates a definition, which hides it and keeps every stored
// value. ?purge=1 deletes it and its values instead, and refuses while any
// record still holds a value unless ?force=1 says to delete them too.
func Destroy(r *web.Request) *web.Response {
	definition, err := model.FromRoute[models.FieldDefinition](r, "definition")
	if err != nil {
		return web.Fail(err)
	}

	query := r.URL.Query()
	if query.Get("purge") != "1" {
		if !definition.Active {
			return web.JSON(map[string]any{"data": definition})
		}
		definition.Active = false
		if err := model.Save(r, &definition); err != nil {
			return web.Fail(err)
		}
		return web.JSON(map[string]any{"data": definition})
	}

	values, err := custom.CountValues(r, definition.ID)
	if err != nil {
		return web.Fail(err)
	}
	if values > 0 && query.Get("force") != "1" {
		return web.Invalid("purge", fmt.Sprintf(
			"%d records still have a value for this field. Deactivate it instead, or add force=1 to delete them.",
			values,
		))
	}
	if err := custom.Purge(r, &definition); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

type ReorderFields struct {
	Module string  `json:"module"`
	IDs    []int64 `json:"ids"`
}

func (f *ReorderFields) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Module, rule.Required, rule.In(custom.Modules...)),
		rule.Field(&f.IDs, rule.Required),
	)
}

// Reorder sets the display order of a module's fields. The request names
// every field of the module once, in its new order.
func Reorder(r *web.Request) *web.Response {
	form, err := r.Validate[ReorderFields]()
	if err != nil {
		return web.Fail(err)
	}

	definitions, err := model.Query[models.FieldDefinition]().WhereEq("module", form.Module).Get(r)
	if err != nil {
		return web.Fail(err)
	}
	byID := make(map[int64]models.FieldDefinition, len(definitions))
	for _, definition := range definitions {
		byID[definition.ID] = definition
	}
	if len(form.IDs) != len(definitions) {
		return web.Invalid("ids", "Send every field of this module once, in its new order.")
	}
	seen := make(map[int64]bool, len(form.IDs))
	for _, id := range form.IDs {
		if _, ok := byID[id]; !ok {
			return web.Invalid("ids", "Every field must belong to this module.")
		}
		if seen[id] {
			return web.Invalid("ids", "Every field must appear once.")
		}
		seen[id] = true
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		for i, id := range form.IDs {
			definition := byID[id]
			definition.Position = int64(i + 1)
			if err := model.Save(ctx, &definition); err != nil {
				return err
			}
			byID[id] = definition
		}
		return nil
	})
	if err != nil {
		return web.Fail(err)
	}

	ordered := make([]models.FieldDefinition, len(form.IDs))
	for i, id := range form.IDs {
		ordered[i] = byID[id]
	}

	return web.JSON(map[string]any{"data": ordered})
}
