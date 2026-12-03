# Midad CRM | مداد

[العربية](#مداد-crm--نظام-إدارة-العملاء) | English

A CRM for small teams, built with the official [Laravel for Go](https://laravel.com/go/docs/installation) framework. Contacts, companies, deals on a pipeline, and a timeline of activities.

> **Status: slice 1 (JSON API) plus slice 2 (web UI).** Laravel for Go is in beta (pre-1.0), so the framework version is pinned in `go.mod` (`go.laravel.com v0.1.2`) and everything here is covered by tests. The web UI is in `resources/js`.

## What slice 1 includes

- Companies, contacts, deals, and activities with full CRUD, validation, search, filters, and pagination.
- A pipeline with stages (Lead, Qualified, Proposal, Negotiation, Won, Lost). Moving a deal to a Won or Lost stage closes it and writes a timeline entry.
- Read-only reports for a dashboard: `/summary` (open value, weighted value, win rate, overdue activities) and `/pipeline` (a kanban-ready board).
- Bearer-token authentication. Tokens are stored as SHA-256 hashes.
- SQLite for development and tests. MySQL, MariaDB, and PostgreSQL work by changing the driver.
- Seed data, a feature test for every endpoint (35 tests), a CI workflow, and a smoke script that runs the real server.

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
go run . crm:token admin@midad.dev my-laptop    # prints the token once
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

PATCH accepts only the fields you send. Send `null` to clear an optional field.

## Switching the database

SQLite is the default (`DATABASE_URL=sqlite:storage/database.sqlite`). To use MySQL or MariaDB, change the driver in `bootstrap/app.go`:

```go
import "go.laravel.com/db/mysql"      // instead of go.laravel.com/db/sqlite

Drivers: []db.Driver{mysql.Driver},   // instead of sqlite.Driver
```

then run `go mod tidy` and point `.env` at the server, for example `DATABASE_URL=mysql://user:pass@127.0.0.1/midad_crm` (`mariadb://` for MariaDB, `postgres://` for PostgreSQL). Migrations are written for every supported database. Tests copy the database named by `DATABASE_URL` into numbered test databases, so the test user needs permission to create them.

## Auth, for now

Authentication is a bearer token checked by a request guard (`handlers/apitokens`). Every token has full access, and there is no sign-up or roles yet. A later slice hardens this with users and roles, token scopes and expiry, and rate limiting.

## Web UI

Inertia, React, and Tailwind. Arabic by default with an English toggle (stored in the browser), right-to-left layout through logical CSS properties, and a warm paper-and-graphite theme.

- Pages: dashboard, drag-and-drop pipeline board, deals, contacts, companies, activities, and record pages with timelines and edit drawers.
- The pages call the same JSON handlers as the API, mounted under `/app-api` behind the session, with the CSRF token in the `X-CSRF-TOKEN` header. API tokens are not used in the browser.
- Build: `npm ci && npm run build`. Check types with `npm run types:check`.
- Sign in at `/login`. The seeder creates `admin@midad.dev` (dev only, change it). Set a real password with `./app crm:password EMAIL PASSWORD`.

## Roadmap

1. API: contacts, companies, deals, activities (this slice).
2. Web UI: dashboard, pipeline board, record pages, login, Arabic and English (this slice).
3. Users, roles, and teams. Record ownership and permissions.
4. Tasks and reminders, email logging, import and export (CSV).
5. Products and quotes, invoices, and reports.

## License

MIT. See [LICENSE](LICENSE).

---

# مداد CRM | نظام إدارة العملاء

نظام CRM للفرق الصغيرة، مبني بإطار [Laravel for Go](https://laravel.com/go/docs/installation) الرسمي. جهات الاتصال، الشركات، الصفقات على خط مبيعات، وسجل زمني للأنشطة.

> **الحالة: الشريحة الأولى، واجهة JSON البرمجية.** إطار Laravel for Go لسه في مرحلة بيتا (قبل 1.0)، فنسخة الإطار مثبّتة في `go.mod` (`go.laravel.com v0.1.2`) وكل حاجة هنا مغطاة بالاختبارات. الواجهة المتحركة جاية في الشريحة التالية.

## إيه اللي في الشريحة الأولى

- الشركات وجهات الاتصال والصفقات والأنشطة: إضافة وعرض وتعديل وحذف، مع التحقق من المدخلات والبحث والفلاتر والترقيم.
- خط مبيعات بمراحل (Lead وQualified وProposal وNegotiation وWon وLost). نقل الصفقة لمرحلة Won أو Lost بيقفلها ويسجل ده في السجل الزمني.
- تقارير للقراءة بس للوحة التحكم: `/summary` (قيمة الصفقات المفتوحة والمرجّحة ونسبة الفوز والأنشطة المتأخرة) و`/pipeline` (لوحة جاهزة للكانبان).
- مصادقة بتوكن Bearer. التوكنات بتتخزن كـ SHA-256 hash.
- SQLite للتطوير والاختبارات. وMySQL وMariaDB وPostgreSQL شغالين بتغيير الـ driver.
- بيانات تجريبية، اختبار لكل endpoint (35 اختبار)، CI، وسكربت smoke بيشغّل السيرفر الحقيقي.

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
go run . crm:token admin@midad.dev my-laptop    # بيطبع التوكن مرة واحدة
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

الجدول الكامل للمسارات في القسم الإنجليزي فوق. الفلاتر زي `?q=` و`?status=` و`?company_id=` و`?stage_id=` و`?open=true` شغالة على القوائم. وأمر `PATCH` بيقبل الحقول اللي بتبعتها بس، و`null` بيمسح الحقل الاختياري.

## تغيير قاعدة البيانات

الافتراضي SQLite. للتحويل لـ MySQL أو MariaDB غيّر الـ driver في `bootstrap/app.go` (استورد `go.laravel.com/db/mysql` واستخدم `mysql.Driver`)، وشغّل `go mod tidy`، وغيّر `DATABASE_URL` في `.env` (مثلا `mysql://user:pass@127.0.0.1/midad_crm`، و`mariadb://` لـ MariaDB، و`postgres://` لـ PostgreSQL). الـ migrations شغالة على كل القواعد المدعومة. الاختبارات بتنسخ القاعدة لقواعد اختبار مرقمة، فمستخدم الاختبار لازم يقدر ينشئ قواعد.

## المصادقة حاليا

المصادقة بتوكن Bearer بيتحقق منه request guard (`handlers/apitokens`). كل توكن له صلاحية كاملة ومفيش تسجيل مستخدمين أو أدوار لسه. شريحة قادمة هتقوّي ده بمستخدمين وأدوار ونطاقات وانتهاء للتوكن وتحديد معدل الطلبات.

## الواجهة

Inertia وReact وTailwind. عربي افتراضي مع زر للإنجليزي، واتجاه من اليمين لليسار، وتصميم بألوان ورق دافي وجرافيت. الصفحات: لوحة التحكم، مسار المبيعات بالسحب والإفلات، الصفقات، جهات الاتصال، الشركات، الأنشطة، وصفحات التفاصيل مع الخط الزمني. الصفحات بتنادي نفس handlers الـ API تحت `/app-api` بعد تسجيل الدخول بالـ session ومعاها CSRF، من غير توكنات. البناء: `npm ci && npm run build`. الدخول من `/login`، والمستخدم التجريبي `admin@midad.dev` (للتطوير بس)، ولتعيين كلمة سر حقيقية: `./app crm:password EMAIL PASSWORD`.

## الترخيص

MIT. شوف ملف [LICENSE](LICENSE).
