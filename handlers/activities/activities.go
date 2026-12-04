package activities

import (
	"context"
	"errors"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/custom"
	"app/filters"
	"app/models"
)

// FilterSpec is the activity list's filterable fields, served to the filter
// builder at /activities/filters and applied by Index. open stays a
// module-specific parameter (completed_at IS NULL). Custom fields join the
// spec at request time.
var FilterSpec = filters.Spec{
	"kind":           {Column: "kind", Kind: filters.String},
	"subject":        {Column: "subject", Kind: filters.String},
	"contact_id":     {Column: "contact_id", Kind: filters.Integer},
	"company_id":     {Column: "company_id", Kind: filters.Integer},
	"deal_id":        {Column: "deal_id", Kind: filters.Integer},
	"assigned_to_id": {Column: "assigned_to_id", Kind: filters.Integer},
	"due_at":         {Column: "due_at", Kind: filters.DateTime},
	"completed_at":   {Column: "completed_at", Kind: filters.DateTime},
	"created_at":     {Column: "created_at", Kind: filters.DateTime},
	"updated_at":     {Column: "updated_at", Kind: filters.DateTime},
}

// Filters lists the filterable fields and operators for the UI's filter
// builder, custom fields included.
func Filters(r *web.Request) *web.Response {
	spec, _, err := custom.FilterSpec(r, custom.Activities, FilterSpec)
	if err != nil {
		return web.Fail(err)
	}
	return web.JSON(map[string]any{"data": filters.Meta(spec)})
}

func setCustom(activity *models.Activity, values map[string]any) {
	activity.Custom = values
}

func attach(r *web.Request, defs []models.FieldDefinition, items []models.Activity) error {
	return custom.Attach(r, defs, items, func(a *models.Activity) int64 { return a.ID }, setCustom)
}

type listQuery struct {
	Open bool `json:"open"`
}

type StoreActivity struct {
	Kind         string         `json:"kind"`
	Subject      string         `json:"subject"`
	Body         *string        `json:"body"`
	ContactID    *int64         `json:"contact_id"`
	CompanyID    *int64         `json:"company_id"`
	DealID       *int64         `json:"deal_id"`
	DueAt        *time.Time     `json:"due_at"`
	AssignedToID *int64         `json:"assigned_to_id"`
	Custom       map[string]any `json:"custom"`
}

func (f *StoreActivity) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Kind, rule.Required, rule.In(models.ActivityKinds...)),
		rule.Field(&f.Subject, rule.Required, rule.Max(255)),
		rule.Field(&f.Body, rule.Max(10000)),
		rule.Field(&f.ContactID, model.Exists[models.Contact]()),
		rule.Field(&f.CompanyID, model.Exists[models.Company]()),
		rule.Field(&f.DealID, model.Exists[models.Deal]()),
		rule.Field(&f.AssignedToID, model.Exists[models.User]()),
	)
}

type UpdateActivity struct {
	Kind         validation.Sometimes[string]     `json:"kind"`
	Subject      validation.Sometimes[string]     `json:"subject"`
	Body         validation.Sometimes[*string]    `json:"body"`
	DueAt        validation.Sometimes[*time.Time] `json:"due_at"`
	AssignedToID validation.Sometimes[*int64]     `json:"assigned_to_id"`
	Custom       map[string]any                   `json:"custom"`
}

func (f *UpdateActivity) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Kind, rule.Required, rule.In(models.ActivityKinds...)),
		rule.Field(&f.Subject, rule.Required, rule.Max(255)),
		rule.Field(&f.Body, rule.Max(10000)),
		rule.Field(&f.AssignedToID, model.Exists[models.User]()),
	)
}

func Index(r *web.Request) *web.Response {
	input, err := r.Query[listQuery]()
	if err != nil {
		return web.Fail(err)
	}
	spec, defs, err := custom.FilterSpec(r, custom.Activities, FilterSpec)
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

	query := model.Query[models.Activity]().Latest("created_at").OrderByDesc("id")
	if input.Open {
		query = query.WhereNull("completed_at")
	}
	query = filters.Apply(query, clauses)
	if sort := r.URL.Query().Get("sort"); sort != "" {
		var ok bool
		query = query.Reorder()
		if query, ok = filters.Order(query, "activities", sort, spec); !ok {
			return web.Invalid("sort", "The sort field is not filterable on this module.")
		}
	}

	page, err := query.Paginate(r, r.Page(25))
	if err != nil {
		return web.Fail(err)
	}

	items := page.Items()
	if err := attach(r, defs, items); err != nil {
		return web.Fail(err)
	}

	return web.JSON(page)
}

func Show(r *web.Request) *web.Response {
	activity, err := model.FromRoute[models.Activity](r, "activity")
	if err != nil {
		return web.Fail(err)
	}

	loaded, err := model.Query[models.Activity]().With("assigned_to").Find(r, activity.ID)
	if err != nil {
		return web.Fail(err)
	}

	defs, err := custom.Definitions(r, custom.Activities)
	if err != nil {
		return web.Fail(err)
	}
	if err := custom.AttachOne(r, defs, &loaded, loaded.ID, setCustom); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": loaded})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreActivity]()
	if err != nil {
		return web.Fail(err)
	}

	if form.ContactID == nil && form.CompanyID == nil && form.DealID == nil {
		return web.Invalid("deal_id", "An activity must belong to a contact, a company, or a deal.")
	}

	defs, err := custom.Definitions(r, custom.Activities)
	if err != nil {
		return web.Fail(err)
	}
	values, invalid := custom.Validate(r, defs, form.Custom, false)
	if len(invalid) > 0 {
		return web.InvalidErrors(invalid)
	}

	activity := models.Activity{
		Kind: form.Kind, Subject: form.Subject, Body: form.Body,
		ContactID: form.ContactID, CompanyID: form.CompanyID, DealID: form.DealID, DueAt: form.DueAt,
		AssignedToID: form.AssignedToID,
	}
	if err := custom.Create(r, defs, &activity, func(a *models.Activity) int64 { return a.ID }, values); err != nil {
		return web.Fail(err)
	}
	if err := custom.AttachOne(r, defs, &activity, activity.ID, setCustom); err != nil {
		return web.Fail(err)
	}

	return web.Created(map[string]any{"data": activity})
}

func Update(r *web.Request) *web.Response {
	activity, err := model.FromRoute[models.Activity](r, "activity")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateActivity]()
	if err != nil {
		return web.Fail(err)
	}

	defs, err := custom.Definitions(r, custom.Activities)
	if err != nil {
		return web.Fail(err)
	}
	values, invalid := custom.Validate(r, defs, form.Custom, true)
	if len(invalid) > 0 {
		return web.InvalidErrors(invalid)
	}

	err = custom.Update(r, defs, activity.ID, values, func(ctx context.Context) error {
		return model.Update(ctx, &activity, db.Values{
			"kind": form.Kind, "subject": form.Subject, "body": form.Body, "due_at": form.DueAt,
			"assigned_to_id": form.AssignedToID,
		})
	})
	if err != nil {
		return web.Fail(err)
	}
	if err := custom.AttachOne(r, defs, &activity, activity.ID, setCustom); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": activity})
}

func Destroy(r *web.Request) *web.Response {
	activity, err := model.FromRoute[models.Activity](r, "activity")
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := model.Delete(ctx, &activity); err != nil {
			return err
		}
		return custom.Delete(ctx, custom.Activities, activity.ID)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
