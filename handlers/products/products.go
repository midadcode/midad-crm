package products

import (
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

type Filters struct {
	Q      string `json:"q"`
	Active bool   `json:"active"`
}

type StoreProduct struct {
	Sku         string  `json:"sku"`
	Name        string  `json:"name"`
	Description *string `json:"description"`
	PriceCents  int64   `json:"price_cents"`
	Currency    string  `json:"currency"`
}

func (f *StoreProduct) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Sku, rule.Required, rule.Max(64), model.Unique[models.Product]()),
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Description, rule.Max(5000)),
		rule.Field(&f.PriceCents, rule.Min(0)),
		rule.Field(&f.Currency, rule.Max(3)),
	)
}

type UpdateProduct struct {
	Sku         validation.Sometimes[string]  `json:"sku"`
	Name        validation.Sometimes[string]  `json:"name"`
	Description validation.Sometimes[*string] `json:"description"`
	PriceCents  validation.Sometimes[int64]   `json:"price_cents"`
	Active      validation.Sometimes[bool]    `json:"active"`
}

func (f *UpdateProduct) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Sku, rule.Required, rule.Max(64)),
		rule.Field(&f.Name, rule.Required, rule.Max(255)),
		rule.Field(&f.Description, rule.Max(5000)),
		rule.Field(&f.PriceCents, rule.Min(0)),
	)
}

func Index(r *web.Request) *web.Response {
	filters, err := r.Query[Filters]()
	if err != nil {
		return web.Fail(err)
	}

	query := model.Query[models.Product]().OrderBy("name").OrderBy("id")
	if filters.Q != "" {
		like := "%" + filters.Q + "%"
		query = query.WhereGroup(func(q *model.Builder[models.Product]) *model.Builder[models.Product] {
			return q.WhereLike("name", like, false).OrWhereLike("sku", like, false)
		})
	}
	if filters.Active {
		query = query.WhereEq("active", true)
	}

	page, err := query.Paginate(r, r.Page(25))
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(page)
}

func Show(r *web.Request) *web.Response {
	product, err := model.FromRoute[models.Product](r, "product")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": product})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreProduct]()
	if err != nil {
		return web.Fail(err)
	}

	currency := form.Currency
	if currency == "" {
		currency = "EGP"
	}

	product := models.Product{
		Sku: form.Sku, Name: form.Name, Description: form.Description,
		PriceCents: form.PriceCents, Currency: currency, Active: true,
	}
	if err := model.Create(r, &product); err != nil {
		return web.Fail(err)
	}

	return web.Created(map[string]any{"data": product})
}

func Update(r *web.Request) *web.Response {
	product, err := model.FromRoute[models.Product](r, "product")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateProduct]()
	if err != nil {
		return web.Fail(err)
	}

	if form.Sku.Present && form.Sku.Value != product.Sku {
		taken, err := model.Query[models.Product]().WhereEq("sku", form.Sku.Value).WhereNe("id", product.ID).Exists(r)
		if err != nil {
			return web.Fail(err)
		}
		if taken {
			return web.Invalid("sku", "The sku has already been taken.")
		}
	}

	err = model.Update(r, &product, db.Values{
		"sku": form.Sku, "name": form.Name, "description": form.Description,
		"price_cents": form.PriceCents, "active": form.Active,
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": product})
}

func Destroy(r *web.Request) *web.Response {
	product, err := model.FromRoute[models.Product](r, "product")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &product); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
