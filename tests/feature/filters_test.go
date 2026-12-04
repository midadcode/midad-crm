package feature_test

import (
	"slices"
	"testing"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/factory"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestContactsSupportOperatorFilters(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	client.Create(factories.Contact.State(func(_ *factory.Faker, c *models.Contact) {
		c.FirstName, c.LastName, c.Email, c.Status = "Sara", "Hassan", "sara@gmail.com", "customer"
	}))
	client.Create(factories.Contact.State(func(_ *factory.Faker, c *models.Contact) {
		c.FirstName, c.LastName, c.Email, c.Status = "Omar", "Farouk", "omar@company.eg", "lead"
	}))

	client.ActingAs(&user).GetJSON("/api/v1/contacts?email[contains]=gmail").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.first_name", "Sara")
	client.ActingAs(&user).GetJSON("/api/v1/contacts?status[in]=customer,prospect").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.last_name", "Hassan")
	// Plain equality keeps working unchanged.
	client.ActingAs(&user).GetJSON("/api/v1/contacts?status=lead").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.last_name", "Farouk")
	// A bare date bound covers the whole day: everything created now is after
	// yesterday and nothing is before it.
	yesterday := time.Now().UTC().AddDate(0, 0, -1).Format("2006-01-02")
	client.ActingAs(&user).GetJSON("/api/v1/contacts?created_at[gte]="+yesterday).AssertOK().AssertJSONCount("data", 2)
	client.ActingAs(&user).GetJSON("/api/v1/contacts?created_at[lt]="+yesterday).AssertOK().AssertJSONCount("data", 0)
}

func TestDealsSupportOperatorFilters(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	stage := client.Create(factories.PipelineStage)
	near, err := date.Parse("2026-01-15")
	if err != nil {
		t.Fatal(err)
	}
	far, err := date.Parse("2026-02-15")
	if err != nil {
		t.Fatal(err)
	}
	client.Create(factories.Deal.State(func(_ *factory.Faker, d *models.Deal) {
		d.Title, d.AmountCents, d.Currency, d.PipelineStageID, d.ExpectedCloseOn = "Small job", 50000, "EGP", stage.ID, &near
	}))
	client.Create(factories.Deal.State(func(_ *factory.Faker, d *models.Deal) {
		d.Title, d.AmountCents, d.Currency, d.PipelineStageID, d.ExpectedCloseOn = "Big job", 900000, "USD", stage.ID, &far
	}))

	client.ActingAs(&user).GetJSON("/api/v1/deals?amount_cents[gte]=100000").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.title", "Big job")
	client.ActingAs(&user).GetJSON("/api/v1/deals?amount_cents[between]=10000,100000").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.title", "Small job")
	client.ActingAs(&user).GetJSON("/api/v1/deals?expected_close_on[lt]=2026-02-01").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.title", "Small job")
	client.ActingAs(&user).GetJSON("/api/v1/deals?expected_close_on[between]=2026-02-01,2026-02-28").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.title", "Big job")
	client.ActingAs(&user).GetJSON("/api/v1/deals?currency[in]=USD,EUR").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.title", "Big job")
	client.ActingAs(&user).GetJSON("/api/v1/deals?title[contains]=job&amount_cents[gt]=100000").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.title", "Big job")
	client.ActingAs(&user).GetJSON("/api/v1/deals?pipeline_stage_id[in]="+itoa(stage.ID)).AssertOK().AssertJSONCount("data", 2)
}

func TestCompaniesSupportOperatorFilters(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	client.Create(factories.Company.State(func(_ *factory.Faker, c *models.Company) {
		c.Name, c.Industry, c.Employees = "Delta Textiles", new("Textiles"), new(int64(120))
	}))
	client.Create(factories.Company.State(func(_ *factory.Faker, c *models.Company) {
		c.Name, c.Industry, c.Employees = "Nile Software", new("Software"), new(int64(15))
	}))

	client.ActingAs(&user).GetJSON("/api/v1/companies?industry[contains]=soft").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.name", "Nile Software")
	client.ActingAs(&user).GetJSON("/api/v1/companies?employees[gte]=100").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.name", "Delta Textiles")
	client.ActingAs(&user).GetJSON("/api/v1/companies?employees[lt]=100").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.name", "Nile Software")
	client.ActingAs(&user).GetJSON("/api/v1/companies?country=Egypt").AssertOK().AssertJSONCount("data", 2)
}

func TestUnsupportedFiltersAreRejected(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).GetJSON("/api/v1/contacts?bogus[contains]=x").AssertUnprocessable().AssertInvalid("bogus[contains]")
	client.ActingAs(&user).GetJSON("/api/v1/contacts?email[gt]=x").AssertUnprocessable().AssertInvalid("email[gt]")
	client.ActingAs(&user).GetJSON("/api/v1/deals?amount_cents[gte]=lots").AssertUnprocessable().AssertInvalid("amount_cents[gte]")
	client.ActingAs(&user).GetJSON("/api/v1/deals?amount_cents[between]=1").AssertUnprocessable().AssertInvalid("amount_cents[between]")
	client.ActingAs(&user).GetJSON("/api/v1/deals?expected_close_on[gte]=15-01-2026").AssertUnprocessable().AssertInvalid("expected_close_on[gte]")
	// Unknown plain parameters stay ignored for compatibility.
	client.ActingAs(&user).GetJSON("/api/v1/contacts?bogus=x").AssertOK()
}

func TestModulesListTheirFilterableFields(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	type fieldMeta struct {
		Field     string   `json:"field"`
		Kind      string   `json:"kind"`
		Operators []string `json:"operators"`
	}
	meta := client.ActingAs(&user).GetJSON("/api/v1/deals/filters").AssertOK().JSON[struct {
		Data []fieldMeta `json:"data"`
	}]().Data

	var amount *fieldMeta
	for i, f := range meta {
		if f.Field == "amount_cents" {
			amount = &meta[i]
		}
	}
	if amount == nil {
		t.Fatalf("amount_cents missing from deal filter metadata: %+v", meta)
	}
	if amount.Kind != "integer" {
		t.Fatalf("amount_cents kind = %q, want integer", amount.Kind)
	}
	for _, op := range []string{"eq", "gte", "between", "in"} {
		if !slices.Contains(amount.Operators, op) {
			t.Fatalf("amount_cents operators %v miss %q", amount.Operators, op)
		}
	}

	contactMeta := client.ActingAs(&user).GetJSON("/api/v1/contacts/filters").AssertOK().JSON[struct {
		Data []fieldMeta `json:"data"`
	}]().Data
	var email *fieldMeta
	for i, f := range contactMeta {
		if f.Field == "email" {
			email = &contactMeta[i]
		}
	}
	if email == nil || slices.Contains(email.Operators, "between") || !slices.Contains(email.Operators, "contains") {
		t.Fatalf("email metadata wrong: %+v", email)
	}
}

func TestCommerceModulesSupportOperatorFilters(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.Create(factories.Product.State(func(_ *factory.Faker, p *models.Product) {
		p.Sku, p.Name, p.PriceCents = "basic", "Basic plan", 50000
	}))
	client.Create(factories.Product.State(func(_ *factory.Faker, p *models.Product) {
		p.Sku, p.Name, p.PriceCents = "pro", "Pro plan", 250000
	}))
	client.ActingAs(&user).GetJSON("/api/v1/products?price_cents[gte]=100000").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.sku", "pro")
	client.ActingAs(&user).GetJSON("/api/v1/products?name[contains]=plan&price_cents[lt]=100000").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.sku", "basic")

	soon, err := date.Parse("2026-01-10")
	if err != nil {
		t.Fatal(err)
	}
	later, err := date.Parse("2026-06-10")
	if err != nil {
		t.Fatal(err)
	}
	client.Create(factories.Quote.State(func(_ *factory.Faker, q *models.Quote) {
		q.Number, q.Status, q.TotalCents, q.ValidUntil = "Q-100", "sent", 100000, &soon
	}))
	client.Create(factories.Quote.State(func(_ *factory.Faker, q *models.Quote) {
		q.Number, q.Status, q.TotalCents, q.ValidUntil = "Q-200", "draft", 900000, &later
	}))
	client.ActingAs(&user).GetJSON("/api/v1/quotes?total_cents[between]=50000,500000").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.number", "Q-100")
	client.ActingAs(&user).GetJSON("/api/v1/quotes?valid_until[lt]=2026-02-01").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.number", "Q-100")
	client.ActingAs(&user).GetJSON("/api/v1/quotes?status[in]=draft,accepted").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.number", "Q-200")

	dueSoon, err := date.Parse("2026-01-20")
	if err != nil {
		t.Fatal(err)
	}
	dueLate, err := date.Parse("2026-07-20")
	if err != nil {
		t.Fatal(err)
	}
	client.Create(factories.Invoice.State(func(_ *factory.Faker, i *models.Invoice) {
		i.Number, i.Status, i.TotalCents, i.DueOn = "INV-1", "sent", 300000, &dueSoon
	}))
	client.Create(factories.Invoice.State(func(_ *factory.Faker, i *models.Invoice) {
		i.Number, i.Status, i.TotalCents, i.DueOn = "INV-2", "paid", 700000, &dueLate
	}))
	client.ActingAs(&user).GetJSON("/api/v1/invoices?due_on[lte]=2026-01-31").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.number", "INV-1")
	client.ActingAs(&user).GetJSON("/api/v1/invoices?status=paid").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.number", "INV-2")

	yesterday := time.Now().UTC().AddDate(0, 0, -1)
	nextWeek := time.Now().UTC().AddDate(0, 0, 7)
	client.Create(factories.Activity.State(func(_ *factory.Faker, a *models.Activity) {
		a.Kind, a.Subject, a.DueAt = "call", "Call Sara", &nextWeek
	}))
	client.Create(factories.Activity.State(func(_ *factory.Faker, a *models.Activity) {
		a.Kind, a.Subject, a.DueAt = "note", "Old note", &yesterday
	}))
	client.ActingAs(&user).GetJSON("/api/v1/activities?kind[in]=call,meeting").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.subject", "Call Sara")
	client.ActingAs(&user).GetJSON("/api/v1/activities?due_at[gte]="+time.Now().UTC().Format("2006-01-02")).AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.subject", "Call Sara")

	client.ActingAs(&user).GetJSON("/api/v1/products?price_cents[contains]=x").AssertUnprocessable().AssertInvalid("price_cents[contains]")
	client.ActingAs(&user).GetJSON("/api/v1/quotes/filters").AssertOK()
	client.ActingAs(&user).GetJSON("/api/v1/invoices/filters").AssertOK()
	client.ActingAs(&user).GetJSON("/api/v1/activities/filters").AssertOK()
}

func TestSavedViewsCoverEveryModule(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	for _, module := range []string{"products", "quotes", "invoices", "activities"} {
		client.ActingAs(&user).PostJSON("/api/v1/views", map[string]any{
			"module": module, "name": "All " + module,
		}).AssertCreated()
	}
	// Filters on the new modules validate against their specs.
	client.ActingAs(&user).PostJSON("/api/v1/views", map[string]any{
		"module": "invoices", "name": "Overdue", "filters": map[string]any{"due_on[lt]": "2026-01-01", "status[in]": "sent"},
	}).AssertCreated()
	client.ActingAs(&user).PostJSON("/api/v1/views", map[string]any{
		"module": "quotes", "name": "Bad", "filters": map[string]any{"bogus[contains]": "x"},
	}).AssertUnprocessable().AssertInvalid("filters")
}
