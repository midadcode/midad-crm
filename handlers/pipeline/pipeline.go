package pipeline

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

type column struct {
	models.PipelineStage
	DealsCount int           `json:"deals_count"`
	TotalCents int64         `json:"total_cents"`
	Deals      []models.Deal `json:"deals"`
}

func Show(r *web.Request) *web.Response {
	stages, err := model.Query[models.PipelineStage]().OrderBy("position").OrderBy("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	deals, err := model.Query[models.Deal]().With("company", "contact", "owner").OrderByDesc("amount_cents").OrderBy("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	board := make([]column, 0, len(stages))
	index := map[int64]int{}
	for _, stage := range stages {
		index[stage.ID] = len(board)
		board = append(board, column{PipelineStage: stage, Deals: []models.Deal{}})
	}
	for _, deal := range deals {
		col := &board[index[deal.PipelineStageID]]
		col.Deals = append(col.Deals, deal)
		col.DealsCount++
		col.TotalCents += deal.AmountCents
	}

	return web.JSON(map[string]any{"data": board})
}
