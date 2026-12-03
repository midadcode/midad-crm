package apitokens

import (
	"go.laravel.com/auth"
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

	user, err := model.Find[models.User](r, record.UserID)

	return auth.Found(&user, err)
}
