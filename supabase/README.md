# First shared dinner

The beta supports one two-person journal per deployment. The public prototype stays isolated. Never import its fixtures or use its profile switcher as an identity source.

## Provisioning

Use the Supabase migration workflow on a fresh project. If an administrator has already installed the identical SQL through the dashboard, reconcile the migration history before pushing. Verify the target and policy definitions first.

For an existing deployment where only the second migration appears in history, verify the first migration's tables, grants and policies including the later membership changes. Reconcile version `20261229165101` as applied before running a CLI push. Do not replay the baseline against existing tables.

1. Keep `a2_private` outside the exposed API schemas. An administrator populates `a2_private.google_guests` with seats 1 and 2 and the two lowercase Google addresses. Never include them in migrations, issues or client code.
2. In Supabase Auth, enable the Before User Created Postgres hook `public.a2_before_signup`. Enable Google only, turn off email/password and anonymous sign-in, and keep manual identity linking disabled. New users must be allowed to sign up through the hook.
3. After Google sign-in the browser can insert only a display name into `a2_members`. The database selects the user ID and seat from the authenticated session and verified Google identity. No profile switcher or user lookup is available. Data access is checked independently of the signup hook on every journal query.
4. Removing an address denies future journal queries. Clear existing signed-in sessions and local displays separately. Never reassign a seat to a different person. Both members can read historical shared visits.

## Data contract

- Read the signed-in user's own membership before showing any app data. If absent, attempt a first-login claim. Show no data on failure.
- Insert a2_visits with a client-generated stable UUID, restaurant, visited_on (local date), shared, optional area and cuisine, and an ordered dishes array. A duplicate UUID on retry should trigger a read and comparison. Keep solo meals private. Author and visibility are immutable. The restaurant snapshot belongs only to this visit.
- Each participant inserts a2_reviews with visit_id, stars, note and would_return. Update only the rating fields on subsequent edits. The database derives author_id. Both participants can read reviews of shared visits. Only the review author can edit or remove their own review. Visit deletion is deliberately deferred pending a decision on partner contributions.
- A visit can include latitude and longitude as a pair. Reviews store one vote per dish in order. The private a2-memories bucket uses paths of the form visit UUID / contributor UUID / image UUID.jpg. Visibility follows the visit. Only the uploader may delete an object.
- Training policy checks require an exact auth.uid() match and current membership. An invoker trigger copies only opted-in training dates to the shared profile. The start of a new user's first session creates their profile if needed. Suggestions contain no visit reference.
- No external providers are needed for policy tests.

## Verification

Run from supabase/tests using Node 22 or later.

    npm ci --ignore-scripts
    npm test

Tests use disposable PostgreSQL via PGlite with a minimal Auth stub, simulated roles and broad initial grants. They never contact a hosted project. Test both real sessions and an outsider against the deployed API before using real records.
