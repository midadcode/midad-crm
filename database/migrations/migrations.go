package migrations

import "go.laravel.com/db"

var All = []db.Migration{
	{Name: "0001_01_01_000000_create_users_table", Run: createUsersTable},
	{Name: "0001_01_01_000001_create_cache_table", Run: createCacheTable},
	{Name: "0001_01_01_000002_create_jobs_table", Run: createJobsTable},
	{Name: "2026_12_03_100000_create_api_tokens_table", Run: createApiTokensTable},
	{Name: "2026_12_03_100100_create_companies_table", Run: createCompaniesTable},
	{Name: "2026_12_03_100200_create_contacts_table", Run: createContactsTable},
	{Name: "2026_12_03_100300_create_pipeline_stages_table", Run: createPipelineStagesTable},
	{Name: "2026_12_03_100400_create_deals_table", Run: createDealsTable},
	{Name: "2026_12_03_100500_create_activities_table", Run: createActivitiesTable},
	{Name: "2026_12_03_200000_add_role_to_users_table", Run: addRoleToUsersTable},
	{Name: "2026_12_03_200100_add_expires_at_to_api_tokens_table", Run: addExpiresAtToApiTokensTable},
	{Name: "2026_12_03_210000_add_owner_to_companies_and_contacts_table", Run: addOwnerToCompaniesAndContactsTable},
	{Name: "2026_12_03_210100_add_assigned_to_to_activities_table", Run: addAssignedToToActivitiesTable},
	{Name: "2026_12_03_220000_create_products_table", Run: createProductsTable},
	{Name: "2026_12_03_220100_create_quotes_tables", Run: createQuotesTables},
	{Name: "2026_12_03_220200_create_invoices_tables", Run: createInvoicesTables},
	{Name: "2026_12_04_000000_add_owner_to_deals_table", Run: addOwnerToDealsTable},
	{Name: "2026_12_04_010000_create_saved_views_table", Run: createSavedViewsTable},
	{Name: "2026_12_04_020000_create_field_definitions_table", Run: createFieldDefinitionsTable},
	{Name: "2026_12_04_020100_create_custom_field_values_table", Run: createCustomFieldValuesTable},
	{Name: "2026_12_04_030000_add_indexes_to_foreign_keys", Run: addIndexesToForeignKeys},
}
