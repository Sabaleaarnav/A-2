import { createClient } from "@supabase/supabase-js";
import {
  columns,
  localDate,
  dinner,
  membership,
  saveDinner,
  saveRating,
} from "./journal.mjs";
const db = createClient(PROJECT_URL, PUBLISHABLE_KEY, {
  auth: { flowType: "pkce", detectSessionInUrl: false },
});
const main = document.querySelector("main");
const url = new URL(location.href);
const home = new URL("./", url).href;
let epoch = 0,
  activeId = null;
const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
function show(page, html) {
  document.body.dataset.page = page;
  main.innerHTML = html;
  main.setAttribute("aria-busy", "false");
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
function welcome(msg = "") {
  epoch++;
  activeId = null;
  show(
    "welcome",
    `<section class="welcome">
 <img src="mark.svg" alt="A squared" class="mark">
 <h1>Table for two.</h1>
 <p>Our private dining journal.</p>
 <button class="google">Continue with Google</button>
 <small>By invitation only</small><p role="alert">${escape(msg)}</p></section>`,
  );
  main.querySelector("button").onclick = async (e) => {
    e.currentTarget.disabled = true;
    try {
      const { error } = await db.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: home,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
    } catch {
      welcome("Couldn’t start Google sign-in. Try again.");
    }
  };
}
let leaving = false;
async function leave(msg = "") {
  leaving = true;
  epoch++;
  activeId = null;
  show("welcome", "<p>Closing A²…</p>");
  try {
    const { error } = await db.auth.signOut({ scope: "local" });
    if (error) throw error;
    welcome(msg);
  } catch {
    show(
      "welcome",
      '<p role="alert">Sign-out didn’t finish. Reconnect and try again.</p><button class="outline">Retry sign-out</button>',
    );
    main.querySelector("button").onclick = () => leave(msg);
  } finally {
    leaving = false;
  }
}
db.auth.onAuthStateChange((event, session) => {
  if (leaving) return;
  if (event === "SIGNED_OUT") welcome();
  else if (activeId && session?.user.id !== activeId) {
    activeId = null;
    epoch++;
    location.replace(home);
  }
});
function unavailable() {
  show(
    "eats",
    '<h1>Journal unavailable</h1><p>Check your connection and try again.</p><button class="primary">Try again</button><button class="outline">Sign out</button>',
  );
  main.querySelector(".primary").onclick = load;
  main.querySelector(".outline").onclick = () => leave();
}
async function load() {
  const version = ++epoch;
  main.setAttribute("aria-busy", "true");
  try {
    const { data, error } = await db.auth.getUser();
    if (version !== epoch) return;
    if (error || !data.user) {
      if (error?.name === "AuthSessionMissingError") return welcome();
      if (error?.status === 401 || error?.status === 403)
        return leave("Please sign in again.");
      return unavailable();
    }
    const user = data.user;
    activeId = user.id;
    const seat = await membership(db, user);
    if (version !== epoch) return;
    if (
      ["42501", "23505", "23502"].includes(seat.error?.code) ||
      (!seat.error && !seat.data)
    )
      return leave("Use one of the two invited Google accounts.");
    if (seat.error) throw seat.error;
    const visits = await db
      .from("a2_visits")
      .select(columns + ",a2_reviews(author_id,stars,note,would_return)")
      .order("visited_on", { ascending: false })
      .order("created_at", { ascending: false });
    if (version !== epoch) return;
    if (visits.error) throw visits.error;
    render(visits.data, user.id);
  } catch {
    if (version === epoch) unavailable();
  }
}
function entry(v, id) {
  const mine = v.a2_reviews.find((r) => r.author_id === id);
  const day = new Date(v.visited_on + "T12:00:00").toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return `<article><h3>${escape(day)} · ${v.shared ? "Together" : "Only me"}</h3>
 <h2>${escape(v.restaurant)}</h2><p class="hint">${escape([v.area, v.cuisine].filter(Boolean).join(" · "))}</p>
 <p>${escape(v.dishes.join(" · "))}</p>
 ${v.a2_reviews.map((r) => `<div class="note"><small>${id === r.author_id ? "Me" : "My partner"} · ${escape(r.stars)}/5${r.would_return === null ? "" : r.would_return ? " · Would go back" : " · Once was enough"}</small><p>${escape(r.note)}</p></div>`).join("")}
 <details><summary>${mine ? "Edit my review" : "Add my review"}</summary>
 <form><label>My rating<select name="stars" required><option value="">Choose a rating</option>${[5, 4, 3, 2, 1].map((n) => `<option value="${n}" ${mine?.stars === n ? "selected" : ""}>${n} / 5</option>`).join("")}</select></label>
 <label>What stood out?<textarea name="note" maxlength="2000">${escape(mine?.note)}</textarea></label>
 <label>Go back?<select name="again"><option value="">Undecided</option><option value="yes" ${mine?.would_return === true ? "selected" : ""}>Yes</option><option value="no" ${mine?.would_return === false ? "selected" : ""}>No</option></select></label>
 <p role="alert"></p><button class="primary">Save review</button></form></details></article>`;
}
function bind(form, save) {
  const version = epoch;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const submit = form.querySelector("button.primary");
    if (submit.disabled || epoch !== version) return;
    submit.disabled = true;
    try {
      await save(new FormData(form));
      if (epoch === version) await load();
    } catch (error) {
      if (epoch !== version) return;
      submit.disabled = false;
      form.querySelector("[role=alert]").textContent =
        error.message === "invalid"
          ? "Enter a restaurant, a date and up to 60 dishes."
          : "We couldn’t confirm the save. Check your connection and retry or refresh.";
    }
  };
}
function render(visits, id) {
  show(
    "eats",
    `<div class="mast"><b>A²</b><div><button id="refresh">Refresh</button><button id="logout">Sign out</button></div></div>
 <h1>Our table</h1><button class="primary" id="add">Log a visit</button>
 ${visits.map((v) => entry(v, id)).join("") || '<div class="empty"><h2>Where did we eat?</h2><p class="hint">Start with a restaurant and a date. Add your ratings whenever you’re ready.</p></div>'}`,
  );
  main.querySelector("#logout").onclick = () => leave();
  main.querySelector("#refresh").onclick = load;
  main.querySelector("#add").onclick = compose;
  main.querySelectorAll("article form").forEach((form, i) => {
    const v = visits[i];
    bind(form, (values) =>
      saveRating(
        db,
        v.id,
        id,
        v.a2_reviews.some((r) => r.author_id === id),
        values,
      ),
    );
  });
}
function compose() {
  const uuid = crypto.randomUUID();
  show(
    "eats",
    `<button class="text-action">‹ Our table</button><h1>Log a visit</h1>
 <form><label>Restaurant<input name="restaurant" maxlength="160" required></label>
 <label>Date<input name="date" type="date" required value="${localDate()}"></label>
 <label>Who can see this?<select name="visibility"><option value="solo">Only me</option><option value="both">Both of us</option></select></label>
 <small>Visibility is fixed once you save.</small>
 <label>Area<input name="area" maxlength="120"></label><label>Cuisine<input name="cuisine" maxlength="80"></label>
 <label>What did you order?<textarea name="dishes" maxlength="2000" placeholder="One dish per line"></textarea></label>
 <p role="alert"></p><button class="primary">Save visit</button></form>`,
  );
  main.querySelector(".text-action").onclick = load;
  bind(main.querySelector("form"), (values) =>
    saveDinner(db, dinner(values, uuid)),
  );
}
async function start() {
  history.replaceState(null, "", home);
  if (url.searchParams.has("error") || url.hash.includes("error="))
    return welcome(
      "Sign-in didn’t finish. Check the invited account and try again.",
    );
  if (url.searchParams.has("code")) {
    try {
      const { error } = await db.auth.exchangeCodeForSession(
        url.searchParams.get("code"),
      );
      if (error) throw error;
    } catch {
      return welcome("Please sign in again on this device.");
    }
  }
  await load();
}
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
start();
