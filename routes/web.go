package routes

import (
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/custom"
	"app/handlers/activities"
	"app/handlers/activitycompletions"
	"app/handlers/companies"
	"app/handlers/contacts"
	"app/handlers/csvex"
	"app/handlers/deals"
	"app/handlers/dealstages"
	"app/handlers/fields"
	"app/handlers/invoices"
	"app/handlers/pages"
	"app/handlers/pipeline"
	"app/handlers/pipelinestages"
	"app/handlers/products"
	"app/handlers/quotes"
	"app/handlers/sessions"
	"app/handlers/summary"
	"app/handlers/tasks"
	"app/handlers/users"
	"app/handlers/views"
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
		route.Get("/reports", pages.Reports)
		route.Middleware(middleware.CanAdmin{}).Get("/settings/fields", pages.FieldSettings)
		route.Get("/ui", pages.Gallery)
		route.Get("/products", pages.Products)
		route.Get("/products/{product}", pages.Product)
		route.Get("/quotes", pages.Quotes)
		route.Get("/quotes/{quote}", pages.Quote)
		route.Get("/invoices", pages.Invoices)
		route.Get("/invoices/{invoice}", pages.Invoice)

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
	admin := crm.Middleware(middleware.CanAdmin{})

	crm.Get("/summary", summary.Show)
	crm.Get("/pipeline", pipeline.Show)
	crm.Get("/pipeline-stages", pipelinestages.Index)
	crm.Get("/users", users.Index)
	crm.Get("/tasks", tasks.Index)

	// Saved views are personal settings, so every role manages its own.
	crm.Resource("views", routing.Resource{Index: views.Index, Show: views.Show, Store: views.Store, Update: views.Update, Destroy: views.Destroy})

	crm.Get("/contacts/filters", contacts.Filters)
	crm.Get("/companies/filters", companies.Filters)
	crm.Get("/deals/filters", deals.Filters)
	crm.Get("/products/filters", products.Filters)
	crm.Get("/quotes/filters", quotes.Filters)
	crm.Get("/invoices/filters", invoices.Filters)
	crm.Get("/activities/filters", activities.Filters)
	// A module's active custom fields are read by every role; only admins
	// manage the definitions.
	crm.Get("/contacts/fields", fields.Active(custom.Contacts))
	crm.Get("/companies/fields", fields.Active(custom.Companies))
	crm.Get("/deals/fields", fields.Active(custom.Deals))
	crm.Get("/products/fields", fields.Active(custom.Products))
	crm.Get("/quotes/fields", fields.Active(custom.Quotes))
	crm.Get("/invoices/fields", fields.Active(custom.Invoices))
	crm.Get("/activities/fields", fields.Active(custom.Activities))
	admin.Get("/field-definitions", fields.Index)
	admin.Post("/field-definitions", fields.Store)
	admin.Put("/field-definitions/reorder", fields.Reorder)
	admin.Get("/field-definitions/{definition}", fields.Show)
	admin.Put("/field-definitions/{definition}", fields.Update)
	admin.Delete("/field-definitions/{definition}", fields.Destroy)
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

	crm.Resource("products", routing.Resource{Index: products.Index, Show: products.Show})
	write.Resource("products", routing.Resource{Store: products.Store, Update: products.Update})
	remove.Resource("products", routing.Resource{Destroy: products.Destroy})

	crm.Resource("quotes", routing.Resource{Index: quotes.Index, Show: quotes.Show})
	write.Resource("quotes", routing.Resource{Store: quotes.Store, Update: quotes.Update})
	remove.Resource("quotes", routing.Resource{Destroy: quotes.Destroy})
	write.Post("/quotes/{quote}/send", quotes.Send)
	write.Post("/quotes/{quote}/accept", quotes.Accept)
	write.Post("/quotes/{quote}/decline", quotes.Decline)
	write.Post("/quotes/{quote}/invoice", invoices.FromQuote)

	crm.Resource("invoices", routing.Resource{Index: invoices.Index, Show: invoices.Show})
	write.Resource("invoices", routing.Resource{Store: invoices.Store, Update: invoices.Update})
	remove.Resource("invoices", routing.Resource{Destroy: invoices.Destroy})
	write.Post("/invoices/{invoice}/send", invoices.Send)
	write.Post("/invoices/{invoice}/pay", invoices.Pay)
	write.Post("/invoices/{invoice}/void", invoices.Void)
}
