# Roster design spec v2

Dec 19, 2026 · Rohan Mondal

Roster is one screen: a contact table with quick views on the left and a contact panel on the right. The screens live in [the Figma file](https://www.figma.com/design/slusP4TFQrplo9NKLlpmWn?node-id=14-107); this spec holds the rules behind them. Screenshots of the key screens are in `docs/design/`. The Figma file and the two contacts screenshots were brought in line with this spec on Dec 20: no “Acting as · Switch”, no Created filter, no “Newest first” button. The Filter menu is now drawn (`docs/design/09-filter-menu.png`), and the sign-in and create-account screens were already there under a “Not in scope” prefix, now removed. Where any screen differs from this spec, follow the spec. Scope and API rules live in the Roster PRD v2.

## What version 1 was missing

The chosen look is warm neutrals, near-black buttons, one violet accent, tinted tags and avatars. These gaps are closed.

| Gap in v1                                                              | Why it mattered                                                        | v2 rule                                                                                 |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| About 20 Figma screens came before any code                            | Figma is not a deliverable, and three rounds had already been rejected | Agree a small set of key screens, then adjust in the browser                            |
| Screens existed for features outside the core scope: “New contact”, AI | Time spent on screens that may never ship                              | Removed. The AI filter is a stretch goal and needs only one text box in the Filter menu |
| A VIP tab combined with a Customer tag filter widened the list         | Users expect a filter to narrow it                                     | Quick views are presets, highlighted only on an exact match                             |
| Company filter said “contains” while the PRD said exact                | Two different features                                                 | “Company is Acme Corp”, an exact match that ignores letter case                         |
| The bulk bar was inline in one doc and floating in the other           | Nobody could build it, and a floating bar hides rows                   | It replaces the toolbar while contacts are selected                                     |
| Row checkboxes appeared on hover                                       | No hover on touch screens                                              | Always visible in the table; a Select button shows them on mobile                       |
| Conflict review listed tags as “merged automatically”                  | Tag changes never cause a conflict                                     | Only contact fields appear                                                              |
| Conflict choices were mine or theirs only                              | Sometimes the right value is a third one                               | “Enter a different value” lets the user type it                                         |
| Previous had no state for a shared link                                | A dead button on page 3                                                | It becomes “First page”                                                                 |
| Bulk tagging promised Undo                                             | The API had no way to do it safely                                     | The result message gives exact counts instead                                           |
| Light tertiary text was 4.36:1 on the subtle surface                   | Fails the 4.5:1 minimum                                                | Darker value, rechecked                                                                 |

## Desktop layout

Screens: [contacts](https://www.figma.com/design/slusP4TFQrplo9NKLlpmWn?node-id=27-173), [contact open](https://www.figma.com/design/slusP4TFQrplo9NKLlpmWn?node-id=27-775), [edit](https://www.figma.com/design/slusP4TFQrplo9NKLlpmWn?node-id=27-1576), [bulk tagging](https://www.figma.com/design/slusP4TFQrplo9NKLlpmWn?node-id=28-3073) and [quick view with filters](https://www.figma.com/design/slusP4TFQrplo9NKLlpmWn?node-id=28-3970).

| Width          | Quick views                 | List                                                                 | Contact                                |
| -------------- | --------------------------- | -------------------------------------------------------------------- | -------------------------------------- |
| 1280 px and up | 232 px sidebar              | Table. It narrows and hides Email and Phone while a contact is open. | 440 px panel on the right              |
| 768–1279 px    | 232 px sidebar              | Table                                                                | Sheet over the list, up to 480 px wide |
| Under 768 px   | Drawer behind a menu button | Cards                                                                | Full page with a Back button           |

The sidebar holds only real destinations: All contacts, the four quick views, then every other workspace tag by its saved name. The list scrolls when there are many. The theme switch and the account menu sit at its foot. If dark theme is cut, remove the theme switch too.

All three use the same address, `/contacts/:id`, with the list state in the query string. The open contact stays highlighted in the table.

**Sizes:** page header 56, toolbar 52, table header 36, rows 40, pager 44. The table runs edge to edge with hairline dividers.

## Sign-in and sign-up

These two pages are not drawn in Figma. Build them from the base components and tokens, with no new styles.

- **Layout:** `surface-canvas` page with one 360 px column, centred, and 16 px side padding on phones. No sidebar, image or marketing text.
- **Order:** wordmark, page title, fields, full-width primary button, then one link to the other page.
- **Sign in:** email and password. **Sign up:** name, email and password, with “At least 10 characters” shown under the password before any error.
- **Errors:** field errors sit under the field. A failed sign-in shows one danger banner above the fields, keeps the email and clears the password.
- **Browser help:** set `autocomplete` to `email`, `current-password` and `new-password` so password managers work. Allow paste.
- **Already signed in:** both pages go straight to the contacts.

## Conflict review

This is the screen to get right first, because it answers the brief’s hardest requirement.

Screens: [review changes](https://www.figma.com/design/slusP4TFQrplo9NKLlpmWn?node-id=28-1564) and [saved after a merge](https://www.figma.com/design/slusP4TFQrplo9NKLlpmWn?node-id=28-2279).

- It replaces the form inside the panel, so there is no extra dialog.
- Each contested field shows the old value, your edit and the other person’s edit with its time. “Enter a different value” opens an input with the same validation as the form.
- Nothing is preselected. “Save merged contact” stays off until every field has a choice, and the progress line counts them.
- If nothing is contested, skip the choices: show what was merged and the save button.
- “Discard my edits” is the only action that drops the draft, and it asks first.
- Use the person’s name, never “theirs” or “server version”.
- Focus moves to the banner when it appears, and the banner is announced to screen readers.
- The title “Review changes” is the first heading in the panel body, because the panel header keeps one fixed title. A second conflict reviews again from the newest contact, with no answers carried over.

## Mobile layout

Screens: [all mobile frames](https://www.figma.com/design/slusP4TFQrplo9NKLlpmWn?node-id=14-108), M1 to M6.

- The menu button opens the quick views drawer, with the account menu at its foot. The account menu opens upward on every width, so Sign out stays on screen. The filter button opens a bottom sheet that also holds sort.
- “Select” turns on checkboxes. While contacts are selected, the Add tag button sticks to the bottom of the screen and replaces the pager.
- Inputs use 16 px text so iOS does not zoom in. Inputs, buttons and icon buttons have a touch area of at least 44 px, even where the drawing is smaller.
- In edit mode, Save and Cancel stick to the bottom.

## Tokens

Define these once as CSS variables and map them in Tailwind’s `@theme`. Names match the Figma variables, with a dash for the slash. Components use token names, never raw hex. Light ships first; the dark values are ready if time allows.

| Token                       | Light                 | Dark                  | Use                               |
| --------------------------- | --------------------- | --------------------- | --------------------------------- |
| `surface-canvas`            | `#FDFDFC`             | `#111110`             | Page                              |
| `surface-default`           | `#FFFFFF`             | `#191918`             | Table, panel, inputs              |
| `surface-subtle`            | `#F9F9F8`             | `#191918`             | Sidebar, table header             |
| `surface-raised`            | `#FFFFFF`             | `#222221`             | Menus, sheets, dialogs            |
| `state-hover`               | `#F1F0EF`             | `#2A2A28`             | Row and menu hover                |
| `state-pressed`             | `#E9E8E6`             | `#31312E`             | Active quick view                 |
| `state-selected`            | `#F0F1FE`             | `#202248`             | Open and selected rows            |
| `border-subtle`             | `#E2E1DE`             | `#2A2A28`             | Row dividers                      |
| `border-default`            | `#DAD9D6`             | `#3B3A37`             | Buttons, panel edge               |
| `border-strong`             | `#8A8982`             | `#7C7A73`             | Inputs, checkboxes, radios        |
| `text-fg`                   | `#21201C`             | `#EEEEEC`             | Main text                         |
| `text-muted`                | `#63635E`             | `#B5B3AD`             | Secondary text                    |
| `text-faint`                | `#6B6A64`             | `#9A9891`             | Placeholders, times               |
| `action-primary`            | `#21201C`             | `#EEEEEC`             | Primary button                    |
| `action-primary-fg`         | `#FFFFFF`             | `#111110`             | Text on the primary button        |
| `accent-default`            | `#5B5BD6`             | `#6E6ADE`             | Focus, checked controls, progress |
| `accent-fg`                 | `#5753C6`             | `#B1A9FF`             | Links, open contact name          |
| `danger-fg` / `danger-bg`   | `#CE2C31` / `#FEEBEC` | `#FF9592` / `#3B1219` | Errors                            |
| `warning-fg` / `warning-bg` | `#4F3422` / `#FFF7C2` | `#FFCA16` / `#302008` | Conflict banner                   |
| `success-fg` / `success-bg` | `#2A7E3B` / `#E9F6E9` | `#71D083` / `#1B2A1E` | Saved, merged                     |

Each tag has a text colour, a background and a dot.

| Tag              | Light text / background | Dark text / background | Dot       |
| ---------------- | ----------------------- | ---------------------- | --------- |
| Lead (purple)    | `#402060` / `#F7EDFE`   | `#D19DFF` / `#301C3B`  | `#8E4EC6` |
| Customer (grass) | `#203C25` / `#E9F6E9`   | `#71D083` / `#1B2A1E`  | `#46A758` |
| Prospect (teal)  | `#0D3D38` / `#E0F8F3`   | `#0BD8B6` / `#0D2D2A`  | `#12A594` |
| VIP (amber)      | `#4F3422` / `#FFF7C2`   | `#FFCA16` / `#302008`  | `#FFC53D` |
| Any other (sand) | `#21201C` / `#F1F0EF`   | `#B5B3AD` / `#222221`  | `#8D8D86` |

`text-fg`, `text-muted` and `text-faint` reach at least 4.5:1 on every surface, hover and selected row, and tag text does on its own background. On the pressed state, use only the first two. `border-strong` and `accent-default` reach at least 3:1 on every surface and on hover and selected rows.

**Type.** Geist for the interface, Geist Mono for times and request IDs, and Instrument Serif for the wordmark only. Self-host all three.

| Style                  | Size / line | Weight     |
| ---------------------- | ----------- | ---------- |
| Contact name           | 24 / 32     | 600        |
| Page title             | 18 / 28     | 600        |
| Section heading        | 15 / 20     | 600        |
| Body, table            | 13 / 20     | 400        |
| Names, labels, buttons | 13 / 20     | 500        |
| Small text, tags       | 12 / 16     | 400 or 500 |
| Mobile inputs          | 16 / 24     | 400        |

- **Spacing and radius:** 4 px base. Take exact values from the Scale variables in Figma.
- **Depth:** hairline borders separate surfaces. Only buttons and floating layers get a shadow.
- **Avatars:** initials on a tint picked from the contact’s ID, so a contact always keeps the same colour.
- **Icons:** Lucide, 16 px, on toolbar buttons, contact fields and activity.
- **Motion:** 150 ms for menus, 200 ms for the panel, off under reduced motion.

## Components

Build the base set first, then compose features from it.

| Base component   | Variants and states                                  |
| ---------------- | ---------------------------------------------------- |
| Button           | Primary, secondary, text, danger · disabled, loading |
| Input and Field  | Label, hint, error, required mark                    |
| Checkbox         | Off, on, mixed                                       |
| Tag              | Plain, removable                                     |
| Combobox         | Search, loading, empty, “Create” row                 |
| Dialog and Sheet | Focus trapped inside, returned on close              |
| Banner           | Warning, error                                       |
| Toast            | Success, error                                       |
| Skeleton         | Table row, panel                                     |

| Feature component                  | Built from                                                         | Logic lives in                                                    |
| ---------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------- |
| `ContactsPage`                     | Everything below, layout only                                      | —                                                                 |
| `ContactsToolbar`                  | Input, Button, Combobox                                            | `useListQuery` (URL state, debounce)                              |
| `ContactsTable`, `ContactCards`    | Checkbox, Tag                                                      | `useContacts` (TanStack Query)                                    |
| `Pager`                            | Button                                                             | `useCursorHistory`                                                |
| `BulkTagBar`                       | Button, `TagDialog`                                                | `useSelection`, `useBulkTag`                                      |
| `ContactPanel`, `ContactPanelBody` | Close or Back link, `ContactDetails`, `ActivityList`, `EmptyState` | `ContactPanelBody` starts `useContact` and `useActivity` together |
| `ContactForm`                      | Field, Input                                                       | `useContactForm` (frozen base, validation, dirty guard)           |
| `ConflictReview`                   | Banner, Field, Input                                               | `mergeContact`, a plain tested function                           |
| `TagEditor`                        | Tag, `TagDialog`                                                   | `useAddTag`, `useRemoveTag`                                       |
| `ActivityList`                     | Timeline and Show more button                                      | Uses the activity query passed by `ContactPanelBody`              |
| `AccountMenu`                      | Button, menu                                                       | `useSession`                                                      |
| `SignInPage`, `SignUpPage`         | Field, Input, Button, Banner                                       | `useSession`                                                      |

Keep page components to layout. If a component needs both fetching and more than one piece of local state, move the logic to a custom hook in the feature's `hooks/` folder.

## Behaviour

**Quick views (All contacts, then Customers, Leads, Prospects, VIP and every other tag, A–Z by tag name like the Filter menu)**

- A quick view sets the tag filter to exactly that tag and leaves the other filters alone. All contacts clears the tag filter.
- A quick view is highlighted only when the tag filter matches it exactly. With two tags chosen, none is highlighted and the chip shows both.

**Search and filters**

- Typing updates the URL without adding history entries. Paging and filter changes do add them, so Back works.
- Active filters show as segmented chips, “Tag | is | VIP or Lead | ×”, which screen readers hear as one sentence: “Tag is VIP or Lead”. Each has a remove button. A plain text “Clear filters” follows the chips whenever any filter is set.
- The tag chip, its screen reader text and its remove button use the saved tag spelling. For example, `?tag=vip&tag=LEAD` displays “VIP or Lead”. Keep the original spelling for an unknown tag so it can still be removed.
- While new results load, the old rows stay, dimmed, with a thin accent line under the toolbar.

**The Filter menu**

The Filter button opens a menu holding the filters themselves (`docs/design/09-filter-menu.png`). The chips below the toolbar show what is active; the menu is only where they are set.

| Control       | Behaviour                                                                                                                                                                                                                                                                                                                    |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tag           | Checkboxes, any number. Choosing two means a contact with either one matches (any of)                                                                                                                                                                                                                                        |
| Company       | Single select. Show up to 50 suggestions on open. Refresh suggestions 250 ms after typing pauses. Keep the previous results visible while loading. Clicking a name applies it and marks it with a tick. Clicking the selected name clears it. Enter applies the current text immediately. Leaving the field applies nothing. |
| Clear filters | The menu's footer. Always shown; disabled when no filter is set                                                                                                                                                                                                                                                              |

Layout rules, so the menu never breaks:

- The menu has a maximum height (34 rem, or the window height less 9 rem). Only its body (sort on phones, tags, company) scrolls.
- “Clear filters” sits outside that scrolling body, as a fixed footer, so it is always inside the menu and always visible.
- The company list scrolls on its own inside the body (about five rows tall), so a long list never pushes the footer out.
- Every row and button in the menu has a visible hover and pressed state, darker than the menu's background.

The menu applies as you choose, with no Apply button, because every change is already undoable from its chip. The button label counts what is active: “Filter”, then “Filter · 2”.

The created-date range joins this menu if time allows, and the stretch “Describe a view” box would be one more text input in it.

**Sort**

Sort lives in one place per surface, because it is one value in the URL and two controls writing it would have to agree in both directions.

- **Desktop:** the column headers own it. Name and Created are buttons; the active one shows its direction and carries `aria-sort`. There is no sort button in the toolbar.
- **Mobile:** there are no column headers, so sort sits in the filter bottom sheet.

Changing sort clears the cursor and returns to the first page.

**Paging**

- Previous and Next sit under the table. Previous is disabled on page 1. Both are disabled while new results load, and a new page starts scrolled to the top.
- On a shared link to a later page, Previous becomes “First page”.
- Under 2 characters the old results stay, and the hint says which search they belong to: “Still showing results for “maya”. Type at least 2 characters to search again.”

**Selection and bulk tagging**

- While anything is selected, the toolbar becomes “12 contacts selected · Clear · Add tag”, as in the Figma frame. Nothing shifts and no row is covered. On phones the search stays, the line above the cards reads “3 selected · Cancel”, and “Add tag to 3 contacts” sits above the pager, so the selection can still cross pages.
- Add tag opens “Add a tag to 12 contacts”: search, one radio per tag, “Create “name”” for a new name, and “Contacts that already have VIP are skipped.” under the list. The panel's + opens the same dialog, titled “Add a tag to Maya Patel”, without the tags the contact has.
- The header checkbox selects the visible page, and shows mixed when only some rows are ticked. Selection carries across pages and stops at 500, with the toast “You can select up to 500 contacts.”
- Changing search, filters or sort clears the selection.
- After a failed bulk tag, the selection stays so the user can retry.

**Viewing and editing**

- Edit turns the fields into inputs in place, with Save and Cancel at the bottom of the panel.
- A field is checked when the user leaves it, then on every keystroke once it has an error. A failed save moves focus to the first invalid field.
- Company is required. A click in the box shows the suggestions for what it holds (all names when empty), typing narrows them, and the list hides when nothing matches. Whatever is in the box is saved, picked or typed.
- Tags and activity are hidden while editing. Tags are changed from the contact view and save immediately.
- Closing, opening another contact, signing out, navigating or reloading with unsaved edits asks first. The dialog starts on **Keep editing**, and Esc keeps editing.

**Account**

- The sidebar foot shows the signed-in person’s avatar, name and email. Its menu holds one item, Sign out.
- If the session ends during an edit, the form stays open with a banner. Its button opens sign-in in a new tab, and the user then saves as normal. The banner goes away by itself once the session is back.

## States and copy

Use this wording as written. Sentence case, name the object, offer one way forward.

| State                       | What shows                                                        | Copy                                                                                                                              |
| --------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Sign in failed              | Banner above the fields                                           | Email or password is incorrect                                                                                                    |
| Account exists              | Under the email field on sign-up                                  | An account with this email already exists. **Sign in**                                                                            |
| Missing name or password    | Under the field                                                   | Enter your name · Enter your password                                                                                             |
| Short password              | Under the field on sign-up                                        | Use at least 10 characters                                                                                                        |
| Session ended while editing | Banner in the panel, form unchanged                               | You’ve been signed out. Your edits are still here. Sign in again, then save. **Sign in**                                          |
| First load                  | Static skeleton rows, with quick views and toolbar already usable | —                                                                                                                                 |
| Refreshing                  | Old rows dimmed, thin accent line                                 | —                                                                                                                                 |
| Search too short            | Hint under the search box                                         | Type at least 2 characters to search name, email or phone.                                                                        |
| No results                  | Message in the table area                                         | No contacts match “acme” with 2 filters. Try a different spelling, or clear filters. Buttons: Clear search, **Clear filters**     |
| List failed                 | Message in the table area, request ID below                       | Couldn’t load contacts. **Try again**                                                                                             |
| Contact not found           | Message in the panel                                              | This contact doesn’t exist. **Back to contacts**                                                                                  |
| Required field              | Under the field                                                   | Enter a first name · Enter a company                                                                                              |
| Invalid email               | Under the field                                                   | Enter an email like name@company.com                                                                                              |
| Invalid phone               | Under the field                                                   | Enter 7 to 15 digits                                                                                                              |
| Duplicate email             | Under the email field                                             | Another contact already uses this email                                                                                           |
| Saving                      | Save button, disabled                                             | Saving…                                                                                                                           |
| Saved                       | Toast                                                             | Maya Patel saved                                                                                                                  |
| Save failed                 | Banner in the panel, form unchanged                               | Couldn’t save changes. Network error. Your edits are still here. **Try again**                                                    |
| Conflict                    | Conflict review replaces the form                                 | Dana updated this contact while you were editing. Your draft is safe. Choose what to keep for the fields you both changed.        |
| Conflict with your own edit | Same screen, when you saved from another tab                      | You updated this contact in another tab. Your draft is safe. Choose what to keep for the fields you changed twice.                |
| Merged and saved            | Toast                                                             | Changes saved. We also kept Dana’s update to Phone.                                                                               |
| Unsaved edits               | Dialog, focus on the safe choice                                  | Discard changes? You changed Company and Email on Maya Patel. Leaving now loses those edits. **Keep editing** · **Discard**       |
| Bulk tag done               | Toast                                                             | Added VIP to 9 contacts. 3 already had it.                                                                                        |
| Bulk tag failed             | Toast, selection kept                                             | Couldn’t add tag. Network error, with the request ID. Retrying is safe, because adding a tag twice changes nothing. **Try again** |
| No tags                     | Panel                                                             | No tags yet. **Add tag**                                                                                                          |
| Activity loading            | Panel, below the contact details                                  | Loading activity…                                                                                                                 |
| Activity failed             | Panel, below the contact details                                  | Couldn’t load activity.                                                                                                           |
| No activity                 | Panel                                                             | No activity yet. Edits and tag changes appear here.                                                                               |
| Offline                     | Banner above the table, Save disabled                             | You’re offline. Showing the last loaded contacts; saving is paused.                                                               |

An activity entry reads “Dana updated 2 fields”, with one line per field showing old → new, or “You added a tag” and “You removed a tag” with the tag beneath. Hovering the time shows the exact date. An empty old or new value reads “blank”.

An empty database shows “No contacts yet. Run the seed script to load sample contacts.” Dates read “Dec 18, 2026” everywhere.

## Accessibility checklist

- [x] The list is a real `<table>` with a caption. Sortable headers are buttons, and the sorted one has `aria-sort`.
- [x] The contact name is a link, so rows open from the keyboard. The whole row is not the only target.
- [ ] Every input has a visible label, and its error is tied to it with `aria-describedby`.
- [x] Each row checkbox has a name, such as “Select Maya Patel”. (PR 15, cards too)
- [x] Opening the panel moves focus to the contact name. Closing it returns focus to the row (or card) that opened it.
- [x] Dialogs and sheets trap focus, close on Esc and return focus. (The contact sheet from PR 12, the discard dialog from PR 13, and the tag dialog from PR 15. The conflict review's only dialog is the same discard dialog.)
- [x] Conflict choices are one radio group per field, labelled with the field name.
- [ ] Result counts, saves and bulk results are announced politely.
- [ ] Focus is always visible: a 2 px accent border on inputs, and a 2 px accent ring with a 2 px gap on everything else.
- [ ] Colour is never the only signal. Tags have names and errors have text.
- [ ] The whole flow works by keyboard, at 360 px wide and at 200% zoom.
