# See your list before signing in

Status: PR 1 shipped. PR 2 built. Changes made during review are at the end.

## Goal

Today "Plan a party" opens sign-in. A new host gives an email and types an 8-digit code before seeing anything of their own. Move that ask to after they have a list worth saving.

| Step | Today | New |
|---|---|---|
| 1 | Email | Party type and details |
| 2 | Code | Their list, editable |
| 3 | Party type and details | Email |
| 4 | Their list | Code |
| 5 | Copy link | Their saved list, copy link |

## Acceptance criteria

- Signed out, "Plan a party" (homepage and demo) opens the party form, with no sign-in.
- "Dinner party" is preselected instead of "Start from scratch".
- "Next: the list" opens their list. They can edit, add, reorder and delete categories with the same editor hosts have now.
- The list has one primary button: "Save and get your link". It leads to the email step.
- The email step reads "Save your party" when it comes from here. Normal sign-in copy doesn't change.
- After the code, the party is saved with every edit, and they land on it with "Copy sign-up link".
- Refreshing, going back, or a mistyped code never loses the list.
- Double taps, refreshes and a second tab never create the party twice.
- Signed-in hosts keep today's flow exactly.
- Nothing is shareable until it's saved, and the screen never suggests otherwise.

## Approach

**Keep the unsaved party in the browser** (localStorage), and write it to the database only after sign-in.

The alternative is saving it on our server before sign-in. That would survive switching devices, but it lets anyone on the internet write to the database, and needs limits, cleanup and an ownership handover. Not worth it yet.

**The cost of that choice:** the email also has a sign-in link. If it opens in a different browser or device, the list isn't there. So this flow's copy leads with the code and drops "Or tap the Sign in button in the email". If someone lands without a list, they see "Your list is in the browser you started in" and a button to start a new one.

## PR 1: page-view analytics

Ships first, so there are some "before" numbers.

- Add `@vercel/analytics`, and turn on Web Analytics for the project (an account setting; needs Devin's OK).
- **Allow-list, not block-list.** Only these are ever sent, with the query string removed: `/`, `/s/demo`, `/new`, `/new/list`, `/login`. Sign-in on the way to a party is recorded as `/login/host`. Landing on a newly created party is recorded as `/party-created`, without its id.
- Everything else is dropped. Real party addresses (`/s/<slug>`) are private links, and `/s/<slug>/me` carries guests' secret edit codes. The script isn't loaded on those pages at all.
- Page views only. Custom events may need a paid Vercel plan (not confirmed), and each step here has its own address, so page views are enough.

Files: `package.json`, new `src/components/Track.tsx`, the pages above, `src/app/sheets/[id]/page.tsx` (only when `new=1`).

**Success measure:** `/party-created` visitors divided by `/new` or `/login/host` visitors, before and after. Traffic is small, so read it as a direction, not proof.

## PR 2: the new order

- `src/middleware.ts`: stop guarding `/new`. `/dashboard` and `/sheets/*` stay guarded.
- `src/lib/draft.ts` (new): load, save and clear the unsaved party. One key, a random party id, expires after 7 days, every storage call wrapped.
- `src/app/new/NewSheetForm.tsx`: preselect Dinner party. Signed out, the button saves the draft and goes to `/new/list`. Signed in, it submits as it does now.
- `src/app/new/page.tsx`: signed out, "Cancel" and the wordmark go to `/`, not a guarded page.
- `src/app/new/list/` (new): the list, read from the draft.
- `src/app/sheets/[id]/HostBoard.tsx`: take its save, delete and reorder functions as props. The saved party passes today's server actions; the draft passes browser versions. The editor itself isn't copied.
- `src/app/login/LoginForm.tsx`: the "Save your party" wording when the next page is `/new/finish`.
- `src/app/new/finish/` (new, signed-in only): sends the draft to the server, clears it only after a confirmed save, then goes to the party. On failure it keeps the draft and offers "Try again".
- `src/app/new/actions.ts`: split out one shared create function. Today's form and the new finish step both use it.
- `docs/ROADMAP.md`, `SPEC.md`: update the host flow.

**Database:** one new function, `create_party` (see the end).

## Security notes

- Saving runs as the signed-in host through the cookie session, so row-level security applies. The secret key isn't used.
- The list now arrives from the browser, so the server treats it as untrusted: same trimming and length limits as `saveCategory`, at most 20 categories and 60 items each, known colors and stickers only, fresh ids for categories and items.
- The party keeps the draft's random id. A repeat save hits "already exists", and we open the existing party only if this host owns it.
- The draft holds a name, location and note on that device until saved or expired. No email, no codes.

## Abuse and cost

No new writes or emails without sign-in. Sign-in codes go out through the same form with the same Supabase limits.

## Risks

- **Link opened in another browser** loses the list (above). The main thing to watch.
- **HostBoard is shared** with live parties, so editing a saved party must be rechecked in full.
- **Private browsing** can block storage. Then "Next: the list" falls back to today's sign-in first.

## Out of scope

Google or Apple sign-in, saving drafts across devices, sharing before saving, changing the email design.

## Verification

- `npx tsc --noEmit` and `npm run lint`, in parallel.
- Signed out at 375px: form, edit the list, refresh, back, sign in with a test account, confirm every edit saved. Then double tap and second tab: one party only.
- Wrong code, then right code: list intact. No draft: the message shows.
- Signed in: today's create flow, plus edit, reorder and delete on a saved party.
- Analytics: inspect what's sent, and confirm nothing leaves from a real party page or a guest edit link.
- `scripts/qa-webkit.py` on the new pages.

**Phone check before merging:** on the Vercel preview, on a real iPhone, go through the whole flow with the code autofilled from Mail, then once by tapping the link in the email.

## Changed during review

- **Saving is all or nothing.** Migration `0008_create_party.sql` adds a function that saves the party, categories and items together. Three separate requests could leave an empty party that a retry mistook for a finished one.
- **Edits after a save that went through, but whose reply was lost,** are no longer dropped. The host is told the party is already saved and can open it or save the changes as a new party.
- **The browser remembers what it just saved,** so swiping back goes to the party, and an old tab can't bring the draft back.
- **"Start over"** clears a draft, and changing the party type asks before replacing an edited list.
- **Saving needs the host's own recent tap.** Opened any other way, the saving step shows which email is signed in and asks first, so a crafted sign-in link can't quietly save someone's party to another account. The check on where sign-in sends people now rejects addresses like `/\\evil.com`.
- **Email link opened in another browser** lands on the dashboard, which now says where the list is.
- `/new/finish` isn't counted in analytics; `/party-created` covers it.
