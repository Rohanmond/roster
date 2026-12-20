# Frontend architecture

This file owns **structure**: where a file goes, which layer may hold logic, and who owns each piece of state. `docs/prd.md` owns behaviour and `docs/design-spec.md` owns tokens and wording. Both win wherever this file seems to disagree.

The checklist at the end is ticked as each PR lands. An unticked box is honest, not a bug.

## The shape

```
router.tsx         decides which page. Its loaders check the session before a page renders
   │
   ▼
pages/             layout only. Reads the URL, places components, holds no rules
   │
   ▼
features/*/        components that read the URL and server state themselves,
   │               through hooks (useListQuery, useQuery) and queryOptions factories
   ▼
api/client.ts      the only file that makes HTTP calls (axios)
   │
   ▼
Express API
```

A page says *where things sit*. A feature component owns its behaviour: it reads the URL or the cache directly instead of receiving callbacks from the page. `components/ui/` holds the base components (Button, TextField, Banner), which only look and behave.

## Who owns which state

Nothing is stored twice. If two owners could hold the same fact, the table decides.

| Owner | Holds | Example |
| --- | --- | --- |
| The URL | List state | `?q=john&tag=VIP&sort=name&dir=asc&cursor=…&contact=…` |
| TanStack Query | Everything the server knows, the signed-in user included | the contacts page, the tag list, `GET /api/auth/me` |
| React Hook Form, inside the form component | A form while it is open | the draft, field errors, dirty fields |
| `useSelection` | The bulk selection, and nothing else | the set of ticked contact IDs |

Consequences worth knowing:

- **No `useState` holds a filter.** A filter change is a navigation (`setSearchParams`), and the page reads the new URL. That is what makes Back work and a link shareable. The search box keeps only what is being typed, and writes it to the URL 250 ms after the last key.
- **No `useState` copies server data.** A copy goes stale the moment someone else saves.
- **No `useEffect` fetches data.** TanStack Query owns it, and route loaders check the session before a page renders. An effect only talks to something outside React: a timer, focus, or a navigation after an error.
- **No props or callbacks carry URL state.** `SearchBox`, `FilterMenu`, `FilterChips`, the sort headers and `ListPager` each call `useListQuery()`. The page only places them.
- **The edit form freezes its base.** It keeps the contact and the version from the moment Edit was clicked. A background refetch updates the table behind it and never the open form, or the user's typing would jump.
- **A 401 while editing keeps the draft.** The form stays open, the user signs in again, and the save is retried.

### React rules this code follows

- **Derive, don't sync.** A value that follows from props, the URL or the cache is computed during render (`emailTaken`, the page title, Previous), never copied into state by an effect.
- **When state must follow a prop, adjust it during render.** The search box compares the URL's `q` with the last one it saw. The lint rule `react-hooks/set-state-in-effect` stops the effect version.
- **`useEffectEvent` for a callback an effect calls but should not restart for:** the search box's `setSearch`, and the stale-cursor reset.
- **One `queryOptions` per query, in the feature's `queries.ts`.** The loader prefetches with it and the component reads with it, so key, fetcher and `staleTime` are written once.
- **States are early returns.** `ContactsResults` returns the skeleton, the failure, the empty state or the rows, one branch each.
- **Keys come from data.** A row's key is the contact's ID, never its index.

## Files

```
apps/web/src/
  main.tsx           creates the cache and the router, and renders App
  App.tsx            the providers: TanStack Query and React Router
  router.tsx         routes, session loaders, lazy pages, ErrorBoundary
  routePaths.ts      every route path, as constants
  api/client.ts      axios instance: base URL, credentials, error codes
  api/paths.ts       every API path, as constants
  api/queryKeys.ts   every TanStack Query key, as constants
  pages/
    SignInPage  SignUpPage  ContactsPage
  features/
    auth/      session.ts (sessionQuery, loadSession, sign-in/up/out mutations),
               returnPath.ts, serverErrors.ts, SignInForm, SignUpForm, AccountMenu
    contacts/  (next) listQuery.ts (pure URL functions), queries.ts, useListQuery,
               useCursorHistory, QuickViews, SearchBox, FilterMenu, FilterChips,
               ContactsTable, ContactsResults, ListPager
               later: useSelection, mergeContact.ts, ContactPanel, ContactForm, ConflictReview
    tags/      (next) queries.ts; later TagEditor, BulkTagBar
  components/        AppShell, AuthCard, RouteError
  components/ui/     Button, TextField, Banner: hand-written, on the design tokens
  test/              renderApp, the MSW server and fixtures
```

A file lands in `features/` when it belongs to one part of the product, and in `components/` when any part could use it. `components/ui/` holds the base components every screen builds on. `listQuery.ts` and `mergeContact.ts` are plain functions with no React in them, so they can be unit tested on their own.

## Rules

- `api/client.ts` is the only file that imports axios. Its instance prefixes every path with `VITE_API_URL` and sets `withCredentials: true`, because the API is a different origin. Its interceptor turns every failure into a `RequestError` carrying the API's error code.
- API paths, query keys and route paths come from `api/paths.ts`, `api/queryKeys.ts` and `routePaths.ts`. No path is written as a string anywhere else.
- A component reads server data with `useQuery(xQueries.y(...))` from its feature's `queries.ts`. No component writes a query key or a `queryFn` inline.
- Menus and popovers handle focus, Escape and outside clicks themselves, and match the Figma file's menus.
- `dangerouslySetInnerHTML`, `innerHTML` and `eval` are never used. React escapes text, and that is the whole XSS defense.
- Styling uses tokens from the design spec. No raw hex anywhere.
- Visible words come from the spec's copy table, as written.
- A tag filter in the URL and in the API uses names, not IDs.
- Every screen works by keyboard and at 360 px wide.

## Checklist

Tick a box when the code is true, not when it is planned. The PR column says where it becomes true.

### Layering

- [x] `api/client.ts` is the only file that imports axios. *Check:* `grep -rln "axios" apps/web/src` names that file only. (PR 8)
- [x] Every request sets `withCredentials: true` and goes through `VITE_API_URL`. *Check:* read `api/client.ts`; no other file builds a URL. (PR 8)
- [x] Query keys and fetchers live only in `session.ts` and, later, each feature's `queries.ts`. *Check:* `grep -rln "queryFn" apps/web/src` names `features/auth/session.ts` only. (PR 8)
- [x] Pages hold no rules: no filtering, sorting or merging in a page. *Check:* read the three files in `pages/`. (PR 8)
- [ ] `mergeContact.ts` imports nothing from React. *Check:* `grep -n "from \"react\"" apps/web/src/features/contacts/mergeContact.ts` finds nothing. (PR 11)
- [x] The React Hooks lint rules, React Compiler checks included, pass. *Check:* `pnpm lint`. (PR 8)
- [x] A page that throws shows `RouteError`, not a blank screen. *Check:* `ErrorBoundary: RouteError` on the root route in `router.tsx`. (PR 8)

### State

- [ ] No `useState` holds a search term, filter, sort or cursor. *Check:* read `useListQuery`; it reads `useSearchParams()`, and the search box's draft is only what is being typed. (PR 9)
- [ ] Changing a filter clears the cursor, and Back restores the earlier page. *Check:* test 10. (PR 9)
- [ ] A slow response for an earlier search never replaces a newer one. *Check:* test 9. (PR 9)
- [ ] The open edit form keeps its base contact and version through a background refetch. *Check:* a component test with a refetch mid-edit. (PR 10)
- [ ] The bulk selection is a set of IDs in one hook, `useSelection`, and nothing else. *Check:* read `useSelection.ts`; it holds IDs only. (PR 12)
- [x] The signed-in user comes from TanStack Query, not a store or a prop chain. *Check:* `grep -rn "useSession" apps/web/src` shows every reader calling it. (PR 8)

### Accounts

- [x] A signed-out user reaches sign-in, then the page they asked for. An outside address is ignored. *Check:* test 14. (PR 8)
- [ ] A 401 on save keeps the draft and the form open. *Check:* test 15. (PR 10)
- [x] No password or session ID is ever put in a store, the URL or a log. *Check:* read `features/auth/`. (PR 8)

### Form and errors

- [ ] An invalid email and a 409 both land on the email field. *Check:* test 11. (PR 10)
- [x] The app branches on error codes from `packages/shared`, never on message text. *Check:* `grep -rn "message ===\|message.includes" apps/web/src` finds nothing. (PR 8, again PR 10)
- [ ] A 412 shows only contested fields, then saves with the new version. *Check:* tests 4 and 5. (PR 11)

### Looks

- [x] No raw hex or ad-hoc pixel value in a component. *Check:* `grep -rn "#[0-9a-fA-F]\{6\}" apps/web/src --include='*.tsx'` finds nothing. Token values live only in `styles.css`. (PR 8)
- [ ] Visible words match the design spec's copy table. *Check:* read the table against the screens. (PR 9, again PR 13)
- [ ] Every screen is usable by keyboard, with a visible focus ring. *Check:* tab through each one. (PR 13)
- [ ] Every screen holds together at 360 px. *Check:* resize the browser. (PR 13)
- [ ] Loading, empty, error and "no results" each have their own state. *Check:* read `ContactsResults.tsx`. (PR 9)

XSS, cookie and session checks live in `docs/security.md`.
