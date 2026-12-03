package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createCompaniesTable(ctx context.Context) error {
	return schema.Create(ctx, "companies", func(table *schema.Blueprint) {
		table.ID()
		table.String("name")
		table.String("domain").Nullable()
		table.String("industry").Nullable()
		table.BigInteger("employees").Nullable()
		table.String("phone").Nullable()
		table.String("city").Nullable()
		table.String("country").Nullable()
		table.Text("notes").Nullable()
		table.Timestamps()

		table.Index("name")
	})
}
