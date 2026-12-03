package feature_test

import (
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/factory"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestADealStartsInTheFirstOpenStage(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	client.Create(factories.PipelineStage.State(factories.WonStage).State(func(_ *factory.Faker, s *models.PipelineStage) { s.Position = 1 }))
	first := client.Create(factories.PipelineStage.State(func(_ *factory.Faker, s *models.PipelineStage) { s.Position = 2 }))
	company := client.Create(factories.Company)

	client.ActingAs(&user).PostJSON("/api/v1/deals", map[string]any{
		"title": "Website rebuild", "amount_cents": 250000, "company_id": company.ID,
	}).AssertCreated().
		AssertJSONPath("data.pipeline_stage_id", first.ID).
		AssertJSONPath("data.currency", "EGP").
		AssertJSONPath("data.closed_at", nil)

	client.AssertDatabaseHas("deals", db.Values{"title": "Website rebuild", "pipeline_stage_id": first.ID})
}

func TestADealNeedsATitleAndValidReferences(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)

	client.ActingAs(&user).PostJSON("/api/v1/deals", map[string]any{
		"amount_cents": -5, "company_id": 999999, "currency": "egp",
	}).AssertUnprocessable().AssertInvalid("title", "amount_cents", "company_id", "currency")
}

func TestDealsHaveOwners(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	admin := client.Create(factories.User.State(withRole(models.RoleAdmin)))
	member := client.Create(factories.User.State(withRole(models.RoleMember)))
	stage := client.Create(factories.PipelineStage)

	created := client.ActingAs(&user).PostJSON("/api/v1/deals", map[string]any{
		"title": "Fleet rollout", "amount_cents": 45000000, "owner_id": admin.ID,
	}).AssertCreated().
		AssertJSONPath("data.owner_id", admin.ID)
	dealID := createdID(created)

	// The owner rides the show response and the pipeline board.
	client.ActingAs(&user).GetJSON("/api/v1/deals/"+itoa(dealID)).AssertOK().
		AssertJSONPath("data.owner.id", admin.ID)
	client.ActingAs(&user).GetJSON("/api/v1/pipeline").AssertOK().
		AssertSee("Fleet rollout")

	// Ownership changes hands and an unknown user is rejected.
	client.ActingAs(&user).PatchJSON("/api/v1/deals/"+itoa(dealID), map[string]any{"owner_id": member.ID}).AssertOK().
		AssertJSONPath("data.owner_id", member.ID)
	client.ActingAs(&user).PatchJSON("/api/v1/deals/"+itoa(dealID), map[string]any{"owner_id": 999999}).AssertUnprocessable()

	// The list filters by owner.
	client.ActingAs(&user).GetJSON("/api/v1/deals?owner_id="+itoa(admin.ID)).AssertOK().
		AssertJSONCount("data", 0)
	client.ActingAs(&user).GetJSON("/api/v1/deals?owner_id="+itoa(member.ID)).AssertOK().
		AssertJSONCount("data", 1)

	// Existing deals keep a null owner: factories set none.
	plain := client.Create(factories.Deal.State(func(_ *factory.Faker, d *models.Deal) { d.PipelineStageID = stage.ID }))
	client.AssertDatabaseHas("deals", db.Values{"id": plain.ID, "owner_id": nil})
}

func TestMovingADealToAWonStageClosesItAndLogsIt(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	open := client.Create(factories.PipelineStage.State(func(_ *factory.Faker, s *models.PipelineStage) { s.Name = "Proposal" }))
	won := client.Create(factories.PipelineStage.State(factories.WonStage).State(func(_ *factory.Faker, s *models.PipelineStage) { s.Name = "Won" }))
	deal := client.Create(factories.Deal.State(func(_ *factory.Faker, d *models.Deal) { d.PipelineStageID = open.ID }))

	client.ActingAs(&user).PutJSON("/api/v1/deals/"+itoa(deal.ID)+"/stage", map[string]any{"pipeline_stage_id": won.ID}).
		AssertOK().
		AssertJSONPath("data.pipeline_stage_id", won.ID).
		AssertJSONPathWhere("data.closed_at", func(v string) bool { return v != "" })

	client.AssertDatabaseHas("activities", db.Values{"deal_id": deal.ID, "kind": "stage_change", "subject": "Moved from Proposal to Won"})

	client.ActingAs(&user).PutJSON("/api/v1/deals/"+itoa(deal.ID)+"/stage", map[string]any{"pipeline_stage_id": open.ID}).
		AssertOK().AssertJSONPath("data.closed_at", nil)
}

func TestMovingADealToAnUnknownStageIsRejected(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	stage := client.Create(factories.PipelineStage)
	deal := client.Create(factories.Deal.State(func(_ *factory.Faker, d *models.Deal) { d.PipelineStageID = stage.ID }))

	client.ActingAs(&user).PutJSON("/api/v1/deals/"+itoa(deal.ID)+"/stage", map[string]any{"pipeline_stage_id": 999999}).
		AssertUnprocessable().AssertInvalid("pipeline_stage_id")
}

func TestDealsAreFilteredByStatusAndStage(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	open := client.Create(factories.PipelineStage)
	won := client.Create(factories.PipelineStage.State(factories.WonStage))
	client.Create(factories.Deal.State(func(_ *factory.Faker, d *models.Deal) { d.PipelineStageID = open.ID }))
	client.Create(factories.Deal.State(func(_ *factory.Faker, d *models.Deal) { d.PipelineStageID = won.ID }))

	client.ActingAs(&user).GetJSON("/api/v1/deals").AssertOK().AssertJSONCount("data", 2)
	client.ActingAs(&user).GetJSON("/api/v1/deals?status=won").AssertOK().
		AssertJSONCount("data", 1).AssertJSONPath("data.0.stage.id", won.ID)
	client.ActingAs(&user).GetJSON("/api/v1/deals?stage_id="+itoa(open.ID)).AssertOK().AssertJSONCount("data", 1)
	client.ActingAs(&user).GetJSON("/api/v1/deals?status=sideways").AssertUnprocessable().AssertInvalid("status")
}

func TestADealShowsItsRelatedRecordsAndTimeline(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User)
	stage := client.Create(factories.PipelineStage)
	company := client.Create(factories.Company)
	deal := client.Create(factories.Deal.State(func(_ *factory.Faker, d *models.Deal) {
		d.PipelineStageID, d.CompanyID = stage.ID, &company.ID
	}))
	client.Create(factories.Activity.State(func(_ *factory.Faker, a *models.Activity) { a.DealID = &deal.ID }))

	client.ActingAs(&user).GetJSON("/api/v1/deals/"+itoa(deal.ID)).AssertOK().
		AssertJSONPath("data.company.name", company.Name).
		AssertJSONPath("data.stage.name", stage.Name).
		AssertJSONCount("data.activities", 1)
}

func TestADealCanBeUpdatedAndDeleted(t *testing.T) {
	client := tests.New(t)
	user := client.Create(factories.User.State(withRole(models.RoleAdmin)))
	stage := client.Create(factories.PipelineStage)
	deal := client.Create(factories.Deal.State(func(_ *factory.Faker, d *models.Deal) { d.PipelineStageID = stage.ID }))

	client.ActingAs(&user).PatchJSON("/api/v1/deals/"+itoa(deal.ID), map[string]any{
		"amount_cents": 990000, "expected_close_on": "2027-01-15",
	}).AssertOK().
		AssertJSONPath("data.amount_cents", 990000).
		AssertJSONPath("data.expected_close_on", "2027-01-15").
		AssertJSONPath("data.pipeline_stage_id", stage.ID)

	client.ActingAs(&user).DeleteJSON("/api/v1/deals/" + itoa(deal.ID)).AssertNoContent()
	client.AssertDatabaseMissing("deals", db.Values{"id": deal.ID})
}
