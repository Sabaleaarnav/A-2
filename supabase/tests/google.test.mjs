import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("Google beta access with all migrations", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
 create role authenticated; create role anon; create role supabase_auth_admin;
 create schema storage;
 create table storage.objects(name text primary key,bucket_id text);
 create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 alter table storage.objects enable row level security;
 grant usage on schema storage to authenticated;
 grant select,insert,delete on storage.objects to authenticated;
 create schema auth;
 create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz default now(), deleted_at timestamptz,banned_until timestamptz,is_anonymous boolean default false);
 create table auth.identities(user_id uuid,provider text,identity_data jsonb);
 create function auth.uid() returns uuid language sql stable as $$select current_setting('request.jwt.claim.sub',true)::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select current_setting('request.jwt.claims',true)::jsonb$$;
 grant usage on schema auth to authenticated;
 `);
  const migrations = new URL("../migrations/", import.meta.url);
  for (const file of (await readdir(migrations))
    .filter((s) => s.endsWith(".sql"))
    .sort()) {
    await db.exec(await readFile(new URL(file, migrations), "utf8"));
  }
  const id = (i) => "00000000-0000-4000-8000-00000000000" + i;
  const address = (i) => "person" + i + "@example.test";
  const exec = (sql) => db.exec(sql);
  const read = async (statement) => (await db.query(statement)).rows;
  const count = async (table) => (await read("select * from " + table)).length;
  const denied = async (sql) => assert.rejects(exec(sql), { code: "42501" });
  const login = async (i, method = "oauth") => {
    await exec("reset role");
    await db.query(
      "select set_config('request.jwt.claim.sub',$1,false), set_config('request.jwt.claims',$2,false)",
      [
        id(i),
        JSON.stringify({
          amr: [{ method }],
          user_metadata: { email: address(1) },
        }),
      ],
    );
    await exec("set role authenticated");
  };
  for (let i = 1; i <= 3; i++) {
    await db.query("insert into auth.users(id,email) values($1,$2)", [
      id(i),
      address(i),
    ]);
    await db.query("insert into auth.identities values($1,'google',$2)", [
      id(i),
      JSON.stringify({ email: address(i), email_verified: true }),
    ]);
  }
  const claim = "insert into a2_members(display_name) values('Member')";
  await t.test(
    "No implicit first-user access, no address enumeration",
    async () => {
      await login(1);
      await denied(claim);
      await denied("select * from a2_private.google_guests");
      await denied("select public.a2_before_signup('{}')");
    },
  );
  await exec(
    "reset role; insert into a2_private.google_guests values(1,'person1@example.test'),(2,'person2@example.test');set role supabase_auth_admin",
  );
  await t.test(
    "Signup hook denies non-Google and uninvited signups",
    async () => {
      for (const [i, provider, ok] of [
        [1, "google", true],
        [2, "google", true],
        [1, "email", false],
        [3, "google", false],
      ]) {
        const result = await db.query(
          "select public.a2_before_signup($1) as reply",
          [
            JSON.stringify({
              user: { email: address(i), app_metadata: { provider } },
            }),
          ],
        );
        assert.equal(!result.rows[0].reply.error, ok);
      }
    },
  );
  await t.test(
    "Unverified identities, different email and password sessions are rejected",
    async () => {
      for (const identity of [
        { email: address(1), email_verified: false },
        { email: address(3), email_verified: true },
      ]) {
        await exec("reset role");
        await db.query(
          "update auth.identities set identity_data=$1 where user_id=$2",
          [JSON.stringify(identity), id(1)],
        );
        await login(1);
        await denied(claim);
      }
      await exec("reset role");
      await db.query(
        "update auth.identities set identity_data=$1 where user_id=$2",
        [JSON.stringify({ email: address(1), email_verified: true }), id(1)],
      );
      await login(1, "password");
      await denied(claim);
    },
  );
  await t.test(
    "Two approved identities claim independent seats and review a shared dinner",
    async () => {
      await login(1);
      await denied(
        "insert into a2_members(display_name,seat) values ('Member',2)",
      );
      await exec(claim);
      assert.equal((await read("select seat from a2_members"))[0].seat, 1);
      await exec(
        "insert into a2_visits(restaurant,visited_on,shared) values('Solo',current_date,false),('Shared',current_date,true)",
      );
      await exec(
        "insert into a2_reviews(visit_id,stars) select id,4 from a2_visits where shared",
      );
      await login(2);
      await exec(claim);
      assert.equal((await read("select seat from a2_members"))[0].seat, 2);
      assert.equal(await count("a2_visits"), 1);
      await exec(
        "insert into a2_reviews(visit_id,stars) select id,5 from a2_visits",
      );
      assert.equal(await count("a2_reviews"), 2);
      await login(3);
      await denied(claim);
      assert.equal(await count("a2_reviews"), 0);
    },
  );
  await t.test(
    "A member can share days while keeping sets, drafts and routines private",
    async () => {
      for (const i of [1, 2]) {
        await login(i);
        await exec("insert into a2_profiles(nickname) values('Member')");
      }
      await login(1);
      await exec("insert into a2_training(journal) values ('{}')");
      await exec(
        "update a2_training set journal='{\"sets\":42}',shared_dates=array[current_date]",
      );
      await login(2);
      assert.equal(await count("a2_training"), 0);
      assert.equal(
        await count("a2_profiles where shared_dates is not null"),
        1,
      );
      await exec("update a2_training set journal='{}'");
      await login(1);
      assert.equal(
        (await read("select journal from a2_training"))[0].journal.sets,
        42,
      );
      await exec("update a2_training set shared_dates=null");
      await login(2);
      assert.equal(
        await count("a2_profiles where shared_dates is not null"),
        0,
      );
    },
  );
  await t.test(
    "Photos and storage follow the visit, including partner uploads",
    async () => {
      await login(1);
      const [solo, shared] = (
        await read("select id from a2_visits order by shared")
      ).map((r) => r.id);
      const upload = (visit, i) =>
        "insert into storage.objects values ('" +
        visit +
        "/" +
        id(i) +
        "/" +
        id(i) +
        ".jpg','a2-memories')";
      await exec(upload(solo, 1));
      await exec(upload(shared, 1));
      await exec(
        "insert into a2_photos(id,visit_id) select gen_random_uuid(),id from a2_visits",
      );
      await login(2);
      assert.equal(await count("a2_photos"), 1);
      assert.equal(await count("storage.objects"), 1);
      await denied(upload(solo, 2));
      await denied(upload(shared, 3));
      await denied(
        "insert into a2_photos(id,visit_id) values(gen_random_uuid(),'" +
          solo +
          "')",
      );
      await exec(upload(shared, 2));
      await exec("delete from storage.objects");
      await exec("delete from a2_photos");
      await login(1);
      assert.equal(await count("storage.objects"), 2);
      assert.equal(await count("a2_photos"), 2);
    },
  );
  await t.test(
    "Shared picks, pins and dish votes are scoped to their authors",
    async () => {
      await login(1);
      await exec("insert into a2_suggestions(restaurant) values ('Cafe')");
      await exec("update a2_visits set latitude=40,longitude=-86 where shared");
      await exec("update a2_reviews set votes=array[1,-1]::smallint[]");
      await login(2);
      await exec("delete from a2_suggestions; update a2_visits set latitude=0");
      assert.equal(await count("a2_suggestions"), 1);
      assert.equal(await count("a2_visits where latitude=40"), 1);
      assert.equal(await count("a2_reviews where votes[1]=1"), 1);
      await login(3);
      for (const tbl of [
        "a2_suggestions",
        "a2_photos",
        "a2_profiles",
        "a2_training",
        "storage.objects",
      ])
        assert.equal(await count(tbl), 0);
      await denied("insert into a2_training(journal) values ('{}')");
    },
  );
  await t.test(
    "Password sessions and revoked addresses immediately lose all journal access",
    async () => {
      await login(1, "password");
      assert.equal(await count("a2_visits"), 0);
      await exec(
        "reset role; delete from a2_private.google_guests where seat=1",
      );
      await login(1);
      for (const table of ["a2_members", "a2_reviews", "a2_visits"])
        assert.equal(await count(table), 0);
      await denied(
        "insert into a2_visits(restaurant,visited_on) values ('Test',current_date)",
      );
    },
  );
});
