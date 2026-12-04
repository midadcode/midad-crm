// Package pages renders the Inertia shells of the web app. The pages load their
// data from the same JSON handlers the API uses, mounted under /app-api.
package pages

import (
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Dashboard(r *web.Request) *web.Response     { return inertia.Render("Dashboard") }
func Pipeline(r *web.Request) *web.Response      { return inertia.Render("Pipeline") }
func Deals(r *web.Request) *web.Response         { return inertia.Render("Deals/Index") }
func Contacts(r *web.Request) *web.Response      { return inertia.Render("Contacts/Index") }
func Companies(r *web.Request) *web.Response     { return inertia.Render("Companies/Index") }
func Tasks(r *web.Request) *web.Response         { return inertia.Render("Tasks") }
func Reports(r *web.Request) *web.Response       { return inertia.Render("Reports") }
func FieldSettings(r *web.Request) *web.Response { return inertia.Render("Settings/Fields") }
func Activities(r *web.Request) *web.Response {
	return inertia.Render("Activities/Index")
}

func Deal(r *web.Request) *web.Response {
	deal, err := model.FromRoute[models.Deal](r, "deal")
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Deals/Show", inertia.Props{"id": deal.ID})
}

func Contact(r *web.Request) *web.Response {
	contact, err := model.FromRoute[models.Contact](r, "contact")
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Contacts/Show", inertia.Props{"id": contact.ID})
}

func Company(r *web.Request) *web.Response {
	company, err := model.FromRoute[models.Company](r, "company")
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Companies/Show", inertia.Props{"id": company.ID})
}

func Gallery(r *web.Request) *web.Response  { return inertia.Render("Gallery") }
func Products(r *web.Request) *web.Response { return inertia.Render("Products/Index") }

func Product(r *web.Request) *web.Response {
	product, err := model.FromRoute[models.Product](r, "product")
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Products/Show", inertia.Props{"id": product.ID})
}
func Quotes(r *web.Request) *web.Response   { return inertia.Render("Quotes/Index") }
func Invoices(r *web.Request) *web.Response { return inertia.Render("Invoices/Index") }

func Quote(r *web.Request) *web.Response {
	quote, err := model.FromRoute[models.Quote](r, "quote")
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Quotes/Show", inertia.Props{"id": quote.ID})
}

func Invoice(r *web.Request) *web.Response {
	invoice, err := model.FromRoute[models.Invoice](r, "invoice")
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Invoices/Show", inertia.Props{"id": invoice.ID})
}
