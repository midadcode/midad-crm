package feature_test

import (
	"testing"
	"time"

	"go.laravel.com/factory"
	"go.laravel.com/model"

	"app/actions"
	"app/database/factories"
	"app/models"
	"app/tests"
)

func withRole(role string) func(*factory.Faker, *models.User) {
	return func(_ *factory.Faker, u *models.User) { u.Role = role }
}

func TestViewersCanReadButNotChangeAnything(t *testing.T) {
	client := tests.New(t)
	viewer := client.Create(factories.User.State(withRole(models.RoleViewer)))
	company := client.Create(factories.Company)
	id := itoa(company.ID)

	client.ActingAs(&viewer).GetJSON("/api/v1/companies").AssertOK()
	client.ActingAs(&viewer).GetJSON("/api/v1/companies/" + id).AssertOK()
	client.ActingAs(&viewer).PostJSON("/api/v1/companies", map[string]any{"name": "X"}).AssertForbidden()
	client.ActingAs(&viewer).PatchJSON("/api/v1/companies/"+id, map[string]any{"name": "Y"}).AssertForbidden()
	client.ActingAs(&viewer).DeleteJSON("/api/v1/companies/" + id).AssertForbidden()
	client.ActingAs(&viewer).PostJSON("/api/v1/activities/1/completion", nil).AssertForbidden()
	client.ActingAs(&viewer).PutJSON("/api/v1/deals/1/stage", map[string]any{"pipeline_stage_id": 1}).AssertForbidden()
}

func TestMembersCanWriteButNotDelete(t *testing.T) {
	client := tests.New(t)
	member := client.Create(factories.User.State(withRole(models.RoleMember)))
	contact := client.Create(factories.Contact)

	client.ActingAs(&member).PostJSON("/api/v1/companies", map[string]any{"name": "Allowed"}).AssertCreated()
	client.ActingAs(&member).DeleteJSON("/api/v1/contacts/" + itoa(contact.ID)).AssertForbidden()
}

func TestAdminsCanDelete(t *testing.T) {
	client := tests.New(t)
	admin := client.Create(factories.User.State(withRole(models.RoleAdmin)))
	contact := client.Create(factories.Contact)

	client.ActingAs(&admin).DeleteJSON("/api/v1/contacts/" + itoa(contact.ID)).AssertNoContent()
}

func TestAnExpiredTokenIsRejected(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	token, err := actions.IssueToken(client.Context(), &user, "short", time.Hour)
	if err != nil {
		t.Fatal(err)
	}

	client.WithToken(token).GetJSON("/api/v1/me").AssertOK()

	client.Travel(2 * time.Hour)

	client.WithToken(token).GetJSON("/api/v1/me").AssertUnauthorized()
}

func TestAUsedTokenRecordsWhenItWasLastUsed(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	token, err := actions.IssueToken(client.Context(), &user, "tracked", 0)
	if err != nil {
		t.Fatal(err)
	}

	client.WithToken(token).GetJSON("/api/v1/me").AssertOK()

	record, err := model.Query[models.ApiToken]().WhereEq("token_hash", models.HashToken(token)).First(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if record.LastUsedAt == nil {
		t.Error("expected last_used_at to be set")
	}
}

func TestRevokingTokensStopsThemWorking(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	token, err := actions.IssueToken(client.Context(), &user, "doomed", 0)
	if err != nil {
		t.Fatal(err)
	}

	client.Command("crm:token:revoke " + user.Email).AssertSuccessful()

	client.WithToken(token).GetJSON("/api/v1/me").AssertUnauthorized()
}

func TestTheAPIIsRateLimited(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	for range 300 {
		client.ActingAs(&user).GetJSON("/api/v1/me").AssertOK()
	}

	client.ActingAs(&user).GetJSON("/api/v1/me").AssertTooManyRequests()
}
