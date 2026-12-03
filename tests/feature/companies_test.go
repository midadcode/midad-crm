package feature_test

import (
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/factory"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestCompaniesRequireAnAPIToken(t *testing.T) {
	client := tests.New(t)

	client.GetJSON("/api/v1/companies").AssertUnauthorized()
	client.WithToken("not-a-real-token").GetJSON("/api/v1/companies").AssertUnauthorized()
}

func TestCompaniesAreListedAndSearched(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	client.Create(factories.Company.State(func(_ *factory.Faker, c *models.Company) { c.Name = "Acme Trading" }))
	client.Create(factories.Company.State(func(_ *factory.Faker, c *models.Company) { c.Name = "Nile Logistics" }))

	client.ActingAs(&user).GetJSON("/api/v1/companies").AssertOK().AssertJSONCount("data", 2)
	client.ActingAs(&user).GetJSON("/api/v1/companies?q=nile").AssertOK().
		AssertJSONCount("data", 1).
		AssertJSONPath("data.0.name", "Nile Logistics")
}

func TestACompanyCanBeCreated(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).PostJSON("/api/v1/companies", map[string]any{"name": "Midad", "city": "Cairo"}).
		AssertCreated().
		AssertJSONPath("data.name", "Midad")

	client.AssertDatabaseHas("companies", db.Values{"name": "Midad", "city": "Cairo"})
}

func TestACompanyNeedsAName(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).PostJSON("/api/v1/companies", map[string]any{"city": "Cairo"}).
		AssertUnprocessable().
		AssertInvalid("name")
}

func TestACompanyCanBeUpdatedPartially(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	company := client.Create(factories.Company)

	client.ActingAs(&user).PatchJSON("/api/v1/companies/"+itoa(company.ID), map[string]any{"industry": "Retail"}).
		AssertOK().
		AssertJSONPath("data.industry", "Retail").
		AssertJSONPath("data.name", company.Name)
}

func TestACompanyCanBeDeleted(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User.State(withRole(models.RoleAdmin)))
	company := client.Create(factories.Company)

	client.ActingAs(&user).DeleteJSON("/api/v1/companies/" + itoa(company.ID)).AssertNoContent()

	client.AssertDatabaseMissing("companies", db.Values{"id": company.ID})
}

func TestAMissingCompanyIsNotFound(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).GetJSON("/api/v1/companies/999999").AssertNotFound()
}
