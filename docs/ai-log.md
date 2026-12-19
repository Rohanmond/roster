# AI usage log

Running log for the README's "AI usage" section. Add an entry whenever an AI suggestion is accepted with changes or rejected. Keep it honest and specific (what was suggested, what we did instead, evidence).

| Date | Tool | Phase / area | Suggestion | What we did | Evidence / why |
| --- | --- | --- | --- | --- | --- |
| 2026-12-19 | Claude | Planning / design | Several generated UI directions (generic Tailwind admin with sidebar; "Quiet Ledger"; a sidebar layout copied from a ChatGPT design) | Rejected all three; commissioned research on what makes UIs look AI-generated and redesigned from real CRM conventions | `docs/context/decisions-log.md` → Design history |
| 2026-12-19 | Claude | Planning / scope | Keyboard shortcuts + ⌘K command palette as "signature details" | Removed | Not needed for the brief; added surface area with no reviewer value |
| 2026-12-19 | Claude | Planning / AI scope | LLM for duplicate detection and conflict explanation | Rejected; deterministic only | Must be exact, testable, auditable (`docs/research/03-design-brief-roster.md` §5) |
