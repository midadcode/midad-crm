package invoices

import (
	"context"
	"errors"
	"fmt"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/custom"
	"app/filters"
	"app/handlers/quotes"
	"app/models"
)

// FilterSpec is the invoice list's filterable fields, served to the filter
// builder at /invoices/filters and applied by Index.
var FilterSpec = filters.Spec{
	"number":      {Column: "number", Kind: filters.String},
	"status":      {Column: "status", Kind: filters.String},
	"currency":    {Column: "currency", Kind: filters.String},
	"quote_id":    {Column: "quote_id", Kind: filters.Integer},
	"company_id":  {Column: "company_id", Kind: filters.Integer},
	"contact_id":  {Column: "contact_id", Kind: filters.Integer},
	"deal_id":     {Column: "deal_id", Kind: filters.Integer},
	"total_cents": {Column: "total_cents", Kind: filters.Integer},
	"due_on":      {Column: "due_on", Kind: filters.Date},
	"paid_at":     {Column: "paid_at", Kind: filters.DateTime},
	"created_at":  {Column: "created_at", Kind: filters.DateTime},
	"updated_at":  {Column: "updated_at", Kind: filters.DateTime},
}

// Filters lists the filterable fields and operators for the UI's filter
// builder, custom fields included.
func Filters(r *web.Request) *web.Response {
	spec, _, err := custom.FilterSpec(r, custom.Invoices, FilterSpec)
	if err != nil {
		return web.Fail(err)
	}
	return web.JSON(map[string]any{"data": filters.Meta(spec)})
}

func setCustom(invoice *models.Invoice, values map[string]any) {
	invoice.Custom = values
}

func attach(r *web.Request, defs []models.FieldDefinition, items []models.Invoice) error {
	return custom.Attach(r, defs, items, func(i *models.Invoice) int64 { return i.ID }, setCustom)
}

type StoreInvoice struct {
	CompanyID *int64             `json:"company_id"`
	ContactID *int64             `json:"contact_id"`
	DealID    *int64             `json:"deal_id"`
	Currency  string             `json:"currency"`
	DueOn     *date.Date         `json:"due_on"`
	Notes     *string            `json:"notes"`
	Items     []quotes.ItemInput `json:"items"`
	Custom    map[string]any     `json:"custom"`
}

func (f *StoreInvoice) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.CompanyID, model.Exists[models.Company]()),
		rule.Field(&f.ContactID, model.Exists[models.Contact]()),
		rule.Field(&f.DealID, model.Exists[models.Deal]()),
		rule.Field(&f.Currency, rule.Max(3)),
		rule.Field(&f.Notes, rule.Max(5000)),
	)
}

type UpdateInvoice struct {
	CompanyID validation.Sometimes[*int64]     `json:"company_id"`
	ContactID validation.Sometimes[*int64]     `json:"contact_id"`
	DealID    validation.Sometimes[*int64]     `json:"deal_id"`
	DueOn     validation.Sometimes[*date.Date] `json:"due_on"`
	Notes     validation.Sometimes[*string]    `json:"notes"`
	Items     []quotes.ItemInput               `json:"items"`
	Custom    map[string]any                   `json:"custom"`
}

func (f *UpdateInvoice) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.CompanyID, model.Exists[models.Company]()),
		rule.Field(&f.ContactID, model.Exists[models.Contact]()),
		rule.Field(&f.DealID, model.Exists[models.Deal]()),
		rule.Field(&f.Notes, rule.Max(5000)),
	)
}

func Index(r *web.Request) *web.Response {
	spec, defs, err := custom.FilterSpec(r, custom.Invoices, FilterSpec)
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

	query := model.Query[models.Invoice]().With("company", "contact").Latest("created_at").OrderByDesc("id")
	query = filters.Apply(query, clauses)
	if sort := r.URL.Query().Get("sort"); sort != "" {
		var ok bool
		query = query.Reorder()
		if query, ok = filters.Order(query, "invoices", sort, spec); !ok {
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
	invoice, err := model.FromRoute[models.Invoice](r, "invoice")
	if err != nil {
		return web.Fail(err)
	}

	return show(r, invoice.ID, false)
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreInvoice]()
	if err != nil {
		return web.Fail(err)
	}

	if form.CompanyID == nil && form.ContactID == nil {
		return web.Invalid("company_id", "An invoice needs a company or a contact.")
	}

	total, problem := quotes.Total(form.Items)
	if problem != "" {
		return web.Invalid("items", problem)
	}

	defs, err := custom.Definitions(r, custom.Invoices)
	if err != nil {
		return web.Fail(err)
	}
	customValues, invalid := custom.Validate(r, defs, form.Custom, false)
	if len(invalid) > 0 {
		return web.InvalidErrors(invalid)
	}

	currency := form.Currency
	if currency == "" {
		currency = "EGP"
	}

	invoice := models.Invoice{
		Number: "INV-pending", CompanyID: form.CompanyID, ContactID: form.ContactID, DealID: form.DealID,
		Status: "draft", Currency: currency, TotalCents: total, DueOn: form.DueOn, Notes: form.Notes,
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := model.Create(ctx, &invoice); err != nil {
			return err
		}
		if err := numberItems(ctx, &invoice, form.Items); err != nil {
			return err
		}
		return custom.Save(ctx, defs, invoice.ID, customValues)
	})
	if err != nil {
		return web.Fail(err)
	}

	return show(r, invoice.ID, true)
}

// FromQuote turns an accepted quote into a draft invoice with the same lines.
func FromQuote(r *web.Request) *web.Response {
	quote, err := model.FromRoute[models.Quote](r, "quote")
	if err != nil {
		return web.Fail(err)
	}

	if quote.Status != "accepted" {
		return web.Invalid("status", "Only an accepted quote can become an invoice.")
	}

	items, err := model.Query[models.QuoteItem]().WhereEq("quote_id", quote.ID).Get(r)
	if err != nil {
		return web.Fail(err)
	}

	invoice := models.Invoice{
		Number: "INV-pending", QuoteID: &quote.ID, CompanyID: quote.CompanyID, ContactID: quote.ContactID,
		DealID: quote.DealID, Status: "draft", Currency: quote.Currency, TotalCents: quote.TotalCents, Notes: quote.Notes,
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := model.Create(ctx, &invoice); err != nil {
			return err
		}
		lines := make([]quotes.ItemInput, len(items))
		for i, item := range items {
			lines[i] = quotes.ItemInput{
				ProductID: item.ProductID, Description: item.Description,
				Quantity: item.Quantity, UnitPriceCents: item.UnitPriceCents,
			}
		}
		return numberItems(ctx, &invoice, lines)
	})
	if err != nil {
		return web.Fail(err)
	}

	return show(r, invoice.ID, true)
}

func Update(r *web.Request) *web.Response {
	invoice, err := model.FromRoute[models.Invoice](r, "invoice")
	if err != nil {
		return web.Fail(err)
	}

	if invoice.Status != "draft" {
		return web.Invalid("status", "Only a draft invoice can be edited.")
	}

	form, err := r.Validate[UpdateInvoice]()
	if err != nil {
		return web.Fail(err)
	}

	defs, err := custom.Definitions(r, custom.Invoices)
	if err != nil {
		return web.Fail(err)
	}
	customValues, invalid := custom.Validate(r, defs, form.Custom, true)
	if len(invalid) > 0 {
		return web.InvalidErrors(invalid)
	}

	values := db.Values{
		"company_id": form.CompanyID, "contact_id": form.ContactID, "deal_id": form.DealID,
		"due_on": form.DueOn, "notes": form.Notes,
	}

	if form.Items != nil {
		total, problem := quotes.Total(form.Items)
		if problem != "" {
			return web.Invalid("items", problem)
		}
		values["total_cents"] = total
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := model.Update(ctx, &invoice, values); err != nil {
			return err
		}
		if form.Items != nil {
			if _, err := model.Query[models.InvoiceItem]().WhereEq("invoice_id", invoice.ID).Delete(ctx); err != nil {
				return err
			}
			if err := createItems(ctx, invoice.ID, form.Items); err != nil {
				return err
			}
		}
		return custom.Save(ctx, defs, invoice.ID, customValues)
	})
	if err != nil {
		return web.Fail(err)
	}

	return show(r, invoice.ID, false)
}

func Destroy(r *web.Request) *web.Response {
	invoice, err := model.FromRoute[models.Invoice](r, "invoice")
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := model.Delete(ctx, &invoice); err != nil {
			return err
		}
		return custom.Delete(ctx, custom.Invoices, invoice.ID)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

func Send(r *web.Request) *web.Response {
	return transition(r, "draft", "sent", nil)
}

func Pay(r *web.Request) *web.Response {
	return transition(r, "sent", "paid", db.Values{"paid_at": date.Now(r)})
}

func Void(r *web.Request) *web.Response {
	invoice, err := model.FromRoute[models.Invoice](r, "invoice")
	if err != nil {
		return web.Fail(err)
	}

	if invoice.Status != "draft" && invoice.Status != "sent" {
		return web.Invalid("status", "Only a draft or sent invoice can be voided.")
	}

	if err := model.Update(r, &invoice, db.Values{"status": "void"}); err != nil {
		return web.Fail(err)
	}

	return show(r, invoice.ID, false)
}

func transition(r *web.Request, from, to string, extra db.Values) *web.Response {
	invoice, err := model.FromRoute[models.Invoice](r, "invoice")
	if err != nil {
		return web.Fail(err)
	}

	if invoice.Status != from {
		return web.Invalid("status", fmt.Sprintf("Only a %s invoice can become %s.", from, to))
	}

	if to == "sent" {
		count, err := model.Query[models.InvoiceItem]().WhereEq("invoice_id", invoice.ID).Count(r)
		if err != nil {
			return web.Fail(err)
		}
		if count == 0 {
			return web.Invalid("items", "An invoice needs at least one item before it is sent.")
		}
	}

	values := db.Values{"status": to}
	for k, v := range extra {
		values[k] = v
	}
	if err := model.Update(r, &invoice, values); err != nil {
		return web.Fail(err)
	}

	return show(r, invoice.ID, false)
}

func numberItems(ctx context.Context, invoice *models.Invoice, inputs []quotes.ItemInput) error {
	if err := model.Update(ctx, invoice, db.Values{"number": fmt.Sprintf("INV-%04d", invoice.ID)}); err != nil {
		return err
	}
	return createItems(ctx, invoice.ID, inputs)
}

func createItems(ctx context.Context, invoiceID int64, inputs []quotes.ItemInput) error {
	items := make([]models.InvoiceItem, len(inputs))
	for i, input := range inputs {
		items[i] = models.InvoiceItem{
			InvoiceID: invoiceID, ProductID: input.ProductID, Description: input.Description,
			Quantity: input.Quantity, UnitPriceCents: input.UnitPriceCents,
		}
	}
	if len(items) > 0 {
		return model.CreateMany(ctx, items)
	}
	return nil
}

func show(r *web.Request, id int64, created bool) *web.Response {
	loaded, err := model.Query[models.Invoice]().With("company", "contact", "quote", "items", "items.product").Find(r, id)
	if err != nil {
		return web.Fail(err)
	}
	defs, err := custom.Definitions(r, custom.Invoices)
	if err != nil {
		return web.Fail(err)
	}
	if err := custom.AttachOne(r, defs, &loaded, loaded.ID, setCustom); err != nil {
		return web.Fail(err)
	}
	if created {
		return web.Created(map[string]any{"data": loaded})
	}
	return web.JSON(map[string]any{"data": loaded})
}
