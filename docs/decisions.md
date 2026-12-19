# Settled decisions

These are decided. Do not reopen one without asking, and update this table if one changes.

| Decision | Why | Instead of |
| --- | --- | --- |
| PostgreSQL 16 with `pg_trgm` | Case-insensitive unique email, substring search and same-transaction activity, all in one database | SQLite, MongoDB |
| Fastify | Light, with typed validation and little boilerplate | NestJS |
| Kysely and plain SQL migrations | The SQL stays visible and easy to explain | A full ORM |
| Cursor paging on `(sort value, id)` | Stays correct and fast on large tables | `OFFSET` |
| Count capped at 1,001, shown as "1,000+" | An exact count gets slow as matches grow | `COUNT(*)` on every request |
| `timestamptz(3)` | JavaScript dates keep milliseconds. With microseconds, paging reached 50 of 5,000 rows seeded in one transaction | Plain `timestamptz` |
| Integer `version` with `If-Match` | The check is atomic inside the `UPDATE` | Comparing `updated_at` |
| 412 for a stale save, 409 for a duplicate email | The UI can tell the two apart | One status for both |
| Field-by-field merge | Nobody loses work, and people choose only where both changed a field | Reload and lose the draft |
| Tags save at once and never bump the version | A colleague adding a tag should not cause a conflict | Tags inside the edit form |
| Email is optional, and unique when present | The brief says so | Required email |
| "Acting as" switch, stored per browser tab | Shows two users in two tabs without building sign-in | Sign-up and sessions |
| `account_id` on business tables, one fixed value | The schema is ready for many accounts | Adding it later |
| Sidebar with quick views | Every item leads somewhere real | Top bar with tabs |
| AI filter is a stretch goal | The core comes first | Building AI features early |
