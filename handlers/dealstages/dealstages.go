package dealstages

import (
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
)

type MoveDeal struct {
	PipelineStageID int64 `json:"pipeline_stage_id"`
}

func (f *MoveDeal) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.PipelineStageID, rule.Required, model.Exists[models.PipelineStage]()),
	)
}

func Update(r *web.Request) *web.Response {
	deal, err := model.FromRoute[models.Deal](r, "deal")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[MoveDeal]()
	if err != nil {
		return web.Fail(err)
	}

	stage, err := model.Find[models.PipelineStage](r, form.PipelineStageID)
	if err != nil {
		return web.Fail(err)
	}

	if err := actions.MoveDeal(r, &deal, stage); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": deal})
}
