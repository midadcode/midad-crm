package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func addExpiresAtToApiTokensTable(ctx context.Context) error {
	return schema.Alter(ctx, "api_tokens", func(table *schema.Blueprint) {
		table.Timestamp("expires_at").Nullable()
	})
}
