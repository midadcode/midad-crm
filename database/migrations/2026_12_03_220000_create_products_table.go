package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createProductsTable(ctx context.Context) error {
	return schema.Create(ctx, "products", func(table *schema.Blueprint) {
		table.ID()
		table.String("sku").Unique()
		table.String("name")
		table.Text("description").Nullable()
		table.Integer("price_cents")
		table.String("currency").Default("EGP")
		table.Boolean("active").Default(true)
		table.Timestamps()

		table.Index("name")
	})
}
