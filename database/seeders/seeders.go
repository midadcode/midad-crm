package seeders

import (
	"context"
	"errors"
	"os"
	"time"

	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/actions"
	"app/custom"
	"app/database/factories"
	"app/models"
)

var All = []laravel.Seeder{
	{Name: "database", Run: database},
}

func database(ctx context.Context) error {
	// Never seed over a production database that already has users: the demo
	// deploy seeds a fresh production database (no users yet), and anything
	// else needs an explicit CRM_SEED_FORCE=1.
	if config.From(ctx).App.Env == config.Production && os.Getenv("CRM_SEED_FORCE") != "1" {
		users, err := model.Query[models.User]().Count(ctx)
		if err != nil {
			return err
		}
		if users > 0 {
			return errors.New("seeding is refused: this production database already has users (set CRM_SEED_FORCE=1 to override)")
		}
	}

	user, err := factories.User.Create(ctx, func(user *models.User) {
		user.Name = "Midad Admin"
		user.Email = "admin@midad.dev"
		user.Role = models.RoleAdmin
	})
	if err != nil {
		return err
	}

	if token := os.Getenv("CRM_SEED_TOKEN"); token != "" {
		if _, err := actions.StoreToken(ctx, &user, "seed", token, 0); err != nil {
			return err
		}
	}

	member, err := factories.User.Create(ctx, func(member *models.User) {
		member.Name = "Layla Nasser"
		member.Email = "layla@midad.dev"
		member.Role = models.RoleMember
	})
	if err != nil {
		return err
	}

	stages, err := seedStages(ctx)
	if err != nil {
		return err
	}

	return seedDemoData(ctx, stages, user, member)
}

func seedStages(ctx context.Context) (map[string]models.PipelineStage, error) {
	definitions := []models.PipelineStage{
		{Name: "Lead", Position: 1, Probability: 10, Kind: models.StageOpen},
		{Name: "Qualified", Position: 2, Probability: 30, Kind: models.StageOpen},
		{Name: "Proposal", Position: 3, Probability: 60, Kind: models.StageOpen},
		{Name: "Negotiation", Position: 4, Probability: 80, Kind: models.StageOpen},
		{Name: "Won", Position: 5, Probability: 100, Kind: models.StageWon},
		{Name: "Lost", Position: 6, Probability: 0, Kind: models.StageLost},
	}

	stages := map[string]models.PipelineStage{}
	for _, stage := range definitions {
		if err := model.Create(ctx, &stage); err != nil {
			return nil, err
		}
		stages[stage.Name] = stage
	}

	return stages, nil
}

func seedDemoData(ctx context.Context, stages map[string]models.PipelineStage, admin, member models.User) error {
	now := date.Now(ctx)

	nile, err := factories.Company.Create(ctx, func(c *models.Company) {
		c.Name = "Nile Logistics"
		c.Domain = new("nilelogistics.example")
		c.Industry = new("Logistics")
		c.Employees = new(int64(120))
		c.OwnerID = &admin.ID
	})
	if err != nil {
		return err
	}

	delta, err := factories.Company.Create(ctx, func(c *models.Company) {
		c.Name = "Delta Foods"
		c.Industry = new("Food & Beverage")
		c.City = new("Mansoura")
		c.Employees = new(int64(45))
		c.OwnerID = &member.ID
	})
	if err != nil {
		return err
	}

	sara, err := factories.Contact.Create(ctx, func(c *models.Contact) {
		c.CompanyID = &nile.ID
		c.FirstName, c.LastName, c.Email = "Sara", "Hassan", "sara@nilelogistics.example"
		c.JobTitle = new("Head of Operations")
		c.Status = "prospect"
		c.OwnerID = &admin.ID
	})
	if err != nil {
		return err
	}

	omar, err := factories.Contact.Create(ctx, func(c *models.Contact) {
		c.CompanyID = &delta.ID
		c.FirstName, c.LastName, c.Email = "Omar", "Farouk", "omar@deltafoods.example"
		c.JobTitle = new("Owner")
		c.Status = "customer"
		c.OwnerID = &member.ID
	})
	if err != nil {
		return err
	}

	rollout, err := factories.Deal.Create(ctx, func(d *models.Deal) {
		d.Title = "Fleet tracking rollout"
		d.CompanyID, d.ContactID = &nile.ID, &sara.ID
		d.PipelineStageID = stages["Proposal"].ID
		d.OwnerID = &admin.ID
		d.AmountCents = 45000000
	})
	if err != nil {
		return err
	}

	_, err = factories.Deal.Create(ctx, func(d *models.Deal) {
		d.Title = "Annual support plan"
		d.CompanyID, d.ContactID = &delta.ID, &omar.ID
		d.PipelineStageID = stages["Won"].ID
		d.OwnerID = &member.ID
		d.AmountCents = 12000000
		d.ClosedAt = &now
	})
	if err != nil {
		return err
	}

	due := now.Add(48 * time.Hour)
	_, err = factories.Activity.Create(ctx, func(a *models.Activity) {
		a.Kind, a.Subject = "call", "Walk Sara through the proposal"
		a.DealID, a.ContactID, a.CompanyID = &rollout.ID, &sara.ID, &nile.ID
		a.DueAt = &due
		a.AssignedToID = &admin.ID
	})
	if err != nil {
		return err
	}

	overdue := now.Add(-24 * time.Hour)
	_, err = factories.Activity.Create(ctx, func(a *models.Activity) {
		a.Kind, a.Subject = "task", "Send Omar the renewal quote"
		a.ContactID, a.CompanyID = &omar.ID, &delta.ID
		a.DueAt = &overdue
		a.AssignedToID = &member.ID
	})
	if err != nil {
		return err
	}

	tracking, err := factories.Product.Create(ctx, func(p *models.Product) {
		p.Sku, p.Name = "TRACK-PRO", "Fleet Tracking Pro"
		p.PriceCents = 250000
	})
	if err != nil {
		return err
	}

	quote := models.Quote{
		Number: "Q-0001", CompanyID: &nile.ID, ContactID: &sara.ID, DealID: &rollout.ID,
		Status: "sent", Currency: "EGP", TotalCents: 2 * tracking.PriceCents,
	}
	if err := model.Create(ctx, &quote); err != nil {
		return err
	}

	if err := model.Create(ctx, &models.QuoteItem{
		QuoteID: quote.ID, ProductID: &tracking.ID, Description: tracking.Name,
		Quantity: 2, UnitPriceCents: tracking.PriceCents,
	}); err != nil {
		return err
	}

	if err := seedCommerceDemo(ctx, stages, now, admin, member, nile, delta, sara, omar); err != nil {
		return err
	}

	if os.Getenv("CRM_SEED_CUSTOM_FIELDS") == "1" {
		return seedCustomFields(ctx, sara, omar, rollout)
	}

	return nil
}

// seedCommerceDemo fills the demo account with believable Egyptian businesses,
// deals across the pipeline, and quotes and invoices in EGP, so the deployed
// demo opens on a living dashboard instead of an empty shell.
func seedCommerceDemo(ctx context.Context, stages map[string]models.PipelineStage, now time.Time, admin, member models.User, nile, delta models.Company, sara, omar models.Contact) error {
	textile, err := factories.Company.Create(ctx, func(c *models.Company) {
		c.Name = "Cairo Textile Mills"
		c.Industry = new("Textiles")
		c.City = new("Cairo")
		c.Employees = new(int64(340))
		c.OwnerID = &admin.ID
	})
	if err != nil {
		return err
	}

	pharma, err := factories.Company.Create(ctx, func(c *models.Company) {
		c.Name = "Alexandria Pharma Group"
		c.Industry = new("Pharmaceuticals")
		c.City = new("Alexandria")
		c.Employees = new(int64(210))
		c.OwnerID = &member.ID
	})
	if err != nil {
		return err
	}

	resorts, err := factories.Company.Create(ctx, func(c *models.Company) {
		c.Name = "Red Sea Resorts"
		c.Industry = new("Hospitality")
		c.City = new("Hurghada")
		c.Employees = new(int64(85))
		c.OwnerID = &admin.ID
	})
	if err != nil {
		return err
	}

	mahmoud, err := factories.Contact.Create(ctx, func(c *models.Contact) {
		c.CompanyID = &textile.ID
		c.FirstName, c.LastName, c.Email = "Mahmoud", "El-Sayed", "mahmoud@cairotextile.example"
		c.JobTitle = new("Procurement Manager")
		c.Status = "prospect"
		c.OwnerID = &admin.ID
	})
	if err != nil {
		return err
	}

	dina, err := factories.Contact.Create(ctx, func(c *models.Contact) {
		c.CompanyID = &pharma.ID
		c.FirstName, c.LastName, c.Email = "Dina", "Abdelrahman", "dina@alexpharma.example"
		c.JobTitle = new("Chief Financial Officer")
		c.Status = "lead"
		c.OwnerID = &member.ID
	})
	if err != nil {
		return err
	}

	karim, err := factories.Contact.Create(ctx, func(c *models.Contact) {
		c.CompanyID = &resorts.ID
		c.FirstName, c.LastName, c.Email = "Karim", "Adel", "karim@redsearesorts.example"
		c.JobTitle = new("General Manager")
		c.Status = "customer"
		c.OwnerID = &admin.ID
	})
	if err != nil {
		return err
	}

	_, err = factories.Contact.Create(ctx, func(c *models.Contact) {
		c.CompanyID = &nile.ID
		c.FirstName, c.LastName, c.Email = "Youssef", "Naguib", "youssef@nilelogistics.example"
		c.JobTitle = new("IT Director")
		c.Status = "lead"
		c.OwnerID = &member.ID
	})
	if err != nil {
		return err
	}

	pilot, err := factories.Deal.Create(ctx, func(d *models.Deal) {
		d.Title = "Warehouse automation pilot"
		d.CompanyID, d.ContactID = &textile.ID, &mahmoud.ID
		d.PipelineStageID = stages["Qualified"].ID
		d.OwnerID = &member.ID
		d.AmountCents = 78000000 // 780,000 EGP
	})
	if err != nil {
		return err
	}

	_, err = factories.Deal.Create(ctx, func(d *models.Deal) {
		d.Title = "Inventory system integration"
		d.CompanyID, d.ContactID = &pharma.ID, &dina.ID
		d.PipelineStageID = stages["Lead"].ID
		d.OwnerID = &admin.ID
		d.AmountCents = 32000000 // 320,000 EGP
	})
	if err != nil {
		return err
	}

	renewal, err := factories.Deal.Create(ctx, func(d *models.Deal) {
		d.Title = "Booking platform renewal"
		d.CompanyID, d.ContactID = &resorts.ID, &karim.ID
		d.PipelineStageID = stages["Negotiation"].ID
		d.OwnerID = &member.ID
		d.AmountCents = 56000000 // 560,000 EGP
	})
	if err != nil {
		return err
	}

	_, err = factories.Deal.Create(ctx, func(d *models.Deal) {
		d.Title = "Cold-chain monitoring"
		d.CompanyID, d.ContactID = &delta.ID, &omar.ID
		d.PipelineStageID = stages["Lost"].ID
		d.OwnerID = &admin.ID
		d.AmountCents = 15000000 // 150,000 EGP
		d.ClosedAt = &now
	})
	if err != nil {
		return err
	}

	today := now.Add(3 * time.Hour)
	_, err = factories.Activity.Create(ctx, func(a *models.Activity) {
		a.Kind, a.Subject = "task", "Prepare the warehouse pilot demo"
		a.DealID, a.ContactID, a.CompanyID = &pilot.ID, &mahmoud.ID, &textile.ID
		a.DueAt = &today
		a.AssignedToID = &admin.ID
	})
	if err != nil {
		return err
	}

	nextWeek := now.Add(5 * 24 * time.Hour)
	_, err = factories.Activity.Create(ctx, func(a *models.Activity) {
		a.Kind, a.Subject = "meeting", "Quarterly review with Karim"
		a.DealID, a.ContactID, a.CompanyID = &renewal.ID, &karim.ID, &resorts.ID
		a.DueAt = &nextWeek
		a.AssignedToID = &member.ID
	})
	if err != nil {
		return err
	}

	yesterday := now.Add(-26 * time.Hour)
	_, err = factories.Activity.Create(ctx, func(a *models.Activity) {
		a.Kind, a.Subject = "task", "Send the onboarding pack to Delta Foods"
		a.ContactID, a.CompanyID = &omar.ID, &delta.ID
		a.DueAt = &yesterday
		a.CompletedAt = &yesterday
		a.AssignedToID = &member.ID
	})
	if err != nil {
		return err
	}

	support, err := factories.Product.Create(ctx, func(p *models.Product) {
		p.Sku, p.Name = "SUP-ANNUAL", "Annual Support Plan"
		p.PriceCents = 6000000 // 60,000 EGP
	})
	if err != nil {
		return err
	}

	setup, err := factories.Product.Create(ctx, func(p *models.Product) {
		p.Sku, p.Name = "WMS-SETUP", "Warehouse Setup & Integration"
		p.PriceCents = 18000000 // 180,000 EGP
	})
	if err != nil {
		return err
	}

	validUntil := date.Of(now.Add(14 * 24 * time.Hour))
	draft := models.Quote{
		Number: "Q-0002", CompanyID: &resorts.ID, ContactID: &karim.ID, DealID: &renewal.ID,
		Status: "draft", Currency: "EGP", ValidUntil: &validUntil,
		TotalCents: support.PriceCents + setup.PriceCents,
	}
	if err := model.Create(ctx, &draft); err != nil {
		return err
	}
	if err := model.Create(ctx, &models.QuoteItem{
		QuoteID: draft.ID, ProductID: &support.ID, Description: support.Name,
		Quantity: 1, UnitPriceCents: support.PriceCents,
	}); err != nil {
		return err
	}
	if err := model.Create(ctx, &models.QuoteItem{
		QuoteID: draft.ID, ProductID: &setup.ID, Description: setup.Name,
		Quantity: 1, UnitPriceCents: setup.PriceCents,
	}); err != nil {
		return err
	}

	paidOn := now.Add(-3 * 24 * time.Hour)
	paidDue := date.Of(paidOn)
	paid := models.Invoice{
		Number: "INV-0001", CompanyID: &delta.ID, ContactID: &omar.ID,
		Status: "paid", Currency: "EGP", TotalCents: 2 * support.PriceCents,
		DueOn: &paidDue, PaidAt: &paidOn,
	}
	if err := model.Create(ctx, &paid); err != nil {
		return err
	}
	if err := model.Create(ctx, &models.InvoiceItem{
		InvoiceID: paid.ID, ProductID: &support.ID, Description: support.Name,
		Quantity: 2, UnitPriceCents: support.PriceCents,
	}); err != nil {
		return err
	}

	sentDue := date.Of(now.Add(14 * 24 * time.Hour))
	sent := models.Invoice{
		Number: "INV-0002", CompanyID: &nile.ID, ContactID: &sara.ID,
		Status: "sent", Currency: "EGP", TotalCents: setup.PriceCents,
		DueOn: &sentDue,
	}
	if err := model.Create(ctx, &sent); err != nil {
		return err
	}

	return model.Create(ctx, &models.InvoiceItem{
		InvoiceID: sent.ID, ProductID: &setup.ID, Description: setup.Name,
		Quantity: 1, UnitPriceCents: setup.PriceCents,
	})
}

// seedCustomFields adds example custom fields and values, so the UI can be
// built against definitions and records that look like a customer's own
// configuration. It is opt-in through CRM_SEED_CUSTOM_FIELDS=1.
func seedCustomFields(ctx context.Context, sara, omar models.Contact, rollout models.Deal) error {
	choices := func(values ...models.FieldOption) *db.JSON[[]models.FieldOption] {
		options := db.NewJSON(values)
		return &options
	}
	defaultValue := func(value any) *db.JSON[any] {
		fallback := db.NewJSON(value)
		return &fallback
	}

	definitions := []models.FieldDefinition{
		{
			Module: custom.Contacts, Key: "preferred_language", LabelEn: "Preferred language", LabelAr: "اللغة المفضلة",
			Type: models.FieldSelect, Position: 1, Active: true,
			ShowInList: true, ShowInDetail: true, ShowInFilter: true,
			Options: choices(
				models.FieldOption{Value: "ar", LabelEn: "Arabic", LabelAr: "العربية"},
				models.FieldOption{Value: "en", LabelEn: "English", LabelAr: "الإنجليزية"},
			),
			DefaultValue: defaultValue("ar"),
		},
		{
			Module: custom.Contacts, Key: "linkedin_url", LabelEn: "LinkedIn profile", LabelAr: "ملف لينكد إن",
			Type: models.FieldURL, Position: 2, Active: true,
			ShowInList: false, ShowInDetail: true, ShowInFilter: true,
		},
		{
			Module: custom.Deals, Key: "budget_approved", LabelEn: "Budget approved", LabelAr: "تم اعتماد الميزانية",
			Type: models.FieldBoolean, Position: 1, Active: true,
			ShowInList: true, ShowInDetail: true, ShowInFilter: true,
		},
		{
			Module: custom.Deals, Key: "procurement_stage", LabelEn: "Procurement stage", LabelAr: "مرحلة الشراء",
			Type: models.FieldSelect, Position: 2, Active: true,
			ShowInList: true, ShowInDetail: true, ShowInFilter: true,
			Options: choices(
				models.FieldOption{Value: "legal", LabelEn: "Legal review", LabelAr: "مراجعة قانونية"},
				models.FieldOption{Value: "finance", LabelEn: "Finance approval", LabelAr: "اعتماد مالي"},
				models.FieldOption{Value: "signed", LabelEn: "Signed", LabelAr: "تم التوقيع"},
			),
		},
	}
	for i := range definitions {
		if err := model.Create(ctx, &definitions[i]); err != nil {
			return err
		}
	}

	contactFields := definitions[:2]
	dealFields := definitions[2:]

	if err := custom.Save(ctx, contactFields, sara.ID, map[string]any{
		"preferred_language": "en",
		"linkedin_url":       "https://www.linkedin.com/in/sara-hassan",
	}); err != nil {
		return err
	}
	if err := custom.Save(ctx, contactFields, omar.ID, map[string]any{
		"preferred_language": "ar",
	}); err != nil {
		return err
	}

	return custom.Save(ctx, dealFields, rollout.ID, map[string]any{
		"budget_approved":   true,
		"procurement_stage": "finance",
	})
}
