package feature_test

import (
	"testing"

	"go.laravel.com/db"

	"app/actions"
	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestARealTokenAuthenticatesItsOwner(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	token, err := actions.IssueToken(client.Context(), &user, "tests", 0)
	if err != nil {
		t.Fatal(err)
	}

	client.AssertDatabaseHas("api_tokens", db.Values{"user_id": user.ID, "name": "tests", "token_hash": models.HashToken(token)})
	client.AssertDatabaseMissing("api_tokens", db.Values{"token_hash": token})

	client.WithToken(token).GetJSON("/api/v1/me").AssertOK().AssertJSONPath("data.email", user.Email)
}

func TestTheTokenCommandIssuesATokenForAUser(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.Command("crm:token " + user.Email + " cli").AssertSuccessful()

	client.AssertDatabaseHas("api_tokens", db.Values{"user_id": user.ID, "name": "cli"})
}

func TestTheTokenIsNeverReturnedByTheAPI(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).GetJSON("/api/v1/me").AssertOK().
		AssertJSONMissingPath("data.password").
		AssertJSONMissingPath("data.token_hash")
}

func TestIssuingATokenForAnUnknownUserFails(t *testing.T) {
	client := tests.New(t)

	client.Command("crm:token nobody@example.com").AssertFailed()
}
