package models

import "time"

var ActivityKinds = []string{"note", "call", "email", "meeting", "task"}

type Activity struct {
	ID           int64      `json:"id"`
	Kind         string     `json:"kind"`
	Subject      string     `json:"subject"`
	Body         *string    `json:"body"`
	ContactID    *int64     `json:"contact_id"`
	CompanyID    *int64     `json:"company_id"`
	DealID       *int64     `json:"deal_id"`
	DueAt        *time.Time `json:"due_at"`
	CompletedAt  *time.Time `json:"completed_at"`
	AssignedToID *int64     `json:"assigned_to_id"`
	CreatedAt    time.Time  `json:"created_at"`
	UpdatedAt    time.Time  `json:"updated_at"`

	// Custom holds this record's custom field values, keyed by field key.
	Custom map[string]any `json:"custom" db:"-"`

	AssignedTo *User `json:"assigned_to,omitzero" model:"belongs_to"`
}
