package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createActivitiesTable(ctx context.Context) error {
	return schema.Create(ctx, "activities", func(table *schema.Blueprint) {
		table.ID()
		table.String("kind")
		table.String("subject")
		table.Text("body").Nullable()
		table.ForeignID("contact_id").Nullable().References("contacts").CascadeOnDelete()
		table.ForeignID("company_id").Nullable().References("companies").CascadeOnDelete()
		table.ForeignID("deal_id").Nullable().References("deals").CascadeOnDelete()
		table.Timestamp("due_at").Nullable()
		table.Timestamp("completed_at").Nullable()
		table.Timestamps()

		table.Index("deal_id")
	})
}
