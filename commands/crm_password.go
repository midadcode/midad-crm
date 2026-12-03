package commands

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/console"
	"go.laravel.com/db"
	"go.laravel.com/hash"
	"go.laravel.com/model"

	"app/models"
)

// CrmPassword sets the password a user signs in to the web app with.
type CrmPassword struct{}

func (*CrmPassword) Name() string        { return "crm:password" }
func (*CrmPassword) Description() string { return "Set the web login password of a user" }

func (*CrmPassword) Arguments() []laravel.Argument {
	return []laravel.Argument{
		{Name: "EMAIL", Description: "The email of the user", Required: true},
		{Name: "PASSWORD", Description: "The new password, at least 8 characters", Required: true},
	}
}

func (*CrmPassword) Run(ctx context.Context, c *console.Console) error {
	user, err := model.Query[models.User]().WhereEq("email", c.Args[0]).First(ctx)
	if err != nil {
		return err
	}

	if len(c.Args[1]) < 8 {
		c.Line("The password needs at least 8 characters.")

		return nil
	}

	hashed, err := hash.Make(ctx, c.Args[1])
	if err != nil {
		return err
	}

	return model.Update(ctx, &user, db.Values{"password": hashed})
}
