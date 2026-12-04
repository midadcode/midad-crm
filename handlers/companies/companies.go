package companies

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

// FilterSpec is the company list's filterable fields, served to the filter
// builder at /companies/filters and applied by Index. Custom fields join it at
// request time.
var FilterSpec = filters.Spec{
	"name":       {Column: "name", Kind: filters.String},
	"domain":     {Column: "domain", Kind: filters.String},
	"industry":   {Column: "industry", Kind: filters.String},
	"city":       {Column: "city", Kind: filters.String},
	"country":    {Column: "country", Kind: filters.String},
	"employees":  {Column: "employees", Kind: filters.Integer},
	"owner_id":   {Column: "owner_id", Kind: filters.Integer},
	"created_at": {Column: "created_at", Kind: filters.DateTime},
	"updated_at": {Column: "updated_at", Kind: filters.DateTime},
}

// Filters lists the filterable fields and operators for the UI's filter
// builder, custom fields included.
func Filters(r *web.Request) *web.Response {
	spec, _, err := custom.FilterSpec(r, custom.Companies, FilterSpec)
	if err != nil {
		return web.Fail(err)
	}
	return web.JSON(map[string]any{"data": filters.Meta(spec)})
}

func setCustom(company *models.Company, values map[string]any) {
	company.Custom = values
}

func attach(r *web.Request, defs []models.FieldDefinition, items []models.Company) error {
	return custom.Attach(r, defs, items, func(c *models.Company) int64 { return c.ID }, setCustom)
}

type listQuery struct {
	Q string `json:"q"`
}

type StoreCompany struct {
	Name      string         `json:"name"`
	Domain    *string        `json:"domain"`
	Industry  *string        `json:"industry"`
	Employees *int64         `json:"employees"`
	Phone     *string        `json:"phone"`
	City      *string        `json:"city"`
	Country   *string        `json:"country"`
	Notes     *string        `json:"notes"`
	OwnerID   *int64         `json:"owner_id"`
	Custom    map[string]any `json:"custom"`
}

func (f *StoreCompany) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Domain, rule.Max(255)),
		rule.Field(&f.Industry, rule.Max(120)),
		rule.Field(&f.Employees, rule.Min(0)),
		rule.Field(&f.Phone, rule.Max(40)),
		rule.Field(&f.City, rule.Max(120)),
		rule.Field(&f.Country, rule.Max(120)),
		rule.Field(&f.Notes, rule.Max(5000)),
		rule.Field(&f.OwnerID, model.Exists[models.User]()),
	)
}

type UpdateCompany struct {
	Name      validation.Sometimes[string]  `json:"name"`
	Domain    validation.Sometimes[*string] `json:"domain"`
	Industry  validation.Sometimes[*string] `json:"industry"`
	Employees validation.Sometimes[*int64]  `json:"employees"`
	Phone     validation.Sometimes[*string] `json:"phone"`
	City      validation.Sometimes[*string] `json:"city"`
	Country   validation.Sometimes[*string] `json:"country"`
	Notes     validation.Sometimes[*string] `json:"notes"`
	OwnerID   validation.Sometimes[*int64]  `json:"owner_id"`
	Custom    map[string]any                `json:"custom"`
}

func (f *UpdateCompany) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Domain, rule.Max(255)),
		rule.Field(&f.Industry, rule.Max(120)),
		rule.Field(&f.Employees, rule.Min(0)),
		rule.Field(&f.Phone, rule.Max(40)),
		rule.Field(&f.City, rule.Max(120)),
		rule.Field(&f.Country, rule.Max(120)),
		rule.Field(&f.Notes, rule.Max(5000)),
		rule.Field(&f.OwnerID, model.Exists[models.User]()),
	)
}

func Index(r *web.Request) *web.Response {
	input, err := r.Query[listQuery]()
	if err != nil {
		return web.Fail(err)
	}
	spec, defs, err := custom.FilterSpec(r, custom.Companies, FilterSpec)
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

	query := model.Query[models.Company]().OrderBy("name").OrderBy("id")
	if input.Q != "" {
		query = query.WhereLike("name", "%"+input.Q+"%", false)
	}
	query = filters.Apply(query, clauses)
	if sort := r.URL.Query().Get("sort"); sort != "" {
		var ok bool
		query = query.Reorder()
		if query, ok = filters.Order(query, "companies", sort, spec); !ok {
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
	company, err := model.FromRoute[models.Company](r, "company")
	if err != nil {
		return web.Fail(err)
	}

	loaded, err := model.Query[models.Company]().With("contacts", "deals", "owner").Find(r, company.ID)
	if err != nil {
		return web.Fail(err)
	}

	defs, err := custom.Definitions(r, custom.Companies)
	if err != nil {
		return web.Fail(err)
	}
	if err := custom.AttachOne(r, defs, &loaded, loaded.ID, setCustom); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": loaded})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreCompany]()
	if err != nil {
		return web.Fail(err)
	}

	defs, err := custom.Definitions(r, custom.Companies)
	if err != nil {
		return web.Fail(err)
	}
	values, invalid := custom.Validate(r, defs, form.Custom, false)
	if len(invalid) > 0 {
		return web.InvalidErrors(invalid)
	}

	company := models.Company{
		Name: form.Name, Domain: form.Domain, Industry: form.Industry, Employees: form.Employees,
		Phone: form.Phone, City: form.City, Country: form.Country, Notes: form.Notes, OwnerID: form.OwnerID,
	}
	if err := custom.Create(r, defs, &company, func(c *models.Company) int64 { return c.ID }, values); err != nil {
		return web.Fail(err)
	}
	if err := custom.AttachOne(r, defs, &company, company.ID, setCustom); err != nil {
		return web.Fail(err)
	}

	return web.Created(map[string]any{"data": company})
}

func Update(r *web.Request) *web.Response {
	company, err := model.FromRoute[models.Company](r, "company")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateCompany]()
	if err != nil {
		return web.Fail(err)
	}

	defs, err := custom.Definitions(r, custom.Companies)
	if err != nil {
		return web.Fail(err)
	}
	values, invalid := custom.Validate(r, defs, form.Custom, true)
	if len(invalid) > 0 {
		return web.InvalidErrors(invalid)
	}

	err = custom.Update(r, defs, company.ID, values, func(ctx context.Context) error {
		return model.Update(ctx, &company, db.Values{
			"name": form.Name, "domain": form.Domain, "industry": form.Industry, "employees": form.Employees,
			"phone": form.Phone, "city": form.City, "country": form.Country, "notes": form.Notes, "owner_id": form.OwnerID,
		})
	})
	if err != nil {
		return web.Fail(err)
	}
	if err := custom.AttachOne(r, defs, &company, company.ID, setCustom); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": company})
}

func Destroy(r *web.Request) *web.Response {
	company, err := model.FromRoute[models.Company](r, "company")
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := model.Delete(ctx, &company); err != nil {
			return err
		}
		return custom.Delete(ctx, custom.Companies, company.ID)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
