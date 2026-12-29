let periodStep = 0;
actions.periodStep = (step) => {
  periodStep += Number(step);
  render();
};
actions.month = () => {
  periodStep = 0;
  go("month");
};
actions.year = () => {
  periodStep = 0;
  go("year");
};
function recap(year) {
  const d = new Date();
  const anchor = dateKey(
    new Date(
      d.getFullYear() + (year ? periodStep : 0),
      year ? 0 : d.getMonth() + periodStep,
      1,
    ),
  );
  const period = anchor.slice(0, year ? 4 : 7);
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
    topbar() +
    `<div class="flex">${ib("periodStep:-1", "ChevronLeft", "Previous period")}<strong class="grow center">${year ? period : pretty(anchor, { month: "long", year: "numeric" })}</strong>${periodStep < 0 ? ib("periodStep:1", "ChevronRight", "Next period") : ""}</div>` +
    title(year ? "Our year" : pretty(anchor, { month: "long" })) +
    (visits.flatMap((v) => v.photos)[0]
      ? pic(visits.flatMap((v) => v.photos)[0], "banner")
      : cover()) +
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
    line(
      "Your training days",
      [...daysFor()].filter((k) => k.startsWith(period)).length,
    ) +
    line(
      "Your volume",
      weight(
        sessions()
          .filter((s) => s.date.startsWith(period))
          .reduce((n, s) => n + volume(s.sets), 0),
      ),
    ) +
    primary(year ? "memories" : "year", year ? "View memories" : "See our year")
  );
}
pages.month = () => recap(false);
pages.year = () => recap(true);
