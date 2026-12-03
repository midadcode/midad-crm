package actions

import (
	"context"
	"fmt"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

func FirstOpenStage(ctx context.Context) (models.PipelineStage, error) {
	return model.Query[models.PipelineStage]().WhereEq("kind", models.StageOpen).OrderBy("position").OrderBy("id").First(ctx)
}

func MoveDeal(ctx context.Context, deal *models.Deal, stage models.PipelineStage) error {
	if deal.PipelineStageID == stage.ID {
		return nil
	}

	from, err := model.Find[models.PipelineStage](ctx, deal.PipelineStageID)
	if err != nil {
		return fmt.Errorf("finding the current stage: %w", err)
	}

	var closedAt any = (*time.Time)(nil)
	if stage.Closed() {
		closedAt = date.Now(ctx)
	}

	err = model.Update(ctx, deal, db.Values{"pipeline_stage_id": stage.ID, "closed_at": closedAt})
	if err != nil {
		return fmt.Errorf("moving the deal: %w", err)
	}

	note := models.Activity{
		Kind:      "stage_change",
		Subject:   fmt.Sprintf("Moved from %s to %s", from.Name, stage.Name),
		DealID:    &deal.ID,
		ContactID: deal.ContactID,
		CompanyID: deal.CompanyID,
	}
	if err := model.Create(ctx, &note); err != nil {
		return fmt.Errorf("logging the stage change: %w", err)
	}

	return nil
}
