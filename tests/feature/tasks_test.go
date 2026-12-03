package feature_test

import (
	"testing"
	"time"

	"go.laravel.com/factory"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestUsersAreListedForAssignmentPickers(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User.State(withRole(models.RoleViewer)))
	client.Create(factories.User.State(func(_ *factory.Faker, u *models.User) {
		u.Name, u.Email, u.Role = "Layla Nasser", "layla@example.com", models.RoleMember
	}))

	client.ActingAs(&user).GetJSON("/api/v1/users").AssertOK().
		AssertJSONCount("data", 2).
		AssertJSONPath("data.1.name", "Layla Nasser").
		AssertJSONPath("data.1.role", "member")
}

func TestCompaniesAndContactsHaveOwners(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User.State(withRole(models.RoleAdmin)))
	member := client.Create(factories.User.State(withRole(models.RoleMember)))

	client.ActingAs(&admin).PostJSON("/api/v1/companies", map[string]any{
		"name": "Nile Logistics", "owner_id": member.ID,
	}).AssertCreated().
		AssertJSONPath("data.owner_id", member.ID)

	company := client.Create(factories.Company.State(func(_ *factory.Faker, c *models.Company) { c.OwnerID = &admin.ID }))
	client.ActingAs(&admin).GetJSON("/api/v1/companies?owner_id="+itoa(admin.ID)).AssertOK().
		AssertJSONCount("data", 1).
		AssertJSONPath("data.0.id", company.ID)
	client.ActingAs(&admin).GetJSON("/api/v1/companies/"+itoa(company.ID)).AssertOK().
		AssertJSONPath("data.owner.id", admin.ID)

	contact := client.ActingAs(&admin).PostJSON("/api/v1/contacts", map[string]any{
		"first_name": "Sara", "last_name": "Hassan", "email": "sara@example.com", "owner_id": member.ID,
	}).AssertCreated().
		AssertJSONPath("data.owner_id", member.ID)

	client.ActingAs(&admin).PostJSON("/api/v1/companies", map[string]any{
		"name": "Ghost", "owner_id": 999999,
	}).AssertUnprocessable()
	client.ActingAs(&admin).PatchJSON("/api/v1/contacts/"+itoa(createdID(contact)), map[string]any{
		"owner_id": 999999,
	}).AssertUnprocessable()
}

func TestActivitiesCanBeAssigned(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User.State(withRole(models.RoleAdmin)))
	member := client.Create(factories.User.State(withRole(models.RoleMember)))
	contact := client.Create(factories.Contact)

	client.ActingAs(&admin).PostJSON("/api/v1/activities", map[string]any{
		"kind": "task", "subject": "Send the quote", "contact_id": contact.ID, "assigned_to_id": member.ID,
	}).AssertCreated().
		AssertJSONPath("data.assigned_to_id", member.ID)

	activity := client.Create(factories.Activity.State(func(_ *factory.Faker, a *models.Activity) { a.AssignedToID = &admin.ID }))
	client.ActingAs(&admin).GetJSON("/api/v1/activities?assigned_to_id="+itoa(admin.ID)).AssertOK().
		AssertJSONCount("data", 1).
		AssertJSONPath("data.0.id", activity.ID)
	client.ActingAs(&admin).GetJSON("/api/v1/activities/"+itoa(activity.ID)).AssertOK().
		AssertJSONPath("data.assigned_to.id", admin.ID)

	client.ActingAs(&admin).PatchJSON("/api/v1/activities/"+itoa(activity.ID), map[string]any{
		"assigned_to_id": member.ID,
	}).AssertOK().
		AssertJSONPath("data.assigned_to_id", member.ID)

	client.ActingAs(&admin).PostJSON("/api/v1/activities", map[string]any{
		"kind": "task", "subject": "Ghost assignee", "contact_id": contact.ID, "assigned_to_id": 999999,
	}).AssertUnprocessable()
}

func taskAt(at time.Time, assigned *models.User) func(*factory.Faker, *models.Activity) {
	return func(_ *factory.Faker, a *models.Activity) {
		a.Kind, a.DueAt = "task", &at
		if assigned != nil {
			a.AssignedToID = &assigned.ID
		}
	}
}

func TestTheTasksFeedIsOrderedAndFlagsOverdue(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User.State(withRole(models.RoleAdmin)))

	overdueAt := time.Now().Add(-24 * time.Hour)
	soonAt := time.Now().Add(24 * time.Hour)
	client.Create(factories.Activity.State(taskAt(soonAt, nil)))
	client.Create(factories.Activity.State(taskAt(overdueAt, nil)))
	client.Create(factories.Activity) // a note, not a task

	client.ActingAs(&admin).GetJSON("/api/v1/tasks").AssertOK().
		AssertJSONCount("data", 2).
		AssertJSONPath("data.0.overdue", true).
		AssertJSONPath("data.1.overdue", false)
}

func TestTheTasksFeedFiltersByAssigneeAndDue(t *testing.T) {
	client := tests.New(t)
	// Freeze the clock at noon: the server buckets "today" by its own
	// calendar day, so a plain time.Now().Add(2h) rolls into tomorrow
	// late in the evening and the due=today assertion fails after 10 PM.
	now := time.Now()
	client.TravelTo(time.Date(now.Year(), now.Month(), now.Day(), 12, 0, 0, 0, now.Location()))

	admin := client.Create(factories.User.State(withRole(models.RoleAdmin)))
	member := client.Create(factories.User.State(withRole(models.RoleMember)))

	overdueAt := client.Now().Add(-24 * time.Hour)
	todayAt := client.Now().Add(2 * time.Hour)
	monthAt := client.Now().Add(30 * 24 * time.Hour)
	client.Create(factories.Activity.State(taskAt(overdueAt, &admin)))
	client.Create(factories.Activity.State(taskAt(todayAt, &member)))
	client.Create(factories.Activity.State(taskAt(monthAt, &member)))

	client.ActingAs(&admin).GetJSON("/api/v1/tasks?assigned_to=me").AssertOK().AssertJSONCount("data", 1)
	client.ActingAs(&admin).GetJSON("/api/v1/tasks?assigned_to="+itoa(member.ID)).AssertOK().AssertJSONCount("data", 2)
	client.ActingAs(&admin).GetJSON("/api/v1/tasks?due=overdue").AssertOK().AssertJSONCount("data", 1)
	client.ActingAs(&admin).GetJSON("/api/v1/tasks?due=today").AssertOK().AssertJSONCount("data", 1)
	client.ActingAs(&admin).GetJSON("/api/v1/tasks?due=week").AssertOK().AssertJSONCount("data", 2)
	client.ActingAs(&admin).GetJSON("/api/v1/tasks?due=whenever").AssertUnprocessable()
	client.ActingAs(&admin).GetJSON("/api/v1/tasks?assigned_to=nobody").AssertUnprocessable()
}

func TestTheTasksFeedHidesDoneTasksUnlessAsked(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User.State(withRole(models.RoleAdmin)))

	dueAt := time.Now().Add(24 * time.Hour)
	doneAt := time.Now()
	client.Create(factories.Activity.State(taskAt(dueAt, nil)))
	client.Create(factories.Activity.State(func(f *factory.Faker, a *models.Activity) {
		taskAt(dueAt, nil)(f, a)
		a.CompletedAt = &doneAt
	}))

	client.ActingAs(&admin).GetJSON("/api/v1/tasks").AssertOK().AssertJSONCount("data", 1)
	client.ActingAs(&admin).GetJSON("/api/v1/tasks?done=true").AssertOK().AssertJSONCount("data", 2)
}
