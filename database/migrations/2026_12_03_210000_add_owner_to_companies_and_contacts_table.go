package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func addOwnerToCompaniesAndContactsTable(ctx context.Context) error {
	if err := schema.Alter(ctx, "companies", func(table *schema.Blueprint) {
		table.ForeignID("owner_id").Nullable().References("users").NullOnDelete()
	}); err != nil {
		return err
	}

	return schema.Alter(ctx, "contacts", func(table *schema.Blueprint) {
		table.ForeignID("owner_id").Nullable().References("users").NullOnDelete()
	})
}
