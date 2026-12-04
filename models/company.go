package models

import "time"

type Company struct {
	ID        int64     `json:"id"`
	Name      string    `json:"name"`
	Domain    *string   `json:"domain"`
	Industry  *string   `json:"industry"`
	Employees *int64    `json:"employees"`
	Phone     *string   `json:"phone"`
	City      *string   `json:"city"`
	Country   *string   `json:"country"`
	Notes     *string   `json:"notes"`
	OwnerID   *int64    `json:"owner_id"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`

	// Custom holds this record's custom field values, keyed by field key.
	Custom map[string]any `json:"custom" db:"-"`

	Owner    *User     `json:"owner,omitzero" model:"belongs_to"`
	Contacts []Contact `json:"contacts,omitzero" model:"has_many"`
	Deals    []Deal    `json:"deals,omitzero" model:"has_many"`
}
