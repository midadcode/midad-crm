package apitokens

import (
	"time"

	"go.laravel.com/auth"
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func User(r *web.Request) (*models.User, error) {
	token := r.BearerToken()
	if token == "" {
		return nil, nil
	}

	record, err := model.Query[models.ApiToken]().WhereEq("token_hash", models.HashToken(token)).First(r)
	if found, err := auth.Found(&record, err); found == nil || err != nil {
		return nil, err
	}

	now := date.Now(r)
	if record.ExpiredAt(now) {
		return nil, nil
	}

	if record.LastUsedAt == nil || now.Sub(*record.LastUsedAt) > time.Minute {
		if err := model.Update(r, &record, db.Values{"last_used_at": now}); err != nil {
			return nil, err
		}
	}

	user, err := model.Find[models.User](r, record.UserID)

	return auth.Found(&user, err)
}
