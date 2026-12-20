# Frontend architecture

This file owns **structure**: where a file goes, which layer may hold logic, and who owns each piece of state. `docs/prd.md` owns behaviour and `docs/design-spec.md` owns tokens and wording. Both win wherever this file seems to disagree.

The checklist at the end is ticked as each PR lands. An unticked box is honest, not a bug.

## The shape

```
router.ts          decides which page, and sends a signed-out user to sign-in
   │
   ▼
pages/             layout only. Reads the URL, places components, holds no rules
   │
   ▼
features/*/        composables: the logic, one job each
   │               components: show what they are given, emit what was done
   ▼
api/client.ts      the only file that makes HTTP calls (axios)
   │
   ▼
Express API
```

Three layers, three jobs. A page says *where things sit*. A composable says *what happens*. A component says *how it looks*.

## Who owns which state

Nothing is stored twice. If two owners could hold the same fact, the table decides.

| Owner | Holds | Example |
| --- | --- | --- |
| The URL | List state | `?q=john&tag=VIP&sort=name&dir=asc&cursor=…&contact=…` |
| Vue Query | Everything the server knows, the signed-in user included | the contacts page, the tag list, `GET /api/auth/me` |
| VeeValidate | The open edit form, and only while it is open | the draft, field errors, dirty fields |
| Pinia | The bulk selection, and nothing else | the set of ticked contact IDs |

Consequences worth knowing:

- **No `ref` holds a filter.** A filter change is `router.push`, and the page reads the new URL. That is what makes Back work and a link shareable.
- **No `ref` copies server data.** A copy goes stale the moment someone else saves.
- **The edit form freezes its base.** It keeps the contact and the version from the moment Edit was clicked. A background refetch updates the table behind it and never the open form, or the user's typing would jump.
- **A 401 while editing keeps the draft.** The form stays open, the user signs in again, and the save is retried.

### Coming from React

| There | Here |
| --- | --- |
| `useState` | `ref` |
| `useMemo` | `computed` |
| `useEffect` for data | never; Vue Query owns it |
| a custom hook | a composable, `useThing()` in `features/*/` |
| `useSearchParams` | `useRoute()` to read, `router.push` to write |
| Context or Redux | Pinia, for the selection only |
| `react-hook-form` | VeeValidate with `@vee-validate/zod` |

The one real difference: a `ref` must be read as `.value` in script, but not in the template.

## Files

```
apps/web/src/
  main.ts            mounts the app and installs the plugins
  App.vue            picks the bare auth layout or the app shell
  router.ts          routes, and the signed-out redirect
  routePaths.ts      every route path, as constants
  api/client.ts      axios instance: base URL, credentials, error codes
  api/paths.ts       every API path, as constants
  api/queryKeys.ts   every Vue Query key, as constants
  pages/
    SignIn.vue  SignUp.vue  Contacts.vue
  features/
    auth/      useSession, useAuthForms, useAccountMenu, returnPath.ts,
               SignInForm.vue, SignUpForm.vue, AccountMenu.vue
    contacts/  useContactList, useContact, useSaveContact, mergeContact.ts,
               ContactTable.vue, ContactPanel.vue, EditForm.vue, ConflictView.vue
    tags/      useTags, TagFilter.vue, BulkTagBar.vue
  components/        AppShell.vue, AuthCard.vue
  components/ui/     Button, TextField, Banner (more as screens need them)
  stores/selection.ts
```

A file lands in `features/` when it belongs to one part of the product, and in `components/ui/` when any part could use it. `mergeContact.ts` is a plain function with no Vue in it, so it can be unit tested on its own.

## Rules

- `api/client.ts` is the only file that imports axios. Its instance prefixes every path with `VITE_API_URL` and sets `withCredentials: true`, because the API is a different origin. Its interceptor turns every failure into a `RequestError` carrying the API's error code. Everything else calls a composable.
- API paths, query keys and route paths come from `api/paths.ts`, `api/queryKeys.ts` and `routePaths.ts`. No path is written as a string anywhere else.
- Components take props and emit events. A component does not call the API.
- `v-html`, `innerHTML` and `eval` are never used. Vue escapes text, and that is the whole XSS defense.
- Styling uses tokens from the design spec. No raw hex anywhere.
- Visible words come from the spec's copy table, as written.
- A tag filter in the URL and in the API uses names, not IDs.
- Every screen works by keyboard and at 360 px wide.

## Checklist

Tick a box when the code is true, not when it is planned. The PR column says where it becomes true.

### Layering

- [x] `api/client.ts` is the only file that imports axios. *Check:* `grep -rln "axios" apps/web/src` names that file only. (PR 8)
- [x] Every request sets `withCredentials: true` and goes through `VITE_API_URL`. *Check:* read `api/client.ts`; no other file builds a URL. (PR 8)
- [ ] No component file calls a query or mutation directly. *Check:* `grep -rln "useQuery\|useMutation" apps/web/src` names composables only. (PR 9)
- [ ] Pages hold no rules: no filtering, sorting or merging in a `.vue` page. *Check:* read the three pages. (PR 9)
- [ ] `mergeContact.ts` imports nothing from Vue. *Check:* `grep -n "from 'vue'" apps/web/src/features/contacts/mergeContact.ts` finds nothing. (PR 11)

### State

- [ ] No `ref` holds a search term, filter, sort or cursor. *Check:* read `useContactList`; it reads `useRoute()`. (PR 9)
- [ ] Changing a filter clears the cursor, and Back restores the earlier page. *Check:* test 10. (PR 9)
- [ ] A slow response for an earlier search never replaces a newer one. *Check:* test 9. (PR 9)
- [ ] The open edit form keeps its base contact and version through a background refetch. *Check:* a component test with a refetch mid-edit. (PR 10)
- [ ] Pinia holds the selection and nothing else. *Check:* `stores/` has one file, and it exports ids only. (PR 12)
- [x] The signed-in user comes from Vue Query, not a store or a prop chain. *Check:* `grep -rn "useSession" apps/web/src` shows every reader calling it. (PR 8)

### Accounts

- [x] A signed-out user reaches sign-in, then the page they asked for. An outside address is ignored. *Check:* test 14. (PR 8)
- [ ] A 401 on save keeps the draft and the form open. *Check:* test 15. (PR 10)
- [x] No password or session ID is ever put in a store, the URL or a log. *Check:* read `features/auth/`. (PR 8)

### Form and errors

- [ ] An invalid email and a 409 both land on the email field. *Check:* test 11. (PR 10)
- [ ] The app branches on error codes from `packages/shared`, never on message text. *Check:* `grep -rn "message ===\|message.includes" apps/web/src` finds nothing. (PR 10)
- [ ] A 412 shows only contested fields, then saves with the new version. *Check:* tests 4 and 5. (PR 11)

### Looks

- [x] No raw hex or ad-hoc pixel value in a component. *Check:* `grep -rn "#[0-9a-fA-F]\{6\}" apps/web/src --include='*.vue'` finds nothing. Token values live only in `styles.css`. (PR 8)
- [ ] Visible words match the design spec's copy table. *Check:* read the table against the screens. (PR 9, again PR 13)
- [ ] Every screen is usable by keyboard, with a visible focus ring. *Check:* tab through each one. (PR 13)
- [ ] Every screen holds together at 360 px. *Check:* resize the browser. (PR 13)
- [ ] Loading, empty, error and "no results" each have their own state. *Check:* read `Contacts.vue`. (PR 9)

XSS, cookie and session checks live in `docs/security.md`.
