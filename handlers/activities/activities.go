package activities

import (
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type Filters struct {
	Kind         string `json:"kind"`
	ContactID    int64  `json:"contact_id"`
	CompanyID    int64  `json:"company_id"`
	DealID       int64  `json:"deal_id"`
	AssignedToID int64  `json:"assigned_to_id"`
	Open         bool   `json:"open"`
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
	filters, err := r.Query[Filters]()
	if err != nil {
		return web.Fail(err)
	}

	query := model.Query[models.Activity]().Latest("created_at").OrderByDesc("id")
	if filters.Kind != "" {
		query = query.WhereEq("kind", filters.Kind)
	}
	if filters.ContactID != 0 {
		query = query.WhereEq("contact_id", filters.ContactID)
	}
	if filters.CompanyID != 0 {
		query = query.WhereEq("company_id", filters.CompanyID)
	}
	if filters.DealID != 0 {
		query = query.WhereEq("deal_id", filters.DealID)
	}
	if filters.AssignedToID != 0 {
		query = query.WhereEq("assigned_to_id", filters.AssignedToID)
	}
	if filters.Open {
		query = query.WhereNull("completed_at")
	}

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
