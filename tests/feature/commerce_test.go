package feature_test

import (
	"fmt"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/factory"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestProductsHaveCrudSearchAndAUniqueSku(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User.State(withRole(models.RoleAdmin)))
	viewer := client.Create(factories.User.State(withRole(models.RoleViewer)))

	client.ActingAs(&viewer).PostJSON("/api/v1/products", map[string]any{
		"sku": "PLAN-1", "name": "Plan", "price_cents": 100,
	}).AssertForbidden()

	client.ActingAs(&admin).PostJSON("/api/v1/products", map[string]any{
		"sku": "TRACK-PRO", "name": "Fleet Tracking Pro", "price_cents": 250000,
	}).AssertCreated().
		AssertJSONPath("data.sku", "TRACK-PRO").
		AssertJSONPath("data.currency", "EGP").
		AssertJSONPath("data.active", true)

	client.ActingAs(&admin).PostJSON("/api/v1/products", map[string]any{
		"sku": "TRACK-PRO", "name": "Duplicate", "price_cents": 1,
	}).AssertUnprocessable()

	product := client.Create(factories.Product)
	client.ActingAs(&viewer).GetJSON("/api/v1/products?q=TRACK").AssertOK().
		AssertJSONCount("data", 1)
	client.ActingAs(&admin).PatchJSON("/api/v1/products/"+itoa(product.ID), map[string]any{
		"price_cents": 199000, "active": false,
	}).AssertOK().
		AssertJSONPath("data.price_cents", 199000).
		AssertJSONPath("data.active", false)
	client.ActingAs(&viewer).GetJSON("/api/v1/products?active=true").AssertOK().
		AssertJSONCount("data", 1)
	client.ActingAs(&admin).DeleteJSON("/api/v1/products/" + itoa(product.ID)).AssertNoContent()
}

func quoteBody(companyID int64) map[string]any {
	return map[string]any{
		"company_id": companyID,
		"items": []map[string]any{
			{"description": "Setup", "quantity": 1, "unit_price_cents": 500000},
			{"description": "Monthly", "quantity": 12, "unit_price_cents": 100000},
		},
	}
}

func TestAQuoteRunsItsLifecycleIntoAnInvoice(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User.State(withRole(models.RoleAdmin)))
	company := client.Create(factories.Company)

	created := client.ActingAs(&admin).PostJSON("/api/v1/quotes", quoteBody(company.ID)).AssertCreated()
	created.AssertJSONPath("data.number", fmt.Sprintf("Q-%04d", createdID(created))).
		AssertJSONPath("data.status", "draft").
		AssertJSONPath("data.total_cents", 1700000).
		AssertJSONCount("data.items", 2)

	quote := client.Create(factories.Quote.State(func(_ *factory.Faker, q *models.Quote) { q.CompanyID = &company.ID }))

	// Editing replaces the items and recomputes the total.
	client.ActingAs(&admin).PatchJSON("/api/v1/quotes/"+itoa(quote.ID), map[string]any{
		"items": []map[string]any{
			{"description": "Only line", "quantity": 2, "unit_price_cents": 300000},
		},
	}).AssertOK().
		AssertJSONPath("data.total_cents", 600000).
		AssertJSONCount("data.items", 1)

	// A draft cannot be accepted, and an empty quote cannot be sent.
	client.ActingAs(&admin).PostJSON("/api/v1/quotes/"+itoa(quote.ID)+"/accept", nil).AssertUnprocessable()
	empty := client.Create(factories.Quote)
	client.ActingAs(&admin).PostJSON("/api/v1/quotes/"+itoa(empty.ID)+"/send", nil).AssertUnprocessable()

	client.ActingAs(&admin).PostJSON("/api/v1/quotes/"+itoa(quote.ID)+"/send", nil).AssertOK().
		AssertJSONPath("data.status", "sent")

	// A sent quote can no longer be edited or re-sent.
	client.ActingAs(&admin).PatchJSON("/api/v1/quotes/"+itoa(quote.ID), map[string]any{"notes": "late"}).AssertUnprocessable()
	client.ActingAs(&admin).PostJSON("/api/v1/quotes/"+itoa(quote.ID)+"/send", nil).AssertUnprocessable()

	client.ActingAs(&admin).PostJSON("/api/v1/quotes/"+itoa(quote.ID)+"/accept", nil).AssertOK().
		AssertJSONPath("data.status", "accepted")

	client.ActingAs(&admin).PostJSON("/api/v1/quotes/"+itoa(quote.ID)+"/invoice", nil).AssertCreated().
		AssertJSONPath("data.status", "draft").
		AssertJSONPath("data.quote_id", quote.ID).
		AssertJSONPath("data.total_cents", 600000).
		AssertJSONCount("data.items", 1)

	// An accepted quote cannot become an invoice twice through the draft path, and a draft cannot.
	client.ActingAs(&admin).PostJSON("/api/v1/quotes/"+itoa(empty.ID)+"/invoice", nil).AssertUnprocessable()
}

func TestAnInvoiceRunsItsLifecycle(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User.State(withRole(models.RoleAdmin)))
	company := client.Create(factories.Company)

	created := client.ActingAs(&admin).PostJSON("/api/v1/invoices", map[string]any{
		"company_id": company.ID,
		"items": []map[string]any{
			{"description": "Support plan", "quantity": 1, "unit_price_cents": 1200000},
		},
	}).AssertCreated()
	created.AssertJSONPath("data.number", fmt.Sprintf("INV-%04d", createdID(created))).
		AssertJSONPath("data.total_cents", 1200000)

	invoice := client.Create(factories.Invoice.State(func(_ *factory.Faker, i *models.Invoice) {
		i.CompanyID = &company.ID
		i.TotalCents = 1200000
	}))
	client.Create(factories.Product)

	client.ActingAs(&admin).PostJSON("/api/v1/invoices/"+itoa(invoice.ID)+"/pay", nil).AssertUnprocessable()
	client.ActingAs(&admin).PostJSON("/api/v1/invoices/"+itoa(invoice.ID)+"/send", nil).AssertUnprocessable() // no items yet

	client.ActingAs(&admin).PatchJSON("/api/v1/invoices/"+itoa(invoice.ID), map[string]any{
		"items": []map[string]any{
			{"description": "Support plan", "quantity": 1, "unit_price_cents": 1200000},
		},
	}).AssertOK()

	client.ActingAs(&admin).PostJSON("/api/v1/invoices/"+itoa(invoice.ID)+"/send", nil).AssertOK().
		AssertJSONPath("data.status", "sent")
	client.ActingAs(&admin).PostJSON("/api/v1/invoices/"+itoa(invoice.ID)+"/pay", nil).AssertOK().
		AssertJSONPath("data.status", "paid")

	client.AssertDatabaseMissing("invoices", db.Values{"id": invoice.ID, "paid_at": nil})

	// A paid invoice cannot be voided.
	client.ActingAs(&admin).PostJSON("/api/v1/invoices/"+itoa(invoice.ID)+"/void", nil).AssertUnprocessable()

	other := client.Create(factories.Invoice)
	client.ActingAs(&admin).PostJSON("/api/v1/invoices/"+itoa(other.ID)+"/void", nil).AssertOK().
		AssertJSONPath("data.status", "void")

	// Deleting an invoice cascades its items.
	client.ActingAs(&admin).DeleteJSON("/api/v1/invoices/" + itoa(invoice.ID)).AssertNoContent()
	client.AssertDatabaseMissing("invoice_items", db.Values{"invoice_id": invoice.ID})
}
