package routes

import (
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/handlers/activities"
	"app/handlers/activitycompletions"
	"app/handlers/companies"
	"app/handlers/contacts"
	"app/handlers/csvex"
	"app/handlers/deals"
	"app/handlers/dealstages"
	"app/handlers/pages"
	"app/handlers/pipeline"
	"app/handlers/pipelinestages"
	"app/handlers/sessions"
	"app/handlers/summary"
	"app/handlers/tasks"
	"app/handlers/users"
	"app/middleware"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Middleware(auth.RedirectIfAuthenticated{}).Group(func(route *routing.Router) {
		route.Get("/login", sessions.Create).Name("login")
		route.Post("/login", sessions.Store)
	})

	route.Middleware(auth.Authenticate{}).Group(func(route *routing.Router) {
		route.Post("/logout", sessions.Destroy)

		route.Get("/", pages.Dashboard).Name("dashboard")
		route.Get("/pipeline", pages.Pipeline)
		route.Get("/deals", pages.Deals)
		route.Get("/deals/{deal}", pages.Deal)
		route.Get("/contacts", pages.Contacts)
		route.Get("/contacts/{contact}", pages.Contact)
		route.Get("/companies", pages.Companies)
		route.Get("/companies/{company}", pages.Company)
		route.Get("/activities", pages.Activities)
		route.Get("/tasks", pages.Tasks)

		data(route.Prefix("/app-api").Name("app."))
	})

	route.Fallback(func(*web.Request) *web.Response {
		return web.Abort(http.StatusNotFound)
	})
}

// data mounts the API's JSON handlers behind the browser session, so the web
// app reads and writes through the same contract as API clients.
func data(crm *routing.Router) {
	write := crm.Middleware(middleware.CanWrite{})
	remove := crm.Middleware(middleware.CanDelete{})

	crm.Get("/summary", summary.Show)
	crm.Get("/pipeline", pipeline.Show)
	crm.Get("/pipeline-stages", pipelinestages.Index)
	crm.Get("/users", users.Index)
	crm.Get("/tasks", tasks.Index)

	crm.Get("/contacts/export", csvex.ExportContacts)
	crm.Get("/companies/export", csvex.ExportCompanies)
	write.Post("/contacts/import", csvex.ImportContacts)
	write.Post("/companies/import", csvex.ImportCompanies)

	crm.Resource("companies", routing.Resource{Index: companies.Index, Show: companies.Show})
	write.Resource("companies", routing.Resource{Store: companies.Store, Update: companies.Update})
	remove.Resource("companies", routing.Resource{Destroy: companies.Destroy})

	crm.Resource("contacts", routing.Resource{Index: contacts.Index, Show: contacts.Show})
	write.Resource("contacts", routing.Resource{Store: contacts.Store, Update: contacts.Update})
	remove.Resource("contacts", routing.Resource{Destroy: contacts.Destroy})

	crm.Resource("deals", routing.Resource{Index: deals.Index, Show: deals.Show})
	write.Resource("deals", routing.Resource{Store: deals.Store, Update: deals.Update})
	remove.Resource("deals", routing.Resource{Destroy: deals.Destroy})
	write.Put("/deals/{deal}/stage", dealstages.Update)

	crm.Resource("activities", routing.Resource{Index: activities.Index, Show: activities.Show})
	write.Resource("activities", routing.Resource{Store: activities.Store, Update: activities.Update})
	remove.Resource("activities", routing.Resource{Destroy: activities.Destroy})
	write.Post("/activities/{activity}/completion", activitycompletions.Store)
	write.Delete("/activities/{activity}/completion", activitycompletions.Destroy)
}
