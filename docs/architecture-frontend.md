# Frontend architecture

This file owns **structure**: where a file goes, which layer may hold logic, and who owns each piece of state. `docs/prd.md` owns behaviour and `docs/design-spec.md` owns tokens and wording. Both win wherever this file seems to disagree.

The checklist at the end is ticked as each PR lands. An unticked box is honest, not a bug.

## The shape

```
App.tsx            the route table, with two guard layouts
   │
   ▼
pages/             one component per route. Layout only: places feature components
   │
   ▼
features/*/        the product, one folder per part
   │                 api.ts         the calls for this feature, through api/client.ts
   │                 hooks/         TanStack Query hooks and other custom hooks, tests beside them
   │                 components/    feature components grouped by task
   │                 utils/         feature helpers with their unit tests
   │                 __tests__/     workflows that span components
   ▼
components/ui/     base components: Button, TextField, Banner. Props in, callbacks out
   │
api/client.ts      the only file that imports axios
   │
   ▼
Express API
```

Data flows down as props and changes flow up as callbacks. A feature component may call its feature's hooks. A base component in `components/ui/` never fetches and never reads the URL.

## Routing

React Router 7 with the route table in declarative form: `App.tsx` holds one `Routes` table. `main.tsx` mounts it under a data router (`createBrowserRouter` with a single catch-all route, and `RouterProvider`), because only a data router has `useBlocker`, which the edit form needs to stop navigation while there are unsaved edits. There are no loaders or actions. Tests do the same with `createMemoryRouter` in `renderApp`.

Access is decided by two **layout routes**. Each is a small component that renders `Outlet` or redirects with `Navigate replace`:

| Guard | Wraps | Signed out | Signed in |
| --- | --- | --- | --- |
| `RequireAuth` | the app shell and the contacts page | `Navigate` to `/sign-in?redirect=<the address asked for>`, unless a form holds unsaved edits (it then renders the page, and the form shows its signed-out banner) | renders the page |
| `GuestOnly` | sign-in and sign-up | renders the page | `Navigate` to `redirect`, or to the contacts |

Both read `useSession()`. While the first `GET /api/auth/me` is in flight they render nothing, so a signed-out visitor never sees the shell flash. `redirect` always goes through `safeReturnPath`, so an outside address is ignored.

Only `/` redirects to the contact list by default. Unmatched paths keep their URL and render `NotFoundPage` outside the guards. This is a client-side 404 screen. The Vercel SPA rewrite still serves the HTML shell. A missing contact opens a recovery state inside the panel. Its return link preserves the list query. The reserved `companies` segment never runs a contact query.

`SignOutBoundary` sits above both route guards. Signing out hides the workspace and clears cached queries. A pending flag in local storage keeps the retry screen in place across reloads and tabs until the API confirms sign-out. See [session handling](security.md#sessions-and-csrf).

## Who owns which state

Nothing is stored twice. If two owners could hold the same fact, the table decides.

| Owner | Holds | Example |
| --- | --- | --- |
| The URL, through `useParams` and `useSearchParams` | Open contact ID in the path, list state in the query | `/contacts/:id?q=john&tag=VIP&sort=name&dir=asc&cursor=…` |
| TanStack Query | Everything the server knows, the signed-in user included | the contacts page, the tag list, `GET /api/auth/me` |
| React Hook Form, inside the form component | A form while it is open | the draft, field errors, dirty fields |
| `useState` in the component that needs it | UI-only state | a menu being open, the text being typed in search |
| `SelectionProvider` on the contacts page, read with `useSelection` | The bulk selection, and nothing else | the ticked contact IDs, the list they were ticked on, and whether phone checkboxes show |

Consequences worth knowing:

- **No `useState` holds a filter.** A filter change is `setSearchParams`, and the page reads the new URL. That is what makes Back work and a link shareable. The search box keeps the draft locally. After 250 ms it commits a cleared search or 2–100 trimmed characters, using the API’s shared bounds. For shared links, `toApiParams` omits an invalid search while the box keeps it editable.
- **No `useState` copies server data.** A copy goes stale the moment someone else saves.
- **No `useEffect` fetches data.** TanStack Query owns fetching. An effect only talks to something outside React: a timer, focus, a listener.
- **Derive, don't sync.** A value that follows from props, the URL or the cache is computed during render, never copied into state by an effect.
- **The edit form freezes its base.** `ContactPanelBody` keeps the contact as it was when Edit was clicked and hands that copy to `ContactForm`. A background refetch updates the table behind it and never the open form, so the typing does not jump and a save is always checked against the version that was edited.
- **A 401 while editing keeps the draft.** The form stays open with a banner whose Sign in link opens a new tab. The user signs in there, comes back and saves. `RequireAuth` does not redirect while `useUnsavedEdits()` is true.

## Files

```
apps/web/src/
  main.tsx           renders the providers (TanStack Query, the data router) and App
  App.tsx            the route table
  routePaths.ts      every route path, as constants
  styles.css         Tailwind and the design tokens
  lib/queryClient.ts one QueryClient factory, shared by main.tsx and the tests
  api/
    client.ts        axios instance: base URL, credentials, timeout, RequestError
    paths.ts         every API path, as constants
    queryKeys.ts     every TanStack Query key, as constants
  routes/
    RequireAuth.tsx  GuestOnly.tsx
  pages/
    SignInPage.tsx  SignUpPage.tsx  ContactsPage.tsx  NotFoundPage.tsx
  features/
    auth/
      api.ts, hooks/useSession.ts
      components/   SignInForm, SignUpForm, AccountMenu, SignOutBoundary
      utils/        returnPath.ts
      __tests__/    auth.test.ts
    contacts/
      api.ts
      cache/        contactCache.ts and its unit tests
      hooks/        useContactsList, useContact, useUpdateContact, useListQuery,
                    useCursorHistory, useCompanyNames, useSelection
      components/
        list/       table, cards, results, paging and loading states
        filters/    search, filter menu (tags, company), sort choices and quick views
        details/    panel, contact details and activity
        edit/       form, company combobox, discard dialog and save banners
        conflict/   conflict review and field choices
        bulk/       selection provider, bulk tag bar and bulk removal dialog
      utils/        activity.ts, contactFormValues.ts, format.ts, listQuery.ts,
                    mergeContact.ts, selection.ts and their unit tests
      __tests__/    list, panel, edit, conflict, bulk and mobile workflows
    tags/
      api.ts, hooks/useTags.ts, hooks/useContactTags.ts, hooks/useBulkTag.ts
      components/   TagPill, TagDot, TagDialog, TagEditor
      utils/        tagChoices.ts and its unit tests
      __tests__/    tags.test.ts
  components/  ThemeSwitch (System, Light, Dark), CopyLinkButton, RouteErrorBoundary
    layout/    AppShell, AuthLayout, MobileNav (the drawer under 768 px)
    ui/        Button, TextField, Banner, Avatar, EmptyState, InlineLoading, InlineLoadError,
               Toast (more as screens need them)
  hooks/       hooks any part can use: useMediaQuery.ts (DESKTOP_QUERY, WIDE_QUERY),
               useOnline.ts, useCopy.ts, useToast.ts, useUnsavedEdits.ts, useTheme.ts,
               useClickOutside.ts (account and filter menus)
  lib/         plain functions, no React: queryClient.ts, focusTrap.ts, initials.ts,
               tones.ts (TONES, tagTone, avatarTone), theme.ts (readTheme, applyTheme,
               setTheme)
    forms/     serverErrors.ts maps API validation errors to visible form fields
  test/        setup.ts, server.ts (MSW), renderApp.tsx
```

A file lands in `features/` when it belongs to one part of the product, and in `components/` when any part could use it. `listQuery.ts`, `format.ts`, `lib/tones.ts` and `mergeContact.ts` are plain functions with no React in them, so they can be unit tested on their own.

## Tags and bulk tagging

- **List tags.** Rows and cards render all of the contact’s tags in order with compact `TagPill` spacing. Flex wrapping uses the available width, so there is no per-row measurement, tag count limit or extra request.
- **One contact (R12).** `TagEditor` on the panel's Tags line shows each tag with a × (“Remove VIP”) and a + (“Add tag”). Both save at once. Tags never bump the version, so `setContactTags` in `contactCache.ts` writes the new tags into the panel entry and every row with that ID without a version check, then refetches the activity and the lists, because a tag filter may now include or drop the row. Like `rememberContact`, it goes through `patchThenRefresh`: cancel pending list and activity GETs, write, then refetch. It also cancels a pending panel GET before the write and refetches the panel after it: with no version to compare, an older GET would put a removed tag back, and a bulk tag runs outside the contact's scope, so a late single answer can be older than what the bulk refresh brought in. With no version to compare, a late answer can't be told from a fresh one, so tag changes on one contact share a mutation `scope` and run one at a time, and the × and + buttons rest while one is on its way. A failure is a danger toast and the tags stay as the server has them.
- **The picker.** `TagDialog` serves the panel and both bulk actions. To add, it shows a search box (“Find or create a tag”), one radio per matching tag, and “Create “name”” when no tag has that name in any letter case (`tagOptions`). Nothing is preselected. A failed tag load says “Couldn’t load tags.” with Try again, and a name past `TAG_NAME_MAX` (25, from `packages/shared`) says so instead of offering Create. It traps Tab, Esc closes only the dialog, and focus returns to the button that opened it. The API marks each tag no contact has as `unused`. The dialog reads the whole list with `useTags`, so a tag can be added again after its last contact loses it. With `action="remove"` it offers only tags in use and never Create (`removableTags`). The sidebar uses `useTagsInUse` to omit unused tags. The Filter menu reads the same cache with `useTags` and keeps a selected unused tag visible until unchecked. Every add, remove and bulk tag refetches the list through `refreshTagList`, which cancels a pending first GET before invalidating.
- **Selection (R13).** `SelectionProvider` stores the ticked IDs with the `listKey` they were made on. Paging keeps the key, so ticks carry across pages; a new search, filter or sort changes the key, and the provider resets the selection during render, so returning to the old list never brings old ticks back. While old rows wait for a new page or sort (`isPlaceholderData`), every checkbox is off, so a tick can't land on a contact that is leaving. `toggleOne` and `togglePage` stop at 500 and say when they did, which shows a toast.
- **Bulk bar.** From 768 px, `ListToolbar` swaps search and Filter for `BulkTagBar` (“10 contacts selected · Clear”, then “Remove tag” and “Add tag” on the right) in the same height. On phones, Select shows card checkboxes and the two bulk buttons sit above the pager, so paging still works. The recipients are fixed when Add is pressed: success unticks only those and toasts the counts (“Added VIP to 9 contacts. 3 already had it.”), and Try again sends to the same contacts even if the ticks changed. `BulkTagBar` awaits `mutateAsync`, because Try again can run after the bar unmounted. `refreshAfterBulkTag` cancels, then refetches, the lists and the tagged contacts' panel and activity only, not company suggestions or other contacts.
- **Bulk removal.** `BulkRemoveDialog` owns its request and its failure. While it is on screen, a failure shows inside it for the tag it was about, and focus moves to Try again. The failure keeps its own tag and contact IDs, so a refresh that drops the tag from the list can’t hide it. Its `ref` is empty once the dialog has left the screen, so a later failure goes to a toast instead. `isUnconfirmed` in `api/client.ts` tells a refusal by the API, which changed nothing, from no answer at all, which may have been saved. Only the second refetches, and its message says Try again also removes a tag someone has just put back. On phones the bulk buttons stay when that refetch empties the list, because the dialog lives in them. Enter in a field never submits a removal. The dialog offers every tag in use, not only the selected contacts’ tags: the selection holds IDs from any page, so the browser does not know them, and the result says how many didn’t have the tag.

## Contact panel

Both `/contacts` and `/contacts/:id` render `ContactsPage`. Opening a name or card keeps the query string. The panel’s Close and Back links return to the same filtered page, even for a direct link.

- At 1280 px and above, the 440 px panel sits beside the table. The table hides Email and Phone while it is open.
- From 768 to 1279 px, a modal sheet traps Tab and Shift+Tab. Escape and the backdrop close it.
- Below 768 px, the contact fills the screen. The list stays mounted and inert under both overlays so it keeps its scroll position.

The name heading receives focus when details load. On close, `useReturnFocusOnClose` looks up the original link by `data-contact-link` and focuses it if it is still present.

### Editing

**Edit** turns the fields into a form in place (`ContactForm`). Tags and activity step aside while it is open.

- Fields hold text. Only fields whose trimmed text differs from the saved contact are sent (`changedFields`), with the version in `If-Match`. A blank field is sent as `null`. Save stays off until something changed, while a save runs, and while offline.
- The form checks with `contactFormSchema` from `packages/shared`, the same rules the API applies to a PATCH. It checks a field when the user leaves it, then on every keystroke. A failed save focuses the first invalid field.
- Errors by code: `EMAIL_TAKEN` and a 400's `fieldErrors` sit under their fields; `UNAUTHENTICATED` shows the signed-out banner; a network error or a 5xx shows "Couldn’t save changes" with **Try again**; `VERSION_CONFLICT` replaces the form with the conflict review (below). The form never closes on a failure.
- Company is a required free-text combobox (`CompanyCombobox`). A click opens the suggestions for what the box holds. As the user types it suggests the account's company names that start with the text (`useCompanyNames`, the same 250 ms pause as the filter), and the list goes away when none match. The value is whatever is in the box, picked or typed, so a new company needs no extra step. ↑ ↓ move, Enter picks without submitting, Esc closes only the list. While a save runs, the form's fields and the review's choices sit in a disabled `fieldset`, so what is sent is what is on screen. Because `useController` registers Company before the JSX registers the other fields, React Hook Form's own error focus would land on Company first, so the form turns it off and `focusFirstError` follows `CONTACT_FIELDS` order.
- A save writes the answer into the contact's cache entry, refetches its activity and the list, and shows the toast “Maya Patel saved”.
- **Unsaved edits.** `useBlocker` stops any navigation (close, Back, another contact, a link), Cancel asks, and the account menu's Sign out asks through `askBeforeLeaving`. All of them show `DiscardDialog`, where focus starts on **Keep editing** and Esc keeps editing. A reload or closing the tab asks through the browser's `beforeunload` prompt. `useReportUnsavedEdits` publishes whether edits exist, so `RequireAuth` and the account menu can see it.

### Conflict review

A stale save gets a 412 with the latest contact and who changed each field. Before writing to the cache, `contactsApi.update` parses the body with the shared `versionConflictSchema` and checks the contact ID and version. Saved contacts may contain legacy values, so the response schema checks the data shape separately from edit rules.

Only a valid response for the same contact at a newer version produces `ContactConflictError`. The form then opens `ConflictReview` with its draft (R11). If validation fails, the existing save-failure banner offers **Try again**. The original draft or pending review choices stay in place, and the response never reaches the contact cache.

- `mergeContact(base, mine, current, changes)` sorts each field three ways. Only me: keep mine. Only them: take theirs and list it as kept, with who. Both, same value: no conflict. Both, different values: `contested`. It is plain data in and out, with no React in it (test 4).
- The review shows only the contested fields, each as a radio group named by the field: **Your edit**, **Dana’s edit · 2 min ago** (or **Your edit in another tab** when the other save was the user's own), and **Enter a different value**, which opens an input checked by the form's own schema (`checkValue`). Nothing is preselected. **Save merged contact** stays off until every contested field has an answer, and a progress line counts them. With nothing contested the choices are skipped and it shows what merged.
- Saving sends only what still differs from the latest contact, with the latest version in `If-Match` (`mergedChanges`). The toast reads “Changes saved. We also kept Dana’s update to Phone.”
- A validated 412 also writes `current` into the panel's cache entry and the list rows, and refetches the activity (`rememberContact` in `contactCache.ts`). The open review keeps its own copy, so this never changes it, but after a discard the panel already shows the other person's change.
- The latest contact becomes the new base. A second valid 412 starts the review again from it with no answers carried over (the review is keyed by the version it is reviewing).
- A merged save that hits a taken email puts the error on the email field and keeps every answer. A 401 shows the signed-out banner and a network or server failure shows the save-failed banner. Both keep the review open.
- **Discard my edits** is the only way to drop the draft, and it asks first through the same `DiscardDialog`. Navigating away asks too, because the draft still counts as unsaved edits.
- The banner takes focus when the review opens and is announced. The title “Review changes” sits in the body, not in the panel header.

### Keeping the panel and the list in step

A contact can appear in the panel and in several cached lists. `newestDetail` keeps a late detail response from replacing a newer version in the panel. `updateListRows` replaces a row only when the ID matches and the incoming version is higher. For every unchanged page the updater returns `undefined`. Returning the same page would still count as a write and clear its invalidation flag.

After a save or a 412, `rememberContact` cancels pending list requests and that contact's activity request before updating the panel and rows. Otherwise TanStack Query can reuse an unfinished first request, leaving the list or timeline behind the panel. Cancellation comes first because it can restore the previous cache state.

The mutation waits for cancellation and the cache update. Active lists and activity then refetch in the background. Inactive lists stay invalidated until opened. A fresh list response accounts for changes to search, filter membership, order and totals. Tag changes do not bump the contact version, so a list refetch also picks up those changes.

### Loading details and activity

`ContactContent` inside `ContactPanelBody` calls `useContact(id)` and `useActivity(id)` in the same render. Both use the route ID, so the timeline request can start while the details response is pending. The two queries have separate cache keys and pass their abort signals to the HTTP client.

- If activity arrives first, the panel waits for the contact before displaying the timeline. A 404 takes precedence over cached details.
- If details arrive first, they are immediately readable. The timeline has its own **Try again** button. It retries the failed request, including a failed **Show more** cursor, while keeping previously loaded activity visible. If both queries failed, **Try again** in the contact error state retries both.
- `ActivityList` receives the activity query result. **Show more** follows its cursor for 5 older entries at a time (`ACTIVITY_PAGE` in the API's contacts service), independently of list pagination.

### Company suggestions

`useCompanyNames` loads suggestions for the initial prefix when the filter menu opens. Typing updates the field immediately. After 250 ms without another change to the trimmed prefix, the hook updates the TanStack Query key. Changing the prefix or unmounting the field cancels the pending timer.

The previous suggestions stay visible during the request. Each prefix stays fresh for 60 seconds. Pressing Enter applies the current text immediately, even while a timer is pending.

The filter's `CompanyField` and the form's `CompanyCombobox` read the same three states from that query:

- **Loading** appears while the browser is online and the query is fetching with no names to show. It covers the one automatic retry. The offline banner takes over even if a request is still in flight.
- **Failed** appears when a request fails with no names to show, including a failed refresh of an empty cached list. Existing names stay visible if a refresh fails.
- **Try again** calls `refetch()` and moves focus to the box, because the button goes away while it loads. In the form it also reopens the list. The form's message sits outside the floating list, which closes when focus leaves the box, so Tab can reach it.

`TagField` follows the same rules for the workspace tags. Try again moves focus to the Filter button and keeps the menu open. The button remains available if an empty result removes the Tag section, so Escape still closes the menu. The section mounts with the menu and refetches tags that failed or are older than 60 seconds.

## Rules

- `api/client.ts` configures axios with `${VITE_API_URL}/api` and `withCredentials: true`. In development, the browser calls Express on another port. Production leaves `VITE_API_URL` empty so the browser calls `/api` on the [Vercel origin](deployment.md#topology). The response interceptor maps failures to `RequestError`.
- Each feature's `api.ts` holds its calls, and the hooks in its `hooks/` folder wrap them in TanStack Query. No component writes a query key or a `queryFn` inline.
- API paths, query keys and route paths come from `api/paths.ts`, `api/queryKeys.ts` and `routePaths.ts`. No path is written as a string anywhere else.
- Forms use React Hook Form with `zodResolver` and the schemas from `packages/shared`.
- Lists are keyed by ID, never by index.
- Code splitting: every page and the signed-in shell load with `React.lazy` from `routes/lazyPages.ts`, so the sign-in screen never downloads the table and the list never downloads the auth forms (zod and React Hook Form). `Suspense` draws nothing while a chunk loads, like the session check, and a second `Suspense` inside `AppShell` keeps the sidebar on screen when another page loads. The contact panel ships inside the contacts chunk, because it is small and only opens from that page. A large piece that opens on demand (conflict review) is lazy. Check: `pnpm --filter @roster/web build` shows no chunk over 500 kB.
- Prefetching: sign-in and sign-up start downloading the contacts chunk when the form is submitted (`preloadContactsPage`). The pager loads the next page when the pointer enters Next or Next gets focus, through `queryClient.query(contactsQuery(...))` (`prefetchQuery` is deprecated), with the same options the list uses, so the click finds it cached. A list page stays fresh for 30 s.
- Empty pages with a cursor keep the pager. Use **Previous** in an existing browsing history or **First page** on a shared URL. Both retain the filters.
- Paging while results load: the old page stays on screen, dimmed, while a new search, filter, sort or page loads (`isPlaceholderData`). Its cursor belongs to the old filters, so Previous, Next and the prefetch are off until the new page arrives; otherwise Next would send the old cursor with the new filters and get a 400. The results area scrolls back to the top whenever the list's URL changes, so Next never lands at the bottom of the new page.
- Failures: the query client retries once, and only when trying again can help (a dropped connection or a 5xx, `retryTransient` in `lib/queryClient.ts`). A 4xx, such as a validation error, an expired session or a missing contact, fails at once. `RouteErrorBoundary` wraps the routes, so a chunk that cannot download shows "Couldn’t load this page" with a Reload button instead of a blank screen. Cursor history tolerates blocked `sessionStorage`: Next still works, and Previous offers "First page".
- Tag names match case-insensitively. `FilterChips` builds a lowercase lookup from `QUICK_VIEWS` and the same cached `useTags()` result as the filter menu. Workspace names take precedence. `?tag=vip` displays “VIP” without rewriting the URL or changing the API request.
- Planned: a separate vendor chunk (React, the router, TanStack Query) through `build.rollupOptions.output.manualChunks`, so a deploy that changes only app code keeps the vendor file cached.
- One file, one job:
  - A component file holds one component, or two when the second is a small piece only the first uses.
  - Group related helpers by topic under the feature’s `utils/` folder. Related small functions share a file (`listQuery.ts` holds every URL function, `format.ts` every display format), with one test file beside it (`listQuery.test.ts`). No folder of one-function files and no `index.ts` barrel for them.
  - A small helper used by one component lives in that component's file, above the component function. It is created once when the file loads, not on every render, and needs no file of its own. It moves to a util file only when a second file needs it or it grows enough to want its own tests.
  - A handler that reads props or state stays inside the component, as a named function (see the order below).
  - Class strings or constants shared by several files get their own file (`tableCells.ts`, `panelClasses.ts`).
  - Hooks live in a `hooks/` folder, never beside components: a feature's hooks in `features/<feature>/hooks/`, hooks any part can use in `src/hooks/`. A hook file is named after its main hook (`useListQuery.ts`) and holds that hook plus the small hooks and query options that work with it (`useContactsList.ts` holds `useContacts`, `contactsQuery` and `usePrefetchNextPage`). Its unit test sits beside it (`useCursorHistory.test.ts`, with `renderHook`). Tests of whole screens live in the feature’s `__tests__/` folder. No `index.ts` barrel: import the file (`./hooks/useListQuery`).
- Every component reads top to bottom in the same order:
  1. Hooks: `useState`, `useRef`, `useId`, queries, custom hooks, `useEffectEvent`. React requires them before any early return.
  2. Derived values and constants: text, classes, flags, conditional pieces.
  3. Effects, which read the values above.
  4. Handlers, as named `function`s (`toggleOpen`, `closeOnEscape`, `copyLink`). JSX passes them by name and never holds a handler body.
  5. Early returns, then the JSX.
- A component computes first and renders second. Above the `return`: the text, the classes, the flags and any conditional piece (such as an error with a link). In the JSX: names, and at most one `&&` or ternary level, never a calculation. Rules go in plain functions (`listQuery.ts`, `returnPath.ts`), not in the template.
- JSX holds at most one ternary level. Work out the text or the class first, then render it once (see `TextField`).
- `dangerouslySetInnerHTML`, `innerHTML` and `eval` are never used. React escapes text, and that is the whole XSS defense.
- Styling uses Tailwind utilities on the tokens from the design spec. No raw hex anywhere.
- Visible words come from the spec's copy table, as written.
- A tag filter in the URL and in the API uses names, not IDs.
- Every screen works by keyboard and at 360 px wide.

## Checklist

Tick a box when the code is true, not when it is planned. The PR column says where it becomes true.

### Layering

- [x] `api/client.ts` is the only file that imports axios. *Check:* `grep -rln "axios" apps/web/src` names that file only. (PR 8)
- [x] Every request sets `withCredentials: true` and goes through `VITE_API_URL`. *Check:* read `api/client.ts`; no other file builds a URL. (PR 8)
- [x] Query keys and fetchers live only in `hooks/` folders. *Check:* `grep -rln "queryFn" apps/web/src --include=*.ts | grep -v /hooks/` finds nothing outside tests. (PR 8)
- [x] Base components never fetch. *Check:* `grep -rln "useQuery\|useMutation" apps/web/src/components` finds nothing. (PR 8)
- [x] Pages hold no rules: no filtering, sorting or merging in a page. *Check:* read the files in `pages/`. (PR 9)
- [x] `mergeContact.ts` imports nothing from React. *Check:* `grep -n "from \"react\"" apps/web/src/features/contacts/utils/mergeContact.ts` finds nothing. (PR 14)
- [x] The React Hooks lint rules pass. *Check:* `pnpm lint`. (PR 8)

### State

- [x] No `useState` holds a search term, filter, sort or cursor. *Check:* read `features/contacts/hooks/useListQuery.ts`; it reads `useSearchParams()`. (PR 9)
- [x] Changing a filter clears the cursor, and Back restores the earlier page. *Check:* test 10. (PR 9)
- [x] A slow response for an earlier search never replaces a newer one. *Check:* test 9. (PR 9)
- [ ] The open edit form keeps its base contact and version through a background refetch. *Check:* a component test with a refetch mid-edit. (PR 10)
- [x] The bulk selection is a set of IDs in `useSelection`, and nothing else. *Check:* read it; it holds IDs only. (PR 15: the IDs, the list key they belong to, and the phone Select flag; no contact data)
- [x] The signed-in user comes from TanStack Query, not a context or a prop chain. *Check:* `grep -rn "useSession" apps/web/src` shows every reader calling it. (PR 8)
- [x] Opening and closing a contact preserves the list query, scroll position and focus on the originating link. `panel.test.ts` covers the URL, keyboard navigation, mobile return and a 404 after a cached read.
- [x] `panel.test.ts` holds the details response open and checks that activity starts once. Another case verifies that an activity error leaves the contact visible.
- [x] `conflict.test.ts` holds the first list and activity requests open through a 412 and verifies the row and timeline after discard. `contactCache.test.ts` checks that opening another contact leaves an invalidated page stale.
- [x] The theme pick lives in memory in `lib/theme.ts`, read through `useTheme`; `localStorage` (`roster-theme`) only carries it to the next visit and to other tabs, through the `storage` event. `<html data-theme>` is derived from it, and no pick means follow the device. Blocked or full storage never breaks the app or the switch. `public/theme-init.js`, a blocking same-origin script in `<head>`, applies a saved pick before the first paint, so the CSP needs no inline script. *Check:* `ThemeSwitch.test.ts` and `lib/theme.test.ts`. (PR 16)
- [x] `contacts.test.ts` checks the initial suggestion request and advances fake timers to verify a single lookup 250 ms after the last change.
- [x] The company and tag lists say when they are loading or failed, and Try again keeps the keyboard's place. *Check:* the S11 and S13 cases in `contacts.test.ts` and the S12 cases in `edit.test.ts`.

### Accounts

- [x] A signed-out user reaches sign-in, then the page they asked for. An outside address is ignored. *Check:* test 14. (PR 8)
- [x] A 401 on save keeps the draft and the form open. *Check:* test 15. (PR 13)
- [x] No password or session ID is ever kept outside the form, or put in the URL or a log. *Check:* read `features/auth/`. (PR 8)

### Form and errors

- [x] An invalid email and a 409 both land on the email field. *Check:* test 11. (PR 13)
- [x] The app branches on error codes from `packages/shared`, never on message text. *Check:* `grep -rn "message ===\|message.includes" apps/web/src` finds nothing. (PR 8)
- [x] A 412 shows only contested fields, then saves with the new version. *Check:* tests 4 and 5. (PR 14)

### Looks

- [x] No raw hex or ad-hoc pixel value in a component. *Check:* `grep -rn "#[0-9a-fA-F]\{6\}" apps/web/src --include='*.tsx'` finds nothing. Token values live only in `styles.css`. (PR 8)
- [ ] Visible words match the design spec's copy table. *Check:* read the table against the screens. (PR 9, again PR 13)
- [ ] Every screen is usable by keyboard, with a visible focus ring. *Check:* tab through each one. (PR 13)
- [ ] Every screen holds together at 360 px. *Check:* resize the browser. (PR 13)
- [x] Loading, empty, error and "no results" each have their own state. *Check:* read `ContactsResults.tsx`, where each state is an early return. Empty, no results and failed share `EmptyState`, drawn as in the Figma "States & overlays" page; offline is `OfflineBanner` above the results. (PR 9)

XSS, cookie and session checks live in `docs/security.md`.
