package actions

import (
	"context"
	"fmt"

	"go.laravel.com/model"
	"go.laravel.com/str"

	"app/models"
)

func IssueToken(ctx context.Context, user *models.User, name string) (string, error) {
	return StoreToken(ctx, user, name, str.Random(40))
}

func StoreToken(ctx context.Context, user *models.User, name, plain string) (string, error) {
	token := models.ApiToken{UserID: user.ID, Name: name, TokenHash: models.HashToken(plain)}
	if err := model.Create(ctx, &token); err != nil {
		return "", fmt.Errorf("storing the api token: %w", err)
	}

	return plain, nil
}
