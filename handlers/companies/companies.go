package companies

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type Filters struct {
	Q       string `json:"q"`
	OwnerID int64  `json:"owner_id"`
}

type StoreCompany struct {
	Name      string  `json:"name"`
	Domain    *string `json:"domain"`
	Industry  *string `json:"industry"`
	Employees *int64  `json:"employees"`
	Phone     *string `json:"phone"`
	City      *string `json:"city"`
	Country   *string `json:"country"`
	Notes     *string `json:"notes"`
	OwnerID   *int64  `json:"owner_id"`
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
	filters, err := r.Query[Filters]()
	if err != nil {
		return web.Fail(err)
	}

	query := model.Query[models.Company]().OrderBy("name").OrderBy("id")
	if filters.Q != "" {
		query = query.WhereLike("name", "%"+filters.Q+"%", false)
	}
	if filters.OwnerID != 0 {
		query = query.WhereEq("owner_id", filters.OwnerID)
	}

	page, err := query.Paginate(r, r.Page(25))
	if err != nil {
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

	return web.JSON(map[string]any{"data": loaded})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreCompany]()
	if err != nil {
		return web.Fail(err)
	}

	company := models.Company{
		Name: form.Name, Domain: form.Domain, Industry: form.Industry, Employees: form.Employees,
		Phone: form.Phone, City: form.City, Country: form.Country, Notes: form.Notes, OwnerID: form.OwnerID,
	}
	if err := model.Create(r, &company); err != nil {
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

	err = model.Update(r, &company, db.Values{
		"name": form.Name, "domain": form.Domain, "industry": form.Industry, "employees": form.Employees,
		"phone": form.Phone, "city": form.City, "country": form.Country, "notes": form.Notes, "owner_id": form.OwnerID,
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": company})
}

func Destroy(r *web.Request) *web.Response {
	company, err := model.FromRoute[models.Company](r, "company")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &company); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
