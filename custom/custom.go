// Package custom holds the per-module custom field machinery: the definitions
// admins manage, the typed values records carry, and the wiring that makes a
// custom key behave like a built-in column in validation, serialization and
// filtering.
//
// A definition belongs to one module and names its type. Values live in
// custom_field_values, one row per record and definition, with one typed
// value column per field type. Because values point at the definition ID
// rather than at its key, renaming a field leaves stored values untouched and
// deleting a definition removes exactly its own values.
package custom

import (
	"context"
	"encoding/json"
	"fmt"
	"maps"
	"net/mail"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"

	"app/filters"
	"app/models"
)

// The modules that accept custom fields. They match the API's list endpoints.
const (
	Contacts   = "contacts"
	Companies  = "companies"
	Deals      = "deals"
	Products   = "products"
	Quotes     = "quotes"
	Invoices   = "invoices"
	Activities = "activities"
)

// Modules lists every module that accepts custom fields.
var Modules = []string{Contacts, Companies, Deals, Products, Quotes, Invoices, Activities}

// reserved lists the names a custom field may not take, because the record
// already uses them for a column or for the custom object itself.
var reserved = map[string][]string{
	Contacts: {
		"id", "company_id", "first_name", "last_name", "email", "phone", "job_title",
		"lead_source", "status", "notes", "owner_id", "created_at", "updated_at", "custom",
	},
	Companies: {
		"id", "name", "domain", "industry", "employees", "phone", "city", "country",
		"notes", "owner_id", "created_at", "updated_at", "custom",
	},
	Deals: {
		"id", "title", "company_id", "contact_id", "pipeline_stage_id", "owner_id",
		"amount_cents", "currency", "expected_close_on", "closed_at", "notes",
		"created_at", "updated_at", "custom",
	},
	Products: {
		"id", "sku", "name", "description", "price_cents", "currency", "active",
		"created_at", "updated_at", "custom",
	},
	Quotes: {
		"id", "number", "company_id", "contact_id", "deal_id", "status", "currency",
		"total_cents", "valid_until", "notes", "created_at", "updated_at", "custom",
	},
	Invoices: {
		"id", "number", "quote_id", "company_id", "contact_id", "deal_id", "status",
		"currency", "total_cents", "due_on", "paid_at", "notes", "created_at",
		"updated_at", "custom",
	},
	Activities: {
		"id", "kind", "subject", "body", "contact_id", "company_id", "deal_id",
		"due_at", "completed_at", "assigned_to_id", "created_at", "updated_at", "custom",
	},
}

// KeyPattern is the shape of a field key: a snake_case identifier, so a key
// reads the same in a query string as a column name would.
var KeyPattern = regexp.MustCompile(`^[a-z][a-z0-9_]*$`)

// ValidModule reports whether module accepts custom fields.
func ValidModule(module string) bool {
	return slices.Contains(Modules, module)
}

// Reserved lists the keys a module's custom fields may not take.
func Reserved(module string) []string {
	return slices.Clone(reserved[module])
}

// KeyProblem reports why key cannot be a field key on module, or "" when it
// can.
func KeyProblem(module, key string) string {
	if !ValidModule(module) {
		return "The selected module is invalid."
	}
	if !KeyPattern.MatchString(key) {
		return "The key must be lowercase letters, digits and underscores, starting with a letter."
	}
	if slices.Contains(reserved[module], key) {
		return fmt.Sprintf("%q is already a field on this module.", key)
	}
	return ""
}

// Slug turns a label into a field key candidate: lowercase words joined by
// underscores, with anything else dropped.
func Slug(label string) string {
	var b strings.Builder
	underscore := false
	for _, r := range strings.ToLower(label) {
		switch {
		case r >= 'a' && r <= 'z', r >= '0' && r <= '9':
			if underscore && b.Len() > 0 {
				b.WriteByte('_')
			}
			underscore = false
			b.WriteRune(r)
		default:
			underscore = true
		}
	}
	key := b.String()
	if key != "" && key[0] >= '0' && key[0] <= '9' {
		key = "f_" + key
	}
	return key
}

// storage returns the value column a field type writes and the filter kind
// that reads it.
func storage(fieldType string) (string, filters.Kind) {
	switch fieldType {
	case models.FieldText, models.FieldLongText, models.FieldEmail, models.FieldPhone,
		models.FieldURL, models.FieldSelect:
		return "value_text", filters.String
	case models.FieldNumber:
		return "value_number", filters.Number
	case models.FieldMoney, models.FieldUser:
		return "value_integer", filters.Integer
	case models.FieldBoolean:
		return "value_bool", filters.Boolean
	case models.FieldDate:
		return "value_date", filters.Date
	case models.FieldDateTime:
		return "value_at", filters.DateTime
	case models.FieldMultiSelect:
		return "value_json", filters.MultiSelect
	}
	return "", ""
}

// Definitions returns a module's active definitions in display order.
func Definitions(ctx context.Context, module string) ([]models.FieldDefinition, error) {
	return model.Query[models.FieldDefinition]().
		WhereEq("module", module).
		WhereEq("active", true).
		OrderBy("position").
		OrderBy("id").
		Get(ctx)
}

// Spec merges a module's built-in filter spec with its custom fields, so the
// filter engine validates and applies custom keys exactly like built-in ones.
func Spec(native filters.Spec, defs []models.FieldDefinition) filters.Spec {
	spec := make(filters.Spec, len(native)+len(defs))
	maps.Copy(spec, native)
	for _, def := range defs {
		if !def.ShowInFilter {
			continue
		}
		column, kind := storage(def.Type)
		spec[def.Key] = filters.Field{
			Column: column,
			Kind:   kind,
			Scope: &filters.Scope{
				Table:   "custom_field_values",
				Foreign: "entity_id",
				Where:   map[string]any{"definition_id": def.ID},
			},
		}
	}
	return spec
}

// index keys definitions by field key.
func index(defs []models.FieldDefinition) map[string]models.FieldDefinition {
	byKey := make(map[string]models.FieldDefinition, len(defs))
	for _, def := range defs {
		byKey[def.Key] = def
	}
	return byKey
}

// Validate checks a custom payload against a module's definitions and returns
// the typed values to store, keyed by field key. Creating a record validates
// every definition, applies defaults and requires the required ones; updating
// one (partial) changes only the keys in the payload, where an explicit null
// clears a field.
func Validate(ctx context.Context, defs []models.FieldDefinition, payload map[string]any, partial bool) (map[string]any, validation.Errors) {
	values := make(map[string]any, len(payload))
	var errs validation.Errors
	byKey := index(defs)

	for _, key := range slices.Sorted(maps.Keys(payload)) {
		def, ok := byKey[key]
		if !ok {
			errs.Add("custom."+key, fmt.Sprintf("The field %q is not defined for this module.", key))
			continue
		}
		if payload[key] == nil {
			if def.Required {
				errs.Add("custom."+key, required(def))
				continue
			}
			values[key] = nil
			continue
		}
		value, err := parse(ctx, def, payload[key])
		if err != nil {
			errs.Add("custom."+key, err.Error())
			continue
		}
		values[key] = value
	}

	if partial {
		return values, errs
	}

	for _, def := range defs {
		if _, given := values[def.Key]; given {
			continue
		}
		if def.DefaultValue != nil {
			value, err := parse(ctx, def, def.DefaultValue.V)
			if err != nil {
				errs.Add("custom."+def.Key, err.Error())
				continue
			}
			if value != nil {
				values[def.Key] = value
			}
			continue
		}
		if def.Required {
			errs.Add("custom."+def.Key, required(def))
		}
	}

	return values, errs
}

func required(def models.FieldDefinition) string {
	return fmt.Sprintf("The %s field is required.", def.LabelEn)
}

// parse validates one value against a definition and returns the Go value to
// store. A nil result with no error means the value is empty and clears the
// field.
func parse(ctx context.Context, def models.FieldDefinition, raw any) (any, error) {
	switch def.Type {
	case models.FieldText, models.FieldLongText, models.FieldEmail, models.FieldPhone, models.FieldURL:
		text, ok := raw.(string)
		if !ok {
			return nil, fmt.Errorf("The %s field must be text.", def.LabelEn)
		}
		text = strings.TrimSpace(text)
		if text == "" {
			if def.Required {
				return nil, fmt.Errorf("%s", required(def))
			}
			return nil, nil
		}
		limit := 255
		if def.Type == models.FieldLongText {
			limit = 5000
		}
		if len([]rune(text)) > limit {
			return nil, fmt.Errorf("The %s field must not be longer than %d characters.", def.LabelEn, limit)
		}
		if def.Type == models.FieldEmail {
			if _, err := mail.ParseAddress(text); err != nil {
				return nil, fmt.Errorf("The %s field must be an email address.", def.LabelEn)
			}
		}
		return text, nil

	case models.FieldNumber:
		value, ok := number(raw)
		if !ok {
			return nil, fmt.Errorf("The %s field must be a number.", def.LabelEn)
		}
		return value, nil

	case models.FieldMoney:
		value, ok := integer(raw)
		if !ok {
			return nil, fmt.Errorf("The %s field must be an amount in minor units (cents).", def.LabelEn)
		}
		return value, nil

	case models.FieldBoolean:
		switch value := raw.(type) {
		case bool:
			return value, nil
		case string:
			switch strings.ToLower(strings.TrimSpace(value)) {
			case "true", "1":
				return true, nil
			case "false", "0":
				return false, nil
			}
		}
		return nil, fmt.Errorf("The %s field must be true or false.", def.LabelEn)

	case models.FieldDate:
		switch value := raw.(type) {
		case date.Date:
			return value, nil
		case time.Time:
			return date.Of(value.UTC()), nil
		}
		text, ok := raw.(string)
		if !ok {
			return nil, fmt.Errorf("The %s field must be a date (YYYY-MM-DD).", def.LabelEn)
		}
		value, err := date.Parse(strings.TrimSpace(text))
		if err != nil {
			return nil, fmt.Errorf("The %s field must be a date (YYYY-MM-DD).", def.LabelEn)
		}
		return value, nil

	case models.FieldDateTime:
		switch value := raw.(type) {
		case time.Time:
			return value.UTC(), nil
		case date.Date:
			return time.Date(value.Year, value.Month, value.Day, 0, 0, 0, 0, time.UTC), nil
		}
		text, ok := raw.(string)
		if !ok {
			return nil, fmt.Errorf("The %s field must be a timestamp (RFC3339).", def.LabelEn)
		}
		text = strings.TrimSpace(text)
		for _, layout := range []string{time.RFC3339, "2006-01-02T15:04:05", "2006-01-02 15:04:05"} {
			if value, err := time.Parse(layout, text); err == nil {
				return value.UTC(), nil
			}
		}
		return nil, fmt.Errorf("The %s field must be a timestamp (RFC3339) or a date (YYYY-MM-DD).", def.LabelEn)

	case models.FieldSelect:
		text, ok := raw.(string)
		if !ok {
			return nil, fmt.Errorf("The %s field must be one of its options.", def.LabelEn)
		}
		if !hasOption(def, text) {
			return nil, fmt.Errorf("The %s field must be one of: %s.", def.LabelEn, strings.Join(optionValues(def), ", "))
		}
		return text, nil

	case models.FieldMultiSelect:
		list, ok := textList(raw)
		if !ok {
			return nil, fmt.Errorf("The %s field must be a list of its options.", def.LabelEn)
		}
		chosen := make([]string, 0, len(list))
		for _, item := range list {
			if !hasOption(def, item) {
				return nil, fmt.Errorf("The %s field must only hold: %s.", def.LabelEn, strings.Join(optionValues(def), ", "))
			}
			if !slices.Contains(chosen, item) {
				chosen = append(chosen, item)
			}
		}
		if len(chosen) == 0 {
			if def.Required {
				return nil, fmt.Errorf("%s", required(def))
			}
			return nil, nil
		}
		encoded, err := json.Marshal(chosen)
		if err != nil {
			return nil, fmt.Errorf("The %s field could not be stored.", def.LabelEn)
		}
		return string(encoded), nil

	case models.FieldUser:
		value, ok := integer(raw)
		if !ok {
			return nil, fmt.Errorf("The %s field must be a user ID.", def.LabelEn)
		}
		exists, err := model.Query[models.User]().WhereEq("id", value).Exists(ctx)
		if err != nil {
			return nil, err
		}
		if !exists {
			return nil, fmt.Errorf("The %s field must be an existing user.", def.LabelEn)
		}
		return value, nil
	}

	return nil, fmt.Errorf("The %s field has a type this application does not support.", def.LabelEn)
}

// number reads a JSON number or a numeric string.
func number(raw any) (float64, bool) {
	switch value := raw.(type) {
	case float64:
		return value, true
	case float32:
		return float64(value), true
	case int:
		return float64(value), true
	case int64:
		return float64(value), true
	case json.Number:
		parsed, err := value.Float64()
		return parsed, err == nil
	case string:
		parsed, err := strconv.ParseFloat(strings.TrimSpace(value), 64)
		return parsed, err == nil
	}
	return 0, false
}

// integer reads a whole JSON number or a numeric string.
func integer(raw any) (int64, bool) {
	switch value := raw.(type) {
	case float64:
		if value != float64(int64(value)) {
			return 0, false
		}
		return int64(value), true
	case int:
		return int64(value), true
	case int64:
		return value, true
	case json.Number:
		parsed, err := value.Int64()
		return parsed, err == nil
	case string:
		parsed, err := strconv.ParseInt(strings.TrimSpace(value), 10, 64)
		return parsed, err == nil
	}
	return 0, false
}

// strings reads a JSON array of strings or a []string.
func textList(raw any) ([]string, bool) {
	switch value := raw.(type) {
	case []string:
		return value, true
	case []any:
		out := make([]string, 0, len(value))
		for _, item := range value {
			text, ok := item.(string)
			if !ok {
				return nil, false
			}
			out = append(out, text)
		}
		return out, true
	}
	return nil, false
}

func hasOption(def models.FieldDefinition, value string) bool {
	for _, option := range options(def) {
		if option.Value == value {
			return true
		}
	}
	return false
}

func optionValues(def models.FieldDefinition) []string {
	values := make([]string, 0, len(options(def)))
	for _, option := range options(def) {
		values = append(values, option.Value)
	}
	return values
}

// options returns a definition's choices.
func options(def models.FieldDefinition) []models.FieldOption {
	if def.Options == nil {
		return nil
	}
	return def.Options.V
}

// Save writes a record's custom values: present keys replace the stored value,
// a nil value removes it, and keys left out stay untouched.
func Save(ctx context.Context, defs []models.FieldDefinition, entityID int64, values map[string]any) error {
	if len(values) == 0 {
		return nil
	}
	byKey := index(defs)
	definitionIDs := make([]int64, 0, len(values))
	for _, key := range slices.Sorted(maps.Keys(values)) {
		if def, ok := byKey[key]; ok {
			definitionIDs = append(definitionIDs, def.ID)
		}
	}
	if len(definitionIDs) == 0 {
		return nil
	}

	existing, err := model.Query[models.CustomFieldValue]().
		WhereIn("definition_id", definitionIDs).
		WhereEq("entity_id", entityID).
		Get(ctx)
	if err != nil {
		return err
	}
	stored := make(map[int64]models.CustomFieldValue, len(existing))
	for _, row := range existing {
		stored[row.DefinitionID] = row
	}

	for _, key := range slices.Sorted(maps.Keys(values)) {
		def, ok := byKey[key]
		if !ok {
			continue
		}
		row, exists := stored[def.ID]
		if values[key] == nil {
			if exists {
				if err := model.Delete(ctx, &row); err != nil {
					return err
				}
			}
			continue
		}
		row.DefinitionID, row.EntityID = def.ID, entityID
		encode(&row, def, values[key])
		if exists {
			if err := model.Save(ctx, &row); err != nil {
				return err
			}
			continue
		}
		if err := model.Create(ctx, &row); err != nil {
			return err
		}
	}

	return nil
}

// Load returns the custom values of the given records keyed by record ID, as
// they appear in the API's custom object.
func Load(ctx context.Context, defs []models.FieldDefinition, ids []int64) (map[int64]map[string]any, error) {
	values := make(map[int64]map[string]any, len(ids))
	if len(ids) == 0 || len(defs) == 0 {
		return values, nil
	}
	definitionIDs := make([]int64, len(defs))
	byID := make(map[int64]models.FieldDefinition, len(defs))
	for i, def := range defs {
		definitionIDs[i] = def.ID
		byID[def.ID] = def
	}

	rows, err := model.Query[models.CustomFieldValue]().
		WhereIn("definition_id", definitionIDs).
		WhereIn("entity_id", ids).
		Get(ctx)
	if err != nil {
		return nil, err
	}

	for _, row := range rows {
		def, ok := byID[row.DefinitionID]
		if !ok {
			continue
		}
		value, ok := decode(def, row)
		if !ok {
			continue
		}
		if values[row.EntityID] == nil {
			values[row.EntityID] = map[string]any{}
		}
		values[row.EntityID][def.Key] = value
	}

	return values, nil
}

// decode reads a stored row as the value the API returns for its field.
func decode(def models.FieldDefinition, row models.CustomFieldValue) (any, bool) {
	column, _ := storage(def.Type)
	switch column {
	case "value_text":
		if row.ValueText == nil {
			return nil, false
		}
		return *row.ValueText, true
	case "value_number":
		if row.ValueNumber == nil {
			return nil, false
		}
		return *row.ValueNumber, true
	case "value_integer":
		if row.ValueInteger == nil {
			return nil, false
		}
		return *row.ValueInteger, true
	case "value_bool":
		if row.ValueBool == nil {
			return nil, false
		}
		return *row.ValueBool, true
	case "value_date":
		if row.ValueDate == nil {
			return nil, false
		}
		return *row.ValueDate, true
	case "value_at":
		if row.ValueAt == nil {
			return nil, false
		}
		return *row.ValueAt, true
	case "value_json":
		if row.ValueJSON == nil {
			return nil, false
		}
		var list []string
		if err := json.Unmarshal([]byte(*row.ValueJSON), &list); err != nil {
			return nil, false
		}
		return list, true
	}
	return nil, false
}

// Attach loads each item's custom values and hands them to set.
func Attach[T any](ctx context.Context, defs []models.FieldDefinition, items []T, id func(*T) int64, set func(*T, map[string]any)) error {
	if len(items) == 0 {
		return nil
	}
	ids := make([]int64, len(items))
	for i := range items {
		ids[i] = id(&items[i])
	}
	values, err := Load(ctx, defs, ids)
	if err != nil {
		return err
	}
	for i := range items {
		value, ok := values[id(&items[i])]
		if !ok {
			value = map[string]any{}
		}
		set(&items[i], value)
	}
	return nil
}

// AttachOne is Attach for a single record.
func AttachOne[T any](ctx context.Context, defs []models.FieldDefinition, item *T, id int64, set func(*T, map[string]any)) error {
	values, err := Load(ctx, defs, []int64{id})
	if err != nil {
		return err
	}
	value, ok := values[id]
	if !ok {
		value = map[string]any{}
	}
	set(item, value)
	return nil
}

// Delete removes every custom value stored for a record, for when the record
// itself is deleted.
func Delete(ctx context.Context, module string, entityID int64) error {
	definitionIDs, err := model.Query[models.FieldDefinition]().WhereEq("module", module).Pluck[int64](ctx, "id")
	if err != nil {
		return err
	}
	if len(definitionIDs) == 0 {
		return nil
	}
	_, err = model.Query[models.CustomFieldValue]().
		WhereIn("definition_id", definitionIDs).
		WhereEq("entity_id", entityID).
		Delete(ctx)
	return err
}

// Purge removes a definition and the values stored for it.
func Purge(ctx context.Context, definition *models.FieldDefinition) error {
	if _, err := model.Query[models.CustomFieldValue]().WhereEq("definition_id", definition.ID).Delete(ctx); err != nil {
		return err
	}
	return model.Delete(ctx, definition)
}

// CountValues reports how many records carry a value for a definition.
func CountValues(ctx context.Context, definitionID int64) (int, error) {
	return model.Query[models.CustomFieldValue]().WhereEq("definition_id", definitionID).Count(ctx)
}

// CheckDefinition reports what is wrong with a definition's type, options and
// default, as validation errors keyed by request field.
func CheckDefinition(ctx context.Context, def models.FieldDefinition) validation.Errors {
	var errs validation.Errors
	if !slices.Contains(models.FieldTypes, def.Type) {
		errs.Add("type", "The selected type is invalid.")
		return errs
	}

	selectable := def.Type == models.FieldSelect || def.Type == models.FieldMultiSelect
	choices := options(def)
	if selectable && len(choices) == 0 {
		errs.Add("options", "A select field needs at least one option.")
	}
	if !selectable && len(choices) > 0 {
		errs.Add("options", "Only a select field takes options.")
	}
	seen := make(map[string]bool, len(choices))
	for i, option := range choices {
		if strings.TrimSpace(option.Value) == "" {
			errs.Add("options", fmt.Sprintf("Option %d needs a value.", i+1))
			continue
		}
		if seen[option.Value] {
			errs.Add("options", fmt.Sprintf("The option %q appears more than once.", option.Value))
		}
		seen[option.Value] = true
		if strings.TrimSpace(option.LabelEn) == "" || strings.TrimSpace(option.LabelAr) == "" {
			errs.Add("options", fmt.Sprintf("The option %q needs an English and an Arabic label.", option.Value))
		}
	}

	if def.DefaultValue != nil {
		value, err := parse(ctx, def, def.DefaultValue.V)
		if err != nil {
			errs.Add("default_value", err.Error())
		} else if def.Required && value == nil {
			errs.Add("default_value", "A required field's default must not be empty.")
		}
	}

	return errs
}

// FilterSpec returns a module's filter spec with its custom fields merged in,
// along with the definitions the list endpoint needs to serialize them.
func FilterSpec(ctx context.Context, module string, native filters.Spec) (filters.Spec, []models.FieldDefinition, error) {
	defs, err := Definitions(ctx, module)
	if err != nil {
		return nil, nil, err
	}
	return Spec(native, defs), defs, nil
}

// Create inserts a record and stores its custom values in one transaction, so
// a failure never leaves a record without the values it was created with.
func Create[T any](ctx context.Context, defs []models.FieldDefinition, record *T, id func(*T) int64, values map[string]any) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		if err := model.Create(ctx, record); err != nil {
			return err
		}
		return Save(ctx, defs, id(record), values)
	})
}

// Update runs write and stores the record's custom values in one transaction.
func Update(ctx context.Context, defs []models.FieldDefinition, entityID int64, values map[string]any, write func(context.Context) error) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		if err := write(ctx); err != nil {
			return err
		}
		return Save(ctx, defs, entityID, values)
	})
}
