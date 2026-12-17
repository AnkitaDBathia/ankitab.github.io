# My Journey

A private daily activity journal made with plain HTML, CSS, and JavaScript. GitHub Pages serves the website directly. There is no frontend compilation step, React, Vite, or PWA functionality.

## What is included

- Supabase email/password sign-in, sign-out, and password recovery.
- Water, reading with multiple books, mantra chanting, yoga, and meditation.
- Custom activities, configurable fields and dropdowns, quick presets, item management, and archiving.
- Daily history, editing and confirmed deletion, per-item totals, weekly and rolling 30-day reports.
- Native HTML dialogs, responsive desktop/mobile layout, light/dark themes, and explicit timezone calculations.
- PostgreSQL migration, ownership constraints, RLS, and automated regression tests.
- Build, Maintain and Replace habits on the same dashboard, with weekday schedules and optional dashboard visibility.
- Recorded-day boundary consistency, replacement opportunities, calendar-month summaries, and optional weekly reflections.

The database schema is unchanged by the frontend conversion. Do not rerun the initial migration if you already applied it successfully. No live Supabase setup or deployment has been performed by this change. The project URL and publishable key are configured in `ActivityTracker/config.js`.

## Unified habits update

Before deploying this update, run **`ActivityTracker/supabase/migrations/202611020001_unified_habits.sql` once** in Supabase SQL Editor. Apply any earlier migrations you have not already run, in filename order. Do not rerun previously applied migrations. This adds columns and two tables; it does not replace existing activities, logs, accounts or IDs. Existing activities become Build habits, with no duplicate defaults. The username-login Edge Function does not change.

After the migration, commit and push the website changes. Wait for the Pages deployment to succeed, then open **https://ankitadbathia.github.io/ankitab.github.io/ActivityTracker/index.html**. The app's asset version is `20261102-accounts`; the website URL stays the same.

Create or configure an activity and choose:

- **Build:** existing completion, quantity, duration, book and mantra tracking. Open **Tracking options and goals** for the existing simple/advanced field editor. Amounts above the goal remain recorded; Insights counts goal achievement at most once per applicable day.
- **Maintain:** describe a boundary. Tap Achieved, Not achieved or Not applicable. Changing the outcome corrects that day's entry. Add details for an optional note; Undo removes the record. One result per local date is enforced by the database.
- **Replace:** describe a trigger and healthier response. Tap an outcome only when a real opportunity occurs. Multiple opportunities per day are allowed. Add details for an optional note or measurement (for example, minutes). There is no required daily check-in.

**More options** contains icon, category, weekdays and dashboard visibility. Hidden habits remain available under Activities; Archive preserves history. A habit with saved entries cannot change its type; archive it and create another instead.

Insights offers the last 7 days, last 30 days, or a calendar month through the selected date. Actual measurements are shown separately from achievement. Different recorded measurement definitions/units are kept separate. There is no combined score.

Reporting rules:

- Build achievement uses the day's recorded goal and requires all configured daily item goals. Repeated logs or excess quantity never create extra goal-achieved days. Unscheduled days do not contribute to consistency; their actual entries remain visible.
- Maintain consistency is achieved / applicable recorded outcomes. Not applicable and unscheduled days are excluded; unrecorded scheduled days are listed separately, never counted as failures.
- Replace reports actual recorded opportunities. A percentage is shown only when both successes and incomplete opportunities, or incomplete opportunities alone, have been recorded. Success-only logging shows counts, not a presumed 100% success rate. Missing opportunities cannot be inferred.
- Future days are not counted as missing. Archived periods do not accrue missing days.
- Settings history starts on migration day. Old logs are retained, but earlier goals and schedules cannot be reconstructed and are marked unknown rather than scored. Legacy measurement units that were never stored are labelled unknown.
- The first new entry on a local day freezes that day's criteria. Subsequent configuration changes apply to unrecorded days, while saved entries retain their criteria. New entries also store their local date, timezone, original field definitions and measurement unit; later timezone or configuration changes do not shift those entries. Legacy entries without stored timezone continue using the account timezone. Correcting an entry's date uses the dated configuration for its new day.

The optional **Reflect on this week** action is in Insights. It opens three short questions for the Monday-based week containing the selected ending date. Reopening that week edits its existing reflection. Reflections and configuration history use owner-only RLS; clients cannot forge configuration history.

Verification uses the existing Node test runner, happy-dom form tests, and real PostgreSQL migrations in PGlite. Run `npm.cmd run lint`, `npm.cmd test`, and `npm.cmd run stage` from `ActivityTracker`. Staging copies static assets only; there is no build compiler or separate type-check command. Live Supabase migration and authenticated cross-device checks must be performed against your project after deployment.

## Database storage and cross-device access

### Administrator-only account creation

After the one-time setup below, sign in with your own administrator account and open **Settings → Accounts → Create account**. Enter a username and password; recovery email is optional. The new user signs in with their username and password. This form creates regular accounts only and does not switch you into the new account. Supabase's own Create User form still requires an email; use My Journey's form instead.

One-time setup:

1. Run `ActivityTracker/supabase/migrations/202611020002_account_admins.sql` in Supabase SQL Editor after the earlier migrations.
2. In Authentication → Users, copy **your own existing account's User UID**. Run this SQL with that UUID substituted (do not use the new user's UUID):

   ```sql
   insert into public.account_admins(user_id)
   values ('YOUR_OWN_EXISTING_USER_UUID')
   on conflict do nothing;
   ```

   This is the only administrator assignment required. Do not add other users to this table. Neither regular users nor app administrators can grant administrator membership through the website.

3. Deploy the new Edge Function from the `ActivityTracker` directory:

   ```powershell
   npx supabase login
   npx supabase functions deploy create-account --project-ref lsksomxjzfnwqbcabuvx --no-verify-jwt
   ```

   Alternatively use the Supabase Edge Function editor: create a function named **`create-account`**, add both `index.ts` and `handler.js` from `ActivityTracker/supabase/functions/create-account/`, then deploy. Disable the gateway's legacy JWT verification for this function. The handler itself verifies the bearer token with Supabase Auth and then checks administrator membership on every request; unauthenticated and ordinary users are rejected. Keep the existing `username-login` function deployed.

4. Keep **Allow new users to sign up** disabled in Supabase Authentication settings. This prevents direct public Auth registration; administrator-created accounts still work. Do not enable public signup to use this feature.
5. Commit/push the website files, wait for GitHub Pages deployment, then refresh and sign in as your administrator account. Account-creation controls are in Settings. The current asset version is `20261102-accounts`.

The service-role key stays in the Edge Function environment, never in browser configuration. The browser sends only its current user's access token. Account creation checks usernames, password length, optional email, and duplicate usernames. Requests are limited to ten per administrator per fifteen minutes. Accounts without a recovery email use an internal `@users.invalid` address; users never need to enter it. For an optional recovery email, enter the intended user's correct address: the administrator confirms it when creating the account, and no verification email is sent by this flow. Existing accounts are not modified.

If username assignment fails, the function checks whether it actually succeeded before rolling back the newly created account. If the server cannot confirm or clean up a partial result, the message identifies the account to check in Supabase. Do not repeatedly create another account after such a message.

Forgotten passwords without a recovery email still use the existing `manage-user.mjs` administrator tool with the `reset` action. Password-reset controls are not part of the account-creation form. This update has not automatically applied the SQL, assigned an administrator, changed signup settings, or deployed the function to the live project.

Implementation follows Supabase's [verified-user lookup](https://supabase.com/docs/reference/javascript/auth-getuser) and [server-only createUser API](https://supabase.com/docs/reference/javascript/auth-admin-createuser).

Supabase storage and sign-in are enabled by default again. Create an email/password account in Supabase Authentication > Users > Add user > Create new user, then use that same account on desktop and mobile. Confirm your own email using the dashboard option if offered. Keep public signups disabled if this should remain your private application.

New entries are saved in Supabase after successful login. Open or refresh the mobile app to fetch the latest saved records; live updates without refresh are not implemented. Ensure the SQL migration was applied and the GitHub repository variables `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are configured before deployment. Push the updated files to deploy these changes.

Earlier guest entries remain in the original browser's localStorage and are not automatically uploaded. The guest-backup banner and button have been removed; saved browser data is preserved.

For explicit local-only testing, `guestMode: true` in `config.js` enables guest mode. The default and generated deployment configuration use cloud mode. Supabase RLS is unchanged.

## 1. Configure Supabase

1. Create a project at https://supabase.com/dashboard.
2. Open SQL Editor and run the complete file `ActivityTracker/supabase/migrations/202610210001_initial.sql` once.
3. Verify these tables exist with RLS enabled: `user_settings`, `activities`, `activity_items`, `activity_logs`.
4. Enable Email authentication, disable public signups for your private deployment, and create your own account under Authentication > Users. Use the confirmation option for your verified email address as appropriate.
5. Set Authentication > URL Configuration > Site URL to `http://localhost:5173/` for local testing, then `https://ankitadbathia.github.io/ankitab.github.io/` after deploying.
6. Allow both URLs as redirect URLs. For a project repository, include its path, such as `https://YOUR_NAME.github.io/REPOSITORY/`.
7. For reliable password recovery, configure Supabase SMTP and test email delivery.

The authenticated app calls `initialize_journey()` to create your five initial activities. It is idempotent and does not replace your existing configurations or logs.

## 2. Configure the website

Browser configuration now lives in **`ActivityTracker/config.js`**, not environment variables. Your previously supplied publishable key has been migrated into that public configuration file included in Git. Add your project URL there.

The committed configuration is ready for this project. Only for a different Supabase project, replace it using the template:

```powershell
cd D:\Ankita\ankitab.github.io\ActivityTracker
Copy-Item config.example.js config.js
```

Edit `config.js`:

```javascript
window.MY_JOURNEY_CONFIG = {
  supabaseUrl: "https://YOUR_PROJECT.supabase.co",
  supabasePublishableKey: "YOUR_PUBLISHABLE_KEY",
};
```

Find the URL and publishable key in your Supabase project's Connect dialog. This configuration is browser-visible; use only the publishable key, never a service-role key, secret key, or database password. RLS protects the records. The old `.env.local` is unused and remains ignored by Git.

## 3. Open the website locally

You do not need to run `npm run dev` or install npm dependencies to open this website locally.

Use your editor's static server, such as VS Code Live Server:

1. Open `ActivityTracker/index.html`.
2. Choose **Open with Live Server** (requires that extension to be installed).
3. Use the HTTP URL it opens in your browser. Depending on the workspace root, this may be `http://127.0.0.1:5500/ActivityTracker/` or `http://127.0.0.1:5500/`.
4. Add the exact local app directory URL, including its trailing slash, to Supabase Authentication > URL Configuration > Redirect URLs so password recovery returns to this app.

An HTTP server is still necessary: double-clicking the HTML file opens a `file://` URL, which is not supported for this application's JavaScript modules. GitHub Pages supplies the HTTP server after deployment.

Sign in, add a glass of water, reload, and verify persistence. Sign in with the same account on mobile and refresh to check the same entry. Internet access is needed for CDN modules and Supabase.

## 4. Deploy to GitHub Pages

The `.github/workflows/deploy.yml` workflow tests the code and copies browser-ready files into `site/`. No JavaScript compilation or bundling runs.

1. In GitHub Settings > Pages, choose GitHub Actions.
2. In Settings > Secrets and variables > Actions > Variables, add:
   - `SUPABASE_URL`
   - `SUPABASE_PUBLISHABLE_KEY`
3. Use your project URL and publishable key as the values. The previous `VITE_*` variable names are no longer used.
4. Review and commit the source files, then push to `main` or `master`.
5. Wait for the workflow's deployment job to succeed; it reports the deployed URL.

The workflow uses repository variables when provided, otherwise it copies the committed public `config.js`. `.env.local`, tests, migrations, and `node_modules` are not uploaded by the workflow. Keep private secrets out of any browser configuration.

All asset URLs are relative. Hash navigation supports refreshing screens without server rewrites. This repository deploys the app at `https://ankitadbathia.github.io/ankitab.github.io/ActivityTracker/index.html`; the repository root redirects there.

To prepare the static files yourself:

```powershell
npm.cmd run stage
```

This copies files to the repository's `site/` directory and uses your local `config.js` unless `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are supplied to the process. It is a file-copy operation only. If you deploy manually, upload the contents of `site/`.

## 5. Development checks

Dependencies are needed only for local linting and tests, not to serve the website:

```powershell
npm.cmd ci
npm.cmd run lint
npm.cmd test
```

On macOS/Linux use `npm` instead of `npm.cmd`. Tests run with Node's built-in test runner. PGlite executes the real SQL migration with two test users to verify ownership, RLS, validation, editing and deletion. Pure-function tests cover quantities, custom fields, dates and midnight/DST boundaries. Presentation tests verify escaped user content and form values.

Hosted Supabase authentication/email, live data access, and desktop/Android browser interaction still need acceptance checks against your configured project. Automated tests do not prove those external integrations work.

## Faster logging and simpler setup

- For Yoga and other completion activities, use **Mark done** on the dashboard or activity page. It saves immediately and shows **Done** for the selected day. Correct an accidental entry from History using Edit or Delete.
- Existing practices can use one-tap completion when their required fields have valid defaults. Optional details remain available through **Add details**. If a required type has no default, choose **Done / not done** in activity setup to simplify it, or provide a default in custom fields.
- Activity setup starts with a name and a tracking choice: **Done / not done**, **A quantity**, or **Custom fields**. Done-only activities need no units, presets or field definitions. Quantity activities ask for a unit and quick-add amounts. Descriptions, icons, ordering and separate items are under **More options**.
- To simplify existing Yoga, open **Activities > Configure**, choose **Done / not done**, and save. New entries use completion only; old entries retain their original fields and values.
- Routine entries record time automatically. **Change date or time** is collapsed and optional. If you selected a previous date on the dashboard, the entry belongs to that date. Editing an existing entry preserves its original timestamp unless you change it.

## How it works

- `index.html`: browser entry point and import map.
- `config.js`: public Supabase configuration included in Git.
- `src/start.js`: starts the app and reports dependency-loading errors.
- `src/app.js`: session lifecycle, navigation, and user actions.
- `src/views.js`: dashboard, activity details, history, settings, reports and login markup.
- `src/forms.js` and `src/ui.js`: native dialog forms, escaped HTML helpers and validation.
- `src/data.js` and `src/supabase.js`: authenticated database access.
- `src/lib.js`: date handling, validation and totals.
- `src/style.css`: regular CSS, with no CSS compiler.
- `scripts/serve.mjs`: optional local static server.
- `scripts/stage.mjs`: copies the website files for deployment.

The browser loads version-pinned Supabase and date-fns modules through the import map from esm.sh. This avoids a build step but requires access to that CDN. Reports use HTML/CSS bars and an accessible values table, without a chart framework. All user-controlled text is escaped before inserting HTML.

The database normalizes activities, items, logs and settings. Versioned JSONB field definitions are copied into each log by database triggers. Editing an activity therefore does not invalidate historical records. Ownership is enforced with RLS and composite foreign keys, not just UI filters. Timestamps are UTC; day grouping uses the selected IANA timezone (Asia/Kolkata by default).

Quantities may be fractional for custom measures. Each activity has one numeric summary field, or reports count entries when none is selected. Keep units consistent; create a new activity for a fundamentally different measurement. Item mode cannot change after logs exist. Archived configurations preserve history. Reading goals and mantra targets are optional.

Logs are fetched in 1,000-row pages for complete totals. Configuration lists use the default Supabase result limit. This suits a personal journal; very large deployments should add server aggregation and paginated history. Concurrent configuration edits are last-write-wins. Entry sheets use a stable UUID and an in-flight submission guard to prevent duplicate records on retries.

## Troubleshooting

- **Setup screen:** fill in `config.js` and reload. For Pages, set the two repository variables and rerun the workflow.
- **Module loading error:** check internet access and whether the network blocks esm.sh. Use HTTP/HTTPS rather than opening the HTML file directly.
- **Login rejected:** verify the account exists, email confirmation is satisfied, and Email authentication is enabled.
- **Missing initialize_journey:** apply the migration to the project matching your configuration.
- **RLS error:** check session and project configuration; do not disable RLS.
- **Wrong daily total:** check the configured timezone and entry's local date/time.
- **Recovery email missing:** check SMTP, spam, auth logs and redirect allowlist.
- **Save interrupted:** retry in the same open dialog. If a duplicate-ID message appears, refresh History to see whether the first save succeeded.
- **PowerShell blocks npm.ps1:** use `npm.cmd`.

Before considering deployment verified, test login/recovery, logging each activity, custom fields, per-item totals, editing/deletion, midnight boundaries, reload persistence, a second user's isolation, mobile dialogs and a refreshed hash URL.

## Pages paths for this repository

The repository is `AnkitaDBathia/ankitab.github.io`, a project site. With the custom GitHub Actions workflow, the app is published at `https://ankitadbathia.github.io/ankitab.github.io/`. With Pages configured to deploy the repository root directly from a branch, the app remains under `https://ankitadbathia.github.io/ankitab.github.io/ActivityTracker/index.html`. Both methods include the public configuration after `ActivityTracker/config.js` is committed. Use the exact app directory URL for Supabase authentication redirects, including the trailing slash.

### Targets, undo, and date refresh

Before publishing this update, run `ActivityTracker/supabase/migrations/202610290001_targets.sql` once in Supabase SQL Editor. It adds optional activity daily targets and daily/overall item target periods; existing item goals remain overall goals. Do not rerun the initial migration.

Activity cards display target progress and remaining amounts. Completed activities have an Undo button for their latest completion on the selected date. New-entry save messages also offer Undo. Returning on a new calendar day switches the journal to today and closes stale dialogs. Intentionally selected past dates remain selected during the same day, with a visible date notice.

### Favourites, search, and mood notes

Run `ActivityTracker/supabase/migrations/202610290002_favourites_mood.sql` once before publishing these features. Star mantras to sort them first; History has an optional Search panel searching all dates. Yoga and meditation entry forms offer optional mood and note fields. After one-tap completion, Mood edits that same entry. Voice notes use browser speech recognition when supported, with English/Hindi/Gujarati choices. The browser may send audio to its transcription service; the app stores only the editable resulting text. Typing is always available.

### Optional quantity balances

Before deploying the balance frontend, run `ActivityTracker/supabase/migrations/202611120001_balances.sql` once in Supabase SQL Editor. No new tables are created. In a quantity habit configuration (or Edit on an individual mantra/item), enable **Track available balance**. Existing recorded quantities are included automatically. Quick-add still records performed quantities; **Add other** accepts an amount and **Use** deducts an amount immediately with no reason/date fields. Usage is dated now and never counts towards daily goals or reports. Balance history shows both kinds of entries. Usage cannot be edited, deleted or reversed. Corrections to performed entries cannot leave a negative balance. Balance transactions require sign-in; guest mode is not supported. Historical quantities should use the same measurement unit before enabling a balance.

### Optional small starting steps

Run `ActivityTracker/supabase/migrations/202612020001_small_steps.sql` once after the balances migration, before deploying this frontend. Configure a Build habit's **Small starting step**, or edit an individual item to set its preparation step. **Did my small step** records Started once per local day, with Undo and a snapshot of the original wording. Mark done or normal quantity logging remains separate; starting never completes a daily goal or funds a balance. For measurable practice (one chant, page, or minute), use the existing quantity buttons rather than a preparation entry. History and Insights distinguish starting from completion. No new tables or daily forms are required.

### Optional habit routine cues

Before deploying the When / Where fields, run `ActivityTracker/supabase/migrations/202612070001_habit_plans.sql` once in Supabase SQL Editor (after earlier migrations). Existing habits start with blank cues.

Use Configure activity, or Edit on an individual mantra/item, to set **When?** (a time or routine, such as After dinner) and **Where?**. Both are optional and can be cleared. The dashboard and activity details show a compact line. These are current planning cues, not notifications or changes to schedules, historical targets, or completion counts.

### Custom item quick-add amounts

Run `ActivityTracker/supabase/migrations/202612070002_quick_amounts.sql` once before deploying this frontend. Edit a mantra/item and set **Quick-add amounts**, e.g. `3, 5, 7` for a longer chant. Up to six positive amounts are allowed; duplicates are removed. Leave blank to restore automatic suggestions. Goal cards also retain the full-target and remaining-to-finish shortcuts, and allow logging beyond the goal.

## Atomic Habits course notes - Lessons 1 to 7

Consolidated at the user's request on 2026-12-11. These are summaries of the lessons shared by the user and our application discussions, not full chapter copies. Consult this section when the user asks for future suggestions. Deferred ideas are not implementation requests. Implementation status below describes repository features, not verified live deployment.

### Lesson 1 - How to Choose a Habit that Sticks

Choose a habit that supports the person you want to become. Repeated actions provide evidence for that identity; focus on the person as well as the outcome.

- Discussed: optional identity / My why, reusable across related habits. For example, caring for wellbeing could connect yoga and meditation; nurturing spiritual practice could connect several mantras.
- Status: proposed, not implemented; deferred while we prioritised practical starting steps and routine cues.
- Future consideration: make the reason accessible without repetitive prompts or another daily task. The user often ignores passive prompts.

### Lesson 2 - The Two-Minute Rule for Building Lasting Habits

Reduce a new habit to an easy starting action. Establish showing up before expanding the practice; a small start should make the next action easier.

- Implemented: optional small starting steps for Build habits and individual items, with a one-tap Started record and Undo.
- Preparation stays separate from completed practice and goals. Started does not add chants, pages, minutes, or bank credit. Actual small quantities use normal logging.
- Apply this generally to meditation, journaling, reading, mantras, yoga, and other habits, not only yoga.

### Lesson 3 - How to Fit New Habits in Your Life

Choose a specific time or existing routine and a location for the action: I will do this behaviour at this time in this place. Pick an opportunity that realistically fits daily life.

- Implemented: optional When and Where fields on habits and individual items, shown as a compact line.
- When accepts a routine such as After dinner or a time such as 9 pm; Where can be At my bedside.
- These are planning cues, not scheduled notifications, and require no extra daily recording.

### Lesson 4 - How to Design Your Environment for Success

Make the cue visible in the physical environment so remembering does not depend on opening the tracker.

- Examples discussed: keep yoga clothes and bag ready, leave a meditation seat visible, place the mala/counter by the prayer seat, and leave a journal with a pen where it will be used.
- Suggested first action: try one physical environment change for a frequently forgotten habit.
- Deferred option: a Prepare my space note alongside the habit plan, only if useful in practice. Not implemented; avoid adding a daily checkbox or counter for it.

### Lesson 5 - How to Make Good Habits Automatic

Reduce friction: make the action convenient, remove setup steps and distractions, and fit the habit into the existing routine. Lesson 4 makes the cue noticeable; Lesson 5 makes acting on it easier.

- Existing supporting features: direct logging, custom quick-add amounts, small starting steps, When/Where cues, and in-place updates to the visible page.
- Deferred idea: optional Open practice shortcut per habit or mantra, configured once to open meditation audio, mantra text, a yoga session, or reading material.
- Opening a resource must never automatically mark a habit completed.
- User explicitly asked to keep this for future suggestions, not implement now. Before recommending it again, consider whether they use digital practice material.

### Lesson 6 - Prime Your Environment to Make Future Habits Easy

Added from the user's shared lesson on 2026-12-14. Prepare the space and materials beforehand so the next practice can begin immediately. Building one habit often involves several supporting routines; focus on one habit rather than trying to establish many at once. Preparation can be the obstacle even when the main action is simple.

- Distinction: Lesson 4 makes cues visible; Lesson 5 reduces effort in the moment; Lesson 6 prepares for the next occasion in advance.
- Practical examples for My Journey users: leave the meditation seat ready, return the mala to the prayer seat after chanting, leave a journal and pen ready for the next entry, or prepare yoga clothes before the next scheduled class.
- Week 2 takeaway: combine a small starting action and a realistic When/Where plan with visible cues, reduced friction, and a prepared environment.
- Future consideration only: incorporate preparation into the previously deferred Prepare my space idea if useful, rather than adding another required daily task. Preparation must remain separate from completed practice.
- The supplied lesson describes Atoms Focus Mode with a timer, optional automatic habit logging, and music. This is a reference from the lesson, not a verified current product assessment or a request to copy it. No Focus Mode implementation is authorised; any future proposal should distinguish time elapsed from actual habit completion.

### Lesson 7 - Two Strategies to Combat Fading Motivation

Added from the user's shared lesson on 2026-12-17. Visible results may lag behind repeated effort (the lesson's plateau of latent potential). Fading enthusiasm is a reason to examine how the practice fits, rather than assume laziness or add guilt. If the current approach works, keep it simple.

- Temptation bundling: pair the practice with something enjoyable during the activity, making the process more attractive. For example, walk with a friend or listen to an enjoyable audiobook while preparing meals. Choose a pairing that supports the practice; distracting entertainment may not suit attentive meditation or mantra chanting.
- Commitment devices: make a choice beforehand that makes following through easier than backing out, such as arranging a walk with a friend, booking a suitable class, or using a website blocker during practice. These are optional real-world arrangements, not app-enforced promises or penalties.
- Apply with the user's energy and responsibilities in mind. A commitment should be realistic and chosen voluntarily; exhaustion should not automatically trigger a stronger commitment or a larger target.
- Implemented on 2026-12-17: when a user reports fading motivation, the option-based guide asks whether enjoyment, a practical commitment, or a smaller/easier routine would help, then offer relevant choices based on earlier answers. Do not add these questions to every habit by default. The manual editor also offers optional support ideas saved in existing practice notes; these do not activate external services.
- The supplied lesson describes Atoms offering adjustments after missed check-ins while preserving progress. Treat this as a reference from the lesson, not verified current product behaviour. Missing logs alone do not establish why a habit was missed or whether it was performed.

### Guidance for future suggestions

Keep the app compact and usable on the go, with minimal inputs. Help users start and return to habits rather than adding more retrospective numbers or guilt. Account for the user's busy routine and exhaustion. Apply ideas logically across different habit types. Do not turn every course lesson into a feature; prefer a practical real-world change when that helps more. Add future lessons to this same section when shared. The user authorised relevant improvements to guided setup from each new lesson on 2026-12-17; keep changes selective and practical.

## Guided new-habit creation (local, option-based)

Choose **+ Habit -> Help me practise this habit**, or **Set up myself** for the existing editor. The guide runs entirely in the browser, works in guest mode, and has no AI service, API keys, or per-question charges. Questions offer selectable answers only. Manual editing remains a separate, explicit option for needs that do not fit the guide.

The local question bank (`src/coach-rules.js`) covers meditation, individual mantra practice, reading, journaling, yoga, walking, waking consistently, evening wind-down, phone boundaries, replacing scrolling, and general practice. It uses all prior selections to decide follow-ups: experience, purpose, obstacles, uncertainty, energy/time constraints, anchors, place, amount, schedule, preparation and confidence. For example, fatigue in the evening plus a packed morning leads to break/smaller-practice/fewer-days choices; fatigue plus a morning opening allows choosing that opening. Forgetting explores a routine cue; difficulty starting explores setup, commitment size or uncertainty; distractions explore their source. Waking plans consider evening feasibility rather than recommending less rest. Larger targets combined with fatigue or demanding chants receive a feasibility check.

The guide applies the seven course lessons as practical rules, not a claim to perfectly understand a person. **None of these fit** offers back, general options or manual setup without fabricating an answer. **Suggest a plan now** permits an early proposal after the essential habit/outcome choices and explicitly labels unresolved details. No quantities or times are silently presented as user choices. **Review or change my answers** rewinds to that point and discards all later answers to avoid stale assumptions. Review explains the chosen approach, schedule, starting step and preparation; users may continue questions, change answers, or open the manual editor with the draft. Only **Create habit** saves to existing activity fields. Individual mantra guidance creates a standalone quantity habit; adding items to an existing Mantra activity still uses its item editor.

Choices live only in the open dialog and are discarded when it closes, on refresh or on sign-out. Only approved habit settings and a concise rationale/preparation note are saved. Starting preparation never completes a goal or credits a bank. No notifications, timers, automatic logging or ongoing coaching inside existing habits are included. Database saving still requires the existing Supabase connection outside guest mode.

### Retire the previous AI integration

The frontend no longer calls `habit-coach`, and its OpenAI handler and configuration have been removed from the repository. Historical migration `202612140001_habit_coach.sql` is retained so existing migration histories remain valid; it is not needed to use this local guide.

If you already deployed the former function, delete **habit-coach** from Supabase Edge Functions (or run `npx supabase functions delete habit-coach --project-ref lsksomxjzfnwqbcabuvx`). A GitHub push does not remove deployed Supabase functions. Remove `HABIT_COACH_MODEL` and, if used only for this feature, `OPENAI_API_KEY` from Edge Function secrets; revoke that dedicated API key in its provider dashboard. Do not remove a key shared with another application. Optional `202612140002_retire_ai_coach.sql` removes only the obsolete coach limiter and its counters; no habit data or username-login limits are removed. No new SQL is required for the local guide itself.

Push the frontend normally after verification. No separate function deployment or AI billing setup is needed. Tests exercise branch combinations, answer rewinding, incomplete proposals, explicit review-before-save, retry IDs, and compatibility with existing habit validation.
