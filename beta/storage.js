const uid = () => crypto.randomUUID();
let busy = false,
  dirty = false,
  saving = false,
  revision = null,
  pendingToken = null,
  timer,
  refreshSeq = 0;
function clearPrivate() {
  observer?.disconnect();
  document.body.classList.remove("saving");
  db = null;
  page = "welcome";
  stack = [];
  arg = undefined;
  sheetCallback = null;
  busy = dirty = saving = false;
  clearTimeout(timer);
  refreshSeq++;
  revision = pendingToken = null;
  $("dialog").close();
  $("dialog").innerHTML = "";
  $("header").hidden = $("nav").hidden = true;
  $("header").innerHTML = $("nav").innerHTML = "";
  $("#toast").textContent = "";
  $("#pending").hidden = true;
  document.title = "A²";
  destroyMap();
  releasePhotos();
  draft = review = pick = null;
  query = searchExercise = searchError = "";
  results = [];
  candidates = [];
  pin = mapTab = eatsTab = monthOffset = recordId = muscle = groupPeriod = 0;
  source = "All saved";
  cuisine = "Any cuisine";
  filterMuscle = -1;
}
async function checked(request) {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}
async function allRows(table, fields, sort) {
  const rows = [];
  for (;;) {
    const batch = await checked(
      client
        .from(table)
        .select(fields)
        .order(sort, { ascending: false })
        .order("id")
        .range(rows.length, rows.length + 499),
    );
    rows.push(...batch);
    if (batch.length < 500) return rows;
  }
}
async function feeds() {
  const [profiles, visits, suggestions] = await Promise.all([
    checked(
      client.from("a2_profiles").select("user_id,seat,nickname,shared_dates"),
    ),
    allRows(
      "a2_visits",
      columns +
        ",author_id,created_at,a2_reviews(author_id,stars,note,would_return,votes),a2_photos(id,author_id,created_at)",
      "created_at",
    ),
    allRows("a2_suggestions", "*", "created_at"),
  ]);
  return { profiles, visits, suggestions };
}
const venueKey = (p) =>
  [p.restaurant, p.area || ""]
    .map((s) => s.trim().toLowerCase())
    .join("\u0000");
function populate(feed) {
  const { profiles, visits, suggestions } = feed;
  const who = (id) => (id === activeId ? me() : other());
  for (const p of profiles) {
    db.names[p.seat - 1] = p.nickname;
    if (p.seat - 1 === other()) {
      db.partnerDates = p.shared_dates || [];
      db.share[other()] = p.shared_dates !== null;
    }
  }
  const byKey = new Map();
  function place(s) {
    const key = venueKey(s);
    let p = byKey.get(key);
    if (!p) {
      p = {
        id: s.id,
        name: s.restaurant,
        area: s.area || "",
        cuisine: s.cuisine || "",
        saved: [],
        picks: [],
        img: null,
      };
      byKey.set(key, p);
    }
    if (s.latitude != null && p.latitude == null) {
      p.latitude = s.latitude;
      p.longitude = s.longitude;
    }
    return p;
  }
  db.visits = visits.map((v) => {
    const p = place(v);
    const photos = v.a2_photos
      .map((f) => ({
        ...f,
        user: who(f.author_id),
        path: [v.id, f.author_id, f.id + ".jpg"].join("/"),
        visit: v.id,
      }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    const reviews = [null, null];
    for (const r of v.a2_reviews) reviews[who(r.author_id)] = r;
    if (!p.img && photos[0]) p.img = photos[0];
    return {
      ...v,
      photos,
      reviews,
      place: p.id,
      solo: v.shared ? null : me(),
      date: v.visited_on,
      owner: who(v.author_id),
    };
  });
  for (const s of suggestions) {
    const p = place(s),
      i = who(s.author_id);
    p.saved.push(i);
    p.picks[i] = s;
  }
  db.places = Object.fromEntries([...byKey.values()].map((p) => [p.id, p]));
  db.events = suggestions.map((s) => ({
    user: who(s.author_id),
    id: place(s).id,
    text: "suggested " + s.restaurant,
    date: dateKey(new Date(s.created_at)),
  }));
}
async function initialize(id, user, version) {
  const [training, feed] = await Promise.all([
    checked(
      client
        .from("a2_training")
        .select("journal,revision")
        .eq("user_id", id)
        .maybeSingle(),
    ),
    feeds(),
  ]);
  if (epoch !== version) return;
  if (!feed.profiles.some((p) => p.user_id === id)) {
    const self = await checked(
      client.from("a2_members").select("display_name").single(),
    );
    const response = await client
      .from("a2_profiles")
      .insert({ nickname: self.display_name })
      .select()
      .single();
    if (response.error && response.error.code !== "23505") throw response.error;
    if (response.data) feed.profiles.push(response.data);
  }
  if (epoch !== version) return;
  const t = training?.journal || initialGym();
  revision = training?.revision || null;
  db = {
    user,
    names: ["Partner", "Partner"],
    goals: [3, 3],
    plan: [0, 0],
    active: [null, null],
    share: [false, false],
    partnerDates: [],
    units: t.units,
    routines: t.routines,
    exercises: t.exercises,
    sessions: t.sessions,
  };
  db.goals[user] = t.goal;
  db.plan[user] = t.plan;
  db.active[user] = t.active;
  db.share[user] = t.share;
  populate(feed);
  main.setAttribute("aria-busy", "false");
  root("home");
}
function gymState() {
  return {
    sessions: db.sessions,
    active: active(),
    routines: db.routines,
    exercises: db.exercises,
    plan: db.plan[me()],
    goal: db.goals[me()],
    units: db.units,
    share: db.share[me()],
  };
}
function pending(message) {
  const el = $("#pending");
  el.dataset.saving = message === "Saving training…";
  el.hidden = !message;
  el.textContent = message || "";
}
function save() {
  dirty = true;
  clearTimeout(timer);
  timer = setTimeout(flushGym, 350);
  pending("Saving training…");
  return true;
}
async function flushGym() {
  if (!db || saving || !dirty) return;
  const version = epoch;
  saving = true;
  dirty = false;
  const token = uid();
  try {
    const row = {
      journal: structuredClone(gymState()),
      revision: token,
      shared_dates: db.share[me()] ? [...daysFor()] : null,
    };
    const table = client.from("a2_training");
    let request = revision
      ? table.update(row).eq("user_id", activeId).eq("revision", revision)
      : table.insert(row);
    const res = await request.select("revision").maybeSingle();
    if (epoch !== version) return;
    if (res.error || !res.data) {
      const current = await checked(
        client
          .from("a2_training")
          .select("revision")
          .eq("user_id", activeId)
          .maybeSingle(),
      );
      if (epoch !== version) return;
      if (current && current.revision === pendingToken) {
        revision = pendingToken;
        dirty = true;
      } else if (current?.revision !== token)
        throw Error(
          current && current.revision !== revision ? "conflict" : "network",
        );
      else revision = token;
    } else revision = token;
    pendingToken = null;
    saving = false;
    if (dirty) save();
    else pending("");
  } catch (err) {
    if (epoch !== version) return;
    if (!pendingToken) pendingToken = token;
    saving = false;
    dirty = true;
    pending(
      err.message === "conflict"
        ? "Newer training on another device · Review"
        : "Training unsynced · Tap to retry",
    );
  }
}
$("#pending").onclick = () => {
  if (!dirty) return;
  if ($("#pending").textContent.includes("Review"))
    sheet(
      "Training changed",
      hint(
        "Another device saved changes. Export your copy before reloading to keep both versions.",
      ) +
        primary("export", "Export this copy") +
        btn("reload", "Reload saved training", "link"),
    );
  else flushGym();
};
window.addEventListener("online", flushGym);
window.addEventListener("beforeunload", (e) => {
  if (dirty || saving || busy) {
    e.preventDefault();
    e.returnValue = true;
  }
});
async function refresh(quiet = false) {
  if (
    !db ||
    busy ||
    $("dialog").open ||
    [
      "log",
      "review",
      "workout",
      "exercises",
      "suggest",
      "map",
      "pinEdit",
      "pick",
    ].includes(page)
  )
    return;
  const seq = ++refreshSeq,
    origin = page,
    originArg = arg;
  try {
    const feed = await feeds();
    if (
      !db ||
      seq !== refreshSeq ||
      page !== origin ||
      arg !== originArg ||
      busy ||
      $("dialog").open
    )
      return;
    if (!feed.profiles.some((p) => p.user_id === activeId))
      return leave("Please sign in again.");
    if (document.activeElement?.matches("input,select,textarea")) return;
    populate(feed);
    render();
    if (!quiet) notify("Up to date");
  } catch {
    if (!quiet) notify("Couldn’t refresh. Check your connection.");
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) flushGym();
  else refresh(true);
});
async function change(write, done, message) {
  if (!db || busy) return;
  const version = epoch;
  busy = true;
  refreshSeq++;
  document.body.classList.add("saving");
  let committed = false;
  try {
    const result = await write();
    committed = true;
    if (epoch !== version) return;
    const feed = await feeds();
    if (epoch !== version) return;
    populate(feed);
    done(result);
    if (message) notify(message);
  } catch (err) {
    if (epoch !== version) return;
    notify(
      committed
        ? "Saved. Refresh to see your changes."
        : err.code === "23505"
          ? "Already saved. Refresh your journal."
          : "Couldn’t save. Check your connection and retry.",
    );
  } finally {
    busy = false;
    document.body.classList.remove("saving");
  }
}
