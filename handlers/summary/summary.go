package summary

import (
	"go.laravel.com/date"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Show(r *web.Request) *web.Response {
	contacts, err := model.Query[models.Contact]().Count(r)
	if err != nil {
		return web.Fail(err)
	}

	companies, err := model.Query[models.Company]().Count(r)
	if err != nil {
		return web.Fail(err)
	}

	stages, err := model.Query[models.PipelineStage]().Get(r)
	if err != nil {
		return web.Fail(err)
	}

	open, won, lost := []int64{}, []int64{}, []int64{}
	probability := map[int64]int64{}
	for _, stage := range stages {
		probability[stage.ID] = stage.Probability
		switch stage.Kind {
		case models.StageOpen:
			open = append(open, stage.ID)
		case models.StageWon:
			won = append(won, stage.ID)
		default:
			lost = append(lost, stage.ID)
		}
	}

	openDeals, err := model.Query[models.Deal]().WhereIn("pipeline_stage_id", open).Get(r)
	if err != nil {
		return web.Fail(err)
	}

	var openValue, weighted int64
	for _, deal := range openDeals {
		openValue += deal.AmountCents
		weighted += deal.AmountCents * probability[deal.PipelineStageID] / 100
	}

	wonCount, err := model.Query[models.Deal]().WhereIn("pipeline_stage_id", won).Count(r)
	if err != nil {
		return web.Fail(err)
	}

	wonValue, err := model.Query[models.Deal]().WhereIn("pipeline_stage_id", won).Sum[int64](r, "amount_cents")
	if err != nil {
		return web.Fail(err)
	}

	lostCount, err := model.Query[models.Deal]().WhereIn("pipeline_stage_id", lost).Count(r)
	if err != nil {
		return web.Fail(err)
	}

	winRate := 0
	if closed := wonCount + lostCount; closed > 0 {
		winRate = wonCount * 100 / closed
	}

	overdue, err := model.Query[models.Activity]().
		WhereNull("completed_at").WhereNotNull("due_at").WhereLt("due_at", date.Now(r)).Count(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": map[string]any{
		"contacts":             contacts,
		"companies":            companies,
		"open_deals":           len(openDeals),
		"open_value_cents":     openValue,
		"weighted_value_cents": weighted,
		"won_deals":            wonCount,
		"won_value_cents":      wonValue,
		"lost_deals":           lostCount,
		"win_rate_percent":     winRate,
		"overdue_activities":   overdue,
	}})
}
