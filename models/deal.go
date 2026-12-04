package models

import (
	"time"

	"go.laravel.com/date"
)

type Deal struct {
	ID              int64      `json:"id"`
	Title           string     `json:"title"`
	CompanyID       *int64     `json:"company_id"`
	ContactID       *int64     `json:"contact_id"`
	PipelineStageID int64      `json:"pipeline_stage_id"`
	OwnerID         *int64     `json:"owner_id"`
	AmountCents     int64      `json:"amount_cents"`
	Currency        string     `json:"currency" db:",default"`
	ExpectedCloseOn *date.Date `json:"expected_close_on"`
	ClosedAt        *time.Time `json:"closed_at"`
	Notes           *string    `json:"notes"`
	CreatedAt       time.Time  `json:"created_at"`
	UpdatedAt       time.Time  `json:"updated_at"`

	// Custom holds this record's custom field values, keyed by field key.
	Custom map[string]any `json:"custom" db:"-"`

	Company       *Company       `json:"company,omitzero" model:"belongs_to"`
	Contact       *Contact       `json:"contact,omitzero" model:"belongs_to"`
	Owner         *User          `json:"owner,omitzero" model:"belongs_to"`
	PipelineStage *PipelineStage `json:"stage,omitzero" model:"belongs_to,foreign_key=pipeline_stage_id"`
	Activities    []Activity     `json:"activities,omitzero" model:"has_many"`
}
