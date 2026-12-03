package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createPipelineStagesTable(ctx context.Context) error {
	return schema.Create(ctx, "pipeline_stages", func(table *schema.Blueprint) {
		table.ID()
		table.String("name").Unique()
		table.BigInteger("position")
		table.BigInteger("probability")
		table.String("kind")
		table.Timestamps()
	})
}
