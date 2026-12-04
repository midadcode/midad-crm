package middleware

import (
	"net/http"

	"go.laravel.com/web"

	"app/models"
)

// CanWrite lets admins and members change records. Viewers may only read.
type CanWrite struct{}

func (CanWrite) Handle(r *web.Request, next web.Next) *web.Response {
	user := r.User[models.User]()
	if user == nil || !user.CanWrite() {
		return web.Abort(http.StatusForbidden)
	}

	return next(r)
}

// CanDelete lets only admins delete records.
type CanDelete struct{}

func (CanDelete) Handle(r *web.Request, next web.Next) *web.Response {
	user := r.User[models.User]()
	if user == nil || !user.CanDelete() {
		return web.Abort(http.StatusForbidden)
	}

	return next(r)
}

// CanAdmin limits a route to admins: only they change the workspace's
// configuration, such as custom field definitions.
type CanAdmin struct{}

func (CanAdmin) Handle(r *web.Request, next web.Next) *web.Response {
	user := r.User[models.User]()
	if user == nil || user.Role != models.RoleAdmin {
		return web.Abort(http.StatusForbidden)
	}

	return next(r)
}
