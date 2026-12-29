const visitBy = (id) => db.visits.find((v) => v.id === id);
function cover() {
  return `<svg class="cover" viewBox="0 0 480 270" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">
<g transform="rotate(-8 240 140)"><ellipse cx="236" cy="187" rx="164" ry="38"/><ellipse cx="236" cy="187" rx="142" ry="29"/>
<path d="M99 23q-28 93 32 89 49-8 24-89zM99 24q25-8 56 0M126 113l-1 62m-22 5q19-11 45-2-24 10-45 2M99 56q21-6 60 1M109 67q-2 22 9 28"/>
<path d="M302 55q-9 65 38 63 51-5 22-72zM302 55q23-14 60-9M340 118l6 62m-24 5q30-12 49-5-24 9-49 5M304 81q26 5 63-6M314 90q6 16 16 17"/>
<path d="M184 174q64-25 120 9-1 21-75 21-67-7-55-23zM205 188q25-25 54-10t19 11q-41-22-72 5M218 184q31 21 57 1M214 177q0-27 38-13t-31 21M231 165q-15-27-39-15 15 17 39 15M233 164q22-30 37-18-7 17-37 18"/>
<path d="M68 135l-30 94m20-107-4 21q5 17 24 8l10-24m-20-4-7 24m17-22-9 22m344-12q-28 25-16 63l8-10 14 50-6-103z"/></g>
<path d="M222 94c-48-29-1-51 1-22 16-30 46-1-1 22z" fill="currentColor" transform="translate(30,-10) rotate(-9 223 85)"/></svg>`;
}
function memoryList() {
  return visible()
    .filter((v) => v.shared)
    .flatMap((v) =>
      v.photos.map((f) => ({ ...f, title: v.restaurant, date: v.visited_on })),
    );
}
const showVisit = (v) =>
  btn(
    "visit:" + v.id,
    (v.photos.length ? pic(v.photos[0], "feature", v.restaurant) : cover()) +
      '<div class="flex"><h2 class="grow">' +
      esc(v.restaurant) +
      "</h2><small>" +
      pretty(v.date) +
      "</small></div>" +
      hint(v.shared ? scores(v) : "Only you"),
    "story",
  );
pages.home = () => {
  const recent = visible().find((v) => v.shared),
    saved = savedPlaces(),
    photos = memoryList();
  return (
    `<div class="mobileBrand">${mark}<div class="flex">${ib("refresh", "RefreshCw", "Refresh")}${ib("settings", "Settings", "Settings")}</div></div>` +
    title(pair()) +
    '<div class="spread"><section>' +
    (recent
      ? showVisit(recent)
      : cover() +
        cap("Our table") +
        hint("Your shared dinners will appear here.")) +
    row("newLog", "Log a visit", "", icon("Plus")) +
    '</section><section class="next">' +
    cap("Up next") +
    (saved
      .slice(0, 3)
      .map((p) => placeRow(p, whoSaved(p)))
      .join("") || hint("Save a spot for your next date.")) +
    (saved.length
      ? primary("startPick", "Pick for us")
      : primary("discover", "Find a restaurant")) +
    '</section></div><div class="under"><section>' +
    row("memories", "<h2>Memories</h2>", photos.length ? "View all" : "") +
    (photos.length
      ? btn(
          "memories",
          photos
            .slice(0, 3)
            .map((f) => pic(f))
            .join(""),
          "strip",
          "View photos",
        )
      : hint("Photos from dinners together will collect here.")) +
    (active()
      ? row("workout", "Resume workout", esc(active().name), icon("Dumbbell"))
      : "") +
    "</section><section>" +
    row("together", "<h2>Together</h2>", "This week") +
    bothSummary() +
    row("month", "Monthly recap", "", icon("CalendarDays")) +
    row("year", "Our year", "", icon("BookOpen")) +
    "</section></div>"
  );
};
pages.memories = () =>
  topbar() +
  title("Memories") +
  cap("Our photo journal") +
  (memoryList().length
    ? '<div class="gallery">' +
      memoryList()
        .map((f) =>
          btn(
            "light:" + f.id,
            pic(f) +
              `<div class="line"><strong>${esc(f.title)}</strong><small>${pretty(f.date)}</small></div>`,
          ),
        )
        .join("") +
      "</div>"
    : hint("Open a shared visit and add a photo.")) +
  row("eats", "Browse dinners");
pages.together = () =>
  topbar() +
  title("Together") +
  cap("This week") +
  bothSummary() +
  (db.share.every(Boolean)
    ? "<h2>" +
      plural(
        commonDays().filter((d) => monday(d) === monday(offset())).length,
        "day",
      ) +
      " in common</h2>"
    : "") +
  cap("Recent activity") +
  [
    ...db.events.filter((e) => !e.workout),
    ...visible()
      .filter((v) => v.shared)
      .map((v) => ({
        date: v.date,
        user: v.owner,
        text: "logged " + v.restaurant,
        id: v.place,
      })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 10)
    .map((e) =>
      row(
        "place:" + e.id,
        nameOf(e.user) + " " + esc(e.text),
        pretty(e.date),
        icon("Heart"),
      ),
    )
    .join("") +
  btn("settings", "Manage sharing", "link");
pages.settings = () =>
  topbar() +
  title("Settings") +
  cap("Your profile") +
  row("rename", nameOf(me()), "Edit", icon("UserRound")) +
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
  cap("Privacy") +
  select("Training dates", "share", ["Private", "Shared"], +db.share[me()]) +
  hint(
    "Sharing includes all your training dates. Exercises, weights and reps stay private.",
  ) +
  line("Solo meals & photos", "Only you") +
  cap("Journal") +
  row("refresh", "Refresh journal", "", icon("RefreshCw")) +
  row("export", "Export my journal", "JSON", icon("ArrowUpFromLine")) +
  hint(
    "Includes visits and reviews you can see, saved places and your training. Photos are excluded.",
  ) +
  row("logout", "Sign out", "", "");
Object.assign(actions, {
  refresh: () => refresh(),
  reload: () => {
    dirty = false;
    location.reload();
  },
  logout: () => {
    if (saving) return notify("Still saving training. Try again in a moment.");
    if (dirty)
      return sheet(
        "Unsynced workout",
        hint(
          "Signing out now discards unsaved changes on this device. You can close this message and retry syncing first.",
        ),
        () => leave(),
        "Sign out and discard",
      );
    leave();
  },
  rename: () =>
    sheet(
      "Your name",
      field("First name", "nickname", db.names[me()], "", "required"),
      ({ nickname }) => {
        if (!nickname.trim()) return notify("Enter your name.");
        change(
          () =>
            checked(
              client
                .from("a2_profiles")
                .update({ nickname: nickname.trim() })
                .eq("user_id", activeId)
                .select()
                .single(),
            ),
          render,
          "Name saved",
        );
      },
    ),
  export: () => {
    const data = {
      name: db.names[me()],
      training: gymState(),
      visits: visible().map(
        ({ a2_photos, a2_reviews, photos, author_id, reviews, ...v }) => ({
          ...v,
          reviews: reviews.map((r, i) =>
            r
              ? {
                  by: db.names[i],
                  stars: r.stars,
                  note: r.note,
                  votes: r.votes,
                  would_return: r.would_return,
                }
              : null,
          ),
        }),
      ),
      saved: savedPlaces().map((p) => ({
        name: p.name,
        area: p.area,
        cuisine: p.cuisine,
        notes: p.picks.map((s) => s?.note),
      })),
    };
    const a = document.createElement("a");
    a.download = "A2-" + offset() + ".json";
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  },
});
