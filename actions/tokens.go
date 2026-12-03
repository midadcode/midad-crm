package actions

import (
	"context"
	"fmt"
	"log/slog"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/model"
	"go.laravel.com/str"

	"app/models"
)

func IssueToken(ctx context.Context, user *models.User, name string, lifetime time.Duration) (string, error) {
	return StoreToken(ctx, user, name, str.Random(40), lifetime)
}

func StoreToken(ctx context.Context, user *models.User, name, plain string, lifetime time.Duration) (string, error) {
	token := models.ApiToken{UserID: user.ID, Name: name, TokenHash: models.HashToken(plain)}
	if lifetime > 0 {
		expires := date.Now(ctx).Add(lifetime)
		token.ExpiresAt = &expires
	}
	if err := model.Create(ctx, &token); err != nil {
		return "", fmt.Errorf("storing the api token: %w", err)
	}

	slog.InfoContext(ctx, "api token issued", "user_id", user.ID, "token_name", name, "expires", token.ExpiresAt != nil)

	return plain, nil
}
