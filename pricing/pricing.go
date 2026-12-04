// Package pricing holds the line-item rules that quotes and invoices share.
// Both handlers need to validate the same lines and add up the same total, and
// keeping the rules here means neither handler package has to import the other
// to get them.
package pricing

import "fmt"

// Item is one line of a quote or an invoice as a client sends it.
type Item struct {
	ProductID      *int64 `json:"product_id"`
	Description    string `json:"description"`
	Quantity       int64  `json:"quantity"`
	UnitPriceCents int64  `json:"unit_price_cents"`
}

// Total validates a document's lines and returns its total in minor units. The
// message names the first line that cannot be used, with its 1-based position,
// so a client can point at the row.
func Total(items []Item) (int64, string) {
	var total int64
	for i, item := range items {
		if item.Description == "" {
			return 0, fmt.Sprintf("Item %d needs a description.", i+1)
		}
		if item.Quantity <= 0 {
			return 0, fmt.Sprintf("Item %d needs a quantity of at least 1.", i+1)
		}
		if item.UnitPriceCents < 0 {
			return 0, fmt.Sprintf("Item %d has a negative price.", i+1)
		}
		total += item.Quantity * item.UnitPriceCents
	}
	return total, ""
}
