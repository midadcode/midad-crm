package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createContactsTable(ctx context.Context) error {
	return schema.Create(ctx, "contacts", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("company_id").Nullable().References("companies").NullOnDelete()
		table.String("first_name")
		table.String("last_name")
		table.String("email").Unique()
		table.String("phone").Nullable()
		table.String("job_title").Nullable()
		table.String("lead_source").Nullable()
		table.String("status").Default("lead")
		table.Text("notes").Nullable()
		table.Timestamps()

		table.Index("status")
	})
}
