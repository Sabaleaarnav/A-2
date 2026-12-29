import { createClient } from "@supabase/supabase-js";
import {
  columns,
  localDate,
  dinner,
  membership,
  saveDinner,
  saveRating,
} from "./journal.mjs";
const client = createClient(PROJECT_URL, PUBLISHABLE_KEY, {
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
  clearPrivate();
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
 <p>Our dinners, our training, our time.</p>
 <button class="google">Continue with Google</button>
 <small>By invitation only</small><p role="alert">${escape(msg)}</p></section>`,
  );
  main.querySelector("button").onclick = async (e) => {
    e.currentTarget.disabled = true;
    try {
      const { error } = await client.auth.signInWithOAuth({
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
    const { error } = await client.auth.signOut({ scope: "local" });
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
client.auth.onAuthStateChange((event, session) => {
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
    const { data, error } = await client.auth.getUser();
    if (version !== epoch) return;
    if (error || !data.user) {
      if (error?.name === "AuthSessionMissingError") return welcome();
      if (error?.status === 401 || error?.status === 403)
        return leave("Please sign in again.");
      return unavailable();
    }
    const user = data.user;
    activeId = user.id;
    const seat = await membership(client, user);
    if (version !== epoch) return;
    if (
      ["42501", "23505", "23502"].includes(seat.error?.code) ||
      (!seat.error && !seat.data)
    )
      return leave("Use one of the two invited Google accounts.");
    if (seat.error) throw seat.error;
    await initialize(user.id, seat.data.seat - 1, version);
  } catch {
    if (version === epoch) unavailable();
  }
}
async function start() {
  history.replaceState(null, "", home);
  if (url.searchParams.has("error") || url.hash.includes("error="))
    return welcome(
      "Sign-in didn’t finish. Check the invited account and try again.",
    );
  if (url.searchParams.has("code")) {
    try {
      const { error } = await client.auth.exchangeCodeForSession(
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
