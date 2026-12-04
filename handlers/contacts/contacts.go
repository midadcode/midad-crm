package contacts

import (
	"context"
	"errors"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/custom"
	"app/filters"
	"app/models"
)

// FilterSpec is the contact list's filterable fields, served to the filter
// builder at /contacts/filters and applied by Index. Custom fields join it at
// request time, so they filter exactly like these.
var FilterSpec = filters.Spec{
	"first_name":  {Column: "first_name", Kind: filters.String},
	"last_name":   {Column: "last_name", Kind: filters.String},
	"email":       {Column: "email", Kind: filters.String},
	"phone":       {Column: "phone", Kind: filters.String},
	"job_title":   {Column: "job_title", Kind: filters.String},
	"lead_source": {Column: "lead_source", Kind: filters.String},
	"status":      {Column: "status", Kind: filters.String},
	"company_id":  {Column: "company_id", Kind: filters.Integer},
	"owner_id":    {Column: "owner_id", Kind: filters.Integer},
	"created_at":  {Column: "created_at", Kind: filters.DateTime},
	"updated_at":  {Column: "updated_at", Kind: filters.DateTime},
}

// Filters lists the filterable fields and operators for the UI's filter
// builder, custom fields included.
func Filters(r *web.Request) *web.Response {
	spec, _, err := custom.FilterSpec(r, custom.Contacts, FilterSpec)
	if err != nil {
		return web.Fail(err)
	}
	return web.JSON(map[string]any{"data": filters.Meta(spec)})
}

// setCustom copies a contact's custom values onto the model for serialization.
func setCustom(contact *models.Contact, values map[string]any) {
	contact.Custom = values
}

// attach loads the custom values of a page of contacts.
func attach(r *web.Request, defs []models.FieldDefinition, items []models.Contact) error {
	return custom.Attach(r, defs, items, func(c *models.Contact) int64 { return c.ID }, setCustom)
}

type listQuery struct {
	Q string `json:"q"`
}

type StoreContact struct {
	CompanyID  *int64         `json:"company_id"`
	FirstName  string         `json:"first_name"`
	LastName   string         `json:"last_name"`
	Email      string         `json:"email"`
	Phone      *string        `json:"phone"`
	JobTitle   *string        `json:"job_title"`
	LeadSource *string        `json:"lead_source"`
	Status     string         `json:"status"`
	Notes      *string        `json:"notes"`
	OwnerID    *int64         `json:"owner_id"`
	Custom     map[string]any `json:"custom"`
}

func (f *StoreContact) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.CompanyID, model.Exists[models.Company]()),
		rule.Field(&f.FirstName, rule.Required, rule.Max(120)),
		rule.Field(&f.LastName, rule.Required, rule.Max(120)),
		rule.Field(&f.Email, rule.Required, rule.Email, rule.Max(255), model.Unique[models.Contact]()),
		rule.Field(&f.Phone, rule.Max(40)),
		rule.Field(&f.JobTitle, rule.Max(120)),
		rule.Field(&f.LeadSource, rule.Max(120)),
		rule.Field(&f.Status, rule.In(models.ContactStatuses...)),
		rule.Field(&f.Notes, rule.Max(5000)),
		rule.Field(&f.OwnerID, model.Exists[models.User]()),
	)
}

type UpdateContact struct {
	CompanyID  validation.Sometimes[*int64]  `json:"company_id"`
	FirstName  validation.Sometimes[string]  `json:"first_name"`
	LastName   validation.Sometimes[string]  `json:"last_name"`
	Email      validation.Sometimes[string]  `json:"email"`
	Phone      validation.Sometimes[*string] `json:"phone"`
	JobTitle   validation.Sometimes[*string] `json:"job_title"`
	LeadSource validation.Sometimes[*string] `json:"lead_source"`
	Status     validation.Sometimes[string]  `json:"status"`
	Notes      validation.Sometimes[*string] `json:"notes"`
	OwnerID    validation.Sometimes[*int64]  `json:"owner_id"`
	Custom     map[string]any                `json:"custom"`
}

func (f *UpdateContact) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.CompanyID, model.Exists[models.Company]()),
		rule.Field(&f.FirstName, rule.Required, rule.Max(120)),
		rule.Field(&f.LastName, rule.Required, rule.Max(120)),
		rule.Field(&f.Email, rule.Required, rule.Email, rule.Max(255)),
		rule.Field(&f.Phone, rule.Max(40)),
		rule.Field(&f.JobTitle, rule.Max(120)),
		rule.Field(&f.LeadSource, rule.Max(120)),
		rule.Field(&f.Status, rule.Required, rule.In(models.ContactStatuses...)),
		rule.Field(&f.Notes, rule.Max(5000)),
		rule.Field(&f.OwnerID, model.Exists[models.User]()),
	)
}

func Index(r *web.Request) *web.Response {
	input, err := r.Query[listQuery]()
	if err != nil {
		return web.Fail(err)
	}
	spec, defs, err := custom.FilterSpec(r, custom.Contacts, FilterSpec)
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

	query := model.Query[models.Contact]().With("company").OrderBy("last_name").OrderBy("first_name").OrderBy("id")
	if input.Q != "" {
		like := "%" + input.Q + "%"
		query = query.WhereGroup(func(q *model.Builder[models.Contact]) *model.Builder[models.Contact] {
			return q.WhereLike("first_name", like, false).OrWhereLike("last_name", like, false).OrWhereLike("email", like, false)
		})
	}
	query = filters.Apply(query, clauses)
	if sort := r.URL.Query().Get("sort"); sort != "" {
		var ok bool
		query = query.Reorder()
		if query, ok = filters.Order(query, "contacts", sort, spec); !ok {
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
	contact, err := model.FromRoute[models.Contact](r, "contact")
	if err != nil {
		return web.Fail(err)
	}

	loaded, err := model.Query[models.Contact]().With("company", "owner").Find(r, contact.ID)
	if err != nil {
		return web.Fail(err)
	}

	defs, err := custom.Definitions(r, custom.Contacts)
	if err != nil {
		return web.Fail(err)
	}
	if err := custom.AttachOne(r, defs, &loaded, loaded.ID, setCustom); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": loaded})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreContact]()
	if err != nil {
		return web.Fail(err)
	}

	defs, err := custom.Definitions(r, custom.Contacts)
	if err != nil {
		return web.Fail(err)
	}
	values, invalid := custom.Validate(r, defs, form.Custom, false)
	if len(invalid) > 0 {
		return web.InvalidErrors(invalid)
	}

	status := form.Status
	if status == "" {
		status = "lead"
	}

	contact := models.Contact{
		CompanyID: form.CompanyID, FirstName: form.FirstName, LastName: form.LastName, Email: form.Email,
		Phone: form.Phone, JobTitle: form.JobTitle, LeadSource: form.LeadSource, Status: status, Notes: form.Notes,
		OwnerID: form.OwnerID,
	}
	if err := custom.Create(r, defs, &contact, func(c *models.Contact) int64 { return c.ID }, values); err != nil {
		return web.Fail(err)
	}
	if err := custom.AttachOne(r, defs, &contact, contact.ID, setCustom); err != nil {
		return web.Fail(err)
	}

	return web.Created(map[string]any{"data": contact})
}

func Update(r *web.Request) *web.Response {
	contact, err := model.FromRoute[models.Contact](r, "contact")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateContact]()
	if err != nil {
		return web.Fail(err)
	}

	defs, err := custom.Definitions(r, custom.Contacts)
	if err != nil {
		return web.Fail(err)
	}
	values, invalid := custom.Validate(r, defs, form.Custom, true)
	if len(invalid) > 0 {
		return web.InvalidErrors(invalid)
	}

	if form.Email.Present && form.Email.Value != contact.Email {
		taken, err := model.Query[models.Contact]().WhereEq("email", form.Email.Value).WhereNe("id", contact.ID).Exists(r)
		if err != nil {
			return web.Fail(err)
		}
		if taken {
			return web.Invalid("email", "The email has already been taken.")
		}
	}

	err = custom.Update(r, defs, contact.ID, values, func(ctx context.Context) error {
		return model.Update(ctx, &contact, db.Values{
			"company_id": form.CompanyID, "first_name": form.FirstName, "last_name": form.LastName, "email": form.Email,
			"phone": form.Phone, "job_title": form.JobTitle, "lead_source": form.LeadSource, "status": form.Status, "notes": form.Notes,
			"owner_id": form.OwnerID,
		})
	})
	if err != nil {
		return web.Fail(err)
	}
	if err := custom.AttachOne(r, defs, &contact, contact.ID, setCustom); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": contact})
}

func Destroy(r *web.Request) *web.Response {
	contact, err := model.FromRoute[models.Contact](r, "contact")
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := model.Delete(ctx, &contact); err != nil {
			return err
		}
		return custom.Delete(ctx, custom.Contacts, contact.ID)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
