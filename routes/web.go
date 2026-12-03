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
	"app/handlers/deals"
	"app/handlers/dealstages"
	"app/handlers/pages"
	"app/handlers/pipeline"
	"app/handlers/pipelinestages"
	"app/handlers/sessions"
	"app/handlers/summary"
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

		data(route.Prefix("/app-api").Name("app."))
	})

	route.Fallback(func(*web.Request) *web.Response {
		return web.Abort(http.StatusNotFound)
	})
}

// data mounts the API's JSON handlers behind the browser session, so the web
// app reads and writes through the same contract as API clients.
func data(crm *routing.Router) {
	crm.Get("/summary", summary.Show)
	crm.Get("/pipeline", pipeline.Show)
	crm.Get("/pipeline-stages", pipelinestages.Index)

	crm.Resource("companies", routing.Resource{
		Index: companies.Index, Store: companies.Store, Show: companies.Show,
		Update: companies.Update, Destroy: companies.Destroy,
	})
	crm.Resource("contacts", routing.Resource{
		Index: contacts.Index, Store: contacts.Store, Show: contacts.Show,
		Update: contacts.Update, Destroy: contacts.Destroy,
	})
	crm.Resource("deals", routing.Resource{
		Index: deals.Index, Store: deals.Store, Show: deals.Show,
		Update: deals.Update, Destroy: deals.Destroy,
	})
	crm.Put("/deals/{deal}/stage", dealstages.Update)
	crm.Resource("activities", routing.Resource{
		Index: activities.Index, Store: activities.Store, Show: activities.Show,
		Update: activities.Update, Destroy: activities.Destroy,
	})
	crm.Post("/activities/{activity}/completion", activitycompletions.Store)
	crm.Delete("/activities/{activity}/completion", activitycompletions.Destroy)
}
