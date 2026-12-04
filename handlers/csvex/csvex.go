// Package csvex imports and exports contacts and companies as CSV.
package csvex

import (
	"bytes"
	"context"
	"database/sql"
	encsv "encoding/csv"
	"errors"
	"io"
	"strconv"
	"strings"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/web"

	"app/custom"
	"app/models"
)

const (
	// maxUploadBytes caps one import file at 5 MB.
	maxUploadBytes = 5 << 20
	// maxImportRows caps one import at 10,000 data rows.
	maxImportRows = 10000
)

type rowError struct {
	Row     int    `json:"row"`
	Message string `json:"message"`
}

type report struct {
	Created int        `json:"created"`
	Updated int        `json:"updated"`
	Skipped int        `json:"skipped"`
	Errors  []rowError `json:"errors"`
}

func (rep *report) fail(row int, message string) {
	rep.Skipped++
	if len(rep.Errors) < 50 {
		rep.Errors = append(rep.Errors, rowError{Row: row, Message: message})
	}
}

func upload(r *web.Request) (io.ReadCloser, *web.Response) {
	var form struct {
		File *web.Upload `json:"file"`
	}
	if err := r.BindInto(&form); err != nil {
		return nil, web.Fail(err)
	}
	if form.File == nil {
		return nil, web.Invalid("file", "Choose a CSV file to import.")
	}
	if form.File.Size > maxUploadBytes {
		return nil, web.Invalid("file", "The CSV file is too large: imports are limited to 5 MB.")
	}
	if !strings.HasSuffix(strings.ToLower(form.File.Name), ".csv") {
		return nil, web.Invalid("file", "The import needs a .csv file.")
	}

	file, err := form.File.Open()
	if err != nil {
		return nil, web.Fail(err)
	}

	return file, nil
}

func rows(r *web.Request, file io.Reader) ([]string, *encsv.Reader, *web.Response) {
	reader := encsv.NewReader(file)
	reader.TrimLeadingSpace = true

	header, err := reader.Read()
	if err != nil {
		return nil, nil, web.Invalid("file", "The CSV file is empty or unreadable.")
	}
	for i, column := range header {
		header[i] = strings.ToLower(strings.TrimSpace(column))
	}

	return header, reader, nil
}

func field(header []string, row []string, name string) string {
	for i, column := range header {
		if column == name && i < len(row) {
			return strings.TrimSpace(row[i])
		}
	}
	return ""
}

func optional(text string) *string {
	if text == "" {
		return nil
	}
	return &text
}

// safeCell stops spreadsheet formula injection: a cell that starts with =,
// +, -, @, a tab or a carriage return would run as a formula when the export
// is opened in Excel, so it is prefixed with an apostrophe.
func safeCell(value string) string {
	if value == "" {
		return value
	}
	switch value[0] {
	case '=', '+', '-', '@', '\t', '\r':
		return "'" + value
	}

	return value
}

func userByEmail(r *web.Request, email string) (*models.User, error) {
	user, err := model.Query[models.User]().WhereEq("email", email).First(r)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &user, nil
}

func attachment(name string, buf *bytes.Buffer) *web.Response {
	return web.Attachment(name, buf)
}

var contactColumns = []string{
	"first_name", "last_name", "email", "phone", "job_title",
	"lead_source", "status", "company_name", "notes", "owner_email",
}

var companyColumns = []string{
	"name", "domain", "industry", "employees", "phone", "city", "country", "notes", "owner_email",
}

// customHeader appends a module's custom field keys to a CSV header, so an
// export carries every active field and an import can read it back.
func customHeader(base []string, defs []models.FieldDefinition) []string {
	header := make([]string, 0, len(base)+len(defs))
	header = append(header, base...)
	for _, def := range defs {
		header = append(header, def.Key)
	}
	return header
}

// customRow renders a record's custom values in header order.
func customRow(defs []models.FieldDefinition, values map[string]any) []string {
	row := make([]string, len(defs))
	for i, def := range defs {
		row[i] = safeCell(custom.Cell(values[def.Key]))
	}
	return row
}

// customPayload reads a row's custom cells, so the import can validate them
// exactly as the API does.
func customPayload(defs []models.FieldDefinition, header, row []string) map[string]any {
	payload := map[string]any{}
	for _, def := range defs {
		if cell := field(header, row, def.Key); cell != "" {
			payload[def.Key] = custom.Text(def, cell)
		}
	}
	return payload
}

// problem renders validation errors as one line for the row report.
func problem(errs validation.Errors) string {
	parts := make([]string, 0, len(errs))
	for _, err := range errs {
		parts = append(parts, strings.Join(err.Messages, " "))
	}
	return strings.Join(parts, " ")
}

func ExportContacts(r *web.Request) *web.Response {
	contacts, err := model.Query[models.Contact]().With("company", "owner").
		OrderBy("last_name").OrderBy("first_name").OrderBy("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	defs, err := custom.Definitions(r, custom.Contacts)
	if err != nil {
		return web.Fail(err)
	}
	ids := make([]int64, len(contacts))
	for i := range contacts {
		ids[i] = contacts[i].ID
	}
	values, err := custom.Load(r, defs, ids)
	if err != nil {
		return web.Fail(err)
	}

	buf := &bytes.Buffer{}
	out := encsv.NewWriter(buf)
	_ = out.Write(customHeader(contactColumns, defs))
	for _, c := range contacts {
		row := []string{
			safeCell(c.FirstName), safeCell(c.LastName), safeCell(c.Email),
			safeCell(deref(c.Phone)), safeCell(deref(c.JobTitle)), safeCell(deref(c.LeadSource)),
			safeCell(c.Status), "", safeCell(deref(c.Notes)), "",
		}
		if c.Company != nil {
			row[7] = safeCell(c.Company.Name)
		}
		if c.Owner != nil {
			row[9] = c.Owner.Email
		}
		_ = out.Write(append(row, customRow(defs, values[c.ID])...))
	}
	out.Flush()

	return attachment("contacts.csv", buf)
}

func ImportContacts(r *web.Request) *web.Response {
	file, fail := upload(r)
	if fail != nil {
		return fail
	}
	defer file.Close()

	header, reader, fail := rows(r, file)
	if fail != nil {
		return fail
	}
	defs, err := custom.Definitions(r, custom.Contacts)
	if err != nil {
		return web.Fail(err)
	}

	rep := &report{}
	for line := 1; ; line++ {
		row, err := reader.Read()
		if err == io.EOF {
			break
		}
		if err != nil {
			rep.fail(line+1, "Unreadable row.")
			continue
		}
		if line > maxImportRows {
			rep.fail(line, "The import stopped after 10,000 rows. Split the file and import the rest.")
			break
		}

		first, last, email := field(header, row, "first_name"), field(header, row, "last_name"), field(header, row, "email")
		if first == "" || last == "" {
			rep.fail(line+1, "A contact needs a first and a last name.")
			continue
		}
		if email == "" || !strings.Contains(email, "@") {
			rep.fail(line+1, "A contact needs a valid email.")
			continue
		}

		status := field(header, row, "status")
		if status == "" {
			status = "lead"
		}
		valid := false
		for _, s := range models.ContactStatuses {
			if s == status {
				valid = true
			}
		}
		if !valid {
			rep.fail(line+1, "Unknown status "+status+".")
			continue
		}

		var companyID *int64
		if name := field(header, row, "company_name"); name != "" {
			company, err := model.Query[models.Company]().WhereLike("name", name, false).First(r)
			if err != nil && !errors.Is(err, sql.ErrNoRows) {
				return web.Fail(err)
			}
			if err != nil {
				rep.fail(line+1, "Unknown company "+name+".")
				continue
			}
			companyID = &company.ID
		}

		var ownerID *int64
		if email := field(header, row, "owner_email"); email != "" {
			owner, err := userByEmail(r, email)
			if err != nil {
				return web.Fail(err)
			}
			if owner == nil {
				rep.fail(line+1, "Unknown owner "+email+".")
				continue
			}
			ownerID = &owner.ID
		}

		existing, err := model.Query[models.Contact]().WhereEq("email", email).First(r)
		if err != nil && !errors.Is(err, sql.ErrNoRows) {
			return web.Fail(err)
		}
		if err == nil {
			customValues, invalid := custom.Validate(r, defs, customPayload(defs, header, row), true)
			if len(invalid) > 0 {
				rep.fail(line+1, problem(invalid))
				continue
			}
			existing.FirstName, existing.LastName = first, last
			existing.Status = status
			if v := optional(field(header, row, "phone")); v != nil {
				existing.Phone = v
			}
			if v := optional(field(header, row, "job_title")); v != nil {
				existing.JobTitle = v
			}
			if v := optional(field(header, row, "lead_source")); v != nil {
				existing.LeadSource = v
			}
			if v := optional(field(header, row, "notes")); v != nil {
				existing.Notes = v
			}
			if companyID != nil {
				existing.CompanyID = companyID
			}
			if ownerID != nil {
				existing.OwnerID = ownerID
			}
			err := db.Transaction(r, func(ctx context.Context) error {
				if err := model.Save(ctx, &existing); err != nil {
					return err
				}
				return custom.Save(ctx, defs, existing.ID, customValues)
			})
			if err != nil {
				return web.Fail(err)
			}
			rep.Updated++
			continue
		}

		customValues, invalid := custom.Validate(r, defs, customPayload(defs, header, row), false)
		if len(invalid) > 0 {
			rep.fail(line+1, problem(invalid))
			continue
		}

		contact := models.Contact{
			FirstName: first, LastName: last, Email: email, Status: status,
			Phone: optional(field(header, row, "phone")), JobTitle: optional(field(header, row, "job_title")),
			LeadSource: optional(field(header, row, "lead_source")), Notes: optional(field(header, row, "notes")),
			CompanyID: companyID, OwnerID: ownerID,
		}
		if err := custom.Create(r, defs, &contact, func(c *models.Contact) int64 { return c.ID }, customValues); err != nil {
			rep.fail(line+1, "The email is taken by a deleted or conflicting record.")
			continue
		}
		rep.Created++
	}

	return web.JSON(map[string]any{"data": rep})
}

func ExportCompanies(r *web.Request) *web.Response {
	companies, err := model.Query[models.Company]().With("owner").OrderBy("name").OrderBy("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	defs, err := custom.Definitions(r, custom.Companies)
	if err != nil {
		return web.Fail(err)
	}
	ids := make([]int64, len(companies))
	for i := range companies {
		ids[i] = companies[i].ID
	}
	values, err := custom.Load(r, defs, ids)
	if err != nil {
		return web.Fail(err)
	}

	buf := &bytes.Buffer{}
	out := encsv.NewWriter(buf)
	_ = out.Write(customHeader(companyColumns, defs))
	for _, c := range companies {
		row := []string{
			safeCell(c.Name), safeCell(deref(c.Domain)), safeCell(deref(c.Industry)), "",
			safeCell(deref(c.Phone)), safeCell(deref(c.City)), safeCell(deref(c.Country)), safeCell(deref(c.Notes)), "",
		}
		if c.Employees != nil {
			row[3] = strconv.FormatInt(*c.Employees, 10)
		}
		if c.Owner != nil {
			row[8] = c.Owner.Email
		}
		_ = out.Write(append(row, customRow(defs, values[c.ID])...))
	}
	out.Flush()

	return attachment("companies.csv", buf)
}

func ImportCompanies(r *web.Request) *web.Response {
	file, fail := upload(r)
	if fail != nil {
		return fail
	}
	defer file.Close()

	header, reader, fail := rows(r, file)
	if fail != nil {
		return fail
	}
	defs, err := custom.Definitions(r, custom.Companies)
	if err != nil {
		return web.Fail(err)
	}

	rep := &report{}
	for line := 1; ; line++ {
		row, err := reader.Read()
		if err == io.EOF {
			break
		}
		if err != nil {
			rep.fail(line+1, "Unreadable row.")
			continue
		}
		if line > maxImportRows {
			rep.fail(line, "The import stopped after 10,000 rows. Split the file and import the rest.")
			break
		}

		name := field(header, row, "name")
		if name == "" {
			rep.fail(line+1, "A company needs a name.")
			continue
		}

		var employees *int64
		if raw := field(header, row, "employees"); raw != "" {
			n, err := strconv.ParseInt(raw, 10, 64)
			if err != nil || n < 0 {
				rep.fail(line+1, "Employees must be a number.")
				continue
			}
			employees = &n
		}

		var ownerID *int64
		if email := field(header, row, "owner_email"); email != "" {
			owner, err := userByEmail(r, email)
			if err != nil {
				return web.Fail(err)
			}
			if owner == nil {
				rep.fail(line+1, "Unknown owner "+email+".")
				continue
			}
			ownerID = &owner.ID
		}

		existing, err := model.Query[models.Company]().WhereLike("name", name, false).First(r)
		if err != nil && !errors.Is(err, sql.ErrNoRows) {
			return web.Fail(err)
		}
		if err == nil {
			customValues, invalid := custom.Validate(r, defs, customPayload(defs, header, row), true)
			if len(invalid) > 0 {
				rep.fail(line+1, problem(invalid))
				continue
			}
			if v := optional(field(header, row, "domain")); v != nil {
				existing.Domain = v
			}
			if v := optional(field(header, row, "industry")); v != nil {
				existing.Industry = v
			}
			if employees != nil {
				existing.Employees = employees
			}
			if v := optional(field(header, row, "phone")); v != nil {
				existing.Phone = v
			}
			if v := optional(field(header, row, "city")); v != nil {
				existing.City = v
			}
			if v := optional(field(header, row, "country")); v != nil {
				existing.Country = v
			}
			if v := optional(field(header, row, "notes")); v != nil {
				existing.Notes = v
			}
			if ownerID != nil {
				existing.OwnerID = ownerID
			}
			err := db.Transaction(r, func(ctx context.Context) error {
				if err := model.Save(ctx, &existing); err != nil {
					return err
				}
				return custom.Save(ctx, defs, existing.ID, customValues)
			})
			if err != nil {
				return web.Fail(err)
			}
			rep.Updated++
			continue
		}

		customValues, invalid := custom.Validate(r, defs, customPayload(defs, header, row), false)
		if len(invalid) > 0 {
			rep.fail(line+1, problem(invalid))
			continue
		}

		company := models.Company{
			Name: name, Domain: optional(field(header, row, "domain")), Industry: optional(field(header, row, "industry")),
			Employees: employees, Phone: optional(field(header, row, "phone")), City: optional(field(header, row, "city")),
			Country: optional(field(header, row, "country")), Notes: optional(field(header, row, "notes")), OwnerID: ownerID,
		}
		if err := custom.Create(r, defs, &company, func(c *models.Company) int64 { return c.ID }, customValues); err != nil {
			return web.Fail(err)
		}
		rep.Created++
	}

	return web.JSON(map[string]any{"data": rep})
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}
