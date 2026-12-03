package commands

import (
	"context"
	"flag"
	"time"

	laravel "go.laravel.com"
	"go.laravel.com/console"
	"go.laravel.com/model"

	"app/actions"
	"app/models"
)

// CrmToken issues an API token for a user.
type CrmToken struct {
	days int
}

func (*CrmToken) Name() string        { return "crm:token" }
func (*CrmToken) Description() string { return "Issue an API token for a user, shown once" }

func (t *CrmToken) Flags(flags *flag.FlagSet) {
	flags.IntVar(&t.days, "days", 90, "Days until the token expires, 0 for never")
}

func (*CrmToken) Arguments() []laravel.Argument {
	return []laravel.Argument{
		{Name: "EMAIL", Description: "The email of the user who owns the token", Required: true},
		{Name: "NAME", Description: "A label for the token, such as the app that uses it"},
	}
}

func (t *CrmToken) Run(ctx context.Context, c *console.Console) error {
	user, err := model.Query[models.User]().WhereEq("email", c.Args[0]).First(ctx)
	if err != nil {
		return err
	}

	name := "cli"
	if len(c.Args) > 1 {
		name = c.Args[1]
	}

	token, err := actions.IssueToken(ctx, &user, name, time.Duration(t.days)*24*time.Hour)
	if err != nil {
		return err
	}

	c.Line(token)

	return nil
}
