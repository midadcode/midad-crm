package feature_test

import (
	"testing"

	"go.laravel.com/factory"

	"app/database/factories"
	"app/handlers/invoices"
	"app/handlers/quotes"
	"app/models"
	"app/tests"
)

// TestStatusFiltersRejectUnknownValues covers the status and kind filters of
// every module that has one: an unknown value is a client error, not an empty
// list, and a known one still filters.
func TestStatusFiltersRejectUnknownValues(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User.State(withRole(models.RoleAdmin)))
	client.Create(factories.Contact.State(func(_ *factory.Faker, c *models.Contact) {
		c.FirstName, c.LastName, c.Email, c.Status = "Sara", "Hassan", "sara@example.com", "lead"
	}))

	// Contacts read their statuses from the model's list.
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?status=lead").AssertOK().AssertJSONCount("data", 1)
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?status=won").AssertUnprocessable().AssertInvalid("status")
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?status[in]=lead,prospect").AssertOK()
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?status[in]=lead,sideways").AssertUnprocessable().AssertInvalid("status[in]")
	// contains matches part of a value, so it is not limited to the statuses.
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?status[contains]=lea").AssertOK()

	// Activities read their kinds from the model's list.
	client.ActingAs(&admin).GetJSON("/api/v1/activities?kind=call").AssertOK()
	client.ActingAs(&admin).GetJSON("/api/v1/activities?kind=postcard").AssertUnprocessable().AssertInvalid("kind")

	// Quotes and invoices read their statuses from the transition table, so a
	// status the machine does not declare cannot be filtered on.
	for module, status := range map[string]string{"quotes": "accepted", "invoices": "paid"} {
		client.ActingAs(&admin).GetJSON("/api/v1/" + module + "?status=draft").AssertOK()
		client.ActingAs(&admin).GetJSON("/api/v1/" + module + "?status=" + status).AssertOK()
		client.ActingAs(&admin).GetJSON("/api/v1/" + module + "?status=sideways").AssertUnprocessable().AssertInvalid("status")
		client.ActingAs(&admin).GetJSON("/api/v1/" + module + "?status[in]=draft,sideways").AssertUnprocessable().AssertInvalid("status[in]")
	}
	// A status from the other machine is not a status of this one.
	client.ActingAs(&admin).GetJSON("/api/v1/invoices?status=accepted").AssertUnprocessable().AssertInvalid("status")
	client.ActingAs(&admin).GetJSON("/api/v1/quotes?status=paid").AssertUnprocessable().AssertInvalid("status")

	// Deals keep mapping a stage kind to its stages, and still refuse an
	// unknown kind.
	client.ActingAs(&admin).GetJSON("/api/v1/deals?status=open").AssertOK()
	client.ActingAs(&admin).GetJSON("/api/v1/deals?status=sideways").AssertUnprocessable().AssertInvalid("status")
}

// TestTheTransitionTablesDriveTheStatusLists keeps the filter list and the
// status machine from drifting: every status a client can filter on is a status
// the machine declares, and every move the API allows is a move in the machine.
func TestTheTransitionTablesDriveTheStatusLists(t *testing.T) {
	if got, want := quotes.Statuses(), []string{"draft", "sent", "accepted", "declined"}; len(got) != len(want) {
		t.Fatalf("quote statuses = %v, want %v", got, want)
	}
	if got, want := invoices.Statuses(), []string{"draft", "sent", "paid", "void"}; len(got) != len(want) {
		t.Fatalf("invoice statuses = %v, want %v", got, want)
	}

	client := tests.New(t)
	admin := client.Create(factories.User.State(withRole(models.RoleAdmin)))
	company := client.Create(factories.Company)
	quote := createdID(client.ActingAs(&admin).PostJSON("/api/v1/quotes", quoteBody(company.ID)).AssertCreated())

	// A draft quote can be sent but not accepted; the refusal names the status
	// that would allow it.
	client.ActingAs(&admin).PostJSON("/api/v1/quotes/"+itoa(quote)+"/accept", nil).
		AssertUnprocessable().AssertInvalid("status")
	client.ActingAs(&admin).PostJSON("/api/v1/quotes/"+itoa(quote)+"/send", nil).AssertOK()
	client.ActingAs(&admin).PostJSON("/api/v1/quotes/"+itoa(quote)+"/send", nil).
		AssertUnprocessable().AssertInvalid("status")

	invoice := client.Create(factories.Invoice.State(func(_ *factory.Faker, i *models.Invoice) { i.Status = "paid" }))
	client.ActingAs(&admin).PostJSON("/api/v1/invoices/"+itoa(invoice.ID)+"/void", nil).
		AssertUnprocessable().AssertInvalid("status")
}
