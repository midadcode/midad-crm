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
