package feature_test

import (
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/factory"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestContactsAreFilteredByStatusAndSearch(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	client.Create(factories.Contact.State(func(_ *factory.Faker, c *models.Contact) {
		c.FirstName, c.LastName, c.Status = "Sara", "Hassan", "customer"
	}))
	client.Create(factories.Contact.State(func(_ *factory.Faker, c *models.Contact) {
		c.FirstName, c.LastName = "Omar", "Farouk"
	}))

	client.ActingAs(&user).GetJSON("/api/v1/contacts").AssertOK().AssertJSONCount("data", 2)
	client.ActingAs(&user).GetJSON("/api/v1/contacts?status=customer").AssertOK().AssertJSONCount("data", 1)
	client.ActingAs(&user).GetJSON("/api/v1/contacts?q=farouk").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.first_name", "Omar")
}

func TestContactsCanBeFilteredByCompany(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	company := client.Create(factories.Company)
	client.Create(factories.Contact.State(func(_ *factory.Faker, c *models.Contact) { c.CompanyID = &company.ID }))
	client.Create(factories.Contact)

	client.ActingAs(&user).GetJSON("/api/v1/contacts?company_id="+itoa(company.ID)).AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.company.name", company.Name)
}

func TestAContactCanBeCreatedWithADefaultStatus(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	company := client.Create(factories.Company)

	client.ActingAs(&user).PostJSON("/api/v1/contacts", map[string]any{
		"first_name": "Sara", "last_name": "Hassan", "email": "sara@example.com", "company_id": company.ID,
	}).AssertCreated().AssertJSONPath("data.status", "lead")

	client.AssertDatabaseHas("contacts", db.Values{"email": "sara@example.com", "company_id": company.ID})
}

func TestAContactNeedsAValidUniqueEmailAndKnownCompany(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	existing := client.Create(factories.Contact)

	client.ActingAs(&user).PostJSON("/api/v1/contacts", map[string]any{
		"first_name": "A", "last_name": "B", "email": "nope",
	}).AssertUnprocessable().AssertInvalid("email")

	client.ActingAs(&user).PostJSON("/api/v1/contacts", map[string]any{
		"first_name": "A", "last_name": "B", "email": existing.Email,
	}).AssertUnprocessable().AssertInvalid("email")

	client.ActingAs(&user).PostJSON("/api/v1/contacts", map[string]any{
		"first_name": "A", "last_name": "B", "email": "ok@example.com", "company_id": 999999, "status": "vip",
	}).AssertUnprocessable().AssertInvalid("company_id", "status")
}

func TestAContactCanBeUpdatedAndKeepsItsOwnEmail(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	contact := client.Create(factories.Contact)
	other := client.Create(factories.Contact)

	client.ActingAs(&user).PatchJSON("/api/v1/contacts/"+itoa(contact.ID), map[string]any{
		"email": contact.Email, "status": "customer", "job_title": "CTO",
	}).AssertOK().AssertJSONPath("data.status", "customer").AssertJSONPath("data.job_title", "CTO")

	client.ActingAs(&user).PatchJSON("/api/v1/contacts/"+itoa(contact.ID), map[string]any{"email": other.Email}).
		AssertUnprocessable().AssertInvalid("email")
}

func TestDeletingACompanyKeepsItsContacts(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User.State(withRole(models.RoleAdmin)))
	company := client.Create(factories.Company)
	contact := client.Create(factories.Contact.State(func(_ *factory.Faker, c *models.Contact) { c.CompanyID = &company.ID }))

	client.ActingAs(&user).DeleteJSON("/api/v1/companies/" + itoa(company.ID)).AssertNoContent()

	client.ActingAs(&user).GetJSON("/api/v1/contacts/"+itoa(contact.ID)).AssertOK().AssertJSONPath("data.company_id", nil)
}

func TestAContactCanBeDeleted(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User.State(withRole(models.RoleAdmin)))
	contact := client.Create(factories.Contact)

	client.ActingAs(&user).DeleteJSON("/api/v1/contacts/" + itoa(contact.ID)).AssertNoContent()

	client.AssertDatabaseMissing("contacts", db.Values{"id": contact.ID})
}
