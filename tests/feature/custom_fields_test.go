package feature_test

import (
	"maps"
	"slices"
	"strings"
	"testing"

	"go.laravel.com/laraveltest"
	"go.laravel.com/model"
	"go.laravel.com/webtest"

	"app/custom"
	"app/database/factories"
	"app/filters"
	"app/handlers/activities"
	"app/handlers/companies"
	"app/handlers/contacts"
	"app/handlers/deals"
	"app/handlers/invoices"
	"app/handlers/products"
	"app/handlers/quotes"
	"app/models"
	"app/tests"
)

// adminUser creates the role that owns a workspace's configuration.
func adminUser(client *laraveltest.Client) models.User {
	return client.Create(factories.User.State(withRole(models.RoleAdmin)))
}

// define creates a custom field through the API and returns its ID.
func define(t *testing.T, client *laraveltest.Client, admin *models.User, body map[string]any) int64 {
	t.Helper()

	return createdID(client.ActingAs(admin).PostJSON("/api/v1/field-definitions", body).AssertCreated())
}

// optionBody builds the options of a select field.
func optionBody(values ...string) []map[string]any {
	options := make([]map[string]any, len(values))
	for i, value := range values {
		options[i] = map[string]any{"value": value, "label_en": strings.ToUpper(value), "label_ar": value}
	}
	return options
}

// fieldBody is a definition request with the labels every field needs.
func fieldBody(module, label, kind string) map[string]any {
	return map[string]any{
		"module": module, "label_en": label, "label_ar": label, "type": kind,
	}
}

// customValues reads the custom object out of a single-record response.
func customValues(t *testing.T, res *webtest.Response) map[string]any {
	t.Helper()

	return res.JSON[struct {
		Data struct {
			Custom map[string]any `json:"custom"`
		} `json:"data"`
	}]().Data.Custom
}

// number reads a numeric custom value.
func number(t *testing.T, values map[string]any, key string) float64 {
	t.Helper()
	value, ok := values[key].(float64)
	if !ok {
		t.Fatalf("custom.%s is %T (%v), want a number", key, values[key], values[key])
	}
	return value
}

// createContact creates a contact with the given extra fields.
func createContact(t *testing.T, client *laraveltest.Client, user *models.User, email string, extra map[string]any) int64 {
	t.Helper()
	payload := map[string]any{"first_name": "Sara", "last_name": "Hassan", "email": email}
	maps.Copy(payload, extra)

	return createdID(client.ActingAs(user).PostJSON("/api/v1/contacts", payload).AssertCreated())
}

// filterMeta reads the filter builder metadata of a module.
func filterMeta(t *testing.T, res *webtest.Response) map[string]filters.FieldMeta {
	t.Helper()
	metas := res.JSON[struct {
		Data []filters.FieldMeta `json:"data"`
	}]().Data
	byName := make(map[string]filters.FieldMeta, len(metas))
	for _, meta := range metas {
		byName[meta.Field] = meta
	}
	return byName
}

func TestOnlyAdminsManageCustomFieldDefinitions(t *testing.T) {
	client := tests.New(t)
	admin := adminUser(client)
	member := client.Create(factories.User.State(withRole(models.RoleMember)))
	viewer := client.Create(factories.User.State(withRole(models.RoleViewer)))

	body := fieldBody("contacts", "Preferred language", "select")
	body["options"] = optionBody("ar", "en")

	for _, user := range []*models.User{&member, &viewer} {
		client.ActingAs(user).PostJSON("/api/v1/field-definitions", body).AssertForbidden()
		client.ActingAs(user).GetJSON("/api/v1/field-definitions").AssertForbidden()
	}

	id := define(t, client, &admin, body)

	// Every role reads a module's active fields, because every role renders
	// forms and list columns.
	client.ActingAs(&viewer).GetJSON("/api/v1/contacts/fields").AssertOK().
		AssertJSONCount("data", 1).
		AssertJSONPath("data.0.key", "preferred_language").
		AssertJSONPath("data.0.label_ar", "Preferred language")

	client.ActingAs(&member).PutJSON("/api/v1/field-definitions/"+itoa(id), map[string]any{"label_en": "Lang"}).AssertForbidden()
	client.ActingAs(&member).DeleteJSON("/api/v1/field-definitions/" + itoa(id)).AssertForbidden()
	client.ActingAs(&member).PutJSON("/api/v1/field-definitions/reorder", map[string]any{"module": "contacts", "ids": []int64{id}}).AssertForbidden()

	// The admin screen lists inactive fields too.
	client.ActingAs(&admin).GetJSON("/api/v1/field-definitions?module=contacts").AssertOK().
		AssertJSONCount("data", 1).
		AssertJSONPath("data.0.module", "contacts")
	client.ActingAs(&admin).GetJSON("/api/v1/field-definitions?module=widgets").AssertUnprocessable().AssertInvalid("module")
}

func TestCustomFieldDefinitionsValidateTheirShape(t *testing.T) {
	client := tests.New(t)
	admin := adminUser(client)

	client.ActingAs(&admin).PostJSON("/api/v1/field-definitions", fieldBody("widgets", "Thing", "text")).
		AssertUnprocessable().AssertInvalid("module")
	client.ActingAs(&admin).PostJSON("/api/v1/field-definitions", fieldBody("contacts", "Thing", "blob")).
		AssertUnprocessable().AssertInvalid("type")
	client.ActingAs(&admin).PostJSON("/api/v1/field-definitions", fieldBody("contacts", "Thing", "select")).
		AssertUnprocessable().AssertInvalid("options")

	duplicated := fieldBody("contacts", "Tier", "select")
	duplicated["options"] = append(optionBody("gold"), map[string]any{"value": "gold", "label_en": "Gold", "label_ar": "ذهب"})
	client.ActingAs(&admin).PostJSON("/api/v1/field-definitions", duplicated).
		AssertUnprocessable().AssertInvalid("options")

	// A custom key may not shadow a built-in column or the custom object.
	client.ActingAs(&admin).PostJSON("/api/v1/field-definitions", fieldBody("contacts", "Email", "text")).
		AssertUnprocessable().AssertInvalid("key")

	badKey := fieldBody("contacts", "Region", "text")
	badKey["key"] = "Region Name"
	client.ActingAs(&admin).PostJSON("/api/v1/field-definitions", badKey).
		AssertUnprocessable().AssertInvalid("key")

	// The key is derived from the English label when the request leaves it out.
	region := define(t, client, &admin, fieldBody("contacts", "Account region", "text"))
	client.ActingAs(&admin).GetJSON("/api/v1/field-definitions/"+itoa(region)).AssertOK().
		AssertJSONPath("data.key", "account_region").
		AssertJSONPath("data.position", 1)

	// A key is unique per module, and the same key works on another module.
	client.ActingAs(&admin).PostJSON("/api/v1/field-definitions", fieldBody("contacts", "Account region", "text")).
		AssertUnprocessable().AssertInvalid("key")
	define(t, client, &admin, fieldBody("companies", "Account region", "text"))

	// Options are only meaningful on a select field.
	withOptions := fieldBody("contacts", "Code", "text")
	withOptions["options"] = optionBody("a")
	client.ActingAs(&admin).PostJSON("/api/v1/field-definitions", withOptions).
		AssertUnprocessable().AssertInvalid("options")

	// A default is validated like a value of the field.
	badDefault := fieldBody("contacts", "Score", "number")
	badDefault["default_value"] = "not a number"
	client.ActingAs(&admin).PostJSON("/api/v1/field-definitions", badDefault).
		AssertUnprocessable().AssertInvalid("default_value")
}

func TestCustomValuesValidateAndSerialize(t *testing.T) {
	client := tests.New(t)
	admin := adminUser(client)
	member := client.Create(factories.User.State(withRole(models.RoleMember)))

	required := fieldBody("contacts", "Region", "text")
	required["required"] = true
	define(t, client, &admin, required)
	define(t, client, &admin, fieldBody("contacts", "Seats", "number"))
	define(t, client, &admin, fieldBody("contacts", "Budget", "money"))
	define(t, client, &admin, fieldBody("contacts", "VIP", "boolean"))
	define(t, client, &admin, fieldBody("contacts", "Renewal date", "date"))
	define(t, client, &admin, fieldBody("contacts", "Kickoff", "datetime"))
	define(t, client, &admin, fieldBody("contacts", "Alt email", "email"))
	define(t, client, &admin, fieldBody("contacts", "Extra notes", "long_text"))
	define(t, client, &admin, fieldBody("contacts", "Website", "url"))
	define(t, client, &admin, fieldBody("contacts", "Account manager", "user"))

	// Options for the select-style fields the tests use.
	tier := fieldBody("contacts", "Tier", "select")
	tier["options"] = optionBody("gold", "silver")
	tier["default_value"] = "silver"
	define(t, client, &admin, tier)

	products := fieldBody("contacts", "Products", "multi_select")
	products["options"] = optionBody("crm", "erp")
	define(t, client, &admin, products)

	id := createContact(t, client, &member, "sara@example.com", map[string]any{
		"custom": map[string]any{
			"region":          "Cairo",
			"seats":           12,
			"budget":          450000,
			"vip":             true,
			"renewal_date":    "2026-06-01",
			"kickoff":         "2026-05-01T09:00:00Z",
			"alt_email":       "sara@personal.example",
			"extra_notes":     "Long text value",
			"website":         "https://nile.example",
			"account_manager": admin.ID,
			"products":        []string{"crm", "erp"},
		},
	})

	// The default fills the field the request left out.
	loaded := customValues(t, client.ActingAs(&member).GetJSON("/api/v1/contacts/"+itoa(id)).AssertOK())
	if loaded["tier"] != "silver" {
		t.Fatalf("custom.tier = %v, want the default silver", loaded["tier"])
	}
	if loaded["region"] != "Cairo" {
		t.Fatalf("custom.region = %v, want Cairo", loaded["region"])
	}
	if got := number(t, loaded, "budget"); got != 450000 {
		t.Fatalf("custom.budget = %v, want 450000", got)
	}
	if loaded["vip"] != true {
		t.Fatalf("custom.vip = %v, want true", loaded["vip"])
	}
	if loaded["renewal_date"] != "2026-06-01" {
		t.Fatalf("custom.renewal_date = %v, want 2026-06-01", loaded["renewal_date"])
	}
	if list, ok := loaded["products"].([]any); !ok || len(list) != 2 || list[0] != "crm" {
		t.Fatalf("custom.products = %v, want [crm erp]", loaded["products"])
	}

	// The list carries the same object on every row.
	list := client.ActingAs(&member).GetJSON("/api/v1/contacts").AssertOK()
	list.AssertJSONPath("data.0.custom.region", "Cairo")
	list.AssertJSONPath("data.0.custom.vip", true)

	// A required field must be present on create.
	client.ActingAs(&member).PostJSON("/api/v1/contacts", map[string]any{
		"first_name": "Omar", "last_name": "Farouk", "email": "omar@example.com",
	}).AssertUnprocessable().AssertInvalid("custom.region")

	// Every type rejects a value it cannot hold.
	for _, body := range []map[string]any{
		{"region": 12},
		{"seats": "many"},
		{"budget": 12.5},
		{"vip": "maybe"},
		{"renewal_date": "2026-13-01"},
		{"kickoff": "yesterday"},
		{"alt_email": "not-an-email"},
		{"account_manager": 999999},
		{"tier": "platinum"},
		{"products": []string{"crm", "unknown"}},
	} {
		client.ActingAs(&member).PostJSON("/api/v1/contacts", map[string]any{
			"first_name": "Omar", "last_name": "Farouk", "email": "omar@example.com",
			"custom": withRegion(body),
		}).AssertUnprocessable()
	}

	// A key the module does not define is a client error.
	client.ActingAs(&member).PostJSON("/api/v1/contacts", map[string]any{
		"first_name": "Omar", "last_name": "Farouk", "email": "omar@example.com",
		"custom": map[string]any{"region": "Giza", "nope": "x"},
	}).AssertUnprocessable().AssertInvalid("custom.nope")

	// On update a key left out keeps its value, null clears it, and clearing a
	// required field is refused.
	client.ActingAs(&member).PutJSON("/api/v1/contacts/"+itoa(id), map[string]any{
		"custom": map[string]any{"seats": 20},
	}).AssertOK()
	updated := customValues(t, client.ActingAs(&member).GetJSON("/api/v1/contacts/"+itoa(id)).AssertOK())
	if updated["region"] != "Cairo" || number(t, updated, "seats") != 20 {
		t.Fatalf("after update: region=%v seats=%v, want Cairo and 20", updated["region"], updated["seats"])
	}
	client.ActingAs(&member).PutJSON("/api/v1/contacts/"+itoa(id), map[string]any{
		"custom": map[string]any{"region": nil},
	}).AssertUnprocessable().AssertInvalid("custom.region")
	client.ActingAs(&member).PutJSON("/api/v1/contacts/"+itoa(id), map[string]any{
		"custom": map[string]any{"extra_notes": nil},
	}).AssertOK()
	if _, ok := customValues(t, client.ActingAs(&member).GetJSON("/api/v1/contacts/"+itoa(id)).AssertOK())["extra_notes"]; ok {
		t.Fatal("custom.extra_notes should be gone after a null update")
	}
}

// withRegion adds the required region value to a payload under test.
func withRegion(body map[string]any) map[string]any {
	payload := maps.Clone(body)
	if _, ok := payload["region"]; !ok {
		payload["region"] = "Cairo"
	}
	return payload
}

// fieldID finds a definition's ID by key.
func fieldID(t *testing.T, client *laraveltest.Client, admin *models.User, key string) int64 {
	t.Helper()
	definitions := client.ActingAs(admin).GetJSON("/api/v1/field-definitions?module=contacts").AssertOK().
		JSON[struct {
		Data []models.FieldDefinition `json:"data"`
	}]().Data
	for _, definition := range definitions {
		if definition.Key == key {
			return definition.ID
		}
	}
	t.Fatalf("no field %q was defined", key)
	return 0
}

func TestDeactivatingAFieldHidesItAndKeepsItsValues(t *testing.T) {
	client := tests.New(t)
	admin := adminUser(client)
	id := createContact(t, client, &admin, "sara@example.com", nil)
	field := define(t, client, &admin, fieldBody("contacts", "Region", "text"))
	client.ActingAs(&admin).PutJSON("/api/v1/contacts/"+itoa(id), map[string]any{
		"custom": map[string]any{"region": "Cairo"},
	}).AssertOK()

	// Deactivating is what a plain delete does: the definition stays, the data
	// stays, and the field stops appearing anywhere a client reads.
	client.ActingAs(&admin).DeleteJSON("/api/v1/field-definitions/"+itoa(field)).AssertOK().
		AssertJSONPath("data.active", false)

	client.ActingAs(&admin).GetJSON("/api/v1/contacts/fields").AssertOK().AssertJSONCount("data", 0)
	if meta := filterMeta(t, client.ActingAs(&admin).GetJSON("/api/v1/contacts/filters").AssertOK()); meta["region"].Field != "" {
		t.Fatal("a deactivated field should not be filterable")
	}
	if _, ok := customValues(t, client.ActingAs(&admin).GetJSON("/api/v1/contacts/"+itoa(id)).AssertOK())["region"]; ok {
		t.Fatal("a deactivated field should not serialize")
	}
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?region[eq]=Cairo").AssertUnprocessable()
	client.AssertDatabaseCount("custom_field_values", 1)

	// Reactivating brings the value back, because it was never dropped.
	client.ActingAs(&admin).PutJSON("/api/v1/field-definitions/"+itoa(field), map[string]any{"active": true}).AssertOK()
	client.ActingAs(&admin).GetJSON("/api/v1/contacts/"+itoa(id)).AssertOK().
		AssertJSONPath("data.custom.region", "Cairo")
}

func TestDeletingAFieldIsGuardedAndPurgesItsValues(t *testing.T) {
	client := tests.New(t)
	admin := adminUser(client)
	id := createContact(t, client, &admin, "sara@example.com", nil)
	field := define(t, client, &admin, fieldBody("contacts", "Region", "text"))
	client.ActingAs(&admin).PutJSON("/api/v1/contacts/"+itoa(id), map[string]any{
		"custom": map[string]any{"region": "Cairo"},
	}).AssertOK()

	// A purge is refused while records still hold a value.
	client.ActingAs(&admin).DeleteJSON("/api/v1/field-definitions/" + itoa(field) + "?purge=1").
		AssertUnprocessable().AssertInvalid("purge")

	client.ActingAs(&admin).DeleteJSON("/api/v1/field-definitions/" + itoa(field) + "?purge=1&force=1").AssertNoContent()
	client.AssertDatabaseCount("field_definitions", 0)
	client.AssertDatabaseCount("custom_field_values", 0)
}

func TestDeletingARecordRemovesItsCustomValues(t *testing.T) {
	client := tests.New(t)
	admin := adminUser(client)
	define(t, client, &admin, fieldBody("contacts", "Region", "text"))
	id := createContact(t, client, &admin, "sara@example.com", map[string]any{
		"custom": map[string]any{"region": "Cairo"},
	})
	client.AssertDatabaseCount("custom_field_values", 1)

	client.ActingAs(&admin).DeleteJSON("/api/v1/contacts/" + itoa(id)).AssertNoContent()
	client.AssertDatabaseCount("custom_field_values", 0)
}

func TestRenamingAFieldKeepsValuesAndSavedViews(t *testing.T) {
	client := tests.New(t)
	admin := adminUser(client)
	field := define(t, client, &admin, fieldBody("contacts", "Region", "text"))
	id := createContact(t, client, &admin, "sara@example.com", map[string]any{
		"custom": map[string]any{"region": "Cairo"},
	})
	view := createdID(client.ActingAs(&admin).PostJSON("/api/v1/views", map[string]any{
		"module": "contacts", "name": "Cairo accounts",
		"filters": map[string]any{"region": "Cairo"},
		"sort":    "-region",
	}).AssertCreated())

	client.ActingAs(&admin).PutJSON("/api/v1/field-definitions/"+itoa(field), map[string]any{"key": "area"}).AssertOK()

	loaded := customValues(t, client.ActingAs(&admin).GetJSON("/api/v1/contacts/"+itoa(id)).AssertOK())
	if loaded["area"] != "Cairo" {
		t.Fatalf("custom.area = %v, want the stored Cairo", loaded["area"])
	}
	if _, ok := loaded["region"]; ok {
		t.Fatal("the old key should be gone from the response")
	}

	// A saved view keeps working: its filter and sort keys move with the field.
	client.ActingAs(&admin).GetJSON("/api/v1/views/"+itoa(view)).AssertOK().
		AssertJSONPath("data.filters.area", "Cairo").
		AssertJSONPath("data.sort", "-area")
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?area=Cairo").AssertOK().AssertJSONCount("data", 1)
}

func TestChangingAFieldTypeConvertsStoredValues(t *testing.T) {
	client := tests.New(t)
	admin := adminUser(client)

	// text -> select keeps the text when every stored value is an option.
	segment := define(t, client, &admin, fieldBody("contacts", "Segment", "text"))
	first := createContact(t, client, &admin, "one@example.com", map[string]any{
		"custom": map[string]any{"segment": "gold"},
	})
	second := createContact(t, client, &admin, "two@example.com", map[string]any{
		"custom": map[string]any{"segment": "silver"},
	})
	client.ActingAs(&admin).PutJSON("/api/v1/field-definitions/"+itoa(segment), map[string]any{
		"type": "select", "options": optionBody("gold", "silver"),
	}).AssertOK()
	client.ActingAs(&admin).GetJSON("/api/v1/contacts/"+itoa(first)).AssertOK().
		AssertJSONPath("data.custom.segment", "gold")

	// Narrowing the options later refuses values that no longer fit, and the
	// stored values stay as they were.
	client.ActingAs(&admin).PutJSON("/api/v1/field-definitions/"+itoa(segment), map[string]any{
		"options": optionBody("gold"),
	}).AssertUnprocessable().AssertInvalid("options")
	client.ActingAs(&admin).GetJSON("/api/v1/contacts/"+itoa(second)).AssertOK().
		AssertJSONPath("data.custom.segment", "silver")

	// number -> money converts an amount to minor units.
	price := define(t, client, &admin, fieldBody("contacts", "Price", "number"))
	third := createContact(t, client, &admin, "three@example.com", map[string]any{
		"custom": map[string]any{"price": 1500.5},
	})
	client.ActingAs(&admin).PutJSON("/api/v1/field-definitions/"+itoa(price), map[string]any{"type": "money"}).AssertOK()
	if got := number(t, customValues(t, client.ActingAs(&admin).GetJSON("/api/v1/contacts/"+itoa(third)).AssertOK()), "price"); got != 150050 {
		t.Fatalf("price = %v, want 150050 cents", got)
	}

	// money -> number divides back.
	client.ActingAs(&admin).PutJSON("/api/v1/field-definitions/"+itoa(price), map[string]any{"type": "number"}).AssertOK()
	if got := number(t, customValues(t, client.ActingAs(&admin).GetJSON("/api/v1/contacts/"+itoa(third)).AssertOK()), "price"); got != 1500.5 {
		t.Fatalf("price = %v, want 1500.5", got)
	}

	// select -> multi_select wraps the option, and back again.
	client.ActingAs(&admin).PutJSON("/api/v1/field-definitions/"+itoa(segment), map[string]any{"type": "multi_select"}).AssertOK()
	value := customValues(t, client.ActingAs(&admin).GetJSON("/api/v1/contacts/"+itoa(first)).AssertOK())["segment"]
	if list, ok := value.([]any); !ok || len(list) != 1 || list[0] != "gold" {
		t.Fatalf("segment = %v, want [gold]", value)
	}
	client.ActingAs(&admin).PutJSON("/api/v1/field-definitions/"+itoa(segment), map[string]any{"type": "select"}).AssertOK()
	client.ActingAs(&admin).GetJSON("/api/v1/contacts/"+itoa(first)).AssertOK().
		AssertJSONPath("data.custom.segment", "gold")

	// date -> datetime keeps the day and adds midnight UTC.
	renewal := define(t, client, &admin, fieldBody("contacts", "Renewal", "date"))
	fourth := createContact(t, client, &admin, "four@example.com", map[string]any{
		"custom": map[string]any{"renewal": "2026-06-01"},
	})
	client.ActingAs(&admin).PutJSON("/api/v1/field-definitions/"+itoa(renewal), map[string]any{"type": "datetime"}).AssertOK()
	client.ActingAs(&admin).GetJSON("/api/v1/contacts/"+itoa(fourth)).AssertOK().
		AssertJSONPath("data.custom.renewal", "2026-06-01T00:00:00Z")

	// A conversion with no sensible meaning is refused instead of losing data.
	multi := fieldBody("contacts", "Channels", "multi_select")
	multi["options"] = optionBody("email", "phone")
	channels := define(t, client, &admin, multi)
	createContact(t, client, &admin, "five@example.com", map[string]any{
		"custom": map[string]any{"channels": []string{"email", "phone"}},
	})
	client.ActingAs(&admin).PutJSON("/api/v1/field-definitions/"+itoa(channels), map[string]any{
		"type": "text", "options": []any{},
	}).AssertUnprocessable().AssertInvalid("type")
	client.ActingAs(&admin).PutJSON("/api/v1/field-definitions/"+itoa(channels), map[string]any{"type": "select"}).
		AssertUnprocessable().AssertInvalid("type")
}

func TestReservedKeysCoverEveryBuiltInField(t *testing.T) {
	specs := map[string]filters.Spec{
		custom.Contacts:   contacts.FilterSpec,
		custom.Companies:  companies.FilterSpec,
		custom.Deals:      deals.FilterSpec,
		custom.Products:   products.FilterSpec,
		custom.Quotes:     quotes.FilterSpec,
		custom.Invoices:   invoices.FilterSpec,
		custom.Activities: activities.FilterSpec,
	}
	for module, spec := range specs {
		reserved := custom.Reserved(module)
		for key := range spec {
			if !slices.Contains(reserved, key) {
				t.Errorf("%s.%s is a built-in field, so it must be reserved for custom fields", module, key)
			}
		}
	}
}

func TestSeedingExampleCustomFields(t *testing.T) {
	t.Setenv("CRM_SEED_CUSTOM_FIELDS", "1")
	client := tests.New(t)
	client.Command("db:seed").AssertSuccessful()

	definitions, err := model.Query[models.FieldDefinition]().WhereEq("module", "contacts").OrderBy("position").Get(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if len(definitions) != 2 {
		t.Fatalf("seeded %d contact fields, want 2", len(definitions))
	}
	if definitions[0].Key != "preferred_language" || definitions[0].Options == nil {
		t.Fatalf("the seeded select field is incomplete: %+v", definitions[0])
	}

	values, err := model.Query[models.CustomFieldValue]().Count(client.Context())
	if err != nil {
		t.Fatal(err)
	}
	if values == 0 {
		t.Fatal("the seeded demo records should carry custom values")
	}

}

func TestSeedingLeavesConfigurationAloneWithoutTheFlag(t *testing.T) {
	t.Setenv("CRM_SEED_CUSTOM_FIELDS", "")
	client := tests.New(t)
	client.Command("db:seed").AssertSuccessful()

	if count, err := model.Query[models.FieldDefinition]().Count(client.Context()); err != nil || count != 0 {
		t.Fatalf("seeded %d fields without the flag (err %v), want none", count, err)
	}
}

func TestCustomFieldsFilterSortAndRoundTripThroughCsv(t *testing.T) {
	client := tests.New(t)
	admin := adminUser(client)

	define(t, client, &admin, fieldBody("contacts", "Region", "text"))
	define(t, client, &admin, fieldBody("contacts", "Seats", "number"))
	vip := fieldBody("contacts", "VIP", "boolean")
	define(t, client, &admin, vip)
	products := fieldBody("contacts", "Products", "multi_select")
	products["options"] = optionBody("crm", "erp")
	define(t, client, &admin, products)

	createContact(t, client, &admin, "cairo@example.com", map[string]any{
		"custom": map[string]any{"region": "Cairo", "seats": 30, "vip": true, "products": []string{"crm"}},
	})
	createContact(t, client, &admin, "giza@example.com", map[string]any{
		"custom": map[string]any{"region": "Giza", "seats": 5, "vip": false},
	})
	createContact(t, client, &admin, "nowhere@example.com", nil)

	// A custom key filters like a built-in one, alone and combined with one.
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?region=Cairo").AssertOK().
		AssertJSONCount("data", 1).
		AssertJSONPath("data.0.custom.region", "Cairo")
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?region=Cairo&status=lead").AssertOK().AssertJSONCount("data", 1)
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?region=Cairo&status=churned").AssertOK().AssertJSONCount("data", 0)
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?seats[gte]=10").AssertOK().
		AssertJSONCount("data", 1).
		AssertJSONPath("data.0.email", "cairo@example.com")
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?vip=true").AssertOK().AssertJSONCount("data", 1)
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?products[contains]=crm").AssertOK().AssertJSONCount("data", 1)
	// A multi-select has no single value to compare, so equality is refused.
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?products=crm").AssertUnprocessable()

	// Custom fields sort, and records without a value come last in both
	// directions instead of leading the list.
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?sort=seats").AssertOK().
		AssertJSONPath("data.0.custom.seats", 5.0).
		AssertJSONPath("data.2.email", "nowhere@example.com")
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?sort=-seats").AssertOK().
		AssertJSONPath("data.0.custom.seats", 30.0).
		AssertJSONPath("data.2.email", "nowhere@example.com")
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?sort=-region&region=Giza").AssertOK().
		AssertJSONPath("data.0.custom.region", "Giza")
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?sort=nope").AssertUnprocessable().AssertInvalid("sort")

	// The export carries every active custom column, and the import reads the
	// same columns back.
	exported := client.ActingAs(&admin).GetJSON("/api/v1/contacts/export").AssertOK().
		AssertDownload("contacts.csv").
		AssertSee("region,seats,vip,products").
		AssertSee("Cairo")
	body := exported.Body

	client.ActingAs(&admin).Upload("/api/v1/contacts/import", nil, csvUpload(body)).AssertOK().
		AssertJSONPath("data.created", 0).
		AssertJSONPath("data.updated", 3)

	// A cell the field cannot hold is reported per row and skipped, not saved.
	broken := "first_name,last_name,email,seats\nOmar,Farouk,omar@example.com,many\n"
	client.ActingAs(&admin).Upload("/api/v1/contacts/import", nil, csvUpload(broken)).AssertOK().
		AssertJSONPath("data.created", 0).
		AssertJSONPath("data.skipped", 1)
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?email=omar@example.com").AssertOK().AssertJSONCount("data", 0)

	// A valid custom cell imports and reads back through the API.
	good := "first_name,last_name,email,region,seats\nOmar,Farouk,omar@example.com,Alexandria,7\n"
	client.ActingAs(&admin).Upload("/api/v1/contacts/import", nil, csvUpload(good)).AssertOK().
		AssertJSONPath("data.created", 1)
	client.ActingAs(&admin).GetJSON("/api/v1/contacts?region=Alexandria").AssertOK().
		AssertJSONCount("data", 1).
		AssertJSONPath("data.0.custom.seats", 7.0)
}
