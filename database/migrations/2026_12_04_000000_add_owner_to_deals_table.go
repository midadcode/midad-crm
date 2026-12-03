package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func addOwnerToDealsTable(ctx context.Context) error {
	return schema.Alter(ctx, "deals", func(table *schema.Blueprint) {
		table.ForeignID("owner_id").Nullable().References("users").NullOnDelete()
	})
}
