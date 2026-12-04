package activities

import (
	"errors"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/filters"
	"app/models"
)

// FilterSpec is the activity list's filterable fields, served to the filter
// builder at /activities/filters and applied by Index. open stays a
// module-specific parameter (completed_at IS NULL).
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
// builder.
func Filters(r *web.Request) *web.Response {
	return web.JSON(map[string]any{"data": filters.Meta(FilterSpec)})
}

type listQuery struct {
	Open bool `json:"open"`
}

type StoreActivity struct {
	Kind         string     `json:"kind"`
	Subject      string     `json:"subject"`
	Body         *string    `json:"body"`
	ContactID    *int64     `json:"contact_id"`
	CompanyID    *int64     `json:"company_id"`
	DealID       *int64     `json:"deal_id"`
	DueAt        *time.Time `json:"due_at"`
	AssignedToID *int64     `json:"assigned_to_id"`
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
	clauses, err := filters.Parse(r.URL.Query(), FilterSpec)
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

	page, err := query.Paginate(r, r.Page(25))
	if err != nil {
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

	activity := models.Activity{
		Kind: form.Kind, Subject: form.Subject, Body: form.Body,
		ContactID: form.ContactID, CompanyID: form.CompanyID, DealID: form.DealID, DueAt: form.DueAt,
		AssignedToID: form.AssignedToID,
	}
	if err := model.Create(r, &activity); err != nil {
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

	err = model.Update(r, &activity, db.Values{
		"kind": form.Kind, "subject": form.Subject, "body": form.Body, "due_at": form.DueAt,
		"assigned_to_id": form.AssignedToID,
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": activity})
}

func Destroy(r *web.Request) *web.Response {
	activity, err := model.FromRoute[models.Activity](r, "activity")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &activity); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
