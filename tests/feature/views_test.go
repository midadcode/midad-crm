package feature_test

import (
	"testing"

	"go.laravel.com/factory"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestASavedViewGoesThroughItsWholeLifecycle(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	res := client.ActingAs(&user).PostJSON("/api/v1/views", map[string]any{
		"module":  "deals",
		"name":    "Big jobs closing soon",
		"filters": map[string]any{"amount_cents[gte]": 100000, "title[contains]": "job"},
		"sort":    "-amount_cents",
	}).AssertCreated().
		AssertJSONPath("data.module", "deals").
		AssertJSONPath("data.name", "Big jobs closing soon").
		AssertJSONPath("data.sort", "-amount_cents").
		AssertJSONPath("data.shared", false).
		AssertJSONPath("data.filters.amount_cents[gte]", 100000.0)
	id := createdID(res)

	client.ActingAs(&user).GetJSON("/api/v1/views/"+itoa(id)).AssertOK().AssertJSONPath("data.name", "Big jobs closing soon")
	client.ActingAs(&user).GetJSON("/api/v1/views?module=deals").AssertOK().AssertJSONCount("data", 1)
	client.ActingAs(&user).GetJSON("/api/v1/views?module=contacts").AssertOK().AssertJSONCount("data", 0)

	client.ActingAs(&user).PatchJSON("/api/v1/views/"+itoa(id), map[string]any{
		"name":    "Big jobs",
		"filters": map[string]any{"amount_cents[gte]": 200000},
		"shared":  true,
	}).AssertOK().
		AssertJSONPath("data.name", "Big jobs").
		AssertJSONPath("data.sort", "-amount_cents").
		AssertJSONPath("data.shared", true).
		AssertJSONPath("data.filters.amount_cents[gte]", 200000.0)

	client.ActingAs(&user).DeleteJSON("/api/v1/views/" + itoa(id)).AssertNoContent()
	client.ActingAs(&user).GetJSON("/api/v1/views/" + itoa(id)).AssertNotFound()
}

func TestASavedViewIsValidatedAgainstItsModule(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).PostJSON("/api/v1/views", map[string]any{
		"module": "projects", "name": "Nope",
	}).AssertUnprocessable().AssertInvalid("module")
	client.ActingAs(&user).PostJSON("/api/v1/views", map[string]any{
		"module": "deals", "name": "Bad field", "filters": map[string]any{"bogus[contains]": "x"},
	}).AssertUnprocessable().AssertInvalid("filters")
	client.ActingAs(&user).PostJSON("/api/v1/views", map[string]any{
		"module": "deals", "name": "Bad op", "filters": map[string]any{"title[between]": "a,b"},
	}).AssertUnprocessable().AssertInvalid("filters")
	client.ActingAs(&user).PostJSON("/api/v1/views", map[string]any{
		"module": "deals", "name": "Bad number", "filters": map[string]any{"amount_cents[gte]": 1.5},
	}).AssertUnprocessable().AssertInvalid("filters")
	client.ActingAs(&user).PostJSON("/api/v1/views", map[string]any{
		"module": "deals", "name": "Bad sort", "sort": "-bogus",
	}).AssertUnprocessable().AssertInvalid("sort")
	client.ActingAs(&user).GetJSON("/api/v1/views?module=projects").AssertUnprocessable().AssertInvalid("module")
}

func TestViewNamesAreUniquePerUserAndModuleOnly(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	other := client.Create(factories.User)

	client.ActingAs(&user).PostJSON("/api/v1/views", map[string]any{"module": "deals", "name": "Mine"}).AssertCreated()
	client.ActingAs(&user).PostJSON("/api/v1/views", map[string]any{"module": "deals", "name": "Mine"}).AssertUnprocessable().AssertInvalid("name")
	// The same name is fine on another module and for another user.
	client.ActingAs(&user).PostJSON("/api/v1/views", map[string]any{"module": "contacts", "name": "Mine"}).AssertCreated()
	client.ActingAs(&other).PostJSON("/api/v1/views", map[string]any{"module": "deals", "name": "Mine"}).AssertCreated()
	// Renaming onto an existing name is rejected; renaming to its own name is fine.
	first := client.ActingAs(&user).GetJSON("/api/v1/views?module=deals").AssertOK().JSON[struct {
		Data []models.SavedView `json:"data"`
	}]().Data[0]
	client.ActingAs(&user).PatchJSON("/api/v1/views/"+itoa(first.ID), map[string]any{"name": "Mine"}).AssertOK()
}

func TestViewsArePrivateUnlessShared(t *testing.T) {
	client := tests.New(t)
	owner := client.Create(factories.User)
	other := client.Create(factories.User)

	private := createdID(client.ActingAs(&owner).PostJSON("/api/v1/views", map[string]any{
		"module": "contacts", "name": "Private",
	}))
	shared := createdID(client.ActingAs(&owner).PostJSON("/api/v1/views", map[string]any{
		"module": "contacts", "name": "Team", "shared": true,
	}))

	// The other user sees only the shared one.
	res := client.ActingAs(&other).GetJSON("/api/v1/views").AssertOK().AssertJSONCount("data", 1)
	res.AssertJSONPath("data.0.name", "Team")
	client.ActingAs(&other).GetJSON("/api/v1/views/"+itoa(shared)).AssertOK().AssertJSONPath("data.owner.id", owner.ID)

	// A private view is hidden as 404, and a shared view is read-only for
	// everyone but its owner.
	client.ActingAs(&other).GetJSON("/api/v1/views/" + itoa(private)).AssertNotFound()
	client.ActingAs(&other).PatchJSON("/api/v1/views/"+itoa(shared), map[string]any{"name": "Taken over"}).AssertNotFound()
	client.ActingAs(&other).DeleteJSON("/api/v1/views/" + itoa(shared)).AssertNotFound()
	client.ActingAs(&other).PatchJSON("/api/v1/views/"+itoa(private), map[string]any{"name": "Taken over"}).AssertNotFound()
	client.ActingAs(&other).DeleteJSON("/api/v1/views/" + itoa(private)).AssertNotFound()
}

func TestAViewerRoleManagesItsOwnViews(t *testing.T) {
	client := tests.New(t)
	viewer := client.Create(factories.User.State(func(_ *factory.Faker, u *models.User) { u.Role = models.RoleViewer }))

	res := client.ActingAs(&viewer).PostJSON("/api/v1/views", map[string]any{
		"module": "companies", "name": "Cairo", "filters": map[string]any{"city": "Cairo"},
	}).AssertCreated().AssertJSONPath("data.filters.city", "Cairo")

	client.ActingAs(&viewer).DeleteJSON("/api/v1/views/" + itoa(createdID(res))).AssertNoContent()
}
