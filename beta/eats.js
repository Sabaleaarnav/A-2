let eatsTab = 0,
  mapTab = 0,
  pin = 0,
  source = "All saved",
  cuisine = "Any cuisine",
  pick,
  near = false,
  query = "",
  draft,
  review;
const area = (p) => esc(p.area);
const rating = (v) => {
  const scores = v.reviews.filter(Boolean);
  return scores.length
    ? scores.reduce((n, r) => n + r.stars, 0) / scores.length
    : "–";
};
const visitCount = (id) =>
  visitsAt(id).length + " visit" + (visitsAt(id).length === 1 ? "" : "s");
const savedPlaces = () =>
  Object.values(db.places)
    .filter((p) => p.saved.length)
    .sort((a, b) => b.saved.length - a.saved.length);
const whoSaved = (p) =>
  p.saved.length === 0
    ? area(p)
    : p.saved.length === 2
      ? "You both saved this"
      : nameOf(p.saved[0]) + "’s pick";
const placeRow = (p, meta) => entry("place:" + p.id, p.img, esc(p.name), meta);
const bookmark = (p) =>
  btn(
    "bookmark:" + p.id,
    icon("Bookmark", 23, p.saved.includes(me())),
    "ib",
    p.saved.includes(me()) ? "Unsave " + p.name : "Save " + p.name,
  );
const scores = (v) =>
  v.reviews
    .map((r, i) => (r ? nameOf(i) + " " + r.stars + "/5" : ""))
    .filter(Boolean)
    .join("　") || "Awaiting review";
const visitAction = (v) => "visit:" + v.id;
const visitRow = (v) =>
  entry(
    visitAction(v),
    v.photos[0] || db.places[v.place].img,
    esc(db.places[v.place].name),
    v.solo === null ? scores(v) : "Only you",
    pretty(v.date),
  );
const placeInfo = (p) =>
  [p.cuisine, p.area].filter(Boolean).map(esc).join(" · ");
const savedRow = (p) =>
  '<div class="flex">' + placeRow(p, whoSaved(p)) + bookmark(p) + "</div>";
function eatsContent() {
  if (eatsTab === 2) return discoverPage();
  if (eatsTab === 1) {
    const saved = savedPlaces();
    return (
      row("suggest", "Suggest a restaurant", "", icon("Plus")) +
      (saved.length
        ? saved.map(savedRow).join("") + primary("startPick", "Pick for us")
        : hint("Both of you can add places to this list.") +
          primary("discover", "Find a restaurant"))
    );
  }
  const [v, ...past] = visible();
  return (
    '<div class="spread"><section>' +
    (v ? showVisit(v) : cover()) +
    primary("newLog", "Log a visit") +
    "</section><section>" +
    row("rankings", "Top tables", "", icon("Trophy")) +
    cap("Earlier") +
    (past.map(visitRow).join("") ||
      hint("Your earlier visits will appear here.")) +
    "</section></div>"
  );
}
pages.eats = () =>
  topbar(
    ib("refresh", "RefreshCw", "Refresh") +
      ib("map", "Map", "Our map") +
      ib("addMenu", "Plus", "Add to Eats"),
    false,
  ) +
  title("Eats") +
  segments(["Visits", "Saved", "Discover"], eatsTab, "eatTab") +
  eatsContent();
const openMaps = (p) =>
  `<a class="mapsLink" href="https://maps.apple.com/?q=${encodeURIComponent(p.latitude != null ? p.latitude + "," + p.longitude : [p.name, p.area].filter(Boolean).join(", "))}" target="_blank" rel="noreferrer">${icon("Navigation", 18)} Open in Maps</a>`;
pages.place = () => {
  const p = db.places[arg];
  if (!p)
    return (
      topbar() + title("Place unavailable") + primary("eats", "Browse visits")
    );
  const history = visitsAt(p.id);
  return (
    topbar(bookmark(p)) +
    title(esc(p.name)) +
    hint(placeInfo(p)) +
    (p.img ? pic(p.img, "feature") : cover()) +
    openMaps(p) +
    p.picks
      .map((s, i) => (s ? line(nameOf(i), esc(s.note || "Saved")) : ""))
      .join("") +
    primary("newLog:" + p.id, "Log a visit") +
    (!p.saved.includes(me())
      ? btn("suggest:" + p.id, "Suggest this place", "outline")
      : "") +
    cap("Visit history") +
    (history.map(visitRow).join("") ||
      hint("You haven’t logged a visit here yet."))
  );
};
const stars = (n) =>
  Array.from({ length: 5 }, (_, i) => icon("Star", 18, i < n)).join("");
const voteLabel = (v) => (v === 1 ? "Loved it" : v === -1 ? "Skip it" : "");
pages.visit = () => {
  const v = visitBy(arg);
  if (!v) return topbar() + title("Visit unavailable");
  const p = db.places[v.place];
  return (
    topbar(ib("refresh", "RefreshCw", "Refresh") + bookmark(p)) +
    cap(
      pretty(v.date, { day: "numeric", month: "long", year: "numeric" }) +
        (v.shared ? " · Together" : " · Only you"),
    ) +
    title(esc(v.restaurant)) +
    hint(placeInfo(v)) +
    photoStrip(v) +
    (v.dishes.length
      ? cap("On the table") +
        v.dishes
          .map((d, j) =>
            line(
              esc(d),
              v.reviews
                .map((r, i) =>
                  voteLabel(r?.votes?.[j])
                    ? nameOf(i) + " · " + voteLabel(r.votes[j])
                    : "",
                )
                .filter(Boolean)
                .join("<br>"),
            ),
          )
          .join("")
      : "") +
    cap(v.shared ? "Our reviews" : "Your review") +
    v.reviews
      .map((r, i) =>
        !v.shared && i !== me()
          ? ""
          : '<section class="review">' +
            line(
              nameOf(i),
              r
                ? `<span class="score" aria-label="${r.stars} of 5">${stars(r.stars)}</span>`
                : "Not rated yet",
            ) +
            (r?.note ? "<p>" + esc(r.note) + "</p>" : "") +
            (r?.would_return == null
              ? ""
              : hint(r.would_return ? "Would go back" : "Once was enough")) +
            "</section>",
      )
      .join("") +
    primary(
      "review:" + v.id,
      v.reviews[me()] ? "Edit my review" : "Add my review",
    ) +
    (v.owner === me()
      ? row(
          "editPin:" + v.id,
          v.latitude == null ? "Pin this visit" : "Edit location",
          "",
          icon("MapPin"),
        )
      : "") +
    (v.latitude != null ? openMaps(v) : "") +
    row(
      "place:" + p.id,
      "Restaurant history",
      visitCount(p.id),
      icon("BookOpen"),
    ) +
    (!p.saved.includes(me())
      ? row("suggest:" + p.id, "Suggest this place", "", icon("Heart"))
      : "")
  );
};
function venueFields(p = {}) {
  return (
    `<label>Restaurant<input name="restaurant" autocomplete="off" required maxlength="160" value="${esc(p.name || "")}" placeholder="Restaurant name"></label>
 <label>Area<input name="area" maxlength="120" value="${esc(p.area || "")}" placeholder="Neighborhood or city"></label>
 <label>Cuisine<input name="cuisine" maxlength="80" value="${esc(p.cuisine || "")}" placeholder="Optional"></label>` +
    locationInputs(p)
  );
}
pages.log = () =>
  topbar() +
  title("Log a visit") +
  `<form id="meal" class="edit">${venueFields(draft.place)}
<label>Date<input type="date" name="date" required value="${offset()}" max="${offset()}"></label>
<label>Who can see this?<select name="visibility"><option value="solo">Only me</option><option value="both">Both of us</option></select></label>
<small>Includes the pin and photos. You can’t change visibility later.</small>
<label>What did you order?<textarea name="dishes" maxlength="2000" placeholder="One dish per line"></textarea></label>
${uploadInput()}<button class="primary">Save visit</button></form>`;
pages.review = () => {
  const v = visitBy(arg),
    r = v.reviews[me()];
  return (
    topbar() +
    cap(esc(v.restaurant)) +
    title("My review") +
    `<form id="rating" class="edit">
 <div class="stars">${Array.from({ length: 5 }, (_, i) => btn("rate:" + (i + 1), icon("Star", 33, i < review), "ib", i + 1 + " stars")).join("")}</div>
 ${v.dishes
   .map(
     (dish, i) =>
       '<label class="line"><span class="grow">' +
       esc(dish) +
       '</span><select aria-label="Rate ' +
       esc(dish) +
       '" name="vote' +
       i +
       '">' +
       options(
         [
           [0, "No vote"],
           [1, "Loved it"],
           [-1, "Skip it"],
         ],
         r?.votes?.[i] || 0,
       ) +
       "</select></label>",
   )
   .join("")}
 <label>What stood out?<textarea maxlength="2000" name="note" placeholder="What would you order again?">${esc(r?.note || "")}</textarea></label>
 <label>Would you go back?<select name="again">${options(
   [
     ["", "Undecided"],
     ["yes", "Yes"],
     ["no", "No"],
   ],
   r?.would_return == null ? "" : r.would_return ? "yes" : "no",
 )}</select></label>
 <button class="primary">Save review</button></form>`
  );
};
pages.suggest = () =>
  topbar() +
  title("Suggest a place") +
  hint(
    "Both of you will see this place and note. Past visits, reviews and photos stay separate.",
  ) +
  `<form id="suggestion" class="edit">${venueFields(draft.place)}<label>Why here?<textarea name="note" maxlength="500" placeholder="For our next night out"></textarea></label><button class="primary">Save to our list</button></form>`;
function submitMeal(form) {
  const f = new FormData(form);
  const coords = coordinates(f);
  if (!coords) return;
  const files = Array.from(form.querySelector("[data-upload]").files);
  let row;
  try {
    row = { ...dinner(f, draft.id), ...coords };
  } catch {
    return notify("Enter a name, a date and up to 60 dishes.");
  }
  change(
    async () => {
      await saveDinner(client, row);
      return addFiles(row.id, files);
    },
    (n) => {
      eatsTab = 0;
      root("eats");
      go("visit", row.id);
      notify(
        n
          ? "Visit saved. " + plural(n, "photo") + " failed. Retry below."
          : "Visit saved",
      );
    },
  );
}
main.addEventListener("submit", (e) => {
  e.preventDefault();
  if (busy || !db) return;
  const form = e.target,
    f = new FormData(form);
  if (form.id === "meal") return submitMeal(form);
  if (form.id === "search") return searchPlaces(f.get("q"));
  if (form.id === "rating") {
    const v = visitBy(arg);
    if (!review) return notify("Choose a star rating first.");
    f.set("stars", review);
    change(
      () =>
        saveRating(
          client,
          v.id,
          activeId,
          !!v.reviews[me()],
          f,
          v.dishes.map((_, i) => Number(f.get("vote" + i))),
        ),
      () => go("visit", v.id, true),
      "Review saved",
    );
  }
  if (form.id === "suggestion") {
    const coords = coordinates(f);
    if (!coords) return;
    const row = {
      id: draft.id,
      restaurant: f.get("restaurant").trim(),
      area: f.get("area").trim(),
      cuisine: f.get("cuisine").trim(),
      note: f.get("note").trim(),
      ...coords,
    };
    if (!row.restaurant) return notify("Enter a restaurant name.");
    change(
      () => checked(client.from("a2_suggestions").insert(row)),
      () => {
        eatsTab = 1;
        root("eats");
      },
      "Saved for both of you",
    );
  }
  if (form.id === "pinEdit") {
    const coords = coordinates(f);
    if (!coords) return;
    const v = visitBy(arg);
    change(
      () =>
        checked(
          client
            .from("a2_visits")
            .update(coords)
            .eq("id", v.id)
            .eq("author_id", activeId)
            .select("id")
            .single(),
        ),
      () => go("visit", v.id, true),
      "Location updated",
    );
  }
});
function roll() {
  const pool = matchesFor(source, cuisine),
    others = pool.filter((p) => p.id !== pick?.id);
  pick = others[Math.floor(Math.random() * others.length)] || pool[0];
}
pages.pick = () => {
  const list = [
    ...new Set(
      savedPlaces()
        .map((p) => p.cuisine)
        .filter(Boolean),
    ),
  ];
  return (
    topbar() +
    title("Pick for us") +
    select(
      "Shortlist",
      "source",
      [
        ["All saved", "All saved"],
        ["Both saved", "Both saved"],
        ...db.names.map((n, i) => [i, n + "’s picks"]),
      ],
      source,
    ) +
    select(
      "Cuisine",
      "cuisine",
      ["Any cuisine", ...list].map((s) => [s, s]),
      cuisine,
    ) +
    (pick
      ? cap("Tonight’s pick") +
        btn(
          "place:" + pick.id,
          (pick.img ? pic(pick.img, "feature") : cover()) +
            "<h2>" +
            esc(pick.name) +
            "</h2>" +
            hint(placeInfo(pick)),
          "story",
        ) +
        primary("reroll", "Pick again") +
        btn("newLog:" + pick.id, "Log a visit", "outline")
      : hint("No saved places match these filters."))
  );
};
changes.source = (v) => {
  source = v;
  roll();
  render();
};
changes.cuisine = (v) => {
  cuisine = v;
  roll();
  render();
};
Object.assign(actions, {
  eatTab: (i) => {
    eatsTab = +i;
    render();
  },
  discover: () => {
    eatsTab = 2;
    root("eats");
  },
  addMenu: () =>
    sheet(
      "Add to Eats",
      row("newLog", "Log a visit", "", icon("Utensils")) +
        row("suggest", "Suggest a place", "", icon("Heart")) +
        row("discover", "Search restaurants", "", icon("Search")),
    ),
  newLog: (id) => {
    draft = { place: db.places[id] || {}, id: uid() };
    go("log");
  },
  suggest: (id) => {
    const p = db.places[id];
    draft = {
      place: p
        ? {
            name: p.name,
            area: p.area,
            cuisine: p.cuisine,
            ...(p.saved.length
              ? {
                  latitude: p.picks[p.saved[0]].latitude,
                  longitude: p.picks[p.saved[0]].longitude,
                }
              : {}),
          }
        : {},
      id: uid(),
    };
    go("suggest");
  },
  review: (id) => {
    review = visitBy(id).reviews[me()]?.stars || 0;
    go("review", id);
  },
  rate: (n) => {
    review = +n;
    document
      .querySelectorAll(".stars button")
      .forEach((b, i) => (b.innerHTML = icon("Star", 33, i < review)));
  },
  bookmark: (id) => {
    const p = db.places[id],
      mine = p.picks[me()];
    if (!mine) return actions.suggest(id);
    sheet(
      "Remove from my picks?",
      hint("Your visits and your partner’s picks will stay."),
      () =>
        change(
          () =>
            checked(client.from("a2_suggestions").delete().eq("id", mine.id)),
          () => {
            if (page === "place" && !db.places[id]) root("eats");
            else render();
          },
          "Removed",
        ),
      "Remove",
    );
  },
  startPick: () => {
    source = "All saved";
    cuisine = "Any cuisine";
    roll();
    go("pick");
  },
  reroll: () => {
    roll();
    render();
  },
});
let rankBy = 0;
actions.rankBy = (i) => {
  rankBy = +i;
  render();
};
pages.rankings = () => {
  const tables = Object.values(db.places)
    .map((p) => {
      const visits = visitsAt(p.id).filter((v) => v.shared);
      const ratings = visits.flatMap((v) =>
        rankBy
          ? [v.reviews[rankBy - 1]?.stars].filter(Boolean)
          : v.reviews.every(Boolean)
            ? [rating(v)]
            : [],
      );
      return {
        p,
        count: ratings.length,
        rating: ratings.reduce((n, s) => n + s, 0) / ratings.length,
      };
    })
    .filter((x) => x.count)
    .sort(
      (a, b) =>
        b.rating - a.rating ||
        b.count - a.count ||
        a.p.name.localeCompare(b.p.name),
    );
  return (
    topbar() +
    title("Top tables") +
    segments(["Ours", ...db.names.map(esc)], rankBy, "rankBy") +
    hint(
      rankBy
        ? "Average rating across shared visits."
        : "Only dinners you both reviewed count toward your joint score.",
    ) +
    (tables
      .map((t, i) =>
        row(
          "place:" + t.p.id,
          "<strong>" +
            esc(t.p.name) +
            "</strong><small>" +
            plural(t.count, "visit") +
            "</small>",
          t.rating.toFixed(1) + " / 5",
          '<b class="rank">' + (i + 1) + "</b>",
        ),
      )
      .join("") || hint("Rate a shared dinner to start your list."))
  );
};
