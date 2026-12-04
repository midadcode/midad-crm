package custom

import (
	"context"
	"fmt"
	"math"
	"strconv"
	"strings"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/model"

	"app/models"
)

// encode writes a stored-form value into the column its type uses, clearing
// every other value column first.
func encode(row *models.CustomFieldValue, def models.FieldDefinition, value any) {
	row.ValueText, row.ValueNumber, row.ValueInteger = nil, nil, nil
	row.ValueBool, row.ValueDate, row.ValueAt, row.ValueJSON = nil, nil, nil, nil
	column, _ := storage(def.Type)
	switch column {
	case "value_text":
		text := value.(string)
		row.ValueText = &text
	case "value_number":
		number := value.(float64)
		row.ValueNumber = &number
	case "value_integer":
		integer := value.(int64)
		row.ValueInteger = &integer
	case "value_bool":
		boolean := value.(bool)
		row.ValueBool = &boolean
	case "value_date":
		day := value.(date.Date)
		row.ValueDate = &day
	case "value_at":
		at := value.(time.Time)
		row.ValueAt = &at
	case "value_json":
		text := value.(string)
		row.ValueJSON = &text
	}
}

// Convert migrates every stored value of a definition to another type and
// reports how many records it converted, all in one transaction. A conversion
// it cannot express fails the whole change and names the record that blocks
// it, so a type change never silently loses data.
//
// The rules are the ones a person would expect: a text field keeps its text
// when it becomes a longer text or a select whose options cover the stored
// values; a number becomes money in minor units (times 100) and money becomes
// a number the other way; a date becomes a datetime at midnight UTC; a select
// becomes a multi-select of one option, and a multi-select becomes a select
// when no record holds more than one option.
// The caller runs this inside a transaction so a failed conversion leaves the
// definition and its values as they were.
func Convert(ctx context.Context, from, to models.FieldDefinition) (int, error) {
	if to.Type == from.Type {
		return 0, nil
	}
	if column, _ := storage(to.Type); column == "" {
		return 0, &ConversionError{Message: fmt.Sprintf("The type %q is not supported.", to.Type)}
	}

	rows, err := model.Query[models.CustomFieldValue]().WhereEq("definition_id", from.ID).OrderBy("id").Get(ctx)
	if err != nil {
		return 0, err
	}
	for i := range rows {
		value, ok := decode(from, rows[i])
		if !ok {
			continue
		}
		raw, err := convertValue(from, to.Type, value)
		if err != nil {
			return 0, &ConversionError{Message: fmt.Sprintf("The record %d can't hold this type: %s", rows[i].EntityID, err)}
		}
		stored, err := parse(ctx, to, raw)
		if err != nil {
			return 0, &ConversionError{Message: fmt.Sprintf("The record %d can't hold this type: %s", rows[i].EntityID, err)}
		}
		if stored == nil {
			if err := model.Delete(ctx, &rows[i]); err != nil {
				return 0, err
			}
			continue
		}
		encode(&rows[i], to, stored)
		if err := model.Save(ctx, &rows[i]); err != nil {
			return 0, err
		}
	}

	return len(rows), nil
}

// Verify checks that every stored value still fits a definition whose options
// were narrowed, and names the first record that no longer does. It reads
// only, so the caller can run it before opening the transaction that saves the
// definition.
func Verify(ctx context.Context, def models.FieldDefinition) error {
	rows, err := model.Query[models.CustomFieldValue]().WhereEq("definition_id", def.ID).OrderBy("id").Get(ctx)
	if err != nil {
		return err
	}
	for i := range rows {
		value, ok := decode(def, rows[i])
		if !ok {
			continue
		}
		if _, err := parse(ctx, def, value); err != nil {
			return &ConversionError{Message: fmt.Sprintf("The record %d no longer fits: %s", rows[i].EntityID, err)}
		}
	}
	return nil
}

// ConversionError reports a stored value that has no equivalent in the type a
// field is being changed to; the change is refused rather than dropping it.
type ConversionError struct {
	Message string
}

func (e *ConversionError) Error() string { return e.Message }

// convertValue turns a stored value into the form the target type's parser
// reads, or reports why the value has no equivalent there.
func convertValue(def models.FieldDefinition, to string, value any) (any, error) {
	switch to {
	case models.FieldText, models.FieldLongText, models.FieldEmail, models.FieldPhone, models.FieldURL:
		return toText(value)
	case models.FieldSelect:
		return toSelect(value)
	case models.FieldMultiSelect:
		return toMultiSelect(value)
	case models.FieldNumber:
		return toNumber(def.Type, value)
	case models.FieldMoney:
		return toMoney(def.Type, value)
	case models.FieldUser:
		id, ok := value.(int64)
		if !ok || def.Type == models.FieldMoney {
			return nil, fmt.Errorf("only a whole-number field can become a user reference")
		}
		return id, nil
	case models.FieldBoolean:
		return toBoolean(value)
	case models.FieldDate:
		return toDate(value)
	case models.FieldDateTime:
		return toDateTime(value)
	}
	return nil, fmt.Errorf("the type %q is not supported", to)
}

func toText(value any) (any, error) {
	switch v := value.(type) {
	case string:
		return v, nil
	case []string:
		return nil, fmt.Errorf("a multi-select field cannot become a text field")
	case float64:
		return strconv.FormatFloat(v, 'f', -1, 64), nil
	case int64:
		return strconv.FormatInt(v, 10), nil
	case bool:
		return strconv.FormatBool(v), nil
	case date.Date:
		return v.String(), nil
	case time.Time:
		return v.UTC().Format(time.RFC3339), nil
	}
	return nil, fmt.Errorf("the stored value cannot become text")
}

func toSelect(value any) (any, error) {
	switch v := value.(type) {
	case string:
		return v, nil
	case []string:
		switch len(v) {
		case 0:
			return nil, nil
		case 1:
			return v[0], nil
		}
		return nil, fmt.Errorf("a record holds more than one option, which a single select cannot")
	}
	return nil, fmt.Errorf("the stored value cannot become a select")
}

func toMultiSelect(value any) (any, error) {
	switch v := value.(type) {
	case string:
		return []string{v}, nil
	case []string:
		return v, nil
	}
	return nil, fmt.Errorf("the stored value cannot become a multi-select")
}

func toNumber(from string, value any) (any, error) {
	switch v := value.(type) {
	case float64:
		return v, nil
	case int64:
		if from == models.FieldMoney {
			return float64(v) / 100, nil
		}
		if from == models.FieldUser {
			return nil, fmt.Errorf("a user reference cannot become a number")
		}
		return float64(v), nil
	case string:
		return v, nil
	}
	return nil, fmt.Errorf("the stored value cannot become a number")
}

func toMoney(from string, value any) (any, error) {
	switch v := value.(type) {
	case int64:
		if from == models.FieldUser {
			return nil, fmt.Errorf("a user reference cannot become money")
		}
		return v, nil
	case float64:
		if from == models.FieldNumber {
			return int64(math.Round(v * 100)), nil
		}
		return int64(math.Round(v)), nil
	case string:
		amount, err := strconv.ParseFloat(strings.TrimSpace(v), 64)
		if err != nil {
			return nil, fmt.Errorf("%q is not an amount", v)
		}
		return int64(math.Round(amount * 100)), nil
	}
	return nil, fmt.Errorf("the stored value cannot become money")
}

func toBoolean(value any) (any, error) {
	switch v := value.(type) {
	case bool:
		return v, nil
	case string:
		switch strings.ToLower(strings.TrimSpace(v)) {
		case "true", "1":
			return true, nil
		case "false", "0":
			return false, nil
		}
	}
	return nil, fmt.Errorf("the stored value cannot become a boolean")
}

func toDate(value any) (any, error) {
	switch v := value.(type) {
	case date.Date:
		return v, nil
	case time.Time:
		return date.Of(v.UTC()), nil
	case string:
		return v, nil
	}
	return nil, fmt.Errorf("the stored value cannot become a date")
}

func toDateTime(value any) (any, error) {
	switch v := value.(type) {
	case time.Time:
		return v.UTC(), nil
	case date.Date:
		return time.Date(v.Year, v.Month, v.Day, 0, 0, 0, 0, time.UTC), nil
	case string:
		return v, nil
	}
	return nil, fmt.Errorf("the stored value cannot become a timestamp")
}

// Text turns a CSV cell into the value a JSON payload would carry for the
// field, so an import validates exactly like the API does. A multi-select cell
// holds its options separated by commas.
func Text(def models.FieldDefinition, cell string) any {
	cell = strings.TrimSpace(cell)
	if cell == "" {
		return nil
	}
	switch def.Type {
	case models.FieldMultiSelect:
		parts := strings.Split(cell, ",")
		list := make([]string, 0, len(parts))
		for _, part := range parts {
			if option := strings.TrimSpace(part); option != "" {
				list = append(list, option)
			}
		}
		return list
	case models.FieldBoolean:
		switch strings.ToLower(cell) {
		case "true", "1", "yes":
			return true
		case "false", "0", "no":
			return false
		}
	}
	return cell
}

// Cell renders a stored value for a CSV export, in the form Text reads back.
func Cell(value any) string {
	switch v := value.(type) {
	case string:
		return v
	case []string:
		return strings.Join(v, ",")
	case float64:
		return strconv.FormatFloat(v, 'f', -1, 64)
	case int64:
		return strconv.FormatInt(v, 10)
	case bool:
		return strconv.FormatBool(v)
	case date.Date:
		return v.String()
	case time.Time:
		return v.UTC().Format(time.RFC3339)
	}
	return ""
}
