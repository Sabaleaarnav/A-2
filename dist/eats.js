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
  db.places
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
const visitAction = (v) => (v.solo !== null ? "solo:" + v.id : "visit:" + v.id);
const visitRow = (v) =>
  entry(
    visitAction(v),
    v.photos[0] || db.places[v.place].img,
    esc(db.places[v.place].name),
    v.solo === null ? scores(v) : "Only you",
    pretty(v.date),
  );
function discovery() {
  const results = db.places
    .filter(
      (p) =>
        [p.name, p.cuisine, p.area, p.zip, "New York"]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()) &&
        (!near || p.miles <= 1.5),
    )
    .sort((a, b) => a.miles - b.miles);
  return (
    results
      .map(
        (p) =>
          `<div class="flex">${placeRow(p, esc(p.cuisine) + " · " + (p.miles ? p.miles + " mi" : area(p)))}${bookmark(p)}</div>`,
      )
      .join("") ||
    hint("No matches. Try another cuisine or add a place.") +
      btn("newPlace", "Add a place", "link")
  );
}
function eatsContent() {
  if (eatsTab === 2)
    return `<div class="search"><input type="search" aria-label="Find restaurants" placeholder="Find a place or cuisine" value="${esc(query)}" id="findPlace">${btn("near", icon("Navigation", 16) + " Near me", near ? "primary" : "outline")}</div><h2>${near ? "Within 1.5 miles" : "Around Brooklyn"}</h2>${hint("Sample places and distances")}<div id="results">${discovery()}</div>`;
  if (eatsTab === 1) {
    const saved = savedPlaces(),
      first = saved[0];
    if (!first)
      return (
        hint("Your shared shortlist is empty.") +
        primary("discover", "Discover places")
      );
    return `<div class="spread"><section>${cap(first.saved.length === 2 ? "Together" : "Saved")}${btn("place:" + first.id, pic(first.img, "feature") + `<h2>${esc(first.name)}</h2>` + hint(whoSaved(first)), "story")}</section><section>${cap("Suggestions")}${saved
      .slice(1)
      .map(
        (p) =>
          `<div class="flex">${placeRow(p, whoSaved(p))}${bookmark(p)}</div>`,
      )
      .join("")}${primary("startPick", "Pick for us")}</section></div>`;
  }
  const [v, ...past] = visible(),
    p = db.places[v.place];
  return `<div class="spread"><section>${btn(visitAction(v), pic(v.photos.find((k) => k !== "toast") || p.img, "feature") + `<div class="flex"><h2 class="grow">${esc(p.name)}</h2>${pretty(v.date)}</div>` + hint(v.solo === null ? scores(v) : "Only you"), "story")}${row("newLog", "Log a visit", "", icon("Plus"))}</section><section>${cap("Earlier")}${past.map(visitRow).join("")}</section></div>`;
}
pages.eats = () =>
  topbar(
    ib("map", "Map", "Our map") + ib("addMenu", "Plus", "Add to Eats"),
    false,
  ) +
  title("Eats") +
  segments(["Visits", "Saved", "Discover"], eatsTab, "eatTab") +
  eatsContent();
function mapPlaces() {
  return db.places.filter(
    (p) => !mapTab || (mapTab === 1 ? p.saved.length : visitsAt(p.id).length),
  );
}
pages.map = () => {
  const places = mapPlaces(),
    p = places.find((p) => p.id === pin) || places[0];
  return (
    topbar() +
    title("Our map") +
    segments(["All", "Saved", "Visited"], mapTab, "mapTab") +
    `<div class="map"><svg width="100%" height="100%" aria-hidden="true" viewBox="0 0 360 375" preserveAspectRatio="none">
 <defs><pattern id="blocks" width="38" height="64" patternUnits="userSpaceOnUse"><path d="M0 0H38V64H0Z M0 20H38 M0 42H38" fill="#eee8df" stroke="#fffefa" stroke-width="2"/></pattern></defs>
 <rect width="360" height="375" fill="#acd4df"/><g transform="rotate(21 180 180)"><path d="M48 -100H600V500H48V300H42V280H47V200H16V190H47V110H26V95H48Z" fill="url(#blocks)"/>
 <path d="M155 0h33v60h-33zM231 194h36v40h-36zM80 312h34v74H80zM310 18h65V80h-65z" fill="#cddda6"/>
 <path d="M-50 305L390 75M60 400L355 250M160 -10L192 370" stroke="#fffaf5" stroke-width="5"/></g>
 <text x="188" y="150" fill="#69645c" font-size="14">Williamsburg</text><circle cx="156" cy="248" r="7" fill="#267ada" stroke="white" stroke-width="3"/></svg>
 ${places.map((q) => `<button class="pin ${q.id === p.id ? "selected" : ""}" style="left:${q.x}%;top:${q.y}%" data-act="pin:${q.id}" aria-label="${esc(q.name)}"><i>${icon(visitsAt(q.id).length ? "Utensils" : "Heart", 18)}</i></button>`).join("")}</div>` +
    (p
      ? placeRow(
          p,
          visitsAt(p.id).length
            ? visitCount(p.id) + " · " + scores(visitsAt(p.id)[0])
            : whoSaved(p),
        )
      : hint("No pins in this view.")) +
    hint("Illustrative map · Sample locations")
  );
};
function roll() {
  const pool = matchesFor(source, cuisine),
    others = pool.filter((p) => p !== pick);
  pick = others[Math.floor(Math.random() * others.length)] || pool[0];
}
pages.pick = () => {
  const cuisines = [
    ...new Set(["Any cuisine", ...savedPlaces().map((p) => p.cuisine)]),
  ];
  const pool = matchesFor(source, cuisine);
  if (!pool.includes(pick)) roll();
  return (
    topbar() +
    title("Pick for us") +
    select(
      "From",
      "source",
      [
        ["All saved", "All saved"],
        ["Both saved", "Both saved"],
        [0, db.names[0]],
        [1, db.names[1]],
      ],
      source,
    ) +
    select(
      "Cuisine",
      "cuisine",
      cuisines.map((c) => [c, c]),
      cuisine,
    ) +
    (pick
      ? pic(pick.img, "feature spaced") +
        `<h2>${esc(pick.name)}</h2>` +
        hint(area(pick) + " · " + esc(pick.cuisine)) +
        `<div class="pair">${pool.length > 1 ? btn("roll", icon("RefreshCw", 17) + " Reroll", "outline") : btn("allPicks", "All saved", "outline")}${primary("place:" + pick.id, "View place")}</div>`
      : hint("No saved places match these filters.") +
        primary("allPicks", "Show all saved"))
  );
};
function notes(v) {
  return (
    v.reviews
      .map((r, i) =>
        r
          ? `<div class="note"><div class="flex"><strong class="grow">${nameOf(i)}</strong><b>${r.stars}/5</b></div>${esc(r.note || "")}${r.again !== undefined ? hint(r.again ? "Would go back" : "Would skip next time") : ""}</div>`
          : "",
      )
      .join("") +
    (v.dishes.length
      ? cap("Our order") +
        v.dishes
          .map((d, j) =>
            line(
              esc(d.name),
              v.reviews
                .map((r, i) =>
                  r?.orders?.[j] != null
                    ? nameOf(i) + (r.orders[j] ? " ✓" : " ×")
                    : "",
                )
                .filter(Boolean)
                .join(" · ") || (d.who === 2 ? "Shared" : nameOf(d.who)),
            ),
          )
          .join("")
      : "")
  );
}
pages.place = () => {
  const p = db.places[+arg],
    visits = visitsAt(p.id),
    v = visits.find((v) => v.solo === null);
  return (
    topbar(bookmark(p) + ib("suggest:" + p.id, "Share2", "Suggest a date")) +
    title(esc(p.name)) +
    hint(icon("MapPin", 16) + " " + area(p) + " · " + esc(p.cuisine)) +
    `<div class="pair">${pic(p.img)}${pic(v?.photos[0] === p.img ? "lilia" : v?.photos[0] || "wine")}</div>` +
    (p.suggestion
      ? hint(
          nameOf(p.suggestion.user) +
            " suggested “" +
            esc(p.suggestion.note) +
            "”",
        )
      : "") +
    (v
      ? cap("Our notes") +
        notes(v) +
        row(
          "editReview:" + v.id,
          v.reviews[me()] ? "Edit my review" : "Add my review",
          "",
          icon("Star"),
        )
      : "") +
    (visits.length
      ? row(
          "past:" + p.id,
          "Past visits",
          visitCount(p.id),
          icon("CalendarDays"),
        )
      : "") +
    primary(
      "newLog:" + p.id,
      visits.length ? "Log another visit" : "Log a date",
    ) +
    btn("suggest:" + p.id, "Suggest a date", "link")
  );
};
let photoVisit = null;
const getVisit = (id) => db.visits.find((v) => v.id === +id);
pages.visit = pages.solo = () => {
  const v = getVisit(arg),
    p = db.places[v.place];
  return (
    topbar(ib("editReview:" + v.id, "PenLine", "Edit review")) +
    title(v.solo === null ? esc(p.name) : "Solo meal") +
    hint(
      pretty(v.date) +
        " · " +
        (v.solo === null ? pair() : icon("Lock", 15) + " Only you"),
    ) +
    pic(v.photos[0] || p.img, "banner") +
    (v.photos.length > 1
      ? `<div class="strip">${v.photos
          .slice(1)
          .map((i) => pic(i))
          .join("")}</div>`
      : "") +
    (v.photos.length < 4
      ? row("visitPhoto:" + v.id, "Add my photo", nameOf(me()), icon("Camera"))
      : "") +
    row("place:" + p.id, esc(p.name), area(p)) +
    notes(v) +
    primary(
      "editReview:" + v.id,
      v.reviews[me()] ? "Edit my review" : "Add my review",
    ) +
    btn("suggest:" + p.id, "Suggest for us", "link")
  );
};
pages.suggest = () => {
  const p = db.places[arg];
  return (
    topbar() +
    title("Suggest a date") +
    placeRow(p, area(p)) +
    cap("Note for " + nameOf(other())) +
    `<textarea id="suggestion" placeholder="What should we try together?" maxlength="280"></textarea>` +
    hint(icon("Lock", 15) + " Solo reviews and photos stay in your profile.") +
    primary("sharePlace", "Share suggestion") +
    btn("back", "Cancel", "link")
  );
};
pages.log = () =>
  topbar() +
  title(draft.solo === null ? "Log a date" : "Log a solo meal") +
  select(
    "Place",
    "place",
    [
      ["choose", "Choose a place"],
      ...(draft.pending ? [["new", draft.pending.name]] : []),
      ...db.places.map((p) => [String(p.id), p.name]),
    ],
    String(draft.place),
  ) +
  (draft.place === "new"
    ? row("visitPlace", "Edit new place", "", icon("PenLine", 18))
    : row("visitPlace", "Add a new place", "", icon("Plus", 18))) +
  `<label class="line">Date<input aria-label="Visit date" type="date" max="${offset()}" value="${draft.date}" data-set="date"></label>` +
  select(
    "With",
    "solo",
    [
      ["both", db.names[other()]],
      ["solo", "Just me"],
    ],
    draft.solo === null ? "both" : "solo",
  ) +
  cap("Our order") +
  draft.dishes
    .map((d, i) =>
      row(
        "dish:" + i,
        esc(d.name),
        draft.solo !== null
          ? "Only me"
          : d.who === 2
            ? "Shared"
            : nameOf(d.who),
        icon("Utensils", 18),
      ),
    )
    .join("") +
  row("dish", "Add dish", "", icon("Plus")) +
  cap("Photos") +
  `<div class="photos">${draft.photos.map((image, i) => btn("removePhoto:" + i, pic(image) + icon("X", 18), "remove", "Remove photo")).join("")}${draft.photos.length < 4 ? ib("photo", "Camera", "Add photo") : ""}</div>` +
  hint("Up to four photos · Stored on this device") +
  primary("saveVisit", "Save visit");
pages.review = () => {
  const v = getVisit(arg);
  return (
    topbar() +
    title("Your review") +
    hint(nameOf(me()) + " · " + esc(db.places[v.place].name)) +
    `<div class="stars">${[1, 2, 3, 4, 5].map((i) => btn("star:" + i, icon("Star", 36, i <= review.stars), "ib", i + " stars")).join("")}</div>` +
    cap("What stood out?") +
    `<textarea maxlength="500" id="feedback" placeholder="What did you love or skip?">${esc(review.note)}</textarea>` +
    (v.dishes.length
      ? cap("Order again?") +
        v.dishes
          .map((d, j) =>
            row(
              "order:" + j,
              esc(d.name),
              review.orders[j] ? "Yes" : "Skip",
              icon(review.orders[j] ? "CircleCheck" : "X", 18),
            ),
          )
          .join("")
      : "") +
    row(
      "again",
      "Would you go back?",
      review.again ? "Yes" : "No",
      "",
      `<span class="toggle ${review.again ? "checked" : ""}"></span>`,
    ) +
    primary("saveReview", "Save review")
  );
};
function startReview(id, replace = false) {
  const v = getVisit(id);
  review = structuredClone(v.reviews[me()] || { stars: 0, note: "" });
  review.orders ??= v.dishes.map(() => true);
  review.again ??= true;
  go("review", id, replace);
}
function startLog(id, solo = false) {
  draft = {
    place: id === undefined ? "choose" : +id,
    date: offset(),
    solo: solo ? me() : null,
    dishes: [],
    photos: [],
    reviews: [null, null],
  };
  go("log");
}
// A restaurant entered during a meal stays in the draft until Save visit.
function placeSheet(forVisit) {
  const initial = forVisit ? draft.pending : null;
  sheet(
    forVisit
      ? initial
        ? "Edit new place"
        : "Add a new place"
      : "Save a place",
    field(
      "Restaurant name",
      "name",
      initial?.name,
      "Restaurant",
      'required pattern=".*\\S.*"',
    ) +
      field("City or neighborhood", "area", initial?.area, "Optional") +
      field("Cuisine", "cuisine", initial?.cuisine, "Optional"),
    (values) => {
      const name = values.name.trim().replace(/\s+/g, " ");
      if (!name) return notify("Enter a restaurant name.");
      const details = {
        name,
        area: values.area.trim(),
        cuisine: values.cuisine.trim(),
      };
      const matching = db.places.filter(
        (p) => p.name.trim().toLowerCase() === name.toLowerCase(),
      );
      const match =
        !details.area && matching.length === 1
          ? matching[0]
          : matching.find(
              (p) =>
                p.area.toLowerCase() ===
                (details.area || "Local").toLowerCase(),
            );
      if (forVisit) {
        draft.pending = match ? null : details;
        draft.place = match ? match.id : "new";
        render();
        if (match) notify("Using the existing place.");
        return;
      }
      const place = match || createPlace(details);
      if (!place.saved.includes(me())) {
        place.saved.push(me());
        activity(place.id, "saved " + place.name);
        save();
      }
      go("place", place.id);
    },
    forVisit ? "Use this place" : "Save place",
  );
}
function createPlace({ name, area, cuisine }) {
  const id = db.places.length;
  const place = {
    id,
    name,
    area: area || "Local",
    cuisine: cuisine || "Restaurant",
    img: "wine",
    saved: [],
    x: 20 + ((id * 27) % 65),
    y: 12 + ((id * 33) % 70),
  };
  db.places.push(place);
  return place;
}
function activity(id, text) {
  db.events.unshift({ id, user: me(), text, date: offset() });
}
Object.assign(actions, {
  eatTab: (i) => {
    eatsTab = +i;
    render();
  },
  discover: () => {
    eatsTab = 2;
    go("eats");
  },
  mapTab: (i) => {
    mapTab = +i;
    render();
  },
  pin: (id) => {
    pin = +id;
    render();
  },
  near: () => {
    near = !near;
    render();
  },
  bookmark: (id) => {
    const p = db.places[id],
      saved = p.saved.includes(me());
    if (saved) p.saved = p.saved.filter((i) => i !== me());
    else {
      p.saved.push(me());
      activity(p.id, "saved " + p.name);
    }
    update(saved ? "Removed from your picks" : "Saved for later");
  },
  startPick: () => {
    source = "All saved";
    cuisine = "Any cuisine";
    pick = savedPlaces()[0];
    go("pick");
  },
  roll: () => {
    roll();
    render();
  },
  allPicks: () => {
    source = "All saved";
    cuisine = "Any cuisine";
    roll();
    render();
  },
  past: (id) => sheet("Past visits", visitsAt(+id).map(visitRow).join("")),
  sharePlace: () => {
    const p = db.places[arg];
    if (!p.saved.includes(me())) p.saved.push(me());
    p.suggestion = {
      user: me(),
      note: $("#suggestion").value.trim() || "Let’s try this together.",
    };
    activity(p.id, "suggested " + p.name);
    save();
    eatsTab = 1;
    root("eats");
    notify("Added to shared suggestions");
  },
  addMenu: () =>
    sheet(
      "Add to Eats",
      row("newLog", "Log a date", "", icon("Users")) +
        row("newSolo", "Log a solo meal", "", icon("Lock")) +
        row("newPlace", "Save a new place", "", icon("Bookmark")),
    ),
  newPlace: () => placeSheet(false),
  visitPlace: () => placeSheet(true),
  newLog: (id) => startLog(id),
  newSolo: () => startLog(undefined, true),
  dish: (i) => {
    const d = draft.dishes[i];
    sheet(
      "Dish",
      field(
        "What did you order?",
        "name",
        d?.name || "",
        "Agnolotti",
        "required",
      ) +
        (draft.solo === null
          ? `<label>For<select name="who">${options([...db.names, "Shared"], d?.who ?? 2)}</select></label>`
          : "") +
        (d ? btn("removeDish:" + i, "Remove dish", "link") : ""),
      (v) => {
        draft.dishes[i ?? draft.dishes.length] = {
          name: v.name,
          who: +(v.who ?? me()),
        };
        render();
      },
      "Save dish",
    );
  },
  removeDish: (i) => {
    draft.dishes.splice(i, 1);
    render();
  },
  visitPhoto: (id) => {
    photoVisit = getVisit(id);
    actions.photo("visit");
  },
  photo: (mode) => {
    if (mode !== "visit") photoVisit = null;
    sheet(
      "Add photo",
      `<label class="outline upload">Choose from device<input id="upload" type="file" accept="image/*"></label>` +
        cap("Or use a sample") +
        `<div class="photos">${["toast", "pasta", "walk", "pancake"].map((k) => btn("sample:" + k, pic(k), "", "Add " + k)).join("")}</div>`,
    );
  },
  sample: (key) => {
    const dest = photoVisit || draft;
    dest.photos.push(key);
    if (photoVisit) {
      if (dest.solo === null)
        activity(dest.place, "added a photo at " + db.places[dest.place].name);
      photoVisit = null;
      update("Photo added");
    } else render();
  },
  removePhoto: (i) => {
    draft.photos.splice(i, 1);
    render();
  },
  saveVisit: () => {
    if (!draft.date || draft.date > offset())
      return notify("Choose today or an earlier date.");
    if (draft.place === "choose")
      return notify("Choose a place or add a new one.");
    const created = draft.place === "new" ? draft.pending : null;
    if (created) draft.place = createPlace(created).id;
    delete draft.pending;
    draft.id = db.visits.length;
    db.visits.unshift(draft);
    if (draft.solo === null)
      activity(draft.place, "logged " + db.places[draft.place].name);
    if (!save()) {
      db.visits.shift();
      if (draft.solo === null) db.events.shift();
      if (created) {
        db.places.pop();
        draft.pending = created;
        draft.place = "new";
      }
      notify(
        "Couldn’t save. Check browser storage or remove a photo and retry.",
      );
      return;
    }
    startReview(draft.id, true);
  },
  editReview: (id) => startReview(id),
  star: (i) => {
    review.stars = +i;
    render();
  },
  again: () => {
    review.again = !review.again;
    render();
  },
  order: (i) => {
    review.orders[i] = !review.orders[i];
    render();
  },
  saveReview: () => {
    if (!review.stars) return notify("Choose a star rating first.");
    const v = getVisit(arg);
    v.reviews[me()] = review;
    if (v.solo === null)
      activity(
        v.place,
        "rated " + db.places[v.place].name + " " + review.stars + "/5",
      );
    save();
    eatsTab = 0;
    root("eats");
    go(v.solo === null ? "visit" : "solo", v.id);
    notify("Review saved");
  },
});
Object.assign(changes, {
  source: (v) => {
    source = v;
    roll();
    render();
  },
  cuisine: (v) => {
    cuisine = v;
    roll();
    render();
  },
  place: (v) => {
    draft.place = v === "choose" || v === "new" ? v : Number(v);
    render();
  },
  date: (v) => {
    draft.date = v;
  },
  solo: (v) => {
    draft.solo = v === "solo" ? me() : null;
    draft.dishes.forEach((d) => (d.who = draft.solo ?? 2));
    render();
  },
});
document.addEventListener("input", (e) => {
  if (e.target.id === "feedback") review.note = e.target.value;
  if (e.target.id === "findPlace") {
    query = e.target.value;
    $("#results").innerHTML = discovery();
  }
});
document.addEventListener("change", async (e) => {
  if (e.target.id !== "upload" || !e.target.files[0]) return;
  const url = URL.createObjectURL(e.target.files[0]),
    dest = photoVisit || draft;
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas"),
      ratio = Math.min(1, 760 / Math.max(image.width, image.height));
    canvas.width = image.width * ratio;
    canvas.height = image.height * ratio;
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    if (
      $("dialog").open &&
      dest === (photoVisit || draft) &&
      dest.photos.length < 4
    ) {
      actions.sample(canvas.toDataURL("image/jpeg", 0.72));
      $("dialog").close();
      render();
    }
  } catch {
    $("dialog").close();
    notify("Couldn’t open this photo. Try a JPEG.");
  } finally {
    URL.revokeObjectURL(url);
  }
});
