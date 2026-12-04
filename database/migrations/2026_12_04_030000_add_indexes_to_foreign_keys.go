package migrations

import (
	"context"

	"go.laravel.com/schema"
)

// addIndexesToForeignKeys indexes the columns a foreign key points from.
// PostgreSQL does not index the referencing side of a foreign key, so without
// these every join, include, list filter and cascade delete on a foreign key
// column scans the whole table. The change is additive: no column, row or
// constraint is touched.
func addIndexesToForeignKeys(ctx context.Context) error {
	indexes := map[string][][]string{
		"api_tokens":    {{"user_id"}},
		"companies":     {{"owner_id"}},
		"contacts":      {{"company_id"}, {"owner_id"}},
		"deals":         {{"company_id"}, {"contact_id"}, {"owner_id"}},
		"activities":    {{"contact_id"}, {"company_id"}},
		"quotes":        {{"company_id"}, {"contact_id"}, {"deal_id"}},
		"quote_items":   {{"quote_id"}, {"product_id"}},
		"invoices":      {{"quote_id"}, {"company_id"}, {"contact_id"}, {"deal_id"}},
		"invoice_items": {{"invoice_id"}, {"product_id"}},
	}

	for table, columns := range indexes {
		columns := columns
		if err := schema.Alter(ctx, table, func(blueprint *schema.Blueprint) {
			for _, column := range columns {
				blueprint.Index(column...)
			}
		}); err != nil {
			return err
		}
	}

	return nil
}
