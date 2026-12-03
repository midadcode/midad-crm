package pipelinestages

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	stages, err := model.Query[models.PipelineStage]().OrderBy("position").OrderBy("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": stages})
}
