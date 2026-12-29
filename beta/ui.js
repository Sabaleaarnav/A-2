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
  dialog.scrollTop = 0;
  hydratePhotos(dialog);
}
$("dialog").onsubmit = (e) => {
  e.preventDefault();
  if ($("#candidates")) return actions.pinSearch();
  const values = Object.fromEntries(new FormData(e.target));
  $("dialog").close();
  if (sheetCallback) sheetCallback(values);
};
function go(next, value, replace = false) {
  if (!replace) stack.push([page, arg, tab, window.scrollY]);
  if (
    [
      "eats",
      "map",
      "pick",
      "place",
      "visit",
      "pinEdit",
      "rankings",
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
  if (busy) return;
  if (!stack.length) return root(tabs[tab][0]);
  let y;
  [page, arg, tab, y] = stack.pop();
  render(true);
  window.scrollTo(0, y);
}
function render(moved = false) {
  if (!db) return;
  destroyMap();
  document.body.dataset.tab = tab;
  document.body.dataset.page = page;
  $("header").innerHTML =
    btn("home", mark, "brand", "Us") +
    '<div class="flex">' +
    ib("refresh", "RefreshCw", "Refresh journal") +
    ib("settings", "Settings", "Settings") +
    "</div>";
  $("nav").innerHTML = tabs
    .map(([target, label, key], i) =>
      btn("tab:" + target, icon(key, 23) + label, i === tab ? "current" : ""),
    )
    .join("");
  $("header").hidden = $("nav").hidden = false;
  const main = $("main");
  main.innerHTML = pages[page]();
  hydratePhotos(main);
  if (page === "map") mountMap();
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
  if (!db || busy) return;
  if (action !== "close" && action !== "pinSearch") $("dialog").close();
  if (actions[action]) actions[action](...args);
  else if (pages[action]) go(action, args[0]);
});
document.addEventListener("change", (e) => {
  const target = e.target;
  if (db && target.dataset.set) {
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
function bothSummary() {
  return [0, 1]
    .map((i) => {
      const n = weekDays(i).length;
      return line(
        nameOf(i),
        i === me() || db.share[i]
          ? `<span class="dots">${Array.from({ length: Math.max(n, i === me() ? db.goals[i] : 0) }, (_, j) => `<i class="${j < n ? "solid" : ""}"></i>`).join("")}</span> ${plural(n, "day")}`
          : "Private",
      );
    })
    .join("");
}
const plural = (n, unit) => n + " " + unit + (n === 1 ? "" : "s");
const commonDays = () => [...daysFor(0)].filter((d) => daysFor(1).has(d));
