import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

// Disposable PostgreSQL with only the pieces of Supabase Auth used by these policies.
const sql = await readFile(
  new URL(
    "../migrations/20261229165101_first_shared_dinner.sql",
    import.meta.url,
  ),
  "utf8",
);
const uid = (n) => "aaaaaaaa-2222-4333-8444-" + String(n).padStart(12, "0");
const [a, b, outsider, shared, solo] = [1, 2, 3, 4, 5].map(uid);

test("Private dinner journal", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const run = (statement) => db.query(statement);
  const rows = async (statement) => (await run(statement)).rows;
  const count = async (table) =>
    (await rows("select count(*)::int as n from public.a2_" + table))[0].n;
  const denied = (statement, code = "42501") =>
    assert.rejects(run(statement), { code });
  const login = async (user) => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      user ?? "",
    ]);
    await db.exec(user ? "set role authenticated" : "set role anon");
  };
  await db.exec(`
   create role anon;
   create role authenticated;
   create schema auth;
   create table auth.users(id uuid primary key);
   create function auth.uid() returns uuid language sql stable as
     $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   grant usage on schema auth to authenticated,anon;
   alter default privileges in schema public grant all on tables to anon, authenticated;
   insert into auth.users values ('${a}'),('${b}'),('${outsider}');
 `);
  await db.exec(sql);
  await db.exec(
    `insert into public.a2_members values ('${a}',1,'One'),('${b}',2,'Two')`,
  );
  await t.test("no third seat or repeated account", async () => {
    await denied(
      `insert into a2_members values ('${outsider}',3,'Three')`,
      "23514",
    );
    await denied(
      `insert into a2_members values ('${a}',2,'Duplicate')`,
      "23505",
    );
  });
  await t.test("signed-out clients have no table privileges", async () => {
    await login(null);
    for (const table of ["members", "visits", "reviews"])
      await denied("select * from public.a2_" + table);
    await denied(
      "insert into a2_visits(restaurant,visited_on) values ('A',current_date)",
    );
  });
  await t.test(
    "member creates shared and private dinners, defaulting to private",
    async () => {
      await login(a);
      assert.equal(await count("members"), 1);
      await run(`insert into a2_visits(id,restaurant,visited_on,shared,dishes)
     values ('${shared}','Bistro',current_date,true,array['Pasta'])`);
      await run(
        `insert into a2_visits(id,restaurant,visited_on) values ('${solo}','Cafe',current_date)`,
      );
      await run(
        `insert into a2_reviews(visit_id,stars) values ('${shared}',5),('${solo}',3)`,
      );
      assert.equal(await count("reviews"), 2);
      await denied(`update a2_visits set shared=true where id='${solo}'`);
      await denied(`update a2_reviews set author_id='${b}'`);
      await denied(
        `insert into a2_reviews(visit_id,stars) values ('${shared}',5)`,
        "23505",
      );
    },
  );
  await t.test(
    "partner can review shared dinner but cannot see solo, spoof or edit author",
    async () => {
      await login(b);
      assert.deepEqual(await rows("select restaurant, dishes from a2_visits"), [
        { restaurant: "Bistro", dishes: ["Pasta"] },
      ]);
      assert.equal(await count("reviews"), 1);
      await denied(
        `insert into a2_reviews(visit_id,stars) values ('${solo}',4)`,
      );
      await denied(
        `insert into a2_reviews(visit_id,stars,author_id) values ('${shared}',4,'${a}')`,
      );
      await denied(
        `insert into a2_reviews(visit_id,stars) values ('${shared}',6)`,
        "23514",
      );
      assert.equal(
        (await run("update a2_visits set restaurant='Changed'")).affectedRows,
        0,
      );
      assert.equal((await run("delete from a2_reviews")).affectedRows, 0);
      await run(
        `insert into a2_reviews(visit_id,stars) values ('${shared}',2)`,
      );
      assert.equal(
        (await run("update a2_reviews set stars=4")).affectedRows,
        1,
      );
      assert.deepEqual(
        await rows("select stars from a2_reviews order by stars"),
        [{ stars: 4 }, { stars: 5 }],
      );
    },
  );
  await t.test(
    "unpaired account cannot discover either person or enroll itself",
    async () => {
      await login(outsider);
      for (const table of ["members", "visits", "reviews"])
        assert.equal(await count(table), 0);
      await denied(`insert into a2_members values ('${outsider}',1,'Three')`);
      await denied(
        "insert into a2_visits(restaurant,visited_on) values ('A',current_date)",
      );
      await denied(
        `insert into a2_reviews(visit_id,stars) values ('${shared}',4)`,
      );
      assert.equal((await run("delete from a2_reviews")).affectedRows, 0);
    },
  );
  await t.test(
    "original member sees both ratings and retains the private entry",
    async () => {
      await login(a);
      assert.equal(await count("reviews"), 3);
      assert.equal(await count("visits"), 2);
      assert.equal(
        (await run(`update a2_visits set area='Downtown' where id='${shared}'`))
          .affectedRows,
        1,
      );
    },
  );
});
