package products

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

// FilterSpec is the product list's filterable fields, served to the filter
// builder at /products/filters and applied by Index. Custom fields join it at
// request time.
var FilterSpec = filters.Spec{
	"sku":         {Column: "sku", Kind: filters.String},
	"name":        {Column: "name", Kind: filters.String},
	"description": {Column: "description", Kind: filters.String},
	"currency":    {Column: "currency", Kind: filters.String},
	"price_cents": {Column: "price_cents", Kind: filters.Integer},
	"created_at":  {Column: "created_at", Kind: filters.DateTime},
	"updated_at":  {Column: "updated_at", Kind: filters.DateTime},
}

// Filters lists the filterable fields and operators for the UI's filter
// builder, custom fields included.
func Filters(r *web.Request) *web.Response {
	spec, _, err := custom.FilterSpec(r, custom.Products, FilterSpec)
	if err != nil {
		return web.Fail(err)
	}
	return web.JSON(map[string]any{"data": filters.Meta(spec)})
}

func setCustom(product *models.Product, values map[string]any) {
	product.Custom = values
}

func attach(r *web.Request, defs []models.FieldDefinition, items []models.Product) error {
	return custom.Attach(r, defs, items, func(p *models.Product) int64 { return p.ID }, setCustom)
}

type listQuery struct {
	Q      string `json:"q"`
	Active bool   `json:"active"`
}

type StoreProduct struct {
	Sku         string         `json:"sku"`
	Name        string         `json:"name"`
	Description *string        `json:"description"`
	PriceCents  int64          `json:"price_cents"`
	Currency    string         `json:"currency"`
	Custom      map[string]any `json:"custom"`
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
	Custom      map[string]any                `json:"custom"`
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
	input, err := r.Query[listQuery]()
	if err != nil {
		return web.Fail(err)
	}
	spec, defs, err := custom.FilterSpec(r, custom.Products, FilterSpec)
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

	query := model.Query[models.Product]().OrderBy("name").OrderBy("id")
	if input.Q != "" {
		like := "%" + input.Q + "%"
		query = query.WhereGroup(func(q *model.Builder[models.Product]) *model.Builder[models.Product] {
			return q.WhereLike("name", like, false).OrWhereLike("sku", like, false)
		})
	}
	if input.Active {
		query = query.WhereEq("active", true)
	}
	query = filters.Apply(query, clauses)
	if sort := r.URL.Query().Get("sort"); sort != "" {
		var ok bool
		query = query.Reorder()
		if query, ok = filters.Order(query, "products", sort, spec); !ok {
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
	product, err := model.FromRoute[models.Product](r, "product")
	if err != nil {
		return web.Fail(err)
	}

	defs, err := custom.Definitions(r, custom.Products)
	if err != nil {
		return web.Fail(err)
	}
	if err := custom.AttachOne(r, defs, &product, product.ID, setCustom); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": product})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreProduct]()
	if err != nil {
		return web.Fail(err)
	}

	defs, err := custom.Definitions(r, custom.Products)
	if err != nil {
		return web.Fail(err)
	}
	values, invalid := custom.Validate(r, defs, form.Custom, false)
	if len(invalid) > 0 {
		return web.InvalidErrors(invalid)
	}

	currency := form.Currency
	if currency == "" {
		currency = "EGP"
	}

	product := models.Product{
		Sku: form.Sku, Name: form.Name, Description: form.Description,
		PriceCents: form.PriceCents, Currency: currency, Active: true,
	}
	if err := custom.Create(r, defs, &product, func(p *models.Product) int64 { return p.ID }, values); err != nil {
		return web.Fail(err)
	}
	if err := custom.AttachOne(r, defs, &product, product.ID, setCustom); err != nil {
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

	defs, err := custom.Definitions(r, custom.Products)
	if err != nil {
		return web.Fail(err)
	}
	values, invalid := custom.Validate(r, defs, form.Custom, true)
	if len(invalid) > 0 {
		return web.InvalidErrors(invalid)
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

	err = custom.Update(r, defs, product.ID, values, func(ctx context.Context) error {
		return model.Update(ctx, &product, db.Values{
			"sku": form.Sku, "name": form.Name, "description": form.Description,
			"price_cents": form.PriceCents, "active": form.Active,
		})
	})
	if err != nil {
		return web.Fail(err)
	}
	if err := custom.AttachOne(r, defs, &product, product.ID, setCustom); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": product})
}

func Destroy(r *web.Request) *web.Response {
	product, err := model.FromRoute[models.Product](r, "product")
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := model.Delete(ctx, &product); err != nil {
			return err
		}
		return custom.Delete(ctx, custom.Products, product.ID)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
