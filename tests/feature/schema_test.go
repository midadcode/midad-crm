package feature_test

import (
	"slices"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/schema"

	"app/tests"
)

// TestEveryForeignKeyIsIndexed guards the one schema rule this app keeps
// breaking by hand: PostgreSQL does not index the referencing side of a
// foreign key, so a new ForeignID column without an index turns every join,
// include and cascade delete into a full table scan. The test reads the live
// schema, so it covers every migration without naming them.
func TestEveryForeignKeyIsIndexed(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()

	tables, err := schema.Tables(ctx)
	if err != nil {
		t.Fatal(err)
	}

	for _, table := range tables {
		foreignKeys, err := schema.ForeignKeys(ctx, table.Name)
		if err != nil {
			t.Fatalf("reading the foreign keys of %s: %v", table.Name, err)
		}
		if len(foreignKeys) == 0 {
			continue
		}
		indexes, err := schema.Indexes(ctx, table.Name)
		if err != nil {
			t.Fatalf("reading the indexes of %s: %v", table.Name, err)
		}

		for _, foreignKey := range foreignKeys {
			if !leadsAnIndex(indexes, foreignKey.Columns) {
				t.Errorf("%s(%v) references %s but no index starts with those columns, so lookups and deletes scan the table",
					table.Name, foreignKey.Columns, foreignKey.ForeignTable)
			}
		}
	}
}

// leadsAnIndex reports whether an index or primary key starts with columns, in
// order, which is what a database can use for a foreign key lookup.
func leadsAnIndex(indexes []db.IndexInfo, columns []string) bool {
	for _, index := range indexes {
		if len(index.Columns) < len(columns) {
			continue
		}
		if slices.Equal(index.Columns[:len(columns)], columns) {
			return true
		}
	}
	return false
}
