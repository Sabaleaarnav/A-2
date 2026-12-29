import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import {
  dinner,
  localDate,
  membership,
  saveDinner,
  saveRating,
} from "./journal.mjs";
function mock(...responses) {
  const requests = [];
  const db = createClient("https://example.test", "fake", {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: async (url, opts) => {
        requests.push({
          url: new URL(url),
          method: opts.method,
          body: opts.body && JSON.parse(opts.body),
        });
        const [status, body] = responses.shift() || [500, {}];
        return Response.json(body, { status });
      },
    },
  });
  return { db, requests };
}
const fields = new Map([
  ["restaurant", "  Corner Café "],
  ["date", "2026-12-29"],
  ["dishes", "Pasta, lemon\n\n Toast "],
]);
test("Date follows the phone. Guests must choose to share.", () => {
  assert.equal(localDate(new Date(2026, 11, 29, 23, 59)), "2026-12-29");
  const row = dinner(fields, "stable");
  assert.equal(row.shared, false);
  assert.deepEqual(row.dishes, ["Pasta, lemon", "Toast"]);
  assert.equal(row.restaurant, "Corner Café");
  assert.equal(
    dinner(new Map([...fields, ["visibility", "both"]]), "shared").shared,
    true,
  );
  assert.throws(() =>
    dinner(new Map([...fields, ["restaurant", "   "]]), "invalid"),
  );
});
test("First sign-in cannot supply a seat, email or user id", async () => {
  const { db, requests } = mock([200, []], [201, { seat: 1 }]);
  const r = await membership(db, {
    user_metadata: { given_name: " Pat ", seat: 2 },
  });
  assert.equal(r.data.seat, 1);
  assert.deepEqual(requests[1].body, { display_name: "Pat" });
});
test("Existing members resume without a second claim", async () => {
  const { db, requests } = mock([200, [{ seat: 2 }]]);
  assert.equal((await membership(db, {})).data.seat, 2);
  assert.equal(requests.length, 1);
});
test("A refused claim stays denied", async () => {
  const { db, requests } = mock([200, []], [403, { code: "42501" }]);
  assert.equal((await membership(db, {})).error.code, "42501");
  assert.equal(requests.length, 2);
});
test("Only identical visit retries count as saved", async () => {
  const row = dinner(fields, "stable");
  const duplicate = [409, { code: "23505" }];
  const { db } = mock(duplicate, [200, row], duplicate, [
    200,
    { ...row, shared: true },
  ]);
  await saveDinner(db, row);
  await assert.rejects(saveDinner(db, row), { code: "23505" });
});
test("Review edits target just this account and dinner", async () => {
  const { db, requests } = mock([201, { stars: 4 }], [200, { stars: 5 }]);
  const form = new Map([
    ["stars", "4"],
    ["note", " Good "],
    ["again", "no"],
  ]);
  await saveRating(db, "meal", "me", false, form);
  assert.deepEqual(requests[0].body, {
    visit_id: "meal",
    stars: 4,
    note: "Good",
    would_return: false,
  });
  form.set("stars", "5");
  await saveRating(db, "meal", "me", true, form);
  assert.equal(requests[1].method, "PATCH");
  assert.equal(requests[1].url.searchParams.get("author_id"), "eq.me");
  assert.equal(requests[1].url.searchParams.get("visit_id"), "eq.meal");
  assert.equal(requests[1].body.stars, 5);
});
