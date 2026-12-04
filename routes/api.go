package routes

import (
	laravel "go.laravel.com"
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/custom"
	"app/handlers/activities"
	"app/handlers/activitycompletions"
	"app/handlers/apitokens"
	"app/handlers/companies"
	"app/handlers/contacts"
	"app/handlers/csvex"
	"app/handlers/deals"
	"app/handlers/dealstages"
	"app/handlers/fields"
	"app/handlers/invoices"
	"app/handlers/me"
	"app/handlers/pipeline"
	"app/handlers/pipelinestages"
	"app/handlers/products"
	"app/handlers/quotes"
	"app/handlers/summary"
	"app/handlers/tasks"
	"app/handlers/users"
	"app/handlers/views"
	access "app/middleware"
)

func API(route *routing.Router, cfg *config.Config) {
	route.Get("/version", version)

	read := route.Middleware(auth.Via(apitokens.User))
	write := read.Middleware(access.CanWrite{})
	remove := read.Middleware(access.CanDelete{})
	admin := read.Middleware(access.CanAdmin{})

	read.Get("/me", me.Show)
	read.Get("/summary", summary.Show)
	read.Get("/pipeline", pipeline.Show)
	read.Get("/pipeline-stages", pipelinestages.Index)
	read.Get("/users", users.Index)

	// Saved views are personal settings, so every role (including viewers)
	// manages its own; the handlers scope every change to the owner.
	read.Resource("views", routing.Resource{Index: views.Index, Show: views.Show, Store: views.Store, Update: views.Update, Destroy: views.Destroy})
	read.Get("/tasks", tasks.Index)
	read.Get("/contacts/export", csvex.ExportContacts)
	read.Get("/companies/export", csvex.ExportCompanies)
	read.Get("/contacts/filters", contacts.Filters)
	read.Get("/companies/filters", companies.Filters)
	read.Get("/deals/filters", deals.Filters)
	read.Get("/products/filters", products.Filters)
	read.Get("/quotes/filters", quotes.Filters)
	read.Get("/invoices/filters", invoices.Filters)
	read.Get("/activities/filters", activities.Filters)

	// A module's active custom fields are read by every role so the UI can
	// render forms, columns and detail panes; only admins change them.
	read.Get("/contacts/fields", fields.Active(custom.Contacts))
	read.Get("/companies/fields", fields.Active(custom.Companies))
	read.Get("/deals/fields", fields.Active(custom.Deals))
	read.Get("/products/fields", fields.Active(custom.Products))
	read.Get("/quotes/fields", fields.Active(custom.Quotes))
	read.Get("/invoices/fields", fields.Active(custom.Invoices))
	read.Get("/activities/fields", fields.Active(custom.Activities))

	// Custom field definitions are workspace configuration.
	admin.Get("/field-definitions", fields.Index)
	admin.Post("/field-definitions", fields.Store)
	admin.Put("/field-definitions/reorder", fields.Reorder)
	admin.Get("/field-definitions/{definition}", fields.Show)
	admin.Put("/field-definitions/{definition}", fields.Update)
	admin.Delete("/field-definitions/{definition}", fields.Destroy)
	write.Post("/contacts/import", csvex.ImportContacts)
	write.Post("/companies/import", csvex.ImportCompanies)

	read.Resource("products", routing.Resource{Index: products.Index, Show: products.Show})
	write.Resource("products", routing.Resource{Store: products.Store, Update: products.Update})
	remove.Resource("products", routing.Resource{Destroy: products.Destroy})

	read.Resource("quotes", routing.Resource{Index: quotes.Index, Show: quotes.Show})
	write.Resource("quotes", routing.Resource{Store: quotes.Store, Update: quotes.Update})
	remove.Resource("quotes", routing.Resource{Destroy: quotes.Destroy})
	write.Post("/quotes/{quote}/send", quotes.Send)
	write.Post("/quotes/{quote}/accept", quotes.Accept)
	write.Post("/quotes/{quote}/decline", quotes.Decline)
	write.Post("/quotes/{quote}/invoice", invoices.FromQuote)

	read.Resource("invoices", routing.Resource{Index: invoices.Index, Show: invoices.Show})
	write.Resource("invoices", routing.Resource{Store: invoices.Store, Update: invoices.Update})
	remove.Resource("invoices", routing.Resource{Destroy: invoices.Destroy})
	write.Post("/invoices/{invoice}/send", invoices.Send)
	write.Post("/invoices/{invoice}/pay", invoices.Pay)
	write.Post("/invoices/{invoice}/void", invoices.Void)

	read.Resource("companies", routing.Resource{Index: companies.Index, Show: companies.Show})
	write.Resource("companies", routing.Resource{Store: companies.Store, Update: companies.Update})
	remove.Resource("companies", routing.Resource{Destroy: companies.Destroy})

	read.Resource("contacts", routing.Resource{Index: contacts.Index, Show: contacts.Show})
	write.Resource("contacts", routing.Resource{Store: contacts.Store, Update: contacts.Update})
	remove.Resource("contacts", routing.Resource{Destroy: contacts.Destroy})

	read.Resource("deals", routing.Resource{Index: deals.Index, Show: deals.Show})
	write.Resource("deals", routing.Resource{Store: deals.Store, Update: deals.Update})
	remove.Resource("deals", routing.Resource{Destroy: deals.Destroy})
	write.Put("/deals/{deal}/stage", dealstages.Update)

	read.Resource("activities", routing.Resource{Index: activities.Index, Show: activities.Show})
	write.Resource("activities", routing.Resource{Store: activities.Store, Update: activities.Update})
	remove.Resource("activities", routing.Resource{Destroy: activities.Destroy})
	write.Post("/activities/{activity}/completion", activitycompletions.Store)
	write.Delete("/activities/{activity}/completion", activitycompletions.Destroy)
}

func version(*web.Request) *web.Response {
	return web.JSON(map[string]string{"laravel": laravel.Version})
}
