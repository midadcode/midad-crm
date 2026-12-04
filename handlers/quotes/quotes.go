package quotes

import (
	"context"
	"fmt"
	"slices"
	"strings"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/custom"
	"app/filters"
	"app/listing"
	"app/models"
	"app/pricing"
)

// statusMachine is the quote status flow: every status, in order, with the
// statuses it can move to. It is the only place quote statuses are declared, so
// the statuses a client may filter on, the moves the API allows and the error a
// refused move returns all come from one table.
var statusMachine = []struct {
	Status string
	Next   []string
}{
	{"draft", []string{"sent"}},
	{"sent", []string{"accepted", "declined"}},
	{"accepted", nil},
	{"declined", nil},
}

// Statuses lists every quote status in the order the machine declares them.
func Statuses() []string {
	statuses := make([]string, len(statusMachine))
	for i, node := range statusMachine {
		statuses[i] = node.Status
	}
	return statuses
}

// canMove reports whether a quote may move from one status to another.
func canMove(from, to string) bool {
	for _, node := range statusMachine {
		if node.Status == from {
			return slices.Contains(node.Next, to)
		}
	}
	return false
}

// sourcesOf lists the statuses that may move to one, in machine order, for the
// error a refused move returns.
func sourcesOf(to string) []string {
	var sources []string
	for _, node := range statusMachine {
		if slices.Contains(node.Next, to) {
			sources = append(sources, node.Status)
		}
	}
	return sources
}

// FilterSpec is the quote list's filterable fields, served to the filter
// builder at /quotes/filters and applied by Index.
var FilterSpec = filters.Spec{
	"number":      {Column: "number", Kind: filters.String},
	"status":      {Column: "status", Kind: filters.String, Allowed: Statuses()},
	"currency":    {Column: "currency", Kind: filters.String},
	"company_id":  {Column: "company_id", Kind: filters.Integer},
	"contact_id":  {Column: "contact_id", Kind: filters.Integer},
	"deal_id":     {Column: "deal_id", Kind: filters.Integer},
	"total_cents": {Column: "total_cents", Kind: filters.Integer},
	"valid_until": {Column: "valid_until", Kind: filters.Date},
	"created_at":  {Column: "created_at", Kind: filters.DateTime},
	"updated_at":  {Column: "updated_at", Kind: filters.DateTime},
}

// Filters lists the filterable fields and operators for the UI's filter
// builder, custom fields included.
func Filters(r *web.Request) *web.Response {
	return listing.Filters(r, custom.Quotes, FilterSpec)
}

func setCustom(quote *models.Quote, values map[string]any) {
	quote.Custom = values
}

func attach(r *web.Request, defs []models.FieldDefinition, items []models.Quote) error {
	return custom.Attach(r, defs, items, func(q *models.Quote) int64 { return q.ID }, setCustom)
}

type StoreQuote struct {
	CompanyID  *int64         `json:"company_id"`
	ContactID  *int64         `json:"contact_id"`
	DealID     *int64         `json:"deal_id"`
	Currency   string         `json:"currency"`
	ValidUntil *date.Date     `json:"valid_until"`
	Notes      *string        `json:"notes"`
	Items      []pricing.Item `json:"items"`
	Custom     map[string]any `json:"custom"`
}

func (f *StoreQuote) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.CompanyID, model.Exists[models.Company]()),
		rule.Field(&f.ContactID, model.Exists[models.Contact]()),
		rule.Field(&f.DealID, model.Exists[models.Deal]()),
		rule.Field(&f.Currency, rule.Max(3)),
		rule.Field(&f.Notes, rule.Max(5000)),
	)
}

type UpdateQuote struct {
	CompanyID  validation.Sometimes[*int64]     `json:"company_id"`
	ContactID  validation.Sometimes[*int64]     `json:"contact_id"`
	DealID     validation.Sometimes[*int64]     `json:"deal_id"`
	ValidUntil validation.Sometimes[*date.Date] `json:"valid_until"`
	Notes      validation.Sometimes[*string]    `json:"notes"`
	Items      []pricing.Item                   `json:"items"`
	Custom     map[string]any                   `json:"custom"`
}

func (f *UpdateQuote) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.CompanyID, model.Exists[models.Company]()),
		rule.Field(&f.ContactID, model.Exists[models.Contact]()),
		rule.Field(&f.DealID, model.Exists[models.Deal]()),
		rule.Field(&f.Notes, rule.Max(5000)),
	)
}

func Index(r *web.Request) *web.Response {
	return listing.Handle(r, listing.Query[models.Quote]{
		Module: custom.Quotes,
		Spec:   FilterSpec,
		Default: func() *model.Builder[models.Quote] {
			return model.Query[models.Quote]().With("company", "contact").Latest("created_at").OrderByDesc("id")
		},
		Search: nil,
		Attach: attach,
	})
}

func Show(r *web.Request) *web.Response {
	quote, err := model.FromRoute[models.Quote](r, "quote")
	if err != nil {
		return web.Fail(err)
	}

	loaded, err := model.Query[models.Quote]().With("company", "contact", "deal", "items", "items.product").Find(r, quote.ID)
	if err != nil {
		return web.Fail(err)
	}

	defs, err := custom.Definitions(r, custom.Quotes)
	if err != nil {
		return web.Fail(err)
	}
	if err := custom.AttachOne(r, defs, &loaded, loaded.ID, setCustom); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": loaded})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreQuote]()
	if err != nil {
		return web.Fail(err)
	}

	if form.CompanyID == nil && form.ContactID == nil {
		return web.Invalid("company_id", "A quote needs a company or a contact.")
	}

	total, problem := pricing.Total(form.Items)
	if problem != "" {
		return web.Invalid("items", problem)
	}

	defs, err := custom.Definitions(r, custom.Quotes)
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

	quote := models.Quote{
		Number: "Q-pending", CompanyID: form.CompanyID, ContactID: form.ContactID, DealID: form.DealID,
		Status: "draft", Currency: currency, TotalCents: total, ValidUntil: form.ValidUntil, Notes: form.Notes,
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := model.Create(ctx, &quote); err != nil {
			return err
		}
		if err := model.Update(ctx, &quote, db.Values{"number": fmt.Sprintf("Q-%04d", quote.ID)}); err != nil {
			return err
		}
		items := make([]models.QuoteItem, len(form.Items))
		for i, input := range form.Items {
			items[i] = models.QuoteItem{
				QuoteID: quote.ID, ProductID: input.ProductID, Description: input.Description,
				Quantity: input.Quantity, UnitPriceCents: input.UnitPriceCents,
			}
		}
		if len(items) > 0 {
			if err := model.CreateMany(ctx, items); err != nil {
				return err
			}
		}
		return custom.Save(ctx, defs, quote.ID, customValues)
	})
	if err != nil {
		return web.Fail(err)
	}

	return show(r, quote.ID, true)
}

func Update(r *web.Request) *web.Response {
	quote, err := model.FromRoute[models.Quote](r, "quote")
	if err != nil {
		return web.Fail(err)
	}

	if quote.Status != "draft" {
		return web.Invalid("status", "Only a draft quote can be edited.")
	}

	form, err := r.Validate[UpdateQuote]()
	if err != nil {
		return web.Fail(err)
	}

	defs, err := custom.Definitions(r, custom.Quotes)
	if err != nil {
		return web.Fail(err)
	}
	customValues, invalid := custom.Validate(r, defs, form.Custom, true)
	if len(invalid) > 0 {
		return web.InvalidErrors(invalid)
	}

	values := db.Values{
		"company_id": form.CompanyID, "contact_id": form.ContactID, "deal_id": form.DealID,
		"valid_until": form.ValidUntil, "notes": form.Notes,
	}

	if form.Items != nil {
		total, problem := pricing.Total(form.Items)
		if problem != "" {
			return web.Invalid("items", problem)
		}
		values["total_cents"] = total
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := model.Update(ctx, &quote, values); err != nil {
			return err
		}
		if form.Items != nil {
			if _, err := model.Query[models.QuoteItem]().WhereEq("quote_id", quote.ID).Delete(ctx); err != nil {
				return err
			}
			items := make([]models.QuoteItem, len(form.Items))
			for i, input := range form.Items {
				items[i] = models.QuoteItem{
					QuoteID: quote.ID, ProductID: input.ProductID, Description: input.Description,
					Quantity: input.Quantity, UnitPriceCents: input.UnitPriceCents,
				}
			}
			if len(items) > 0 {
				if err := model.CreateMany(ctx, items); err != nil {
					return err
				}
			}
		}
		return custom.Save(ctx, defs, quote.ID, customValues)
	})
	if err != nil {
		return web.Fail(err)
	}

	return show(r, quote.ID, false)
}

func Destroy(r *web.Request) *web.Response {
	quote, err := model.FromRoute[models.Quote](r, "quote")
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := model.Delete(ctx, &quote); err != nil {
			return err
		}
		return custom.Delete(ctx, custom.Quotes, quote.ID)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}

func Send(r *web.Request) *web.Response {
	return transition(r, "sent", nil)
}

func Accept(r *web.Request) *web.Response {
	return transition(r, "accepted", nil)
}

func Decline(r *web.Request) *web.Response {
	return transition(r, "declined", nil)
}

func transition(r *web.Request, to string, extra db.Values) *web.Response {
	quote, err := model.FromRoute[models.Quote](r, "quote")
	if err != nil {
		return web.Fail(err)
	}

	if !canMove(quote.Status, to) {
		return web.Invalid("status", fmt.Sprintf("Only a %s quote can become %s.", strings.Join(sourcesOf(to), " or "), to))
	}

	if to == "sent" {
		count, err := model.Query[models.QuoteItem]().WhereEq("quote_id", quote.ID).Count(r)
		if err != nil {
			return web.Fail(err)
		}
		if count == 0 {
			return web.Invalid("items", "A quote needs at least one item before it is sent.")
		}
	}

	values := db.Values{"status": to}
	for k, v := range extra {
		values[k] = v
	}
	if err := model.Update(r, &quote, values); err != nil {
		return web.Fail(err)
	}

	return show(r, quote.ID, false)
}

func show(r *web.Request, id int64, created bool) *web.Response {
	loaded, err := model.Query[models.Quote]().With("company", "contact", "deal", "items", "items.product").Find(r, id)
	if err != nil {
		return web.Fail(err)
	}
	defs, err := custom.Definitions(r, custom.Quotes)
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
