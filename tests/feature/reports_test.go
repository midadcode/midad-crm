package feature_test

import (
	"testing"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/factory"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestThePipelineGroupsDealsByStageWithTotals(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	first := client.Create(factories.PipelineStage.State(func(_ *factory.Faker, s *models.PipelineStage) { s.Position = 1 }))
	second := client.Create(factories.PipelineStage.State(func(_ *factory.Faker, s *models.PipelineStage) { s.Position = 2 }))
	client.CreateMany(2, factories.Deal.State(func(_ *factory.Faker, d *models.Deal) { d.PipelineStageID = first.ID }))

	client.ActingAs(&user).GetJSON("/api/v1/pipeline").AssertOK().
		AssertJSONPath("data.0.id", first.ID).
		AssertJSONPath("data.0.deals_count", 2).
		AssertJSONPath("data.0.total_cents", 300000).
		AssertJSONCount("data.0.deals", 2).
		AssertJSONPath("data.1.id", second.ID).
		AssertJSONCount("data.1.deals", 0)
}

func TestPipelineStagesAreListedInOrder(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	late := client.Create(factories.PipelineStage.State(func(_ *factory.Faker, s *models.PipelineStage) { s.Position = 9 }))
	early := client.Create(factories.PipelineStage.State(func(_ *factory.Faker, s *models.PipelineStage) { s.Position = 1 }))

	client.ActingAs(&user).GetJSON("/api/v1/pipeline-stages").AssertOK().
		AssertJSONPath("data.0.id", early.ID).
		AssertJSONPath("data.1.id", late.ID)
}

func TestTheSummaryReportsPipelineNumbers(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	open := client.Create(factories.PipelineStage.State(func(_ *factory.Faker, s *models.PipelineStage) { s.Probability = 50 }))
	won := client.Create(factories.PipelineStage.State(factories.WonStage))
	lost := client.Create(factories.PipelineStage.State(factories.LostStage))
	client.Create(factories.Deal.State(func(_ *factory.Faker, d *models.Deal) { d.PipelineStageID, d.AmountCents = open.ID, 100000 }))
	client.Create(factories.Deal.State(func(_ *factory.Faker, d *models.Deal) { d.PipelineStageID, d.AmountCents = won.ID, 400000 }))
	client.Create(factories.Deal.State(func(_ *factory.Faker, d *models.Deal) { d.PipelineStageID = lost.ID }))
	client.Create(factories.Company)
	client.CreateMany(2, factories.Contact)

	overdue := date.Now(client.Context()).Add(-time.Hour)
	client.Create(factories.Activity.State(func(_ *factory.Faker, a *models.Activity) { a.DueAt = &overdue }))

	client.ActingAs(&user).GetJSON("/api/v1/summary").AssertOK().
		AssertJSONPath("data.open_deals", 1).
		AssertJSONPath("data.open_value_cents", 100000).
		AssertJSONPath("data.weighted_value_cents", 50000).
		AssertJSONPath("data.won_deals", 1).
		AssertJSONPath("data.won_value_cents", 400000).
		AssertJSONPath("data.lost_deals", 1).
		AssertJSONPath("data.win_rate_percent", 50).
		AssertJSONPath("data.contacts", 2).
		AssertJSONPath("data.companies", 1).
		AssertJSONPath("data.overdue_activities", 1)
}
