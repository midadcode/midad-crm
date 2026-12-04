package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createSavedViewsTable(ctx context.Context) error {
	return schema.Create(ctx, "saved_views", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("user_id").References("users").CascadeOnDelete()
		table.String("module")
		table.String("name")
		table.JSON("filters")
		table.String("sort").Nullable()
		table.Boolean("shared").Default(false)
		table.Timestamps()

		table.Index("user_id", "module")
		table.Unique("user_id", "module", "name")
	})
}
