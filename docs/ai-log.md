# AI usage log

Running log for the README's "AI usage" section. Add an entry whenever an AI suggestion is accepted with changes or rejected. Keep it honest and specific (what was suggested, what we did instead, evidence).

| Date | Tool | Phase / area | Suggestion | What we did | Evidence / why |
| --- | --- | --- | --- | --- | --- |
| 2026-12-19 | Claude | Planning / design | Several generated UI directions (generic Tailwind admin with sidebar; "Quiet Ledger"; a sidebar layout copied from a ChatGPT design) | Rejected the first two. First rejected the third as well, then chose it after a review fixed its flaws: conflict actions, contrast, missing mobile bulk tagging, and controls for features not being built | `docs/design-spec.md`, and the version history of the Figma file |
| 2026-12-19 | Claude | Planning / scope | Keyboard shortcuts + ⌘K command palette as "signature details" | Removed | Not needed for the brief; added surface area with no reviewer value |
| 2026-12-19 | Claude | Planning / AI scope | LLM for duplicate detection and conflict explanation | Rejected; deterministic only | Must be exact, testable, auditable |
