package feature_test

import (
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/factory"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestAnActivityCanBeLoggedAgainstAContact(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	contact := client.Create(factories.Contact)

	client.ActingAs(&user).PostJSON("/api/v1/activities", map[string]any{
		"kind": "call", "subject": "Intro call", "contact_id": contact.ID, "due_at": "2026-12-10T09:00:00Z",
	}).AssertCreated().AssertJSONPath("data.kind", "call")

	client.AssertDatabaseHas("activities", db.Values{"subject": "Intro call", "contact_id": contact.ID})
}

func TestAnActivityNeedsAKindASubjectAndATarget(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).PostJSON("/api/v1/activities", map[string]any{"kind": "telepathy"}).
		AssertUnprocessable().AssertInvalid("kind", "subject")

	client.ActingAs(&user).PostJSON("/api/v1/activities", map[string]any{"kind": "note", "subject": "Floating"}).
		AssertUnprocessable().AssertInvalid("deal_id")
}

func TestActivitiesAreFiltered(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	contact := client.Create(factories.Contact)
	client.Create(factories.Activity.State(func(_ *factory.Faker, a *models.Activity) { a.ContactID = &contact.ID }))
	client.Create(factories.Activity.State(func(_ *factory.Faker, a *models.Activity) { a.Kind = "call" }))

	client.ActingAs(&user).GetJSON("/api/v1/activities").AssertOK().AssertJSONCount("data", 2)
	client.ActingAs(&user).GetJSON("/api/v1/activities?contact_id="+itoa(contact.ID)).AssertOK().AssertJSONCount("data", 1)
	client.ActingAs(&user).GetJSON("/api/v1/activities?kind=call").AssertOK().AssertJSONCount("data", 1)
}

func TestAnActivityCanBeCompletedAndReopened(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	activity := client.Create(factories.Activity)
	path := "/api/v1/activities/" + itoa(activity.ID) + "/completion"

	client.ActingAs(&user).PostJSON(path, nil).AssertOK().
		AssertJSONPathWhere("data.completed_at", func(v string) bool { return v != "" })
	client.ActingAs(&user).GetJSON("/api/v1/activities?open=true").AssertOK().AssertJSONCount("data", 0)

	client.ActingAs(&user).DeleteJSON(path).AssertOK().AssertJSONPath("data.completed_at", nil)
	client.ActingAs(&user).GetJSON("/api/v1/activities?open=true").AssertOK().AssertJSONCount("data", 1)
}

func TestAnActivityCanBeUpdatedAndDeleted(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User.State(withRole(models.RoleAdmin)))
	activity := client.Create(factories.Activity)

	client.ActingAs(&user).PatchJSON("/api/v1/activities/"+itoa(activity.ID), map[string]any{"subject": "Renamed"}).
		AssertOK().AssertJSONPath("data.subject", "Renamed")

	client.ActingAs(&user).DeleteJSON("/api/v1/activities/" + itoa(activity.ID)).AssertNoContent()
	client.AssertDatabaseMissing("activities", db.Values{"id": activity.ID})
}
