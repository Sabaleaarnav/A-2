# First shared dinner

The beta supports one two-person journal per deployment. The public prototype stays isolated. Never import its fixtures or use its profile switcher as an identity source.

## Provisioning

Use the Supabase migration workflow on a fresh project. If an administrator has already installed the identical SQL through the dashboard, reconcile the migration history before pushing. Verify the target and policy definitions first.

Sign each participant in separately. Check the two verified Auth user IDs privately before provisioning. A trusted administrator inserts both IDs, distinct seats (1 and 2) and their chosen names into a2_members in one transaction. The app cannot enroll a user, change seats or list the other member. Do not reuse seats for another couple. Historical shared visits are visible to both seats. Never commit personal details, project credentials or privileged keys.

## Data contract

- Read the signed-in user's own membership before showing any app data. An empty result means access is pending.
- Insert a2_visits with a client-generated stable UUID, restaurant, visited_on (local date), shared, optional area and cuisine, and an ordered dishes array. A duplicate UUID on retry should trigger a read and comparison. Keep solo meals private. Author and visibility are immutable. The restaurant snapshot belongs only to this visit.
- Each participant inserts a2_reviews with visit_id, stars, note and would_return. Update only the rating fields on subsequent edits. The database derives author_id. Both participants can read reviews of shared visits. Only the review author can edit or remove their own review. Visit deletion is deliberately deferred pending a decision on partner contributions.
- This slice omits invitations, media, dish-level votes, place search, workouts, realtime delivery and live UI integration. No external providers are needed for policy tests.

## Verification

Run from supabase/tests using Node 22 or later.

    npm ci --ignore-scripts
    npm test

Tests use disposable PostgreSQL via PGlite with a minimal Auth stub, simulated roles and broad initial grants. They never contact a hosted project. Test both real sessions and an outsider against the deployed API before using real records.
