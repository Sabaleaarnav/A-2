# A² private beta

This client uses the prototype's type, palette and mark. It does not import demo scripts, photos or local journal data. Only the Supabase sign-in session persists in browser storage. Visit content remains in memory while the app is open.

## Build

Run from this directory using Node 22 or later.

    npm ci
    npm test
    npm run build

The build needs two environment variables, `SUPABASE_URL` (HTTPS origin without trailing slash) and `SUPABASE_PUBLISHABLE_KEY`. Both are public client configuration. Never supply a Google secret, service key, privileged Supabase key or database password. Deploy only `beta/build` on a dedicated HTTPS origin. Use a trailing slash for the app URL and serve index.html at that URL. Prevent framing, disable HTML caching, avoid analytics and redact OAuth callback parameters from logs.

## Sign-in

- Apply the [database and access setup](../supabase/README.md). The guest list starts empty.
- Use a Google Web client in testing mode. Register the callback shown under Supabase Auth → Google, ending in `/auth/v1/callback`. Enter the OAuth client ID and secret directly into the provider settings.
- In Supabase Auth URL Configuration set the site URL and exact allowed return URL to the beta root, including the trailing slash. Do not allow wildcard or shared preview origins.
- The app uses PKCE and requests a Google account selection. If a standalone iPhone web app opens a different browser context and the verifier is unavailable, start again in Safari. Verify actual home-screen behavior before release.

## Acceptance

Check two independent Google sessions and an uninvited account. Log a shared dinner on one phone and tap Refresh on the second. Add and edit separate ratings. Confirm that a solo visit remains visible only on its author's phone. Check cancellation, sign-out, reopening and network failure with synthetic records first. The signed-in app refreshes journal data on return to the foreground outside sensitive forms. Manual refresh is also available. Training changes retry after reconnect while the page stays open. Wait for sync before closing. There is no permanent offline queue.


## Features and privacy

- Us shows the latest shared visit, shortlist, shared photo journal, training dates by consent and monthly and yearly recaps.
- Eats saves visits privately by default. A shared visit supports separate star ratings, dish opinions, review notes and return decisions. The Top tables ranking averages only paired ratings in the joint view. A suggestion is a separate shared record. A private visit's pin does not automatically transfer to a suggestion.
- Discover sends an explicit text search to Photon. Choosing location for a search adds coordinates rounded to two decimal places. Recording a pin uses device geolocation only on request. OpenStreetMap tiles load on the map page. Keep attribution visible. Manual entry remains available without those services.
- Photos are resized to at most 1800 pixels on the longer side, re-encoded as JPEG without the source EXIF data, and downloaded through authenticated requests. Photo deletion is limited to the uploader. Shared memories exclude solo meals. JSON exports omit media.
- Train stores only the signed-in member's routines, active workout, completed sets, preferences and exercise library in a private revision-checked row. A separate profile shares just a display name and, if enabled, training dates. Reload to see training changes made on another device. A stale revision cannot overwrite a newer one. Export a conflicting local copy before reloading.
- Bodyweight sets use zero external load. Checked sets alone count toward volume, muscle totals and personal records. Attendance counts unique local dates and the week begins Monday.

## Verification

The client tests build a separate test-build directory with synthetic data and simulated HTTP responses. The production bundle never imports that test code. Run the policy tests in supabase/tests and the root demo suite separately. Validate actual iPhone GPS, file selection, two-device photo access and returning from the Home Screen on real devices.
