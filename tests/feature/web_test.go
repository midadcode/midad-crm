package feature_test

import (
	"net/url"
	"testing"

	"go.laravel.com/factory"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestGuestsAreSentToTheLoginPage(t *testing.T) {
	client := tests.New(t)

	for _, path := range []string{"/", "/pipeline", "/deals", "/deals/1", "/contacts", "/companies", "/activities"} {
		client.Get(path).AssertRedirect("/login")
	}
	client.Get("/login").AssertInertia("Login")
}

func TestASessionCanSignIn(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.Post("/login", url.Values{"email": {user.Email}, "password": {"password"}}).
		AssertRedirect("/").AssertAuthenticatedAs(&user)
}

func TestSigningInWithTheWrongPasswordFails(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.Post("/login", url.Values{"email": {user.Email}, "password": {"nope-nope"}}).AssertGuest()
}

func TestSignedInUsersSeeThePages(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).Get("/").AssertInertia("Dashboard")
	client.ActingAs(&user).Get("/pipeline").AssertInertia("Pipeline")
	client.ActingAs(&user).Get("/deals").AssertInertia("Deals/Index")
	stage := client.Create(factories.PipelineStage)
	deal := client.Create(factories.Deal.State(func(_ *factory.Faker, d *models.Deal) { d.PipelineStageID = stage.ID }))
	client.ActingAs(&user).Get("/deals/"+itoa(deal.ID)).AssertInertia("Deals/Show").AssertProp("id", deal.ID)
	client.ActingAs(&user).Get("/deals/9999").AssertNotFound()
	client.ActingAs(&user).Get("/contacts").AssertInertia("Contacts/Index")
	client.ActingAs(&user).Get("/companies").AssertInertia("Companies/Index")
	client.ActingAs(&user).Get("/activities").AssertInertia("Activities/Index")
}

func TestTheSessionCanCallTheJsonApi(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.GetJSON("/app-api/summary").AssertUnauthorized()
	client.ActingAs(&user).GetJSON("/app-api/summary").AssertOK()
	client.ActingAs(&user).GetJSON("/app-api/pipeline").AssertOK()
}

func TestSigningOutEndsTheSession(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).Post("/logout", nil).AssertRedirect("/login")
}

func TestTheTasksPageAndFeedAreAvailableToTheSession(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.Get("/tasks").AssertRedirect("/login")
	client.ActingAs(&user).Get("/tasks").AssertInertia("Tasks")
	client.ActingAs(&user).GetJSON("/app-api/tasks?assigned_to=me").AssertOK()
	client.ActingAs(&user).GetJSON("/app-api/users").AssertOK()
}

func TestViewersCannotChangeRecordsThroughTheSession(t *testing.T) {
	client := tests.New(t)
	viewer := client.Create(factories.User.State(func(_ *factory.Faker, u *models.User) { u.Role = models.RoleViewer }))

	client.ActingAs(&viewer).GetJSON("/app-api/companies").AssertOK()
	client.ActingAs(&viewer).PostJSON("/app-api/companies", map[string]any{"name": "Nope"}).AssertForbidden()
}

func TestCsvExportIsAvailableToTheSessionAndImportIsGated(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	viewer := client.Create(factories.User.State(func(_ *factory.Faker, u *models.User) { u.Role = models.RoleViewer }))

	client.GetJSON("/app-api/contacts/export").AssertUnauthorized()
	client.ActingAs(&user).Get("/app-api/contacts/export").AssertOK()
	client.ActingAs(&viewer).Get("/app-api/companies/export").AssertOK()
	client.ActingAs(&viewer).PostJSON("/app-api/companies/import", nil).AssertForbidden()
}

func TestAQuoteGoesFromDraftToInvoiceThroughTheSession(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	viewer := client.Create(factories.User.State(func(_ *factory.Faker, u *models.User) { u.Role = models.RoleViewer }))
	company := client.Create(factories.Company)

	client.Get("/quotes").AssertRedirect("/login")
	client.ActingAs(&user).Get("/quotes").AssertInertia("Quotes/Index")
	client.ActingAs(&user).Get("/invoices").AssertInertia("Invoices/Index")
	client.ActingAs(&user).Get("/products").AssertInertia("Products/Index")

	created := client.ActingAs(&user).PostJSON("/app-api/quotes", map[string]any{
		"company_id": company.ID,
		"items":      []map[string]any{{"description": "Setup", "quantity": 2, "unit_price_cents": 5000}},
	}).AssertCreated().AssertJSONPath("data.total_cents", float64(10000))
	quoteID := createdID(created)

	client.ActingAs(&viewer).GetJSON("/app-api/quotes").AssertOK()
	client.ActingAs(&viewer).PostJSON("/app-api/quotes/"+itoa(quoteID)+"/send", nil).AssertForbidden()

	client.ActingAs(&user).Get("/quotes/"+itoa(quoteID)).AssertInertia("Quotes/Show").AssertProp("id", float64(quoteID))
	client.ActingAs(&user).PostJSON("/app-api/quotes/"+itoa(quoteID)+"/send", nil).AssertOK()
	client.ActingAs(&user).PostJSON("/app-api/quotes/"+itoa(quoteID)+"/accept", nil).AssertOK()
	invoice := client.ActingAs(&user).PostJSON("/app-api/quotes/"+itoa(quoteID)+"/invoice", nil).AssertCreated()
	client.ActingAs(&user).Get("/invoices/" + itoa(createdID(invoice))).AssertInertia("Invoices/Show")
}
