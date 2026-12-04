// Package filters parses typed list-filter query parameters and applies them
// to model queries. A module declares a Spec of filterable fields; clients
// then filter with name=value (equality) or name[op]=value:
//
//	/api/v1/deals?amount_cents[gte]=100000&expected_close_on[between]=2026-01-01,2026-03-31
//	/api/v1/contacts?email[contains]=@gmail.com&status[in]=lead,qualified
//
// Supported operators per field kind:
//
//	string:   eq, contains, in
//	integer:  eq, gt, gte, lt, lte, between, in
//	date:     eq, gt, gte, lt, lte, between        (YYYY-MM-DD)
//	datetime: eq, gt, gte, lt, lte, between        (RFC3339 or YYYY-MM-DD)
//
// A date-only datetime bound covers the whole day: gte and the low between
// bound start at 00:00:00, lte and the high between bound end at 23:59:59,
// and gt/lt on a bare date mean after/before that day.
//
// Comparisons bind the column directly so indexed columns stay index-usable;
// contains is a substring match and cannot use an index.
package filters

import (
	"fmt"
	"maps"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"time"

	"go.laravel.com/model"
)

// Kind is the value type of a filterable column. It decides which operators
// the field supports and how values are parsed.
type Kind string

const (
	String   Kind = "string"
	Integer  Kind = "integer"
	Date     Kind = "date"
	DateTime Kind = "datetime"
)

// Field maps one filterable query parameter to a column and value kind.
type Field struct {
	Column string
	Kind   Kind
}

// Spec is a module's filterable fields, keyed by query parameter name.
type Spec map[string]Field

// operators lists the operators a kind supports besides eq.
func (k Kind) operators() []string {
	switch k {
	case String:
		return []string{"contains", "in"}
	case Integer:
		return []string{"gt", "gte", "lt", "lte", "between", "in"}
	case Date, DateTime:
		return []string{"gt", "gte", "lt", "lte", "between"}
	}
	return nil
}

// Error is a validation failure for one filter parameter; handlers return it
// as a 422 via web.Invalid.
type Error struct {
	Field   string
	Message string
}

func (e *Error) Error() string { return e.Message }

// Clause is one validated filter condition. Build clauses with Parse and
// apply them with Apply; the fields stay internal so only validated clauses
// reach the query builder.
type Clause struct {
	column string
	op     string
	value  any
}

// split parses a query key into field name and operator: "amount[gte]" is
// ("amount", "gte", true) and "status" is ("status", "", false).
func split(key string) (name, op string, bracketed bool) {
	open := strings.IndexByte(key, '[')
	if open < 0 || !strings.HasSuffix(key, "]") {
		return key, "", false
	}
	return key[:open], key[open+1 : len(key)-1], true
}

// Parse reads the filter parameters for a spec out of the raw query values.
// Plain names outside the spec (page, q, module-specific parameters) are
// ignored; a bracketed operator on an unknown field, an operator the field's
// kind does not support, or a malformed value is a client error. When a key
// repeats, the last value wins.
func Parse(values url.Values, spec Spec) ([]Clause, error) {
	var clauses []Clause
	for _, key := range slices.Sorted(maps.Keys(values)) {
		name, op, bracketed := split(key)
		field, ok := spec[name]
		if !ok {
			if bracketed {
				return nil, &Error{Field: key, Message: fmt.Sprintf("Filtering by %q is not supported.", name)}
			}
			continue
		}
		if op == "" {
			op = "eq"
		}
		if op != "eq" && !slices.Contains(field.Kind.operators(), op) {
			return nil, &Error{Field: key, Message: fmt.Sprintf("Operator %q is not supported for %q.", op, name)}
		}
		vals := values[key]
		value, err := parseValue(field, op, vals[len(vals)-1])
		if err != nil {
			return nil, &Error{Field: key, Message: err.Error()}
		}
		clauses = append(clauses, Clause{column: field.Column, op: op, value: value})
	}
	return clauses, nil
}

func parseValue(field Field, op, raw string) (any, error) {
	switch op {
	case "in":
		parts := strings.Split(raw, ",")
		list := make([]any, 0, len(parts))
		for _, part := range parts {
			value, err := parseScalar(field, "eq", strings.TrimSpace(part))
			if err != nil {
				return nil, err
			}
			list = append(list, value)
		}
		return list, nil
	case "between":
		parts := strings.Split(raw, ",")
		if len(parts) != 2 {
			return nil, fmt.Errorf("The %s filter needs two comma-separated values.", field.Column)
		}
		low, err := parseScalar(field, "gte", strings.TrimSpace(parts[0]))
		if err != nil {
			return nil, err
		}
		high, err := parseScalar(field, "lte", strings.TrimSpace(parts[1]))
		if err != nil {
			return nil, err
		}
		return [2]any{low, high}, nil
	default:
		return parseScalar(field, op, raw)
	}
}

// parseScalar validates one value against the field kind. The op matters only
// for date-only datetime bounds: gte and the low between bound start the day,
// lte and the high bound end it.
func parseScalar(field Field, op, raw string) (any, error) {
	switch field.Kind {
	case String:
		if raw == "" {
			return nil, fmt.Errorf("The %s filter must not be empty.", field.Column)
		}
		return raw, nil
	case Integer:
		value, err := strconv.ParseInt(raw, 10, 64)
		if err != nil {
			return nil, fmt.Errorf("The %s filter must be a whole number.", field.Column)
		}
		return value, nil
	case Date:
		value, err := time.Parse("2006-01-02", raw)
		if err != nil {
			return nil, fmt.Errorf("The %s filter must be a date (YYYY-MM-DD).", field.Column)
		}
		return value.Format("2006-01-02"), nil
	case DateTime:
		return parseDateTime(field.Column, op, raw)
	}
	return nil, fmt.Errorf("The %s filter is misconfigured.", field.Column)
}

func parseDateTime(column, op, raw string) (any, error) {
	if value, err := time.Parse(time.RFC3339, raw); err == nil {
		return value, nil
	}
	if value, err := time.Parse("2006-01-02T15:04:05", raw); err == nil {
		return value, nil
	}
	day, err := time.Parse("2006-01-02", raw)
	if err != nil {
		return nil, fmt.Errorf("The %s filter must be a date (YYYY-MM-DD) or RFC3339 timestamp.", column)
	}
	switch op {
	case "lte":
		return day.Add(24*time.Hour - time.Second), nil
	case "gt":
		return day.Add(24*time.Hour - time.Second), nil
	}
	return day, nil
}

// Apply adds validated clauses to the query.
func Apply[T any](query *model.Builder[T], clauses []Clause) *model.Builder[T] {
	for _, c := range clauses {
		switch c.op {
		case "eq":
			query = query.WhereEq(c.column, c.value)
		case "contains":
			query = query.WhereLike(c.column, "%"+c.value.(string)+"%", false)
		case "gt":
			query = query.WhereGt(c.column, c.value)
		case "gte":
			query = query.WhereGe(c.column, c.value)
		case "lt":
			query = query.WhereLt(c.column, c.value)
		case "lte":
			query = query.WhereLe(c.column, c.value)
		case "between":
			bounds := c.value.([2]any)
			query = query.WhereBetween(c.column, bounds[0], bounds[1])
		case "in":
			query = query.WhereIn(c.column, c.value)
		}
	}
	return query
}

// FieldMeta describes one filterable field for the UI's filter builder.
type FieldMeta struct {
	Field     string   `json:"field"`
	Kind      Kind     `json:"kind"`
	Operators []string `json:"operators"`
}

// Meta describes a spec in stable field-name order.
func Meta(spec Spec) []FieldMeta {
	meta := make([]FieldMeta, 0, len(spec))
	for _, name := range slices.Sorted(maps.Keys(spec)) {
		field := spec[name]
		meta = append(meta, FieldMeta{
			Field:     name,
			Kind:      field.Kind,
			Operators: append([]string{"eq"}, field.Kind.operators()...),
		})
	}
	return meta
}
