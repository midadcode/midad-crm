package activitycompletions

import (
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Store(r *web.Request) *web.Response {
	activity, err := model.FromRoute[models.Activity](r, "activity")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &activity, db.Values{"completed_at": date.Now(r)}); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": activity})
}

func Destroy(r *web.Request) *web.Response {
	activity, err := model.FromRoute[models.Activity](r, "activity")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Update(r, &activity, db.Values{"completed_at": (*time.Time)(nil)}); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": activity})
}
