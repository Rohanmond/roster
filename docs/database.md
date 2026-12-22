# Database

This file owns the **reasoning**: why each index exists, what query it serves, and how paging and search use them. The DDL itself lives under "Data model" in `docs/prd.md` and wins on anything factual. The rule about which layer enforces what is in `docs/architecture-backend.md`, and password and session storage are in `docs/security.md`.

Postgres 16, with `pg_trgm`.

## The tables

```mermaid
erDiagram
    users ||--o{ sessions : "signs in"
    users ||--o{ contact_activity : "acted"
    contacts ||--o{ contact_tags : has
    tags ||--o{ contact_tags : "is on"
    contacts ||--o{ contact_activity : records
```

| Table | Holds | Initial demo row count |
| --- | --- | --- |
| `users` | People who sign in | 2 |
| `sessions` | Session digests and expiry times. Signing out deletes the row. | 0 |
| `contacts` | The records people edit | 5,000 |
| `tags` | The label list | 4 |
| `contact_tags` | Which contact has which tag | 3,334 |
| `contact_activity` | What changed, who did it, when | 0, then one row per change |
| `schema_migrations` | Which SQL files have run | 3 |

`contact_tags` is a join table because a contact has many tags and a tag is on many contacts. Its primary key is both columns together, so the same pair cannot be inserted twice. That is what makes bulk tagging idempotent: `ON CONFLICT DO NOTHING` returns the count that was actually new, which is test 6's "N, then 0".

`account_id` sits on `users`, `contacts`, `tags` and `contact_activity`. There is one value today. It is there so every query is already written with a tenant filter, and so a second account is a data change rather than a migration of every query.

### Initial data and restarts

Migrations and demo seeding have different retry behavior. The migration runner skips recorded files with matching checksums. The [seed script](../apps/api/src/db/seed.ts) ranks all existing tags by name and tries to insert contact–tag pairs again. A removed link is eligible for insertion, and a new tag can change the ranking. These fixture inserts bypass activity history.

Seed a fresh demo once. For [subsequent deployments](deployment.md#existing-installations-and-redeploys), set `SEED_DEMO=false` explicitly. Keep the disposable local `roster_test` database separate from the workspace because the API tests reset its schema.

## Generated columns

Two columns on `contacts` are computed by Postgres and stored, never written by the API.

**`sort_name`** is `lower(first_name || coalesce(' ' || last_name, ''))`, the order the list shows names in. A–Z order needs one comparable key, and computing it at write time means the sort index can be walked directly. Computing it at read time would mean a function call per row and no usable index.

**`search_text`** is the name, email and the phone's digits, lowercased, in one column:

```sql
lower(first_name || ' ' || coalesce(last_name, '') || ' ' ||
      coalesce(email, '') || ' ' ||
      regexp_replace(coalesce(phone, ''), '\D', '', 'g'))
```

One column means **one** index covers all three fields. The alternative is three indexes and an `OR` across them, which the planner handles far worse. Stripping non-digits from the phone is why `(415) 555` finds `4155550123`: both sides are reduced to digits before matching. That is test 8.

Both are `STORED`. A `VIRTUAL` generated column cannot be indexed.

## Indexes, and the query each one serves

| Index | Serves |
| --- | --- |
| `contacts_name_idx (account_id, sort_name, id)` | A–Z list, and its cursor |
| `contacts_created_idx (account_id, created_at DESC, id DESC)` | Newest-first list, and its cursor |
| `contacts_search_idx` GIN on `search_text` with `gin_trgm_ops` | Substring search |
| `contacts_company_idx` on `(account_id, lower(company) text_pattern_ops)` | The company filter |
| `contacts_email_uq` unique on `(account_id, lower(email))` | Duplicate email, as 409 |
| `contact_tags_tag_idx (tag_id, contact_id)` | "Which contacts have this tag", and "is this tag on any contact" for `GET /tags` |
| `contact_activity_idx (contact_id, id DESC)` | A contact's history, newest first |
| `tags_name_uq` unique on `(account_id, lower(name))` | One tag per name, any letter case |
| `users_email_uq` unique on `lower(email)` | One account per email, any letter case |

Two of these are worth explaining.

**`contact_tags_tag_idx` looks redundant and is not — but only if the query lets it work.** The primary key `(contact_id, tag_id)` answers "what tags does this contact have". It cannot answer "which contacts have this tag", because `tag_id` is the second column. The tag filter asks the second question, so it needs the columns the other way round.

The catch, measured on 50,000 contacts and 30,000 tag rows: the obvious query does **not** use this index. Joining `contacts`, `contact_tags` and `tags` and ordering by `sort_name` with a `LIMIT` makes the planner walk the sort index and probe `contact_tags` per contact instead. Dropping `contact_tags_tag_idx` changed nothing in that plan. For a rare tag it was worse: 50,000 contacts probed to return 20 rows.

The tag filter must therefore ask the tag question first, in the same shape as search:

```sql
WITH tagged AS MATERIALIZED (
  SELECT ct.contact_id
  FROM contact_tags ct
  JOIN tags t ON t.id = ct.tag_id
  WHERE t.account_id = $1 AND lower(t.name) = lower($2)
)
SELECT c.* FROM contacts c
JOIN tagged ON tagged.contact_id = c.id
ORDER BY c.sort_name, c.id
LIMIT 51;
```

With the index that reads 20 rows from `contact_tags`. Without it, 29,920. `MATERIALIZED` is what stops the planner folding the CTE back into the join and reverting to the first plan.

The general lesson, and the reason every plan in this file is checked with `EXPLAIN ANALYZE` rather than assumed: **an index is not used because it exists, but because a query asks a question it can answer.** An unused index gives no error and no warning. It just quietly stops mattering.

**`text_pattern_ops` on company** is there for prefix matching. Exact match works without it. Company suggestions are on the if-time list, and they need `lower(company) LIKE 'acm%'`, which a default-collation index cannot serve.

## Cursor paging

`OFFSET 500` makes Postgres read 500 rows and throw them away, and a row inserted meanwhile shifts every later page. Keyset paging asks a different question: *the next 50 after this exact row*.

```sql
SELECT … FROM contacts
WHERE account_id = $1 AND (sort_name, id) > ($2, $3)
ORDER BY sort_name, id
LIMIT 51;
```

The row comparison `(sort_name, id) > ($2, $3)` matches `contacts_name_idx` column for column, so Postgres seeks straight to that position and reads forward. No sort step, and the cost is the same on page 1 and page 10,000.

- **`id` is in the key** because two people can sort to the same name. Without it, a page boundary landing between two identical names repeats or skips rows.
- **51 rows for a page of 50.** The 51st is never shown. Its existence is how we know whether there is a next page, without a second count query.
- **The cursor** is base64url JSON holding the sort value, the id, and a hash of the filters. The hash makes a cursor from a different filter set invalid instead of silently wrong. It names what the sort walks (`first name`), so links saved while names sorted by last name are refused too, and the web app goes back to page 1.
- **`timestamptz(3)` is load-bearing.** Postgres stores microseconds, and the cursor round-trips through JSON as milliseconds. At full precision the value that comes back no longer equals the value stored, and rows at the boundary are skipped. Storing at millisecond precision makes the round trip exact. Test 3 is the one that catches this: 200 rows inserted in a single transaction share a timestamp to the millisecond, so they page correctly only if `id` breaks the tie and the precision survives.

- **A cursor must be a real timestamp, written the way the API writes it.** `Date.parse` reads 30 February as 2 March, but Postgres refuses it, which would be a 500. So a `created` cursor is accepted only if `new Date(value).toISOString()` gives the same string back. Anything else is a 400.
- **The page and its total come from one snapshot.** `GET /contacts` runs the page query and the capped count inside one `REPEATABLE READ` transaction. Side by side on two connections they could see different commits, and a page with a match could come back with a total of 0. The queries run sequentially. The count uses the same account and filters, omits the page cursor and stops at 10,001 matches. The extra match distinguishes exactly 10,000 from 10,000+.

**Local count benchmark (PR #46).** On PostgreSQL 16 in Docker, the median unfiltered `countContacts` call on the 5,000-contact seed went from 0.50 ms to 0.63 ms when the limit increased from 1,001 to 10,001. With 45,000 additional synthetic contacts it went from 0.52 ms to 0.88 ms. Each measurement used a single warm connection and 50 calls per limit, alternating the limits after five warm-up calls each. These timings cover only the count query and local round trip. Selective filters can require scanning more rows to find the matches.

## Search

The two sorts take different shapes, because the trigram index and the sort index cannot both be used at once.

**Created-sorted search** is one plain query with a `LIMIT`. Rows come out of `contacts_created_idx` already in the right order, so Postgres can stop as soon as it has 51 that match.

**Name-sorted search** finds matches first, then sorts and limits, then joins:

```sql
WITH matches AS MATERIALIZED (
  SELECT id, sort_name FROM contacts
  WHERE account_id = $1 AND search_text LIKE $2 ESCAPE '\'
),
page AS (
  SELECT id FROM matches WHERE (sort_name, id) > ($3, $4)
  ORDER BY sort_name, id LIMIT 51
)
SELECT … FROM page JOIN contacts USING (id) LEFT JOIN contact_tags …
```

`MATERIALIZED` stops the planner from pushing the join into the match scan and building tag rows for every match before the limit. The limit happens on ids alone, and only 51 contacts are ever joined to their tags.

Input is escaped before it reaches the query: `\`, `%` and `_` become literals, with an explicit `ESCAPE '\'`. Without that, a user typing `%` matches everything and `_` matches any character. Queries of digits only are reduced to digits, so a typed phone number matches `search_text`. Minimum two characters, debounced 250 ms.

These are the intended plans. PR 5 confirms them with `EXPLAIN ANALYZE` rather than assuming.

## Transactions

- **A field edit and its activity row share one transaction.** Either both land or neither does, so history can never disagree with the data. Test 7.
- **The version check is inside the `UPDATE`**, not a `SELECT` before it: `WHERE id = $1 AND account_id = $2 AND version = $3`. Zero rows updated means someone else saved first, which is 412. A check-then-write would let two requests both pass the check. Test 1.
- **A save that changes nothing writes nothing.** No `UPDATE`, no activity row, and the version does not move.
- **Tag changes do not touch `version` or `updated_at`.** A colleague adding a tag must never cause an edit conflict.
- **Each edit's activity row stores `contact_version`**, the contact version that edit produced. A 412 lists the edits whose `contact_version` is greater than the client's. Tag rows store `NULL`, as they produce no version.
- **Bulk tagging** is one transaction: `INSERT … ON CONFLICT DO NOTHING`, then one activity row per contact that actually changed. **Bulk removal** is the same with `DELETE … RETURNING contact_id`. Running it twice in a row removes N, then 0. Each call is a new removal, so a late retry also removes a tag that was added back in between.

## Migrations

Plain SQL files in `apps/api/migrations`, named `0001_init.sql` and upward. `0003` adds `CHECK (version >= 1)` on contacts, since a version starts at 1 and only goes up. `0004` rebuilds `sort_name` and its index to sort by first name, because Postgres 16 can't change a generated column's expression. It rewrites `contacts` under an exclusive lock, which is brief at 5,000 rows but would need an online change at millions. The runner:

1. Takes a Postgres advisory lock, so two processes starting together cannot both migrate.
2. Creates `schema_migrations` if it is missing. This must come after the lock: `CREATE TABLE IF NOT EXISTS` run by two sessions at once can fail with a unique violation on `pg_type`.
3. Skips any `version` already recorded.
4. Runs each remaining file and inserts its row **in the same transaction**, so a failure leaves no half-applied schema.
5. Compares the checksum of files already applied, and stops if one was edited.

An edited migration is always fixed by a new migration, never by changing the old file. Tests 16 and 17.

## Seed

Five thousand contacts, four tags (`Lead`, `Customer`, `Prospect`, `VIP`) and two users. Contacts are generated with repeated surnames and companies, some with no email and some with no phone, because those are the rows that break sorting and uniqueness.

## Checklist

Tick a box when the code is true, not when it is planned.

- [x] Every timestamp column is `timestamptz(3)`. *Check:* `grep -c "timestamptz(3)" apps/api/migrations/0001_init.sql` equals the number of `timestamptz` occurrences. (PR 2)
- [x] `sort_name` and `search_text` are `STORED`, and the API never writes them. *Check:* read `0001_init.sql`, `0004_sort_by_first_name.sql` and the contacts repository. (PR 2)
- [x] All nine named indexes in the table above exist. *Check:* `\di` in `psql`, counting the named ones rather than the primary keys it also lists. (PR 2)
- [x] The migration runner records each file (`0001`, `0002`), and a second run applies nothing. *Check:* tests 16 and 17. (PR 2)
- [x] The seed creates exactly four tags and two users. *Check:* count them after running it. (PR 2)
- [x] Both list queries use their index with no sort step. *Check:* `EXPLAIN ANALYZE` shows an index scan and no `Sort` node. (PR 4)
- [x] Paging 200 rows inserted in one transaction has no gaps and no repeats, in both sorts. *Check:* test 3. (PR 4)
- [x] `%`, `_` and `\` are literal, and a typed phone number matches. *Check:* test 8. (PR 5)
- [x] The tag filter uses the `MATERIALIZED` CTE shape above. *Check:* `EXPLAIN` shows a Bitmap Index Scan on `contact_tags_tag_idx`, not a Seq Scan on `contact_tags`. (PR 4)
- [x] Name-sorted search limits ids before joining tags. *Check:* read the query, and `EXPLAIN` shows the join above the limit. (PR 5)
- [x] No query against `contacts`, `tags` or `contact_activity` omits `account_id`. *Check:* `grep -c account_id` in each repository equals its query count. (PR 4)
- [x] The version check is in the `UPDATE`, and zero rows becomes 412. *Check:* test 1. (PR 6)
- [x] An edit and its activity row share one transaction, and a no-op save writes nothing. *Check:* test 7. (PR 6)
- [x] A tag change leaves `version` and `updated_at` alone. *Check:* test 6. (PR 7)
- [x] Running bulk tagging twice adds N, then 0. *Check:* test 6. (PR 7)
