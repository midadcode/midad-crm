package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createFieldDefinitionsTable(ctx context.Context) error {
	return schema.Create(ctx, "field_definitions", func(table *schema.Blueprint) {
		table.ID()
		table.String("module")
		table.String("key")
		table.String("label_en")
		table.String("label_ar")
		table.String("type")
		table.Boolean("required").Default(false)
		table.JSON("default_value").Nullable()
		table.JSON("options").Nullable()
		table.Integer("position").Default(0)
		table.Boolean("active").Default(true)
		table.Boolean("show_in_list").Default(true)
		table.Boolean("show_in_detail").Default(true)
		table.Boolean("show_in_filter").Default(true)
		table.Timestamps()

		table.Unique("module", "key")
		table.Index("module", "position")
	})
}
