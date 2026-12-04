package models

import "time"

type Product struct {
	ID          int64     `json:"id"`
	Sku         string    `json:"sku"`
	Name        string    `json:"name"`
	Description *string   `json:"description"`
	PriceCents  int64     `json:"price_cents"`
	Currency    string    `json:"currency" db:",default"`
	Active      bool      `json:"active" db:",default"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`

	// Custom holds this record's custom field values, keyed by field key.
	Custom map[string]any `json:"custom" db:"-"`
}
