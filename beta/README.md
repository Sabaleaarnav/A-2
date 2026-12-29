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

Check two independent Google sessions and an uninvited account. Log a shared dinner on one phone and tap Refresh on the second. Add and edit separate ratings. Confirm that a solo visit remains visible only on its author's phone. Check cancellation, sign-out, reopening and network failure with synthetic records first. The client currently loads the newest API page. It does not implement offline queues, realtime updates, pagination, maps, photos or training.
