package routes

import (
	laravel "go.laravel.com"
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/handlers/activities"
	"app/handlers/activitycompletions"
	"app/handlers/apitokens"
	"app/handlers/companies"
	"app/handlers/contacts"
	"app/handlers/deals"
	"app/handlers/dealstages"
	"app/handlers/me"
	"app/handlers/pipeline"
	"app/handlers/pipelinestages"
	"app/handlers/summary"
)

func API(route *routing.Router, cfg *config.Config) {
	route.Get("/version", version)

	crm := route.Middleware(auth.Via(apitokens.User))

	crm.Get("/me", me.Show)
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

func version(*web.Request) *web.Response {
	return web.JSON(map[string]string{"laravel": laravel.Version})
}
