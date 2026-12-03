package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func addAssignedToToActivitiesTable(ctx context.Context) error {
	return schema.Alter(ctx, "activities", func(table *schema.Blueprint) {
		table.ForeignID("assigned_to_id").Nullable().References("users").NullOnDelete()
		table.Index("assigned_to_id")
	})
}
