# Bioinformatics Research registration

## What differed from the working event

The previous `/events/basics-of-research-2026/register` route uses `src/pages/EventRegistration.tsx` and `src/data/eventRegistration.ts`. Its handler builds a `FormData` payload and calls Google's `formResponse` endpoint directly:

```js
await fetch(formAction, { method: 'POST', body: payload, mode: 'no-cors' })
```

It needs no application API, Vite proxy, Netlify Function, Apps Script or storage service. Its current success flag is set whenever fetch resolves, even though the response is opaque and cannot prove that Google saved it. That previous event source is unchanged.

Before this fix, Bioinformatics instead called `/api/event-registration`, which depended on a serverless function, packaged event data and Netlify Blobs. Vite implemented a local version with filesystem records, so localhost could work even when the deployed cloud path failed.

On the supplied production site, a labeled test request to `https://jkkniurs.org/api/event-registration` returned **HTTP 502** with the generic message `Registration could not be confirmed. Your details are kept here; please contact the organizers if this continues.` A read-only GET returned 405, so the route exists: this was not simply a missing SPA rewrite. The generic exception handler conceals the underlying exception. The precise cloud exception cannot be established without the deployed function logs; attributing it specifically to storage or packaging would be speculation.

A direct live test to the new Google endpoint returned HTTP 200 and its rendered `vHW8K` confirmation element containing **Thank you for your registration.** This confirms the supplied endpoint and four field mappings are accepted. The failing application API was a dependency that the old event did not have.

| Area | Basics of Research | Bioinformatics after fix |
| --- | --- | --- |
| Payload | `FormData` | `FormData` |
| Request | Browser `fetch`, POST, `mode: 'no-cors'` | Same |
| Destination | Previous Google form's `/formResponse` | New Google form's `/formResponse` |
| Field names | Previous event's `entry.*` names | Four new `entry.*` names below |
| Application API / proxy | None | None |
| Apps Script / secrets | None | None |
| Netlify storage / function | None | None |
| Completion status | Existing handler assumes success after fetch resolves | “Registration sent”, explicitly unverified |

The neutral Bioinformatics status was selected by the user to preserve the exact direct submission method without falsely claiming saved registration. This is the necessary difference from the old success assumption, not a new submission architecture.

## Current implementation

`src/utils/googleRegistration.ts` implements the same FormData/no-cors request. `AnimatedRegistration.tsx` calls it using the centralized event configuration. The existing professional three-step interface, colors, layout, controls and transitions are preserved. Only the completion wording/icon is neutral, because an opaque response cannot verify a saved registration.

- Endpoint: `https://docs.google.com/forms/d/e/1FAIpQLSfHKyqn_6glDe7JwQc6VC2UA-R1rx9fckUj_0IiuOXZfTsRxA/formResponse`
- Email: `entry.1968506730`
- Full Name: `entry.1881417202`
- Department: `entry.436682164`
- Academic session: `entry.1120545027`

No explicit Content-Type header is added: the browser generates the multipart boundary for FormData, matching the previous event. No new Google tab or iframe is opened. There is no application API request. The client disables Submit and uses a synchronous in-flight guard to avoid double clicks. Network failures retain the entered information and allow a deliberate retry.

A resolved opaque request shows **Registration sent** and explains that receipt is unverified. It never shows Registration Successful, Already registered or an assertion that Google recorded the response. An HTTP error that is actually readable is treated as failure. The endpoint's confirmation or validation body is inaccessible to normal page JavaScript under `no-cors`.

## Removed dependencies

- Bioinformatics `/api/event-registration` handler and both Netlify function routing blocks.
- Vite local/preview submission middleware.
- `@netlify/blobs` dependency and its transitive dependencies.
- Registration ledger adapter, ledger import script and backend/storage tests.
- Unused Google confirmation-message configuration and backend-only package engine constraint.

Apps Script source and custom secret environment variables were already removed and remain unnecessary. The previous event's `VITE_RESEARCH_EVENT_*` settings are retained because Basics of Research uses them. Existing private `.registration-cache/` records remain ignored and untouched; this direct method does not consult them. The website no longer enforces email uniqueness across browsers. Such enforcement requires Google-side restrictions or an authorized shared response store, which would depart from the requested exact old mechanism.

## Deployment

Run `npm ci` and `npm run build`, then deploy the generated site through the existing Netlify process. No function deployment, Apps Script URL, shared secret, database or new environment variable is needed. Plain `npm run dev` works on localhost; `npm run preview` serves the same built frontend behavior. The production fix becomes active only after the updated frontend is deployed.

The user's browser must be able to reach Google, the form must accept responses, and external CSP/privacy/network rules must allow the Google request. A failed or opaque request is not proof of registration. Changes to a private linked Sheet are not independently visible to the frontend.

## Verification completed

- Read and compared previous and new handlers, mappings, success logic, API/proxy paths and both Netlify configurations.
- Direct real Google Form submission test: `website-registration-check-20261130-01@example.com`, named `Website registration integration test (30 Nov 2026)`, CSE, session 2025-26. Google returned its actual confirmation. This creates one labeled test response that the organizer may remove later.
- Production API diagnostic test: `website-production-check-20261130-01@example.com`, named `Website production registration test (30 Nov 2026)`. The old production API returned HTTP 502; whether it saved anything before failing is unknown. Check the response list before retrying that email.
- Google Form collection was verified by its real response confirmation, not by HTTP 200 alone. The private Responses tab and linked Google Sheet require organizer access and were not independently inspected.

Automated checks:

```sh
npm run build
npm run lint
npm run test:registration
npm run test:events
npm run check:events
```

`test:registration` checks the exact endpoint/mappings, FormData body, no-cors mode, absence of a manually supplied Content-Type, opaque/unverified handling and network/readable-HTTP errors. It creates no real Google responses.

Browser suite (Node 22+, Chrome):

```sh
google-chrome --headless --no-sandbox --disable-gpu --remote-debugging-port=9222 --user-data-dir=/tmp/jkkniu-confirmation-browser about:blank
EVENT_TEST_BASE_URL=http://127.0.0.1:5173 npm run test:events:browser
```

Use the actual dev or preview port. The suite stubs fetch inside its test browser and verifies three-step validation, direct Google payloads, duplicate-click guard, failure/value retention/retry, unverified completion without fake success, Done/Escape/focus, desktop/mobile layouts, homepage details link, poster zoom and live event lifecycle. It does not submit real registrations.

## Event lifecycle

Dates, event details and posters in `src/data/scheduledEvents.json` are unchanged. Timestamps use explicit `+06:00` offsets and Asia/Dhaka display. Homepage and Upcoming Events visibility continue until the configured end. Past Events receives the event after end, and registration becomes unavailable at its deadline. The shared clock updates open tabs automatically.
