# Midad CRM | مداد

[العربية](#مداد-crm--نظام-إدارة-العملاء) | English

A CRM for small teams, built with the official [Laravel for Go](https://laravel.com/go/docs/installation) framework. Contacts, companies, deals on a pipeline, and a timeline of activities.

> **Status: slice 2 of the build, the JSON API hardened with roles, token expiry, and rate limiting.** Laravel for Go is in beta (pre-1.0), so the framework version is pinned in `go.mod` (`go.laravel.com v0.1.2`) and everything here is covered by tests. The animated web UI comes in the next slice.

## What slice 1 includes

- Companies, contacts, deals, and activities with full CRUD, validation, search, filters, and pagination.
- A pipeline with stages (Lead, Qualified, Proposal, Negotiation, Won, Lost). Moving a deal to a Won or Lost stage closes it and writes a timeline entry.
- Read-only reports for a dashboard: `/summary` (open value, weighted value, win rate, overdue activities) and `/pipeline` (a kanban-ready board).
- Bearer-token authentication. Tokens are stored as SHA-256 hashes.
- SQLite for development and tests. MySQL, MariaDB, and PostgreSQL work by changing the driver.
- Seed data, a feature test for every endpoint (42 tests), a CI workflow, and a smoke script that runs the real server.

## Slice 2: hardening and roles

- Roles on every user: `admin` (full access), `member` (read and write, no deletes), `viewer` (read only). Writes and deletes return `403` without the right role. The seeded user `admin@midad.dev` is an admin.
- Token expiry: `crm:token` takes `--days` (default 90, `0` means never expires). An expired token gets `401`. Each token records `last_used_at` as it is used.
- `crm:token:revoke <email>` deletes every token a user holds.
- Rate limiting: 300 requests per minute per client on the API, answered with `429` beyond that.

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

Lists return a paginator (`data`, `current_page`, `last_page`, `total`, `next_page_url`, and so on), 25 rows per page, with `?page=N`. Single records return `{"data": {...}}`. Money is an integer in minor units (`amount_cents`) with a three-letter `currency` (default `EGP`).

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/me` | The token owner |
| GET | `/summary` | Counts, open and weighted pipeline value, won value, win rate, overdue activities |
| GET | `/pipeline` | Every stage with its deals, `deals_count`, and `total_cents` |
| GET | `/pipeline-stages` | Stages in order |
| GET POST | `/companies` | `?q=` searches the name |
| GET PATCH DELETE | `/companies/{id}` | Show includes contacts and deals |
| GET POST | `/contacts` | `?q=` (name or email), `?status=`, `?company_id=` |
| GET PATCH DELETE | `/contacts/{id}` | Statuses: lead, prospect, customer, churned |
| GET POST | `/deals` | `?q=`, `?status=open\|won\|lost`, `?stage_id=`, `?company_id=`, `?contact_id=`. New deals start in the first open stage |
| GET PATCH DELETE | `/deals/{id}` | Show includes company, contact, stage, and the activity timeline |
| PUT | `/deals/{id}/stage` | Body `{"pipeline_stage_id": 4}`. Closes the deal on Won or Lost and logs it |
| GET POST | `/activities` | `?kind=`, `?contact_id=`, `?company_id=`, `?deal_id=`, `?open=true`. Kinds: note, call, email, meeting, task. Needs a contact, company, or deal |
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

Authentication is a bearer token checked by a request guard (`handlers/apitokens`), with role middleware on top (`middleware/access.go`): `CanWrite` for changes, `CanDelete` for deletes. Tokens are stored as SHA-256 hashes, expire after `--days` (90 by default), and track `last_used_at`. The API is throttled to 300 requests per minute per client. There is still no browser sign-up; session login for the web UI comes with the UI slice.

## What the UI slice needs

The next slice builds the web app on this API, with Inertia, React, and Tailwind from the framework's starter kit, and animation that feels designed rather than generated. It will use:

- `GET /pipeline` for the kanban board and `PUT /deals/{id}/stage` for drag and drop.
- `GET /summary` for the dashboard cards.
- The list endpoints with `?q=` for search-as-you-type tables.
- The activity timeline on the deal, contact, and company pages.
- Session login (the framework's `auth.Session`) in front of the pages, so the browser does not hold an API token.
- Arabic and English with right-to-left layout.

## Roadmap

1. API: contacts, companies, deals, activities (done).
2. API hardening: roles, token expiry and revocation, rate limiting (done).
3. Web UI: dashboard, pipeline board, record pages, login, Arabic and English.
4. Tasks and reminders, email logging, import and export (CSV).
5. Products and quotes, invoices, and reports. Record ownership and teams.

## License

MIT. See [LICENSE](LICENSE).

---

# مداد CRM | نظام إدارة العملاء

نظام CRM للفرق الصغيرة، مبني بإطار [Laravel for Go](https://laravel.com/go/docs/installation) الرسمي. جهات الاتصال، الشركات، الصفقات على خط مبيعات، وسجل زمني للأنشطة.

> **الحالة: الشريحة التانية، واجهة JSON البرمجية بعد تقويتها بالأدوار وانتهاء التوكن وتحديد معدل الطلبات.** إطار Laravel for Go لسه في مرحلة بيتا (قبل 1.0)، فنسخة الإطار مثبّتة في `go.mod` (`go.laravel.com v0.1.2`) وكل حاجة هنا مغطاة بالاختبارات. الواجهة المتحركة جاية في الشريحة التالية.

## إيه اللي في الشريحة الأولى

- الشركات وجهات الاتصال والصفقات والأنشطة: إضافة وعرض وتعديل وحذف، مع التحقق من المدخلات والبحث والفلاتر والترقيم.
- خط مبيعات بمراحل (Lead وQualified وProposal وNegotiation وWon وLost). نقل الصفقة لمرحلة Won أو Lost بيقفلها ويسجل ده في السجل الزمني.
- تقارير للقراءة بس للوحة التحكم: `/summary` (قيمة الصفقات المفتوحة والمرجّحة ونسبة الفوز والأنشطة المتأخرة) و`/pipeline` (لوحة جاهزة للكانبان).
- مصادقة بتوكن Bearer. التوكنات بتتخزن كـ SHA-256 hash.
- SQLite للتطوير والاختبارات. وMySQL وMariaDB وPostgreSQL شغالين بتغيير الـ driver.
- بيانات تجريبية، اختبار لكل endpoint (42 اختبار)، CI، وسكربت smoke بيشغّل السيرفر الحقيقي.

## الشريحة التانية: التقوية والأدوار

- أدوار لكل مستخدم: `admin` (صلاحية كاملة)، و`member` (قراءة وكتابة من غير حذف)، و`viewer` (قراءة بس). الكتابة والحذف بيرجعوا `403` من غير الدور المناسب. المستخدم التجريبي `admin@midad.dev` دوره أدمن.
- انتهاء التوكن: أمر `crm:token` بياخد `--days` (الافتراضي 90 يوم، و`0` معناها من غير انتهاء). التوكن المنتهي بيرجع `401`. وكل توكن بيسجّل `last_used_at` مع الاستخدام.
- `crm:token:revoke <email>` بيمسح كل توكنات المستخدم.
- تحديد معدل الطلبات: 300 طلب في الدقيقة لكل عميل على الـ API، وبعدها بيرجع `429`.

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

الجدول الكامل للمسارات في القسم الإنجليزي فوق. الفلاتر زي `?q=` و`?status=` و`?company_id=` و`?stage_id=` و`?open=true` شغالة على القوائم. وأمر `PATCH` بيقبل الحقول اللي بتبعتها بس، و`null` بيمسح الحقل الاختياري. القراءة متاحة لكل الأدوار، وPOST وPATCH وPUT وإكمال الأنشطة محتاجة `admin` أو `member`، وDELETE محتاج `admin`.

## تغيير قاعدة البيانات

الافتراضي SQLite. للتحويل لـ MySQL أو MariaDB غيّر الـ driver في `bootstrap/app.go` (استورد `go.laravel.com/db/mysql` واستخدم `mysql.Driver`)، وشغّل `go mod tidy`، وغيّر `DATABASE_URL` في `.env` (مثلا `mysql://user:pass@127.0.0.1/midad_crm`، و`mariadb://` لـ MariaDB، و`postgres://` لـ PostgreSQL). الـ migrations شغالة على كل القواعد المدعومة. الاختبارات بتنسخ القاعدة لقواعد اختبار مرقمة، فمستخدم الاختبار لازم يقدر ينشئ قواعد.

## المصادقة

المصادقة بتوكن Bearer بيتحقق منه request guard (`handlers/apitokens`)، وفوقه middleware للأدوار (`middleware/access.go`): `CanWrite` للتعديلات و`CanDelete` للحذف. التوكنات متخزنة كـ SHA-256 hash، وبتنتهي بعد `--days` (90 يوم افتراضيا)، وبتسجّل `last_used_at`. الـ API محدود بـ 300 طلب في الدقيقة لكل عميل. لسه مفيش تسجيل دخول من المتصفح؛ ده جاي مع شريحة الواجهة.

## الشريحة التالية: الواجهة

هتتبني على الـ API ده بـ Inertia وReact وTailwind من الـ starter kit، بحركة متصممة بإيد مش شكلها مولّد. هتستخدم `/pipeline` للوحة الكانبان مع `PUT /deals/{id}/stage` للسحب والإفلات، و`/summary` لكروت لوحة التحكم، وتسجيل دخول بالـ session، وعربي وإنجليزي مع دعم الاتجاه من اليمين لليسار.

## الترخيص

MIT. شوف ملف [LICENSE](LICENSE).
