package deals

import (
	"slices"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/actions"
	"app/models"
)

type Filters struct {
	Q         string `json:"q"`
	Status    string `json:"status"`
	StageID   int64  `json:"stage_id"`
	CompanyID int64  `json:"company_id"`
	ContactID int64  `json:"contact_id"`
	OwnerID   int64  `json:"owner_id"`
}

type StoreDeal struct {
	Title           string     `json:"title"`
	CompanyID       *int64     `json:"company_id"`
	ContactID       *int64     `json:"contact_id"`
	PipelineStageID *int64     `json:"pipeline_stage_id"`
	OwnerID         *int64     `json:"owner_id"`
	AmountCents     int64      `json:"amount_cents"`
	Currency        string     `json:"currency"`
	ExpectedCloseOn *date.Date `json:"expected_close_on"`
	Notes           *string    `json:"notes"`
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
	filters, err := r.Query[Filters]()
	if err != nil {
		return web.Fail(err)
	}
	if filters.Status != "" && !slices.Contains(models.StageKinds, filters.Status) {
		return web.Invalid("status", "The selected status is invalid.")
	}

	query := model.Query[models.Deal]().With("company", "contact", "pipeline_stage", "owner").Latest("created_at").OrderByDesc("id")
	if filters.Q != "" {
		query = query.WhereLike("title", "%"+filters.Q+"%", false)
	}
	if filters.StageID != 0 {
		query = query.WhereEq("pipeline_stage_id", filters.StageID)
	}
	if filters.CompanyID != 0 {
		query = query.WhereEq("company_id", filters.CompanyID)
	}
	if filters.ContactID != 0 {
		query = query.WhereEq("contact_id", filters.ContactID)
	}
	if filters.OwnerID != 0 {
		query = query.WhereEq("owner_id", filters.OwnerID)
	}
	if filters.Status != "" {
		stageIDs, err := model.Query[models.PipelineStage]().WhereEq("kind", filters.Status).Pluck[int64](r, "id")
		if err != nil {
			return web.Fail(err)
		}
		query = query.WhereIn("pipeline_stage_id", stageIDs)
	}

	page, err := query.Paginate(r, r.Page(25))
	if err != nil {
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

	return web.JSON(map[string]any{"data": loaded})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreDeal]()
	if err != nil {
		return web.Fail(err)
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
	if err := model.Create(r, &deal); err != nil {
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

	err = model.Update(r, &deal, db.Values{
		"title": form.Title, "company_id": form.CompanyID, "contact_id": form.ContactID, "owner_id": form.OwnerID,
		"amount_cents": form.AmountCents, "currency": form.Currency, "expected_close_on": form.ExpectedCloseOn, "notes": form.Notes,
	})
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"data": deal})
}

func Destroy(r *web.Request) *web.Response {
	deal, err := model.FromRoute[models.Deal](r, "deal")
	if err != nil {
		return web.Fail(err)
	}

	if err := model.Delete(r, &deal); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
