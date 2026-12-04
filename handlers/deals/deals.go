package deals

import (
	"context"
	"errors"
	"slices"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/actions"
	"app/custom"
	"app/filters"
	"app/models"
)

// FilterSpec is the deal list's filterable fields, served to the filter
// builder at /deals/filters and applied by Index. status and stage_id stay
// module-specific parameters: status maps stage kinds to stage IDs. Custom
// fields join the spec at request time.
var FilterSpec = filters.Spec{
	"title":             {Column: "title", Kind: filters.String},
	"amount_cents":      {Column: "amount_cents", Kind: filters.Integer},
	"currency":          {Column: "currency", Kind: filters.String},
	"pipeline_stage_id": {Column: "pipeline_stage_id", Kind: filters.Integer},
	"company_id":        {Column: "company_id", Kind: filters.Integer},
	"contact_id":        {Column: "contact_id", Kind: filters.Integer},
	"owner_id":          {Column: "owner_id", Kind: filters.Integer},
	"expected_close_on": {Column: "expected_close_on", Kind: filters.Date},
	"closed_at":         {Column: "closed_at", Kind: filters.DateTime},
	"created_at":        {Column: "created_at", Kind: filters.DateTime},
	"updated_at":        {Column: "updated_at", Kind: filters.DateTime},
}

// Filters lists the filterable fields and operators for the UI's filter
// builder, custom fields included.
func Filters(r *web.Request) *web.Response {
	spec, _, err := custom.FilterSpec(r, custom.Deals, FilterSpec)
	if err != nil {
		return web.Fail(err)
	}
	return web.JSON(map[string]any{"data": filters.Meta(spec)})
}

func setCustom(deal *models.Deal, values map[string]any) {
	deal.Custom = values
}

func attach(r *web.Request, defs []models.FieldDefinition, items []models.Deal) error {
	return custom.Attach(r, defs, items, func(d *models.Deal) int64 { return d.ID }, setCustom)
}

type listQuery struct {
	Q       string `json:"q"`
	Status  string `json:"status"`
	StageID int64  `json:"stage_id"`
}

type StoreDeal struct {
	Title           string         `json:"title"`
	CompanyID       *int64         `json:"company_id"`
	ContactID       *int64         `json:"contact_id"`
	PipelineStageID *int64         `json:"pipeline_stage_id"`
	OwnerID         *int64         `json:"owner_id"`
	AmountCents     int64          `json:"amount_cents"`
	Currency        string         `json:"currency"`
	ExpectedCloseOn *date.Date     `json:"expected_close_on"`
	Notes           *string        `json:"notes"`
	Custom          map[string]any `json:"custom"`
}

func (f *StoreDeal) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.CompanyID, model.Exists[models.Company]()),
		rule.Field(&f.ContactID, model.Exists[models.Contact]()),
		rule.Field(&f.PipelineStageID, model.Exists[models.PipelineStage]()),
		rule.Field(&f.OwnerID, model.Exists[models.User]()),
		rule.Field(&f.AmountCents, rule.Min(0)),
		rule.Field(&f.Currency, rule.Min(3), rule.Max(3), rule.Uppercase),
		rule.Field(&f.Notes, rule.Max(5000)),
	)
}

type UpdateDeal struct {
	Title           validation.Sometimes[string]     `json:"title"`
	CompanyID       validation.Sometimes[*int64]     `json:"company_id"`
	ContactID       validation.Sometimes[*int64]     `json:"contact_id"`
	OwnerID         validation.Sometimes[*int64]     `json:"owner_id"`
	AmountCents     validation.Sometimes[int64]      `json:"amount_cents"`
	Currency        validation.Sometimes[string]     `json:"currency"`
	ExpectedCloseOn validation.Sometimes[*date.Date] `json:"expected_close_on"`
	Notes           validation.Sometimes[*string]    `json:"notes"`
	Custom          map[string]any                   `json:"custom"`
}

func (f *UpdateDeal) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Title, rule.Required, rule.Max(255)),
		rule.Field(&f.CompanyID, model.Exists[models.Company]()),
		rule.Field(&f.ContactID, model.Exists[models.Contact]()),
		rule.Field(&f.OwnerID, model.Exists[models.User]()),
		rule.Field(&f.AmountCents, rule.Min(0)),
		rule.Field(&f.Currency, rule.Required, rule.Min(3), rule.Max(3), rule.Uppercase),
		rule.Field(&f.Notes, rule.Max(5000)),
	)
}

func Index(r *web.Request) *web.Response {
	input, err := r.Query[listQuery]()
	if err != nil {
		return web.Fail(err)
	}
	if input.Status != "" && !slices.Contains(models.StageKinds, input.Status) {
		return web.Invalid("status", "The selected status is invalid.")
	}
	spec, defs, err := custom.FilterSpec(r, custom.Deals, FilterSpec)
	if err != nil {
		return web.Fail(err)
	}
	clauses, err := filters.Parse(r.URL.Query(), spec)
	if err != nil {
		var invalid *filters.Error
		if errors.As(err, &invalid) {
			return web.Invalid(invalid.Field, invalid.Message)
		}
		return web.Fail(err)
	}

	query := model.Query[models.Deal]().With("company", "contact", "pipeline_stage", "owner").Latest("created_at").OrderByDesc("id")
	if input.Q != "" {
		query = query.WhereLike("title", "%"+input.Q+"%", false)
	}
	if input.StageID != 0 {
		query = query.WhereEq("pipeline_stage_id", input.StageID)
	}
	query = filters.Apply(query, clauses)
	if input.Status != "" {
		stageIDs, err := model.Query[models.PipelineStage]().WhereEq("kind", input.Status).Pluck[int64](r, "id")
		if err != nil {
			return web.Fail(err)
		}
		query = query.WhereIn("pipeline_stage_id", stageIDs)
	}
	if sort := r.URL.Query().Get("sort"); sort != "" {
		var ok bool
		query = query.Reorder()
		if query, ok = filters.Order(query, "deals", sort, spec); !ok {
			return web.Invalid("sort", "The sort field is not filterable on this module.")
		}
	}

	page, err := query.Paginate(r, r.Page(25))
	if err != nil {
		return web.Fail(err)
	}

	items := page.Items()
	if err := attach(r, defs, items); err != nil {
		return web.Fail(err)
	}

	return web.JSON(page)
}

func Show(r *web.Request) *web.Response {
	deal, err := model.FromRoute[models.Deal](r, "deal")
	if err != nil {
		return web.Fail(err)
	}

	loaded, err := model.Query[models.Deal]().With("company", "contact", "pipeline_stage", "activities", "owner").Find(r, deal.ID)
	if err != nil {
		return web.Fail(err)
	}

	defs, err := custom.Definitions(r, custom.Deals)
	if err != nil {
		return web.Fail(err)
	}
	if err := custom.AttachOne(r, defs, &loaded, loaded.ID, setCustom); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": loaded})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreDeal]()
	if err != nil {
		return web.Fail(err)
	}

	defs, err := custom.Definitions(r, custom.Deals)
	if err != nil {
		return web.Fail(err)
	}
	values, invalid := custom.Validate(r, defs, form.Custom, false)
	if len(invalid) > 0 {
		return web.InvalidErrors(invalid)
	}

	var stage models.PipelineStage
	if form.PipelineStageID != nil {
		stage, err = model.Find[models.PipelineStage](r, *form.PipelineStageID)
	} else {
		stage, err = actions.FirstOpenStage(r)
	}
	if err != nil {
		return web.Fail(err)
	}

	deal := models.Deal{
		Title: form.Title, CompanyID: form.CompanyID, ContactID: form.ContactID, PipelineStageID: stage.ID,
		OwnerID: form.OwnerID, AmountCents: form.AmountCents, Currency: form.Currency,
		ExpectedCloseOn: form.ExpectedCloseOn, Notes: form.Notes,
	}
	if deal.Currency == "" {
		deal.Currency = "EGP"
	}
	if stage.Closed() {
		now := date.Now(r)
		deal.ClosedAt = &now
	}
	if err := custom.Create(r, defs, &deal, func(d *models.Deal) int64 { return d.ID }, values); err != nil {
		return web.Fail(err)
	}
	if err := custom.AttachOne(r, defs, &deal, deal.ID, setCustom); err != nil {
		return web.Fail(err)
	}

	return web.Created(map[string]any{"data": deal})
}

func Update(r *web.Request) *web.Response {
	deal, err := model.FromRoute[models.Deal](r, "deal")
	if err != nil {
		return web.Fail(err)
	}

	form, err := r.Validate[UpdateDeal]()
	if err != nil {
		return web.Fail(err)
	}

	defs, err := custom.Definitions(r, custom.Deals)
	if err != nil {
		return web.Fail(err)
	}
	values, invalid := custom.Validate(r, defs, form.Custom, true)
	if len(invalid) > 0 {
		return web.InvalidErrors(invalid)
	}

	err = custom.Update(r, defs, deal.ID, values, func(ctx context.Context) error {
		return model.Update(ctx, &deal, db.Values{
			"title": form.Title, "company_id": form.CompanyID, "contact_id": form.ContactID, "owner_id": form.OwnerID,
			"amount_cents": form.AmountCents, "currency": form.Currency, "expected_close_on": form.ExpectedCloseOn, "notes": form.Notes,
		})
	})
	if err != nil {
		return web.Fail(err)
	}
	if err := custom.AttachOne(r, defs, &deal, deal.ID, setCustom); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": deal})
}

func Destroy(r *web.Request) *web.Response {
	deal, err := model.FromRoute[models.Deal](r, "deal")
	if err != nil {
		return web.Fail(err)
	}

	err = db.Transaction(r, func(ctx context.Context) error {
		if err := model.Delete(ctx, &deal); err != nil {
			return err
		}
		return custom.Delete(ctx, custom.Deals, deal.ID)
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
