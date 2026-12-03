package bootstrap

import (
	laravel "go.laravel.com"
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/db"
	"go.laravel.com/db/postgres"
	"go.laravel.com/db/sqlite"
	"go.laravel.com/inertia"
	"go.laravel.com/middleware"
	"go.laravel.com/web"

	"app/commands"
	"app/database/migrations"
	"app/database/schema"
	"app/database/seeders"
	"app/jobs"
	"app/listeners"
	appmw "app/middleware"
	"app/models"
	"app/resources"
	"app/routes"
	"app/services"
)

func Options() laravel.Options {
	return laravel.Options{
		Routes: laravel.Routes{
			Web:       routes.Web,
			API:       routes.API,
			Channels:  routes.Channels,
			APIPrefix: "/api/v1",
			Health:    "/up",
		},
		Middleware: func(m *laravel.Middleware, cfg *config.Config) {
			m.Global.Append(appmw.HardenedHeaders{})

			m.API.Append(middleware.ThrottlePerMinute(300))

			m.Web.Append(auth.Session[models.User]{})

			m.Web.Append(inertia.Middleware{
				Share:     share,
				ErrorPage: "Error",
			})

			// In production the app sits behind a TLS-terminating proxy
			// (Koyeb): trust its X-Forwarded-* headers so request schemes,
			// Secure cookies and generated URLs use https.
			if cfg.App.Env == config.Production {
				m.Proxies = []string{"*"}
			}
		},
		Views: resources.Views,

		Drivers:    []db.Driver{sqlite.Driver, postgres.Driver},
		Migrations: migrations.All,
		Schema:     schema.Dumps,
		Seeders:    seeders.All,

		Commands:  commands.All,
		Schedule:  commands.Schedule,
		Listeners: listeners.All,
		Jobs:      jobs.All,

		Services: laravel.BuildServices(services.New),
	}
}

func share(r *web.Request) (inertia.Props, error) {
	props := inertia.Props{
		"name":   config.From(r).App.Name,
		"status": r.Session().Get("status"),
		"user":   nil,
	}
	if user := models.CurrentUser(r); user != nil {
		props["user"] = map[string]any{"id": user.ID, "name": user.Name, "email": user.Email, "role": user.Role}
	}

	return props, nil
}
