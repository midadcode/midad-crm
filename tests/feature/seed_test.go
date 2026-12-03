package feature_test

import (
	"testing"

	"go.laravel.com/laraveltest"

	"app/tests"
)

func TestSeedingAUsedProductionDatabaseIsRefused(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{"APP_ENV": "production", "APP_URL": "http://example.com"}))

	// A fresh production database seeds: this is the demo deploy path.
	client.Command("db:seed --force").AssertSuccessful()

	// Seeding over existing users is refused unless CRM_SEED_FORCE=1.
	client.Command("db:seed --force").AssertFailed()
}

func TestSeedingWorksInNonProductionEnvironments(t *testing.T) {
	client := tests.New(t)

	// The production guard stays out of the way everywhere else.
	client.Command("db:seed").AssertSuccessful()
}
