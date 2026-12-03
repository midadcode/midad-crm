package feature_test

import (
	"strings"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/factory"
	"go.laravel.com/webtest"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func csvUpload(body string) webtest.File {
	return webtest.File{Field: "file", Name: "import.csv", Content: []byte(body)}
}

func TestContactsAreExportedAsCSV(t *testing.T) {
	client := tests.New(t)
	viewer := client.Create(factories.User.State(withRole(models.RoleViewer)))
	client.Create(factories.Contact.State(func(_ *factory.Faker, c *models.Contact) {
		c.FirstName, c.LastName, c.Email = "Sara", "Hassan", "sara@example.com"
	}))

	client.ActingAs(&viewer).GetJSON("/api/v1/contacts/export").AssertOK().
		AssertDownload("contacts.csv").
		AssertSee("first_name,last_name,email").
		AssertSee("sara@example.com")
}

func TestCompaniesAreExportedAsCSV(t *testing.T) {
	client := tests.New(t)
	viewer := client.Create(factories.User.State(withRole(models.RoleViewer)))
	client.Create(factories.Company.State(func(_ *factory.Faker, c *models.Company) { c.Name = "Nile Logistics" }))

	client.ActingAs(&viewer).GetJSON("/api/v1/companies/export").AssertOK().
		AssertDownload("companies.csv").
		AssertSee("name,domain,industry").
		AssertSee("Nile Logistics")
}

func TestContactsAreImportedFromCSV(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User.State(withRole(models.RoleAdmin)))
	company := client.Create(factories.Company.State(func(_ *factory.Faker, c *models.Company) { c.Name = "Nile Logistics" }))

	body := "first_name,last_name,email,status,company_name,owner_email\n" +
		"Sara,Hassan,sara@example.com,customer,Nile Logistics," + admin.Email + "\n" +
		"Omar,Farouk,omar@example.com,lead,Ghost Co,\n" +
		"NoEmail,Person,,lead,,\n"
	client.ActingAs(&admin).Upload("/api/v1/contacts/import", nil, csvUpload(body)).AssertOK().
		AssertJSONPath("data.created", 1).
		AssertJSONPath("data.updated", 0).
		AssertJSONPath("data.skipped", 2).
		AssertJSONPath("data.errors.0.row", 3)

	client.AssertDatabaseHas("contacts", db.Values{"email": "sara@example.com", "status": "customer", "company_id": company.ID, "owner_id": admin.ID})

	again := "first_name,last_name,email,status\nSara,Hassan,sara@example.com,prospect\n"
	client.ActingAs(&admin).Upload("/api/v1/contacts/import", nil, csvUpload(again)).AssertOK().
		AssertJSONPath("data.created", 0).
		AssertJSONPath("data.updated", 1)

	client.AssertDatabaseHas("contacts", db.Values{"email": "sara@example.com", "status": "prospect"})
}

func TestCompaniesAreImportedFromCSV(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User.State(withRole(models.RoleAdmin)))

	body := "name,industry,employees,city,owner_email\n" +
		"Delta Foods,Food & Beverage,45,Mansoura," + admin.Email + "\n" +
		",No Name,10,Cairo,\n" +
		"Bad Count,Services,lots,Cairo,\n"
	client.ActingAs(&admin).Upload("/api/v1/companies/import", nil, csvUpload(body)).AssertOK().
		AssertJSONPath("data.created", 1).
		AssertJSONPath("data.skipped", 2)

	client.AssertDatabaseHas("companies", db.Values{"name": "Delta Foods", "employees": 45, "owner_id": admin.ID})

	again := "name,city\nDelta Foods,Alexandria\n"
	client.ActingAs(&admin).Upload("/api/v1/companies/import", nil, csvUpload(again)).AssertOK().
		AssertJSONPath("data.created", 0).
		AssertJSONPath("data.updated", 1)

	client.AssertDatabaseHas("companies", db.Values{"name": "Delta Foods", "city": "Alexandria"})
}

func TestExportsEscapeSpreadsheetFormulas(t *testing.T) {
	client := tests.New(t)
	viewer := client.Create(factories.User.State(withRole(models.RoleViewer)))
	company := client.Create(factories.Company.State(func(_ *factory.Faker, c *models.Company) { c.Name = "=SUM(1,2)" }))
	client.Create(factories.Contact.State(func(_ *factory.Faker, c *models.Contact) {
		c.FirstName, c.LastName, c.Email = "=HYPERLINK(\"http://evil.example\",\"x\")", "+10", "sara@example.com"
		c.CompanyID = &company.ID
	}))

	client.ActingAs(&viewer).GetJSON("/api/v1/contacts/export").AssertOK().
		AssertSee("'=HYPERLINK").
		AssertSee("'+10").
		AssertSee("'=SUM(1,2)")

	client.ActingAs(&viewer).GetJSON("/api/v1/companies/export").AssertOK().
		AssertSee("'=SUM(1,2)")
}

func TestImportRejectsNonCSVFiles(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User.State(withRole(models.RoleAdmin)))

	txt := webtest.File{Field: "file", Name: "import.txt", Content: []byte("first_name,last_name,email\nSara,Hassan,sara@example.com\n")}
	client.ActingAs(&admin).Upload("/api/v1/contacts/import", nil, txt).AssertUnprocessable()
}

func TestImportRejectsOversizedFiles(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User.State(withRole(models.RoleAdmin)))

	big := webtest.File{Field: "file", Name: "import.csv", Content: make([]byte, 5<<20+1)}
	client.ActingAs(&admin).Upload("/api/v1/contacts/import", nil, big).AssertUnprocessable()
}

func TestImportCapsTheRowCount(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User.State(withRole(models.RoleAdmin)))

	// Rows without a name are rejected before any database write, so this
	// exercises the cap without 10,000 slow inserts (a full valid import
	// would outgrow the framework's 30s request budget).
	var body strings.Builder
	body.WriteString("name,city\n")
	for i := 1; i <= 10005; i++ {
		body.WriteString(",Cairo\n")
	}

	client.ActingAs(&admin).Upload("/api/v1/companies/import", nil, csvUpload(body.String())).AssertOK().
		AssertJSONPath("data.created", 0).
		AssertJSONPath("data.skipped", 10001)
}

func TestImportValidationAndPermissions(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User.State(withRole(models.RoleAdmin)))
	viewer := client.Create(factories.User.State(withRole(models.RoleViewer)))

	client.ActingAs(&admin).Upload("/api/v1/contacts/import", nil).AssertUnprocessable()
	client.ActingAs(&admin).Upload("/api/v1/contacts/import", nil, csvUpload("")).AssertUnprocessable()

	client.ActingAs(&viewer).Upload("/api/v1/contacts/import", nil, csvUpload("name\nX\n")).AssertForbidden()
	client.ActingAs(&viewer).Upload("/api/v1/companies/import", nil, csvUpload("name\nX\n")).AssertForbidden()
}
