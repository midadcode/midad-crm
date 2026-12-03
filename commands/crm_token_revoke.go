package commands

import (
	"context"
	"log/slog"

	laravel "go.laravel.com"
	"go.laravel.com/console"
	"go.laravel.com/model"

	"app/models"
)

// CrmTokenRevoke deletes every token a user owns.
type CrmTokenRevoke struct{}

func (*CrmTokenRevoke) Name() string        { return "crm:token:revoke" }
func (*CrmTokenRevoke) Description() string { return "Revoke every API token of a user" }

func (*CrmTokenRevoke) Arguments() []laravel.Argument {
	return []laravel.Argument{
		{Name: "EMAIL", Description: "The email of the user whose tokens are revoked", Required: true},
	}
}

func (*CrmTokenRevoke) Run(ctx context.Context, c *console.Console) error {
	user, err := model.Query[models.User]().WhereEq("email", c.Args[0]).First(ctx)
	if err != nil {
		return err
	}

	revoked, err := model.Query[models.ApiToken]().WhereEq("user_id", user.ID).Delete(ctx)
	if err != nil {
		return err
	}

	slog.InfoContext(ctx, "api tokens revoked", "user_id", user.ID, "revoked", revoked)

	c.Successf("Revoked %d tokens.", revoked)

	return nil
}
