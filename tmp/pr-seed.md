## What

Finishes PR 2. A rerunnable seed, a CLI to drive it, and a fix for a test race.

- `apps/api/src/db/seed.ts` — 5,000 contacts, four tags, two demo users with argon2id hashes.
- `apps/api/src/db/cli.ts` — `db:migrate` and `db:seed`. The seed runs the migrations first, so one command takes an empty database all the way.
- `@node-rs/argon2` added, at m = 64 MiB, t = 3, p = 1.
- `vitest.config.ts` — `fileParallelism: false`.
- The three database scripts now load the root `.env` with Node's own `--env-file-if-exists`.

## Why

**The seed is rerunnable, and that is a working requirement rather than a nicety.** It will be run dozens of times today. Every insert carries `ON CONFLICT DO NOTHING`, and the contact count is topped up to the target instead of blindly inserted, so a second run reports the same numbers and changes nothing.

**It deliberately produces awkward data.** Surnames repeat, so many contacts share a `sort_name` — identical sort keys are exactly what breaks a cursor that has no tiebreak. Every 17th contact has no email and every 23rd has no phone, which is what proves the unique index tolerates many `NULL`s and that `search_text` does not collapse to `NULL` through concatenation. The gaps are deterministic, not random: a seed that fails once and passes on retry is worse than no seed. Rows are inserted 500 at a time, because 5,000 single statements are slow and one 5,000-row statement exceeds the parameter limit.

**`fileParallelism: false` fixes a real race, not a flake.** Vitest runs test files in parallel, and both database test files reset the same schema with `DROP SCHEMA public CASCADE`. Concurrently they produced three different errors — a missing `schema_migrations`, a duplicate key on `pg_type_typname_nsp_index`, and a missing `gist_trgm_ops` operator family — all from one cause. It passed on a two-core machine and failed on an eight-core one, which is the worst shape a bug can take. Giving each test file its own schema would keep parallelism; at nine tests that is more machinery than it earns, and it is the first thing to change if the suite gets slow.

**`--env-file-if-exists`, not `--env-file`.** The strict form fails when the file is absent, which is exactly the case in CI and in production, where the variables come from the environment. No `dotenv` dependency: Node has read env files natively since 20.6.

## Tests

Four new, nine in total, all green:

1. The seed creates four tags, two users and the requested contacts, and the tag names match.
2. Some contacts have no email and some have no phone.
3. A second run returns identical counts.
4. The stored password is an argon2id PHC string with the expected parameters, and does not contain the password.

The seed takes a `contactCount` so tests use 200 while the CLI uses 5,000.

## How to check

    pnpm --filter @roster/api test     # 9 pass
    pnpm lint && pnpm typecheck
    pnpm --filter @roster/api db:seed  # Seeded: 5000 contacts, 4 tags, 2 users, 3334 tag links
    pnpm --filter @roster/api db:seed  # identical numbers on a second run

Needs `DATABASE_URL` in the root `.env`, pointing at port 5433.

## Notes

- Demo accounts: `rohan@roster.app` and `dana@roster.app`. Passwords are in `seed.ts`; they are demo data for testing concurrent edits, not secrets, and sign-in arrives in PR 3.
- Argon2id's algorithm is passed as the literal `2` because `@node-rs/argon2` exports `Algorithm` as an ambient const enum, which `verbatimModuleSyntax` cannot erase. Test 4 asserts the stored hash begins with `$argon2id$`, so the number is verified rather than trusted.
