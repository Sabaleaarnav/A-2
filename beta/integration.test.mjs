import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
const origin = "https://aaaaaaaaaaaaaaaaaaaa.supabase.co";
execFileSync(process.execPath, ["build.mjs"], {
  env: {
    ...process.env,
    A2_TEST: "1",
    SUPABASE_URL: origin,
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_mock",
  },
});
const js = await readFile("test-build/app.js", "utf8"),
  html = await readFile("test-build/index.html", "utf8");
function fixtures() {
  return {
    a2_members: [{ seat: 1 }],
    a2_training: [],
    a2_suggestions: [],
    a2_profiles: [
      { seat: 1, user_id: "one", nickname: "Rose", shared_dates: null },
      { seat: 2, user_id: "two", nickname: "Alex", shared_dates: null },
    ],
    a2_visits: [
      {
        id: "shared",
        author_id: "two",
        restaurant: "Coffee & cake",
        visited_on: "2026-03-02",
        latitude: 40,
        longitude: -86,
        dishes: ["<img src=x>"],
        shared: true,
        a2_reviews: [
          {
            stars: 4,
            author_id: "two",
            note: "Great!",
            votes: [1],
            would_return: true,
          },
        ],
        a2_photos: [],
      },
    ],
  };
}
async function setup(t, store = fixtures()) {
  const dom = new JSDOM(html, {
    url: "https://journal.example.test/",
    runScripts: "outside-only",
  });
  const w = dom.window,
    doc = w.document,
    errors = [];
  t.after(() => {
    dom.window.close();
    assert.deepEqual(errors, []);
  });
  w.addEventListener("error", (event) => errors.push(event.error?.message));
  Object.assign(w, {
    TextEncoder,
    TextDecoder,
    Request,
    Response,
    Headers,
    structuredClone,
    scrollTo: () => {},
    matchMedia: () => ({ matches: true }),
  });
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  w.URL.createObjectURL = () => "blob:mock";
  w.URL.revokeObjectURL = () => {};
  w.Image = class {
    naturalWidth = 500;
    naturalHeight = 400;
    async decode() {}
  };
  w.HTMLCanvasElement.prototype.getContext = () => ({
    fillRect() {},
    drawImage() {},
  });
  w.HTMLCanvasElement.prototype.toBlob = (cb) =>
    cb(new w.Blob(["photo"], { type: "image/jpeg" }));
  w.localStorage.setItem(
    "sb-aaaaaaaaaaaaaaaaaaaa-auth-token",
    JSON.stringify({
      access_token: "test",
      refresh_token: "test",
      expires_at: Date.now() / 1000 + 10000,
      user: { id: "one" },
    }),
  );
  const received = [];
  w.fetch = async (raw, options = {}) => {
    const u = new URL(raw);
    const method = options.method || "GET",
      table = u.pathname.split("/").at(-1);
    received.push([method, u.pathname]);
    if (u.hostname === "photon.komoot.io")
      return Response.json({
        features: [
          {
            properties: { name: "Corner Cafe", city: "Lyon" },
            geometry: { type: "Point", coordinates: [4, 45] },
          },
        ],
      });
    if (u.origin !== origin) throw Error("Unexpected host");
    if (table === "user") return Response.json({ id: "one" });
    if (table === "logout") return new Response(null, { status: 204 });
    if (u.pathname.startsWith("/storage/"))
      return method === "GET"
        ? new Response("photo")
        : Response.json({ Key: "ok" });
    const data = options.body ? JSON.parse(options.body) : undefined;
    if (store.fail && method === "POST") {
      store.fail = false;
      return Response.json({ code: "42501" }, { status: 403 });
    }
    if (method === "GET") return Response.json(store[table]);
    if (table === "a2_training") {
      store[table] = [data];
      return Response.json([data]);
    }
    if (table === "a2_profiles") {
      Object.assign(store[table][0], data);
      return Response.json(data);
    }
    if (table === "a2_reviews") {
      const target = store.a2_visits.find(
        (v) =>
          v.id === (data.visit_id || u.searchParams.get("visit_id").slice(3)),
      );
      if (method === "PATCH")
        Object.assign(
          target.a2_reviews.find((r) => r.author_id === "one"),
          data,
        );
      else target.a2_reviews.push({ ...data, author_id: "one" });
      return Response.json(data);
    }
    if (table === "a2_photos") {
      store.a2_visits
        .find((v) => v.id === data.visit_id)
        .a2_photos.push({
          ...data,
          author_id: "one",
          created_at: "2026-03-02",
        });
      return Response.json(data);
    }
    if (method === "POST")
      store[table].unshift({
        ...data,
        author_id: "one",
        a2_photos: [],
        a2_reviews: [],
        created_at: "2026-03-05",
      });
    return Response.json(data || {});
  };
  const q = (sel) => doc.querySelector(sel);
  const tap = (act) => {
    const el = q('[data-act="' + act + '"]');
    assert.ok(el, "missing " + act + " in " + doc.body.dataset.page);
    el.click();
  };
  const enter = (s, value) => {
    let el = q(s);
    assert.ok(el, s);
    el.value = value;
    for (const type of ["input", "change"])
      el.dispatchEvent(new w.Event(type, { bubbles: true }));
  };
  const submit = async (selector) => {
    q(selector).dispatchEvent(
      new w.Event("submit", { bubbles: true, cancelable: true }),
    );
    await wait(50);
  };
  w.eval(js);
  for (let i = 0; i < 50 && !q("nav button"); i++) await wait(10);
  assert.equal(
    doc.body.dataset.page,
    "home",
    q("main").textContent + " " + JSON.stringify(received),
  );
  return { tap, enter, q, submit, store, received };
}
test("Signed-in home and shared review, dish votes, edit and sign out", async (t) => {
  const { tap, enter, q, submit, store } = await setup(t);
  assert.match(q("h1").textContent, /Rose & Alex/);
  tap("visit:shared");
  assert.equal(q('img[src="x"]'), null);
  tap("review:shared");
  tap("rate:5");
  enter("[name=note]", "Loved it");
  enter("[name=vote0]", "-1");
  await submit("#rating");
  assert.equal(store.a2_visits[0].a2_reviews.length, 2);
  assert.equal(store.a2_visits[0].a2_reviews[1].votes[0], -1);
  tap("review:shared");
  tap("rate:3");
  await submit("#rating");
  assert.equal(store.a2_visits[0].a2_reviews[1].stars, 3);
  tap("settings");
  tap("logout");
  await wait(50);
  assert.ok(q(".google"));
  assert.doesNotMatch(q("body").textContent, /Rose|Alex|Coffee/);
});
test("Visit failure leaves the form intact, retry supports pin and photo", async (t) => {
  const { tap, enter, q, submit, store } = await setup(t);
  tap("newLog");
  enter("[name=restaurant]", "Dessert");
  enter("[name=latitude]", "41");
  enter("[name=longitude]", "-87");
  enter("[name=dishes]", "Sundae\nPudding");
  Object.defineProperty(q("[data-upload]"), "files", {
    value: [{ size: 1024 }],
  });
  store.fail = true;
  await submit("#meal");
  assert.equal(q("[name=restaurant]").value, "Dessert");
  await submit("#meal");
  assert.equal(store.a2_visits.length, 2);
  assert.equal(store.a2_visits[0].shared, false);
  assert.equal(store.a2_visits[0].latitude, 41);
  assert.equal(store.a2_visits[0].a2_photos.length, 1);
  tap("tab:home");
  tap("memories");
  assert.doesNotMatch(q("main").textContent, /Dessert/);
  tap("tab:eats");
  tap("map");
  assert.equal(q("#atlas").querySelectorAll(".a2Marker").length, 2);
  tap("mapTab:1");
  assert.equal(q("#atlas"), null);
});
test("Partner shortlist, discovery, picker and recaps", async (t) => {
  const { tap, enter, q, submit, store } = await setup(t);
  tap("discover");
  enter("[name=q]", "Corner");
  await submit("#search");
  tap("result:0");
  tap("use:suggest:0");
  await submit("#suggestion");
  assert.equal(store.a2_suggestions[0].latitude, 45);
  tap("startPick");
  assert.match(q("main").textContent, /Corner Cafe/);
  tap("tab:home");
  tap("month");
  tap("periodStep:-1");
  tap("year");
  tap("memories");
  tap("tab:home");
  tap("together");
  assert.match(q("main").textContent, /suggested Corner/);
});
test("Workout resumes after a reload, only checked sets contribute, sharing is opt-in", async (t) => {
  const { tap, enter, store } = await setup(t);
  tap("tab:train");
  tap("start");
  enter("[data-key=weight]", "125");
  enter("[data-key=reps]", "8");
  tap("done:0:0");
  await wait(550);
  assert.equal(
    store.a2_training[0].journal.active.blocks[0].sets[0].done,
    true,
  );
  assert.equal(store.a2_training[0].shared_dates, null);
  const next = await setup(t, store);
  next.tap("tab:train");
  next.tap("start");
  next.tap("finish");
  await next.submit("dialog form");
  assert.match(next.q("main").textContent, /1,000 lb/);
  next.tap("tab:train");
  next.tap("muscles");
  assert.match(next.q("main").textContent, /Quads/);
  next.tap("back");
  next.tap("attendance");
  next.tap("settings");
  next.enter("[data-set=share]", "1");
  await wait(550);
  assert.equal(store.a2_training[0].shared_dates.length, 1);
  assert.equal(store.a2_training[0].journal.sessions[0].sets.length, 1);
  assert.equal(store.a2_training[0].journal.active, null);
});
test("Look up a pin without overwriting the restaurant, then rank a shared dinner", async (t) => {
  const { store, tap, q } = await setup(t);
  tap("tab:eats");
  tap("rankings");
  tap("rankBy:2");
  assert.match(q("main").textContent, /4.0/);
  tap("tab:home");
  tap("newLog");
  q("[name=restaurant]").value = "Manual name";
  tap("findPin");
  tap("pinSearch");
  await wait(80);
  tap("usePin:0");
  assert.equal(q("[name=latitude]").value, "45");
  assert.equal(q("[name=restaurant]").value, "Manual name");
  assert.equal(store.a2_visits.length, 1);
});
test("A solo dinner never pre-fills a shared suggestion with GPS, notes or photos", async (t) => {
  const data = fixtures();
  Object.assign(data.a2_visits[0], { shared: false, author_id: "one" });
  const { tap, q } = await setup(t, data);
  assert.doesNotMatch(q("main").textContent, /Coffee/);
  tap("tab:eats");
  tap("visit:shared");
  tap("suggest:shared");
  assert.equal(q("[name=latitude]").value, "");
  assert.equal(q("[name=note]").value, "");
  assert.equal(q("[data-upload]"), null);
});
test("An interrupted workout save retries and a later privacy change is synchronized", async (t) => {
  const { tap, enter, store, q } = await setup(t);
  store.fail = true;
  tap("tab:train");
  tap("empty");
  await wait(550);
  assert.match(q("#pending").textContent, /retry/);
  q("#pending").click();
  await wait(100);
  assert.equal(store.a2_training.length, 1);
  tap("settings");
  enter("[data-set=share]", "1");
  await wait(550);
  assert.deepEqual(store.a2_training[0].shared_dates, []);
  enter("[data-set=share]", "0");
  await wait(550);
  assert.equal(store.a2_training[0].shared_dates, null);
});
