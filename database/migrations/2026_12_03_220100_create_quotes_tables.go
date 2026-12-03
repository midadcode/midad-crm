package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createQuotesTables(ctx context.Context) error {
	if err := schema.Create(ctx, "quotes", func(table *schema.Blueprint) {
		table.ID()
		table.String("number").Unique()
		table.ForeignID("company_id").Nullable().References("companies").NullOnDelete()
		table.ForeignID("contact_id").Nullable().References("contacts").NullOnDelete()
		table.ForeignID("deal_id").Nullable().References("deals").NullOnDelete()
		table.String("status").Default("draft")
		table.String("currency").Default("EGP")
		table.Integer("total_cents").Default(0)
		table.Date("valid_until").Nullable()
		table.Text("notes").Nullable()
		table.Timestamps()

		table.Index("status")
	}); err != nil {
		return err
	}

	return schema.Create(ctx, "quote_items", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("quote_id").References("quotes").CascadeOnDelete()
		table.ForeignID("product_id").Nullable().References("products").NullOnDelete()
		table.String("description")
		table.Integer("quantity")
		table.Integer("unit_price_cents")
	})
}
