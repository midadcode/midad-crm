package models

import (
	"time"

	"go.laravel.com/date"
)

var QuoteStatuses = []string{"draft", "sent", "accepted", "declined"}

type Quote struct {
	ID         int64      `json:"id"`
	Number     string     `json:"number"`
	CompanyID  *int64     `json:"company_id"`
	ContactID  *int64     `json:"contact_id"`
	DealID     *int64     `json:"deal_id"`
	Status     string     `json:"status" db:",default"`
	Currency   string     `json:"currency" db:",default"`
	TotalCents int64      `json:"total_cents"`
	ValidUntil *date.Date `json:"valid_until"`
	Notes      *string    `json:"notes"`
	CreatedAt  time.Time  `json:"created_at"`
	UpdatedAt  time.Time  `json:"updated_at"`

	// Custom holds this record's custom field values, keyed by field key.
	Custom map[string]any `json:"custom" db:"-"`

	Company *Company    `json:"company,omitzero" model:"belongs_to"`
	Contact *Contact    `json:"contact,omitzero" model:"belongs_to"`
	Deal    *Deal       `json:"deal,omitzero" model:"belongs_to"`
	Items   []QuoteItem `json:"items,omitzero" model:"has_many"`
}

type QuoteItem struct {
	ID             int64  `json:"id"`
	QuoteID        int64  `json:"quote_id"`
	ProductID      *int64 `json:"product_id"`
	Description    string `json:"description"`
	Quantity       int64  `json:"quantity"`
	UnitPriceCents int64  `json:"unit_price_cents"`

	Product *Product `json:"product,omitzero" model:"belongs_to"`
}
