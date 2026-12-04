package models

import (
	"time"

	"go.laravel.com/db"
)

// Custom field types. Each one decides how its value is validated, stored,
// filtered and serialized.
const (
	FieldText        = "text"
	FieldLongText    = "long_text"
	FieldNumber      = "number"
	FieldMoney       = "money"
	FieldDate        = "date"
	FieldDateTime    = "datetime"
	FieldBoolean     = "boolean"
	FieldSelect      = "select"
	FieldMultiSelect = "multi_select"
	FieldEmail       = "email"
	FieldPhone       = "phone"
	FieldURL         = "url"
	FieldUser        = "user"
)

// FieldTypes lists every custom field type an admin can define.
var FieldTypes = []string{
	FieldText, FieldLongText, FieldNumber, FieldMoney, FieldDate, FieldDateTime,
	FieldBoolean, FieldSelect, FieldMultiSelect, FieldEmail, FieldPhone, FieldURL, FieldUser,
}

// FieldOption is one choice of a select or multi-select field.
type FieldOption struct {
	Value   string `json:"value"`
	LabelEn string `json:"label_en"`
	LabelAr string `json:"label_ar"`
}

// FieldDefinition describes one custom field of a module. Values live in
// custom_field_values keyed by this row's ID, so renaming a field never
// touches the records that already carry a value.
type FieldDefinition struct {
	ID           int64                   `json:"id"`
	Module       string                  `json:"module"`
	Key          string                  `json:"key"`
	LabelEn      string                  `json:"label_en"`
	LabelAr      string                  `json:"label_ar"`
	Type         string                  `json:"type"`
	Required     bool                    `json:"required" db:",default"`
	DefaultValue *db.JSON[any]           `json:"default_value"`
	Options      *db.JSON[[]FieldOption] `json:"options"`
	Position     int64                   `json:"position" db:",default"`
	Active       bool                    `json:"active" db:",default"`
	ShowInList   bool                    `json:"show_in_list" db:",default"`
	ShowInDetail bool                    `json:"show_in_detail" db:",default"`
	ShowInFilter bool                    `json:"show_in_filter" db:",default"`
	CreatedAt    time.Time               `json:"created_at"`
	UpdatedAt    time.Time               `json:"updated_at"`
}
