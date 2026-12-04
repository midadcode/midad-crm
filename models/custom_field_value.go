package models

import (
	"time"

	"go.laravel.com/date"
)

// CustomFieldValue holds one record's value for one custom field. Each type
// writes exactly one value column, so filtering compares typed columns and
// the indexes stay usable:
//
//	value_text     text, long_text, email, phone, url, select
//	value_number   number
//	value_integer  money (minor units) and user (ID)
//	value_bool     boolean
//	value_date     date
//	value_at       datetime
//	value_json     multi_select (a JSON array of option values)
type CustomFieldValue struct {
	ID           int64      `json:"id"`
	DefinitionID int64      `json:"definition_id"`
	EntityID     int64      `json:"entity_id"`
	ValueText    *string    `json:"value_text"`
	ValueNumber  *float64   `json:"value_number"`
	ValueInteger *int64     `json:"value_integer"`
	ValueBool    *bool      `json:"value_bool"`
	ValueDate    *date.Date `json:"value_date"`
	ValueAt      *time.Time `json:"value_at"`
	ValueJSON    *string    `json:"value_json"`
	CreatedAt    time.Time  `json:"created_at"`
	UpdatedAt    time.Time  `json:"updated_at"`
}
