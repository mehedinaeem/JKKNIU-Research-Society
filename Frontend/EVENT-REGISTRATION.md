# Event registration

## Existing mechanism and the Bioinformatics fix

The previous `/events/basics-of-research-2026/register` implementation is in `src/pages/EventRegistration.tsx`. It submits a `FormData` payload directly to Google's `formResponse` URL with `fetch(..., { mode: 'no-cors' })`. Its configuration and date formatters are in `src/data/eventRegistration.ts`. This existing event and its environment variables are unchanged.

Bioinformatics now reuses the same **direct Google form submission mechanism**, with the existing field mapping, rather than an application API or Apps Script. Its three-step animated interface uses a professional two-column booking layout: a dark event summary with a subtle DNA accent and a focused white form panel. On mobile, a compact event summary stacks above the form. Poster, event cards, modal focus/Escape support and submission behavior remain intact.

The final step submits to a small same-origin handler at `/api/event-registration`. The handler performs the same direct `formResponse` POST as the previous event, using the four entry mappings from the central event registry. Unlike a browser `no-cors` fetch, a server can inspect Google's actual confirmation response. No Apps Script deployment, shared secret or browser navigation is required. A small Netlify Blobs ledger stores only hashed event/email keys, status and timestamps; full responses remain in Google Forms.

The handler requires an HTTP success from the expected Google form URL and the rendered confirmation element containing the exact text in `registrationConfirmationMessage` (`Thank you for your registration.`, confirmed by the supplied screenshot). It rejects form/validation pages, sign-in redirects, messages hidden in script metadata, arbitrary HTTP 200s, network errors and missing confirmation markup. Only that verified response returns `{ok:true, confirmed:true}`. The frontend then shows **Registration Successful!** with an animated checkmark and Done, which closes the modal. It never opens a Google tab.

Client and server validate the four fields and exact listed department/session values. A synchronous client guard and disabled button prevent duplicate clicks. The server checks the deadline, request origin, payload size, a bounded per-instance rate limit and a persistent email reservation. Errors preserve the entered details. A connection can fail after Google saved a response, so there is no automatic retry; contact the organizers if a previous attempt may already have registered. Duplicate emails are now reserved atomically before Google is called. The email is trimmed and lowercased, and an event-specific SHA-256 key identifies the reservation. Confirmed records return `409 ALREADY_REGISTERED`, displaying **Already registered** without another Google POST. Simultaneous requests, new browser sessions, and redeployments use the same persistent Netlify record. A pending or uncertain save is held for organizer review rather than automatically retried; only an explicit rejection releases the reservation.

**Confirmation markup limitation:** Google does not offer a stable public response-submission JSON API for this direct form method. The handler checks the known rendered confirmation element (`vHW8K`, with a legacy class fallback). If Google changes its markup or the organizer changes the confirmation message, it fails closed instead of falsely showing success. Update the parser/configuration after checking the actual response; an HTTP 200 alone is insufficient.

## Localhost and production

`vite.config.ts` registers the same handler for `npm run dev` and `npm run preview`, so localhost does not require a separate backend process. Local duplicate records are stored in git-ignored `.registration-cache/`, separate from production. Netlify executes it as `netlify/functions/event-registration.mjs`. Both root and frontend Netlify configurations include the function directory, event JSON and `/api` redirect before the SPA wildcard. Deploy both frontend assets and the function through the existing Netlify process. A host that serves only static files without this function cannot execute the confirmation check. Production uses `@netlify/blobs` with strong consistency and atomic `onlyIfNew` reservations, automatically authenticated in the Netlify function. Missing storage configuration fails closed before any Google POST. Node 22.12+ is required by the storage client; `.nvmrc`, package engines and both hosting configurations use Node 22.23.1. Do not delete the store or local cache if registrations must stay protected. Preview deployments share the site's store, so do not submit test identities that real registrants will later use.

## Recognize registrations made before this fix

The ledger cannot read private historical Google Forms responses. Export an organizer-verified list of the **existing registered email column**, one email per line with no header, to a private text file outside the repository. Then import it:

```sh
# Local development ledger:
node scripts/import-registration-emails.mjs bioinformatics-research-2026 /private/path/emails.txt --local

# Production ledger: set NETLIFY_SITE_ID and NETLIFY_AUTH_TOKEN in your
# terminal environment first (administrator-only, never VITE_ variables).
node scripts/import-registration-emails.mjs bioinformatics-research-2026 /private/path/emails.txt
```

The import records confirmed hashes only, prints a count, and creates no Google response. It also lets an organizer reconcile an uncertain reservation after checking the original form. Never mark an uncertain record confirmed without that check. Remove a reservation only after verifying that Google did not save it; otherwise a retry may duplicate an existing response. Historical registrations and registrations submitted directly to Google's public form remain outside this website ledger unless imported. Netlify's store is persistent across deploys and uses conditional writes: https://docs.netlify.com/build/data-and-storage/netlify-blobs/ .

No `EVENT_REGISTRATION_SCRIPT_URL`, `EVENT_REGISTRATION_SECRET`, API_SECRET or Apps Script setup is used. Previously configured values may be removed. The old `VITE_RESEARCH_EVENT_*` settings belong to Basics of Research and remain untouched. The source for that previous event is unchanged.


## Event lifecycle

The existing central configuration remains `src/data/scheduledEvents.json`. Dates, deadline and end time have not been changed. Asia/Dhaka timestamps retain explicit `+06:00` offsets. The configured provisional end/deadline flag remains intact.

- Before start: Upcoming, countdown, registration available until its deadline.
- At start: Event in Progress. Still visible on the homepage and Upcoming Events until end.
- At the registration deadline: Disable registration and close any open registration dialog.
- At end: Remove from homepage/Upcoming Events and show in Past Events.

The shared clock updates open pages every second and after returning to a tab. Details and the full official poster remain available afterwards. Future photos/reports can be added through `gallery` and `reportUrl`.

Add future event records to the central registry with unique IDs/slugs, timestamps, official form URL, exact four-field mapping/choices and poster paths. The handler derives and validates the Google submission action. Existing shared cards and formatters handle display without duplicating event data. The poster retains its full artwork and desktop/mobile WebP variants.

## Automated verification

```sh
npm run build
npm run lint
npm run test:registration
npm run test:events
npm run check:events
```

Registration tests mock Google's responses and check the four field mappings, rendered confirmation recognition, rejection of metadata/validation/sign-in/error pages, validation/origin/rate/deadline controls, same-email case variants, concurrent submissions and persistent local records. Lifecycle tests cover before/start/deadline/end. Archive checks validate historic records and assets.

Browser suite (Node 22+, Chrome):

```sh
google-chrome --headless --no-sandbox --disable-gpu --remote-debugging-port=9222 --user-data-dir=/tmp/jkkniu-confirmation-browser about:blank
EVENT_TEST_BASE_URL=http://127.0.0.1:5173 npm run test:events:browser
```

Use the actual dev or preview port. The browser suite intercepts the local API, creates no real registrations, and checks failure, unconfirmed responses, preserved data, retry, duplicate clicks, verified in-modal success, Already registered, Done/focus/Escape, mobile layout, poster zoom and live lifecycle transitions. Review screenshots are written under `/tmp`.

## Verify real Google Forms and linked Sheet storage

1. Before the configured deadline, open the event on localhost or the deployed website and enter organizer-controlled test details. Use valid listed department/session options.
2. Click Submit once. Confirm that Registration Successful appears inside the website modal without a new tab. Errors must never show success.
3. In the original Google Form's Responses tab, find the exact test email and other three answers.
4. Open the linked response Sheet and confirm the corresponding row. If a Sheet has not been linked, use Responses → Link to Sheets in the form editor. No script should append a second copy manually.
5. Repeat from the other environment with a different test email to distinguish localhost and production checks. Do not repeatedly submit the same test data unnecessarily.

No real response was submitted during automated verification. Network access to Google, its acceptance settings and linked-Sheet configuration remain external to this frontend.

## Files for in-place confirmation

- `src/components/events/AnimatedRegistration.tsx`: same-site submission, verified-success animation and Done.
- `netlify/functions/event-registration.mjs`: direct Google POST and actual confirmation check.
- `src/data/scheduledEvents.json`, `src/data/scheduledEvents.ts`: exact Google confirmation message.
- `vite.config.ts`, both Netlify configurations: same handler for localhost, preview and production.
- `src/components/events/scheduled-events.css`: professional success screen.
- `scripts/test-google-form.mjs`, `scripts/test-events-browser.mjs`: server and interface tests.
- `EVENT-REGISTRATION.md`: current behavior and verification instructions.

The earlier Apps Script integration remains removed. No real response was added in automated tests; verify Google Forms and linked Sheet persistence with one organizer-controlled registration after deployment.

Duplicate-protection files: `server/registration-records.mjs`, `netlify/functions/event-registration.mjs`, `AnimatedRegistration.tsx`, `scheduled-events.css`, `vite.config.ts`, `package.json`/lockfile, both Netlify configurations, `.nvmrc`, `.gitignore`, registration/browser tests and `scripts/import-registration-emails.mjs`.
