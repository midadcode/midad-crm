package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createDealsTable(ctx context.Context) error {
	return schema.Create(ctx, "deals", func(table *schema.Blueprint) {
		table.ID()
		table.String("title")
		table.ForeignID("company_id").Nullable().References("companies").NullOnDelete()
		table.ForeignID("contact_id").Nullable().References("contacts").NullOnDelete()
		table.ForeignID("pipeline_stage_id").References("pipeline_stages")
		table.BigInteger("amount_cents")
		table.String("currency").Length(3).Default("EGP")
		table.Date("expected_close_on").Nullable()
		table.Timestamp("closed_at").Nullable()
		table.Text("notes").Nullable()
		table.Timestamps()

		table.Index("pipeline_stage_id")
	})
}
