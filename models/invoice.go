package models

import (
	"time"

	"go.laravel.com/date"
)

var InvoiceStatuses = []string{"draft", "sent", "paid", "void"}

type Invoice struct {
	ID         int64      `json:"id"`
	Number     string     `json:"number"`
	QuoteID    *int64     `json:"quote_id"`
	CompanyID  *int64     `json:"company_id"`
	ContactID  *int64     `json:"contact_id"`
	DealID     *int64     `json:"deal_id"`
	Status     string     `json:"status" db:",default"`
	Currency   string     `json:"currency" db:",default"`
	TotalCents int64      `json:"total_cents"`
	DueOn      *date.Date `json:"due_on"`
	PaidAt     *time.Time `json:"paid_at"`
	Notes      *string    `json:"notes"`
	CreatedAt  time.Time  `json:"created_at"`
	UpdatedAt  time.Time  `json:"updated_at"`

	// Custom holds this record's custom field values, keyed by field key.
	Custom map[string]any `json:"custom" db:"-"`

	Quote   *Quote        `json:"quote,omitzero" model:"belongs_to"`
	Company *Company      `json:"company,omitzero" model:"belongs_to"`
	Contact *Contact      `json:"contact,omitzero" model:"belongs_to"`
	Items   []InvoiceItem `json:"items,omitzero" model:"has_many"`
}

type InvoiceItem struct {
	ID             int64  `json:"id"`
	InvoiceID      int64  `json:"invoice_id"`
	ProductID      *int64 `json:"product_id"`
	Description    string `json:"description"`
	Quantity       int64  `json:"quantity"`
	UnitPriceCents int64  `json:"unit_price_cents"`

	Product *Product `json:"product,omitzero" model:"belongs_to"`
}
