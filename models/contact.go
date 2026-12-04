package models

import "time"

var ContactStatuses = []string{"lead", "prospect", "customer", "churned"}

type Contact struct {
	ID         int64     `json:"id"`
	CompanyID  *int64    `json:"company_id"`
	FirstName  string    `json:"first_name"`
	LastName   string    `json:"last_name"`
	Email      string    `json:"email"`
	Phone      *string   `json:"phone"`
	JobTitle   *string   `json:"job_title"`
	LeadSource *string   `json:"lead_source"`
	Status     string    `json:"status" db:",default"`
	Notes      *string   `json:"notes"`
	OwnerID    *int64    `json:"owner_id"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`

	// Custom holds this record's custom field values, keyed by field key.
	Custom map[string]any `json:"custom" db:"-"`

	Company *Company `json:"company,omitzero" model:"belongs_to"`
	Owner   *User    `json:"owner,omitzero" model:"belongs_to"`
}
