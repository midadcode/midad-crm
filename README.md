# Midad CRM | مداد

[العربية](#مداد-crm--نظام-إدارة-العملاء) | English

A CRM for small teams, built with the official [Laravel for Go](https://laravel.com/go/docs/installation) framework. Contacts, companies, deals on a pipeline, and a timeline of activities.

> **Status: slice 1 (JSON API), slice 2 (hardening: roles, token expiry, rate limiting), slice 3 (ownership and tasks feed), slice 4 (CSV import/export), slice 5 (products, quotes, invoices), slice 6 (custom fields), plus the web UI.** Laravel for Go is in beta (pre-1.0), so the framework version is pinned in `go.mod` (`go.laravel.com v0.1.2`) and everything here is covered by tests. The web UI is in `resources/js`.

## What slice 1 includes

- Companies, contacts, deals, and activities with full CRUD, validation, search, filters, and pagination.
- A pipeline with stages (Lead, Qualified, Proposal, Negotiation, Won, Lost). Moving a deal to a Won or Lost stage closes it and writes a timeline entry.
- Read-only reports for a dashboard: `/summary` (open value, weighted value, win rate, overdue activities) and `/pipeline` (a kanban-ready board).
- Bearer-token authentication. Tokens are stored as SHA-256 hashes.
- SQLite for development and tests. MySQL, MariaDB, and PostgreSQL work by changing the driver.
- Seed data, a feature test for every endpoint (102 tests), a CI workflow, and a smoke script that runs the real server.

## Slice 2: hardening and roles

- Roles on every user: `admin` (full access), `member` (read and write, no deletes), `viewer` (read only). Writes and deletes return `403` without the right role. The seeded user `admin@midad.dev` is an admin.
- Token expiry: `crm:token` takes `--days` (default 90, `0` means never expires). An expired token gets `401`. Each token records `last_used_at` as it is used.
- `crm:token:revoke <email>` deletes every token a user holds.
- Rate limiting: 300 requests per minute per client on the API, answered with `429` beyond that.

## Slice 3: tasks and ownership

- Companies and contacts have an `owner` (a user). Set `owner_id` on create or update, filter lists with `?owner_id=`, and see the owner on the record. Unknown users are rejected with `422`.
- Activities can be assigned with `assigned_to_id`, filtered with `?assigned_to_id=`, and the assignee loads on the record.
- `GET /users` lists every user (id, name, email, role) for the pickers the UI will need.
- `GET /tasks` is the tasks feed: open tasks with a due date, soonest first, each flagged `overdue` when it is late. Filters: `?assigned_to=me` (or a user id), `?due=overdue|today|week`, `?done=true` to include completed tasks.

## Slice 4: CSV import and export

- `GET /contacts/export` and `GET /companies/export` download CSV files (every role).
- `POST /contacts/import` and `POST /companies/import` take a multipart `file` field (admin or member). Contacts upsert by email, companies by name (case-insensitive). `company_name` links to an existing company and `owner_email` to an existing user; unknown ones skip the row.
- The import answers with `created`, `updated`, `skipped`, and per-row `errors` (row number and reason), so a bad row never stops the file. Empty columns leave existing values alone on update.

## Slice 5: products, quotes, and invoices

- A product catalog: SKU (unique), name, price in cents, currency, active flag. Search with `?q=` (name or SKU), filter with `?active=true`.
- Quotes with line items. Items come in the create/update body (`items: [{product_id?, description, quantity, unit_price_cents}]`); the total is computed on the server. Numbers are automatic (`Q-0001`). A quote moves `draft -> sent -> accepted|declined` with `POST /quotes/{id}/send|accept|decline`. Only a draft can be edited, and a quote needs at least one item before it is sent.
- `POST /quotes/{id}/invoice` turns an accepted quote into a draft invoice with the same lines.
- Invoices work like quotes, with `due_on` and `draft -> sent -> paid` (or `void`). Paying records `paid_at`. Numbers are automatic (`INV-0001`). Deleting a quote or invoice cascades its items.

## Slice 6: custom fields

A workspace can add its own fields to contacts, companies, deals, products, quotes, invoices and activities without a migration.

- A definition is a module, a key (derived from the English label when you leave it out), bilingual labels, a type, and the flags that decide where it shows: `show_in_list`, `show_in_detail`, `show_in_filter`. Types: `text`, `long_text`, `email`, `phone`, `url`, `number`, `money`, `boolean`, `date`, `datetime`, `select`, `multi_select`, `user`.
- `GET /{module}/fields` lists a module's active definitions for every role, because every role renders forms and columns. Managing definitions (`/field-definitions`, including `PUT /field-definitions/reorder`) is admin only.
- Records carry their values in a `custom` object on create, update, list and show: `"custom": {"preferred_language": "ar"}`. On update, a key you leave out keeps its value and `null` clears it.
- Custom keys filter like built-in ones and combine with them: `?region=Cairo&status=won`. A `multi_select` takes `contains` (`?products[contains]=crm`); the other types take the same operators their kind supports elsewhere.
- Lists sort on custom keys: `?sort=region`, `?sort=-seats`. Records without a value sort last in both directions.
- The CSV export appends every active field as a column and the import reads those columns back through the same validation, so an export re-imports without loss.
- Changing a field's type converts the stored values in the same transaction (text to select, number to money and back, date to datetime, select to multi-select and back) and refuses the change, naming the record, when a value has no equivalent. Narrowing a select's options is refused while a stored value would be orphaned.
- `DELETE /field-definitions/{id}` deactivates a field: it disappears everywhere a client reads, and its values stay, so reactivating restores them. `?purge=1` deletes it and its values, and needs `?force=1` while any record still holds one.
- `CRM_SEED_CUSTOM_FIELDS=1 go run . db:seed` adds example fields and values (preferred language, LinkedIn profile, budget approved, procurement stage) so a fresh environment has something real to build against.

## Quick start

You need Go 1.27 or later (the framework requires it) and the [Laravel CLI](https://laravel.com/go/docs/installation).

```sh
cp .env.example .env
go run . key:generate
go run . migrate
go run . db:seed          # demo data, an admin user, and the stages
go run . serve            # http://127.0.0.1:8000
```

To get a token, set `CRM_SEED_TOKEN` in `.env` before seeding (local development only), or issue one:

```sh
go run . crm:token admin@midad.dev my-laptop    # prints the token once, valid 90 days
go run . crm:token admin@midad.dev ci --days 30 # a shorter-lived token
go run . crm:token:revoke admin@midad.dev       # deletes every token the user holds
curl -H "Authorization: Bearer <token>" http://127.0.0.1:8000/api/v1/summary
```

Run the checks:

```sh
go test ./...
./scripts/smoke.sh        # builds, migrates, seeds, starts the server, and calls the API with curl
```

## API

Base path: `/api/v1`. Every route except `/version` needs `Authorization: Bearer <token>`. Errors are JSON: `401` without a valid token, `404` for a missing record, `422` with per-field messages for invalid input.

Lists return a paginator (`data`, `current_page`, `last_page`, `total`, `next_page_url`, and so on), 25 rows per page, with `?page=N`. Every list takes `?q=` where the module has a search, filter parameters by field name (custom fields included), and `?sort=<field>` or `?sort=-<field>`. Single records return `{"data": {...}}`. Money is an integer in minor units (`amount_cents`) with a three-letter `currency` (default `EGP`).

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/me` | The token owner |
| GET | `/summary` | Counts, open and weighted pipeline value, won value, win rate, overdue activities |
| GET | `/pipeline` | Every stage with its deals, `deals_count`, and `total_cents` |
| GET | `/pipeline-stages` | Stages in order |
| GET | `/users` | Every user: id, name, email, role |
| GET | `/{module}/fields` | A module's active custom fields, for every role |
| GET POST | `/field-definitions` | Admin. `?module=` narrows the list, inactive fields included |
| GET PATCH DELETE | `/field-definitions/{id}` | Admin. DELETE deactivates; `?purge=1&force=1` deletes the field and its values |
| PUT | `/field-definitions/reorder` | Admin. Body `{"module": "contacts", "ids": [...]}` covering every field once |
| GET | `/contacts/export` | CSV download |
| POST | `/contacts/import` | Multipart `file`. Upserts by email. Returns created/updated/skipped/errors |
| GET | `/companies/export` | CSV download |
| POST | `/companies/import` | Multipart `file`. Upserts by name |
| GET | `/tasks` | Open tasks with due dates, soonest first, `overdue` flag. `?assigned_to=me\|<id>`, `?due=overdue\|today\|week`, `?done=true` |
| GET POST | `/companies` | `?q=` searches the name, `?owner_id=` filters by owner |
| GET PATCH DELETE | `/companies/{id}` | Show includes contacts and deals |
| GET POST | `/contacts` | `?q=` (name or email), `?status=`, `?company_id=`, `?owner_id=` |
| GET PATCH DELETE | `/contacts/{id}` | Statuses: lead, prospect, customer, churned |
| GET POST | `/deals` | `?q=`, `?status=open\|won\|lost`, `?stage_id=`, `?company_id=`, `?contact_id=`. New deals start in the first open stage |
| GET PATCH DELETE | `/deals/{id}` | Show includes company, contact, stage, and the activity timeline |
| PUT | `/deals/{id}/stage` | Body `{"pipeline_stage_id": 4}`. Closes the deal on Won or Lost and logs it |
| GET POST | `/products` | `?q=` (name or SKU), `?active=true` |
| GET PATCH DELETE | `/products/{id}` | |
| GET POST | `/quotes` | `?status=`, `?company_id=`. Body takes `items`; total computed |
| GET PATCH DELETE | `/quotes/{id}` | Show includes items, company, contact, deal. Only drafts can be edited |
| POST | `/quotes/{id}/send` `.../accept` `.../decline` | Status transitions |
| POST | `/quotes/{id}/invoice` | Accepted quote to a draft invoice with the same lines |
| GET POST | `/invoices` | `?status=`, `?company_id=`. Body takes `items` |
| GET PATCH DELETE | `/invoices/{id}` | Show includes items. Only drafts can be edited |
| POST | `/invoices/{id}/send` `.../pay` `.../void` | `pay` records `paid_at` |
| GET POST | `/activities` | `?kind=`, `?contact_id=`, `?company_id=`, `?deal_id=`, `?assigned_to_id=`, `?open=true`. Kinds: note, call, email, meeting, task. Needs a contact, company, or deal. `assigned_to_id` sets the assignee |
| GET PATCH DELETE | `/activities/{id}` | |
| POST DELETE | `/activities/{id}/completion` | Mark done, or reopen |

Reads are open to every role. POST, PATCH, PUT, and activity completion need `admin` or `member`. DELETE needs `admin`.

PATCH accepts only the fields you send. Send `null` to clear an optional field.

## Switching the database

SQLite is the default (`DATABASE_URL=sqlite:storage/database.sqlite`). To use MySQL or MariaDB, change the driver in `bootstrap/app.go`:

```go
import "go.laravel.com/db/mysql"      // instead of go.laravel.com/db/sqlite

Drivers: []db.Driver{mysql.Driver},   // instead of sqlite.Driver
```

then run `go mod tidy` and point `.env` at the server, for example `DATABASE_URL=mysql://user:pass@127.0.0.1/midad_crm` (`mariadb://` for MariaDB, `postgres://` for PostgreSQL). Migrations are written for every supported database. Tests copy the database named by `DATABASE_URL` into numbered test databases, so the test user needs permission to create them.

## Auth

Authentication is a bearer token checked by a request guard (`handlers/apitokens`), with role middleware on top (`middleware/access.go`): `CanWrite` for changes, `CanDelete` for deletes. Tokens are stored as SHA-256 hashes, expire after `--days` (90 by default), and track `last_used_at`. The API is throttled to 300 requests per minute per client. The web UI signs in with a session instead (see Web UI).

## Web UI

Inertia, React, and Tailwind. Arabic by default with an English toggle (stored in the browser), right-to-left layout through logical CSS properties, and a warm paper-and-graphite theme.

- Pages: dashboard, drag-and-drop pipeline board, deals, contacts, companies, activities, and record pages with timelines and edit drawers.
- The pages call the same JSON handlers as the API, mounted under `/app-api` behind the session, with the CSRF token in the `X-CSRF-TOKEN` header. API tokens are not used in the browser.
- Build: `npm ci && npm run build`. Check types with `npm run types:check`.
- Sign in at `/login`. The seeder creates `admin@midad.dev` (dev only, change it). Set a real password with `./app crm:password EMAIL PASSWORD`.

## Roadmap

1. API: contacts, companies, deals, activities (done).
2. API hardening: roles, token expiry and revocation, rate limiting (done).
3. Tasks and ownership: record owners, activity assignees, tasks feed (done).
4. CSV import and export (done).
5. Web UI: dashboard, pipeline board, record pages, tasks page, CSV import/export, login, Arabic and English (done).
6. Custom fields on every module (done).
7. Email logging, reminders, and reports. Teams.

## License

MIT. See [LICENSE](LICENSE).

---

# مداد CRM | نظام إدارة العملاء

نظام CRM للفرق الصغيرة، مبني بإطار [Laravel for Go](https://laravel.com/go/docs/installation) الرسمي. جهات الاتصال، الشركات، الصفقات على خط مبيعات، وسجل زمني للأنشطة.

> **الحالة: الشريحة الخامسة. واجهة JSON البرمجية اتقوّت (أدوار وانتهاء توكن وتحديد معدل) ودلوقتي فيها ملكية السجلات وقائمة المهام واستيراد وتصدير CSV والمنتجات وعروض الأسعار والفواتير.** إطار Laravel for Go لسه في مرحلة بيتا (قبل 1.0)، فنسخة الإطار مثبّتة في `go.mod` (`go.laravel.com v0.1.2`) وكل حاجة هنا مغطاة بالاختبارات. الواجهة المتحركة جاية في الشريحة التالية.

## إيه اللي في الشريحة الأولى

- الشركات وجهات الاتصال والصفقات والأنشطة: إضافة وعرض وتعديل وحذف، مع التحقق من المدخلات والبحث والفلاتر والترقيم.
- خط مبيعات بمراحل (Lead وQualified وProposal وNegotiation وWon وLost). نقل الصفقة لمرحلة Won أو Lost بيقفلها ويسجل ده في السجل الزمني.
- تقارير للقراءة بس للوحة التحكم: `/summary` (قيمة الصفقات المفتوحة والمرجّحة ونسبة الفوز والأنشطة المتأخرة) و`/pipeline` (لوحة جاهزة للكانبان).
- مصادقة بتوكن Bearer. التوكنات بتتخزن كـ SHA-256 hash.
- SQLite للتطوير والاختبارات. وMySQL وMariaDB وPostgreSQL شغالين بتغيير الـ driver.
- بيانات تجريبية، اختبار لكل endpoint (56 اختبار)، CI، وسكربت smoke بيشغّل السيرفر الحقيقي.

## الشريحة التانية: التقوية والأدوار

- أدوار لكل مستخدم: `admin` (صلاحية كاملة)، و`member` (قراءة وكتابة من غير حذف)، و`viewer` (قراءة بس). الكتابة والحذف بيرجعوا `403` من غير الدور المناسب. المستخدم التجريبي `admin@midad.dev` دوره أدمن.
- انتهاء التوكن: أمر `crm:token` بياخد `--days` (الافتراضي 90 يوم، و`0` معناها من غير انتهاء). التوكن المنتهي بيرجع `401`. وكل توكن بيسجّل `last_used_at` مع الاستخدام.
- `crm:token:revoke <email>` بيمسح كل توكنات المستخدم.
- تحديد معدل الطلبات: 300 طلب في الدقيقة لكل عميل على الـ API، وبعدها بيرجع `429`.

## الشريحة التالتة: المهام والملكية

- الشركات وجهات الاتصال ليهم `owner` (مستخدم). حدّد `owner_id` عند الإنشاء أو التعديل، وفلتر القوائم بـ `?owner_id=`، وشوف المالك على السجل. المستخدم غير الموجود بيترفض بـ `422`.
- الأنشطة ممكن تتسنّد بـ `assigned_to_id`، وتتفلتر بـ `?assigned_to_id=`، والمسنود إليه بيظهر على السجل.
- `GET /users` بيعرض كل المستخدمين (المعرف والاسم والإيميل والدور) لقوائم الاختيار في الواجهة.
- `GET /tasks` قائمة المهام: المهام المفتوحة اللي ليها تاريخ استحقاق، الأقرب الأول، وكل مهمة متأخرة متعلّم عليها `overdue`. الفلاتر: `?assigned_to=me` (أو معرف مستخدم)، و`?due=overdue|today|week`، و`?done=true` عشان تشمل المكتملة.

## الشريحة الرابعة: استيراد وتصدير CSV

- `GET /contacts/export` و`GET /companies/export` بينزّلوا ملفات CSV (لكل الأدوار).
- `POST /contacts/import` و`POST /companies/import` بياخدوا ملف في حقل `file` (للأدمن أو member بس). جهات الاتصال بتتحدّث أو تتنشأ حسب الإيميل، والشركات حسب الاسم (من غير حساسية لحالة الأحرف). عمود `company_name` بيربط بشركة موجودة و`owner_email` بمستخدم موجود؛ القيم غير المعروفة بتتخطّي الصف.
- الاستيراد بيرجع `created` و`updated` و`skipped` و`errors` لكل صف (رقم الصف والسبب)، فصف غلط واحد مش بيوقّف الملف. والأعمدة الفاضية مش بتمسح القيم الموجودة عند التحديث.

## الشريحة الخامسة: المنتجات وعروض الأسعار والفواتير

- كتالوج منتجات: SKU (فريد)، اسم، سعر بأصغر وحدة، عملة، وحالة تفعيل. بحث بـ `?q=` (الاسم أو SKU) وفلترة بـ `?active=true`.
- عروض أسعار ببنود. البنود بتتبعت في جسم الإنشاء أو التعديل (`items: [{product_id?, description, quantity, unit_price_cents}]`) والإجمالي بيتحسب على السيرفر. الترقيم تلقائي (`Q-0001`). العرض بيتحرك `draft -> sent -> accepted|declined` بـ `POST /quotes/{id}/send|accept|decline`. مسودة بس اللي تتعدّل، والعرض محتاج بند واحد على الأقل قبل الإرسال.
- `POST /quotes/{id}/invoice` بيحوّل العرض المقبول لفاتورة مسودة بنفس البنود.
- الفواتير زي عروض الأسعار، مع `due_on` و`draft -> sent -> paid` (أو `void`). الدفع بيسجّل `paid_at`. الترقيم تلقائي (`INV-0001`). حذف عرض السعر أو الفاتورة بيحذف بنودها معاها.

## تشغيل سريع

محتاج Go 1.27 أو أحدث (الإطار بيطلبه) و[Laravel CLI](https://laravel.com/go/docs/installation).

```sh
cp .env.example .env
go run . key:generate
go run . migrate
go run . db:seed          # بيانات تجريبية ومستخدم أدمن والمراحل
go run . serve            # http://127.0.0.1:8000
```

للحصول على توكن، حط `CRM_SEED_TOKEN` في `.env` قبل الـ seed (للتطوير المحلي بس)، أو أصدر توكن:

```sh
go run . crm:token admin@midad.dev my-laptop    # بيطبع التوكن مرة واحدة، صالح 90 يوم
go run . crm:token admin@midad.dev ci --days 30 # توكن بمدة أقصر
go run . crm:token:revoke admin@midad.dev       # بيمسح كل توكنات المستخدم
curl -H "Authorization: Bearer <token>" http://127.0.0.1:8000/api/v1/summary
```

تشغيل الفحوصات:

```sh
go test ./...
./scripts/smoke.sh        # بيبني ويعمل migrate وseed ويشغّل السيرفر وينده على الـ API بـ curl
```

## الـ API

المسار الأساسي: `/api/v1`. كل المسارات ما عدا `/version` محتاجة `Authorization: Bearer <token>`. الأخطاء بتيجي JSON: `401` من غير توكن صالح، و`404` لو السجل مش موجود، و`422` مع رسالة لكل حقل لو المدخلات غلط.

القوائم بترجع صفحات (`data` و`current_page` و`last_page` و`total` و`next_page_url`...) بواقع 25 سجل في الصفحة، و`?page=N`. السجل الواحد بيرجع `{"data": {...}}`. المبالغ أعداد صحيحة بأصغر وحدة (`amount_cents`) مع `currency` من 3 حروف (الافتراضي `EGP`).

الجدول الكامل للمسارات في القسم الإنجليزي فوق. الفلاتر زي `?q=` و`?status=` و`?company_id=` و`?owner_id=` و`?stage_id=` و`?assigned_to_id=` و`?open=true` شغالة على القوائم. وأمر `PATCH` بيقبل الحقول اللي بتبعتها بس، و`null` بيمسح الحقل الاختياري. القراءة متاحة لكل الأدوار، وPOST وPATCH وPUT وإكمال الأنشطة محتاجة `admin` أو `member`، وDELETE محتاج `admin`.

## تغيير قاعدة البيانات

الافتراضي SQLite. للتحويل لـ MySQL أو MariaDB غيّر الـ driver في `bootstrap/app.go` (استورد `go.laravel.com/db/mysql` واستخدم `mysql.Driver`)، وشغّل `go mod tidy`، وغيّر `DATABASE_URL` في `.env` (مثلا `mysql://user:pass@127.0.0.1/midad_crm`، و`mariadb://` لـ MariaDB، و`postgres://` لـ PostgreSQL). الـ migrations شغالة على كل القواعد المدعومة. الاختبارات بتنسخ القاعدة لقواعد اختبار مرقمة، فمستخدم الاختبار لازم يقدر ينشئ قواعد.

## المصادقة

المصادقة بتوكن Bearer بيتحقق منه request guard (`handlers/apitokens`)، وفوقه middleware للأدوار (`middleware/access.go`): `CanWrite` للتعديلات و`CanDelete` للحذف. التوكنات متخزنة كـ SHA-256 hash، وبتنتهي بعد `--days` (90 يوم افتراضيا)، وبتسجّل `last_used_at`. الـ API محدود بـ 300 طلب في الدقيقة لكل عميل. الواجهة بتدخل بالـ session بدل التوكن (شوف الواجهة).

## الواجهة

Inertia وReact وTailwind. عربي افتراضي مع زر للإنجليزي، واتجاه من اليمين لليسار، وتصميم بألوان ورق دافي وجرافيت. الصفحات: لوحة التحكم، مسار المبيعات بالسحب والإفلات، الصفقات، جهات الاتصال، الشركات، الأنشطة، وصفحات التفاصيل مع الخط الزمني. الصفحات بتنادي نفس handlers الـ API تحت `/app-api` بعد تسجيل الدخول بالـ session ومعاها CSRF، من غير توكنات. البناء: `npm ci && npm run build`. الدخول من `/login`، والمستخدم التجريبي `admin@midad.dev` (للتطوير بس)، ولتعيين كلمة سر حقيقية: `./app crm:password EMAIL PASSWORD`.

## الترخيص

MIT. شوف ملف [LICENSE](LICENSE).
