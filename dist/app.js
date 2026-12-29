const $ = (selector) => document.querySelector(selector);
const esc = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const nameOf = (i) => esc(db.names[i]);
const pair = () => nameOf(0) + " &amp; " + nameOf(1);
const icon = (key, size = 22, fill = false) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[key]}</svg>`;
const mark = '<img src="mark.svg" class="mark" alt="A squared">';
const pic = (key, cls = "", alt = "") =>
  `<img class="photo ${cls}" alt="${esc(alt)}" src="${key.startsWith("data:image/jpeg;base64,") ? key : "assets/" + esc(key) + ".webp"}">`;
const btn = (action, label, cls = "", aria = "") =>
  `<button type="button" class="${cls}" data-act="${esc(action)}" ${aria ? 'aria-label="' + esc(aria) + '"' : ""}>${label}</button>`;
const ib = (action, key, label) => btn(action, icon(key), "ib", label);
const primary = (action, label) => btn(action, label, "primary");
const cap = (s) => `<h3>${s}</h3>`;
const title = (s) => `<h1>${s}</h1>`;
const hint = (s) => `<p class="hint">${s}</p>`;
const line = (key, value) =>
  `<div class="line"><span>${key}</span><b>${value}</b></div>`;
const row = (
  act,
  label,
  detail = "",
  before = "",
  after = icon("ChevronRight", 17),
) =>
  btn(
    act,
    `${before}<span class="grow">${label}</span>${detail ? `<small>${detail}</small>` : ""}${after}`,
    "row",
  );
const entry = (act, img, label, meta = "", end = "") =>
  row(
    act,
    `<strong>${label}</strong><small>${meta}</small>`,
    end,
    pic(img, "thumb"),
  );
const options = (list, value) =>
  list
    .map((item, i) => {
      let [v, k] = Array.isArray(item) ? item : [i, item];
      return `<option value="${esc(v)}" ${v == value ? "selected" : ""}>${esc(k)}</option>`;
    })
    .join("");
const select = (label, key, list, val) =>
  `<label class="line">${label}<select aria-label="${esc(label)}" data-set="${key}">${options(list, val)}</select></label>`;
const segments = (labels, idx, action) =>
  `<div class="seg">${labels.map((s, i) => btn(action + ":" + i, s, i === idx ? "on" : "")).join("")}</div>`;
const field = (label, key, val = "", placeholder = "", extra = "") =>
  `<label>${label}<input name="${key}" value="${esc(val)}" placeholder="${esc(placeholder)}" maxlength="64" ${extra}></label>`;
const topbar = (right = "", back = true) =>
  `<div class="tools">${back ? ib("back", "ChevronLeft", "Back") : ""}<span class="grow"></span>${right}</div>`;
const tabs = [
  ["home", "Us", "Users"],
  ["eats", "Eats", "Utensils"],
  ["train", "Train", "Dumbbell"],
];
const pages = {},
  actions = {},
  changes = {};
let page = "home",
  arg,
  stack = [],
  tab = 0,
  toastTimer,
  sheetCallback;
function notify(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
    toast.textContent = "";
  }, 2800);
}
function sheet(heading, body, callback, submit = "Save") {
  const dialog = $("dialog");
  dialog.innerHTML = `<form><div class="flex"><h2 id="sheetTitle" class="grow">${heading}</h2>${ib("close", "X", "Close")}</div>${body}${callback ? `<button class="primary">${submit}</button>` : ""}</form>`;
  sheetCallback = callback;
  if (!dialog.open) dialog.showModal();
}
$("dialog").onsubmit = (e) => {
  e.preventDefault();
  const values = Object.fromEntries(new FormData(e.target));
  $("dialog").close();
  sheetCallback(values);
};
function go(next, value, replace = false) {
  if (!replace) stack.push([page, arg, tab, window.scrollY]);
  if (
    [
      "eats",
      "map",
      "pick",
      "place",
      "solo",
      "suggest",
      "log",
      "review",
    ].includes(next)
  )
    tab = 1;
  if (
    [
      "train",
      "routines",
      "exercises",
      "workout",
      "attendance",
      "muscles",
      "records",
    ].includes(next)
  )
    tab = 2;
  if (
    [
      "home",
      "settings",
      "welcome",
      "memories",
      "together",
      "month",
      "year",
    ].includes(next)
  )
    tab = 0;
  page = next;
  arg = value;
  render(true);
}
function root(next) {
  stack = [];
  go(next, undefined, true);
}
function back() {
  if (!stack.length) return root(tabs[tab][0]);
  let y;
  [page, arg, tab, y] = stack.pop();
  render(true);
  window.scrollTo(0, y);
}
function render(moved = false) {
  const welcome = page === "welcome";
  document.body.dataset.tab = tab;
  document.body.dataset.page = page;
  $("header").innerHTML =
    btn("home", mark, "brand", "Us") + ib("settings", "Settings", "Settings");
  $("nav").innerHTML = tabs
    .map(([target, label, key], i) =>
      btn("tab:" + target, icon(key, 23) + label, i === tab ? "current" : ""),
    )
    .join("");
  $("header").hidden = $("nav").hidden = welcome;
  const main = $("main");
  main.innerHTML = pages[page]();
  document.title =
    "A² · " + (main.querySelector("h1")?.textContent || tabs[tab][1]);
  if (moved) {
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      main.animate(
        [
          { opacity: 0.58, transform: "translateY(5px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 170 },
      );
  }
}
function update(message) {
  const ok = save();
  render();
  if (message && ok) notify(message);
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el) return;
  const [action, ...args] = el.dataset.act.split(":");
  if (action !== "close") $("dialog").close();
  if (actions[action]) actions[action](...args);
  else if (pages[action]) go(action, args[0]);
});
document.addEventListener("change", (e) => {
  const target = e.target;
  if (target.dataset.set) {
    const [key, ...args] = target.dataset.set.split(":");
    changes[key](target.value, ...args, target);
  }
});
let touch;
document.addEventListener(
  "touchstart",
  (e) => {
    touch = e.touches[0];
  },
  { passive: true },
);
document.addEventListener(
  "touchend",
  (e) => {
    const t = e.changedTouches[0];
    if (
      touch &&
      touch.clientX < 38 &&
      t.clientX - touch.clientX > 95 &&
      Math.abs(t.clientY - touch.clientY) < 50 &&
      !$("dialog").open &&
      stack.length
    )
      back();
    touch = null;
  },
  { passive: true },
);
Object.assign(actions, {
  back,
  close: () => $("dialog").close(),
  home: () => root("home"),
  tab: (key) => {
    if (key === "eats") eatsTab = 0;
    root(key);
  },
  profile: () =>
    sheet(
      "Your space",
      field("First name", "a", db.names[0], "", "required") +
        field("Second name", "b", db.names[1], "", "required"),
      ({ a, b }) => {
        db.names = [
          a.trim().slice(0, 20) || defaults[0],
          b.trim().slice(0, 20) || defaults[1],
        ];
        save();
        root("home");
      },
      "Open our space",
    ),
  invite: () =>
    sheet(
      "Join a space",
      hint(
        "This preview pairs two profiles on this device. Switch profiles in Settings to try both sides.",
      ) + primary("home", "Explore the demo"),
    ),
  reset: () =>
    sheet(
      "Reset this device?",
      hint(
        "This removes your local changes, including photos and workouts, and restores the examples.",
      ),
      () => {
        db = seed();
        save();
        root("home");
      },
      "Reset demo",
    ),
  export: () => {
    const link = document.createElement("a");
    link.download = "a-squared.json";
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(db)], { type: "application/json" }),
    );
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  },
  switch: (i) => {
    db.user = +i;
    stack = [];
    update("Viewing as " + db.names[me()]);
  },
  light: (i) =>
    sheet(
      memoryList()[i].title,
      pic(memoryList()[i].image, "feature") + hint(memoryList()[i].date),
    ),
  account: () => root("welcome"),
});
Object.assign(changes, {
  goal: (v) => {
    db.goals[me()] = +v;
    update();
  },
  units: (v) => {
    db.units = v;
    update();
  },
  share: (v) => {
    db.share[me()] = v === "1";
    update();
  },
});
pages.welcome = () =>
  `<div class="welcome">${mark}${title("A Squared")}<p>A shared space for two.</p>${primary("profile", "Create our space")}${btn("invite", "Join with an invite", "link")}${btn("home", "Return to demo", "link")}</div>`;
pages.home = () => {
  const dates = visible().filter((v) => v.solo === null);
  const latest = dates[0],
    p = db.places[latest.place];
  const picks = savedPlaces();
  return `<div class="mobileBrand">${mark}${ib("settings", "Settings", "Settings")}</div>
 ${title(pair())}<div class="spread">
 ${btn("place:" + p.id, pic(latest.photos[0] || p.img, "feature", "Dinner at " + p.name) + `<h2>${pretty(latest.date, { weekday: "long" })} at ${esc(p.name)}</h2><small>${area(p)} · ${visitCount(p.id)}</small>`, "story")}
 <section class="next">${cap("Up next")}${
   picks
     .slice(0, 3)
     .map(
       (place, i) =>
         `<div class="${i === 2 ? "wideOnly" : ""}">${placeRow(place, whoSaved(place))}</div>`,
     )
     .join("") || hint("Save a restaurant to plan your next date.")
 }${picks.length ? primary("startPick", "Pick for us") : primary("discover", "Discover places")}</section></div>
 <div class="under"><section>${row("memories", "<h2>Memories</h2>", "View all")}${btn(
   "memories",
   memoryList()
     .filter((m) => m.image !== "toast")
     .slice(0, 3)
     .map((m) => pic(m.image))
     .join(""),
   "strip",
   "Open memories",
 )}</section>
 <section>${row("together", "<h2>Together</h2>", "This week")}${bothSummary()}${row("month", "Monthly recap", "", icon("CalendarDays"))}${row("year", "Our year", "", icon("BookOpen"))}</section></div>`;
};
function memoryList() {
  return [
    { title: "A walk after dinner", image: "walk", date: pretty(offset(-2)) },
    ...visible()
      .filter((v) => v.solo === null)
      .flatMap((v) =>
        v.photos.map((image) => ({
          image,
          title: esc(db.places[v.place].name),
          date: pretty(v.date),
        })),
      ),
    { title: "Sunday coffee", image: "coffee", date: pretty(offset(-30)) },
  ];
}
pages.memories = () =>
  topbar() +
  title("Memories") +
  cap("Our photo journal") +
  `<div class="gallery">${memoryList()
    .map((m, i) =>
      btn(
        "light:" + i,
        pic(m.image) +
          `<div class="line"><strong>${m.title}</strong><small>${m.date}</small></div>`,
      ),
    )
    .join("")}</div>` +
  row("month", "Monthly recap", "", icon("CalendarDays"));
function bothSummary() {
  return [0, 1]
    .map((i) => {
      const n = weekDays(i).length;
      return line(
        nameOf(i),
        db.share[i]
          ? `<span class="dots">${Array.from({ length: Math.max(n, db.goals[i]) }, (_, j) => `<i class="${j < n ? "solid" : ""}"></i>`).join("")}</span> ${plural(n, "day")}`
          : "Private",
      );
    })
    .join("");
}
const plural = (n, unit) => n + " " + unit + (n === 1 ? "" : "s");
const commonDays = () => [...daysFor(0)].filter((d) => daysFor(1).has(d));
pages.together = () =>
  topbar() +
  title("Together") +
  cap("This week") +
  bothSummary() +
  (db.share.every(Boolean)
    ? `<h2>${plural(commonDays().filter((d) => monday(d) === monday(offset())).length, "day")} in common</h2>`
    : "") +
  cap("Recent activity") +
  db.events
    .filter((e) => !e.workout || db.share[e.user])
    .slice(0, 8)
    .map((e) =>
      row(
        e.workout ? "train" : "place:" + e.id,
        nameOf(e.user) + " " + esc(e.text),
        pretty(e.date),
        icon(e.workout ? "Dumbbell" : "Heart"),
      ),
    )
    .join("") +
  entry("place:2", "misi", nameOf(0) + " saved Misi", pretty(offset(-2))) +
  entry("place:0", "toast", "Dinner at Lilia", pretty(offset(-2))) +
  btn("settings", "Manage sharing", "link");
pages.settings = () =>
  topbar() +
  title("Settings") +
  cap("Viewing as") +
  segments(db.names.map(esc), me(), "switch") +
  row("profile", "Edit names", "", icon("Users")) +
  cap("Privacy") +
  select("Training summary", "share", ["Private", "Shared"], +db.share[me()]) +
  line("Solo meals", "Only you") +
  hint(
    "Profiles simulate sharing on one device. Anyone using this preview can switch profiles. Use sample data only.",
  ) +
  cap("Training") +
  select(
    "Weekly goal",
    "goal",
    Array.from({ length: 7 }, (_, i) => [i + 1, plural(i + 1, "day")]),
    db.goals[me()],
  ) +
  select(
    "Units",
    "units",
    [
      ["lb", "lb"],
      ["kg", "kg"],
    ],
    db.units,
  ) +
  cap("Demo") +
  row("export", "Export both profiles", "JSON", icon("ArrowUpFromLine")) +
  row("account", "Welcome screen", "", icon("Users")) +
  row("reset", "Reset demo", "", icon("RotateCcw"));
function recap(year) {
  const period = offset().slice(0, year ? 4 : 7);
  const visits = visible().filter(
    (v) => v.solo === null && v.date.startsWith(period),
  );
  const places = new Set(visits.map((v) => v.place));
  const favorite = (i) =>
    visits
      .filter((v) => v.reviews[i])
      .sort((a, b) => b.reviews[i].stars - a.reviews[i].stars)[0];
  const best = visits
    .filter((v) => v.reviews.every(Boolean))
    .sort((a, b) => rating(b) - rating(a))[0];
  return (
    (year
      ? `<div class="year">${topbar()}${title("Our year")}<b>${period}</b></div>${pic("toast", "banner")}<h2 class="center">${pair()}</h2>`
      : topbar() +
        title(pretty(offset(), { month: "long" })) +
        hint(pair()) +
        `<div class="pair">${pic("wine") + pic("hands")}</div>`) +
    `<div class="stats"><div><h2>${visits.length}</h2>${visits.length === 1 ? "date" : "dates"}</div><div><h2>${places.size}</h2>${places.size === 1 ? "place" : "places"}</div></div>` +
    (db.share.every(Boolean)
      ? line(
          "Days we both trained",
          commonDays().filter((d) => d.startsWith(period)).length,
        )
      : "") +
    [0, 1]
      .map((i) =>
        favorite(i)
          ? row(
              "place:" + favorite(i).place,
              nameOf(i) + "’s favorite",
              esc(db.places[favorite(i).place].name),
            )
          : "",
      )
      .join("") +
    (best
      ? cap("Favorite meal") +
        placeRow(db.places[best.place], rating(best) + "/5")
      : "") +
    primary(year ? "memories" : "year", year ? "View memories" : "See our year")
  );
}
pages.month = () => recap(false);
pages.year = () => recap(true);
