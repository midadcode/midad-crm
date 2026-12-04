package migrations

import (
	"context"

	"go.laravel.com/schema"
)

// createCustomFieldValuesTable stores one row per record and field, with one
// typed value column per field type. The unique index on the definition and
// the entity keeps a record's value single, and the per-type indexes keep
// custom field filters as cheap as filtering a built-in column.
func createCustomFieldValuesTable(ctx context.Context) error {
	return schema.Create(ctx, "custom_field_values", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("definition_id").References("field_definitions").CascadeOnDelete()
		table.BigInteger("entity_id")
		table.Text("value_text").Nullable()
		table.Double("value_number").Nullable()
		table.BigInteger("value_integer").Nullable()
		table.Boolean("value_bool").Nullable()
		table.Date("value_date").Nullable()
		table.DateTime("value_at").Nullable()
		table.JSON("value_json").Nullable()
		table.Timestamps()

		table.Unique("definition_id", "entity_id")
		table.Index("entity_id")
		table.Index("definition_id", "value_text")
		table.Index("definition_id", "value_number")
		table.Index("definition_id", "value_integer")
		table.Index("definition_id", "value_bool")
		table.Index("definition_id", "value_date")
		table.Index("definition_id", "value_at")
	})
}
