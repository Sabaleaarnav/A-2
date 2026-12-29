let monthOffset = 0,
  groupPeriod = 0,
  muscle = 0,
  recordId = 0,
  filterMuscle = -1,
  searchExercise = "";
const active = () => db.active[me()];
const factor = () => (db.units === "kg" ? 0.45359237 : 1);
const displayWeight = (n) => Math.round(n * factor() * 10) / 10;
const weight = (n) => displayWeight(n).toLocaleString("en-US") + " " + db.units;
const clock = (seconds) =>
  [Math.floor(seconds / 60), seconds % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
const elapsed = () => Math.floor((Date.now() - active().start) / 1000);
const bar = (n) => `<div class="bar"><i style="width:${n}%"></i></div>`;
const historyFor = (id) =>
  sessions().flatMap((s) =>
    s.sets.filter((x) => x.id === id).map((x) => ({ ...x, date: s.date })),
  );
const bestFor = (id) =>
  historyFor(id).sort((a, b) => b.weight - a.weight || b.reps - a.reps)[0];
const performance = (s) =>
  s ? weight(s.weight) + " × " + s.reps : "No sets yet";
function breakdown(month = false) {
  const filtered = sessions().filter((s) =>
    month
      ? s.date.slice(0, 7) === offset().slice(0, 7)
      : monday(s.date) === monday(offset()),
  );
  return groups
    .map((name, i) => {
      const days = new Set(),
        counts = {};
      let total = 0;
      for (const session of filtered)
        for (const set of session.sets) {
          if (!db.exercises[set.id].muscles.includes(i)) continue;
          days.add(session.date);
          total++;
          counts[set.id] = (counts[set.id] || 0) + 1;
        }
      return { name, i, days: days.size, counts, total };
    })
    .sort((a, b) => b.total - a.total);
}
function muscleRows(list, details = false) {
  return list
    .map((g) =>
      btn(
        (details ? "muscle" : "showMuscle") + ":" + g.i,
        `<div class="grow">${g.name}${bar((g.total / Math.max(1, list[0].total)) * 100)}</div>${details ? `<small>${g.days}d</small>` : ""}<small>${plural(g.total, "set")}</small>`,
        "muscle " + (details && muscle === g.i ? "chosen" : ""),
      ),
    )
    .join("");
}
pages.train = () => {
  const days = weekDays(),
    goal = db.goals[me()],
    percent = Math.round((days.length / goal) * 100),
    routine = db.routines[db.plan[me()]];
  const count = [...daysFor()].filter(
    (d) => d.slice(0, 7) === offset().slice(0, 7),
  ).length;
  return (
    topbar(ib("attendance", "CalendarDays", "Attendance"), false) +
    title("Train") +
    `<div class="spread"><section>${btn("attendance", `<div class="grow">This week<h2>${days.length} of ${plural(goal, "day")}</h2></div><div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" stroke="var(--rule)"/><circle cx="50" cy="50" r="44" stroke="currentColor" pathLength="100" stroke-dasharray="${Math.min(percent, 100)} 100" stroke-linecap="round"/></svg>${percent}%</div>`, "week")}
 <div class="weekdays">${[..."MTWTFSS"]
   .map((letter, i) => {
     const done = days.includes(offset(i, dateOf(monday(offset()))));
     return `<div><i class="${done ? "solid" : ""}">${done ? icon("Check", 16) : ""}</i>${letter}</div>`;
   })
   .join("")}</div>
 ${btn("attendance", `<span><b>${count}</b> ${count === 1 ? "day" : "days"} this month</span><span><b>${streak()}</b> week streak</span>`, "stats")}
 ${row("muscles", "<b>Muscle groups</b>", "All")}${muscleRows(breakdown().slice(0, 3))}
 </section><section>${cap(active() ? "In progress" : "Next routine")}${row(active() ? "workout" : "routines", `<h2>${esc(active()?.name || routine.name)}</h2>`, (active()?.blocks || routine.ids).length + " exercises")}
 ${primary("start", active() ? "Resume workout" : "Start workout")}
 ${active() ? "" : btn("empty", "Start empty workout", "link")}
 ${row("routines", "Routines", "", icon("Dumbbell")) + row("exercises", "Exercise library", "", icon("BookOpen")) + row("records", "Personal records", "", icon("Trophy")) + row("attendance", "Attendance", "", icon("CalendarDays"))}
 </section></div>`
  );
};
pages.routines = () =>
  topbar(ib("routine", "Plus", "Create routine")) +
  title("Routines") +
  cap("Your templates") +
  db.routines
    .map((r, i) =>
      row(
        "routine:" + i,
        `<strong>${esc(r.name)}</strong><small>${plural(r.ids.length, "exercise")}</small>`,
        i === db.plan[me()] ? "Up next" : "",
        icon("Dumbbell", 28),
      ),
    )
    .join("") +
  (sessions().length
    ? cap("Last workout") +
      row("repeat", esc(sessions()[0].name), "Repeat", icon("Repeat2"))
    : "") +
  row("exercises", "Exercise library", "", icon("BookOpen")) +
  primary("empty", active() ? "Resume workout" : "Start empty workout");
function exerciseList() {
  return (
    db.exercises
      .map((e, i) => {
        if (
          !e.name.toLowerCase().includes(searchExercise.toLowerCase()) ||
          (filterMuscle !== -1 && !e.muscles.includes(filterMuscle))
        )
          return "";
        return row(
          "addExercise:" + i,
          `<strong>${esc(e.name)}</strong><small>${e.muscles.map((m) => groups[m]).join(" · ")}</small>`,
          "",
          "",
          icon("Plus"),
        );
      })
      .join("") || hint("No matches. Create your own exercise below.")
  );
}
pages.exercises = () =>
  topbar(ib("custom", "Plus", "Create exercise")) +
  title("Exercises") +
  `<input id="exerciseQuery" type="search" aria-label="Find exercise" placeholder="Find an exercise" value="${esc(searchExercise)}">` +
  select(
    "Muscle group",
    "filter",
    [[-1, "All"], ...groups.map((g, i) => [i, g])],
    filterMuscle,
  ) +
  hint(
    active()
      ? "Tap an exercise to add it to this workout."
      : "Tap an exercise to start a workout with it.",
  ) +
  `<div id="exerciseList">${exerciseList()}</div>` +
  btn("custom", "+ Create exercise", "link");
function block(id, n = 3) {
  const e = db.exercises[id],
    last = historyFor(id)[0] || e;
  return {
    id,
    previous: historyFor(id)[0],
    sets: Array.from({ length: n }, () => ({
      weight: last.weight,
      reps: last.reps,
      done: false,
    })),
  };
}
function startSession(name, ids) {
  if (!active())
    db.active[me()] = {
      name,
      blocks: ids.map((i) => block(i)),
      start: Date.now(),
      date: offset(),
      rest: 0,
    };
  save();
  go("workout");
}
function setRow(b, i, s, j) {
  const attr = `data-block="${i}" data-index="${j}" type="number" min="0"`;
  return `<div class="set"><span>${j + 1}</span><small>${b.previous ? displayWeight(b.previous.weight) + " × " + b.previous.reps : "—"}</small>
 <input aria-label="${esc(db.exercises[b.id].name)} set ${j + 1} weight" ${attr} step="any" inputmode="decimal" data-key="weight" value="${s.weight === null ? "" : displayWeight(s.weight)}">
 <input aria-label="${esc(db.exercises[b.id].name)} set ${j + 1} reps" ${attr} inputmode="numeric" data-key="reps" value="${s.reps ?? ""}">
 ${btn("done:" + i + ":" + j, icon("Check", 16), "tick " + (s.done ? "solid" : ""), s.done ? "Undo set" : "Complete set")}</div>`;
}
function restTime() {
  return Math.max(0, Math.ceil((active().rest - Date.now()) / 1000));
}
pages.workout = () => {
  const a = active();
  if (!a) return pages.train();
  return (
    topbar(
      `<b id="elapsed">${clock(elapsed())}</b>${btn("finish", "Finish", "text")}`,
    ) +
    title(esc(a.name)) +
    `<label class="line">Workout date<input type="date" value="${esc(a.date || offset())}" max="${offset()}" data-set="workDate"></label>` +
    `<div id="rest" class="line" ${restTime() ? "" : "hidden"}>${icon("Timer")} Rest <b id="countdown">${clock(restTime())}</b>${btn("skip", "Skip", "text")}</div>` +
    a.blocks
      .map(
        (
          b,
          i,
        ) => `<section class="block"><div class="flex"><strong class="grow">${esc(db.exercises[b.id].name)}</strong>${ib("removeBlock:" + i, "Trash2", "Remove exercise")}</div><div class="set labels"><span>Set</span><span>Last time</span><span>${db.units}</span><span>Reps</span></div>
 ${b.sets.map((s, j) => setRow(b, i, s, j)).join("")}
 <div class="flex">${btn("moreSet:" + i, "+ Add set", "text")}<span class="grow"></span>${b.sets.length > 1 ? btn("lessSet:" + i, "− Last set", "text") : ""}</div></section>`,
      )
      .join("") +
    btn("exercises", "+ Add exercise", "outline") +
    primary("logSet", "Log set") +
    btn("discard", "Discard workout", "link")
  );
};
setInterval(() => {
  if (!db || page !== "workout" || !active() || !$("#elapsed")) return;
  $("#elapsed").textContent = clock(elapsed());
  $("#rest").hidden = !restTime();
  $("#countdown").textContent = clock(restTime());
}, 500);
function sessionDetails(s) {
  const ids = [...new Set(s.sets.map((x) => x.id))];
  return (
    hint(pretty(s.date) + " · " + clock(s.seconds)) +
    ids
      .map((id) =>
        line(
          esc(db.exercises[id].name),
          s.sets
            .filter((x) => x.id === id)
            .map(performance)
            .join("<br>"),
        ),
      )
      .join("") +
    line("Total volume", weight(volume(s.sets)))
  );
}
pages.attendance = () => {
  const today = new Date(),
    date = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const start = (date.getDay() + 6) % 7,
    n = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const prefix = dateKey(date).slice(0, 7),
    days = daysFor();
  const month = sessions().filter((s) => s.date.startsWith(prefix));
  return (
    topbar() +
    title("Attendance") +
    `<div class="flex">${ib("monthStep:-1", "ChevronLeft", "Previous month")}<strong class="grow center">${pretty(dateKey(date), { month: "long", year: "numeric" })}</strong>${ib("monthStep:1", "ChevronRight", "Next month")}</div>
 <div class="calendar">${[..."MTWTFSS"].map((s) => "<small>" + s + "</small>").join("")}${"<span></span>".repeat(start)}${Array.from(
   { length: n },
   (_, i) => {
     const key = offset(i, date);
     return days.has(key)
       ? btn("day:" + key, i + 1, "solid", "Sessions " + key)
       : "<span>" + (i + 1) + "</span>";
   },
 ).join("")}</div>` +
    line("Days trained", new Set(month.map((s) => s.date)).size) +
    line("Current streak", plural(streak(), "week")) +
    line(
      "Monthly volume",
      weight(month.reduce((n, s) => n + volume(s.sets), 0)),
    ) +
    line(
      "Time trained",
      Math.round(month.reduce((n, s) => n + s.seconds, 0) / 60) + " min",
    ) +
    cap("Sessions") +
    (month
      .map((s) =>
        row("session:" + db.sessions.indexOf(s), esc(s.name), pretty(s.date)),
      )
      .join("") || hint("No workouts logged this month."))
  );
};
pages.muscles = () => {
  const list = breakdown(groupPeriod),
    selected = list.find((g) => g.i === muscle);
  return (
    topbar() +
    title("Muscles") +
    segments(["This week", "This month"], groupPeriod, "period") +
    cap("Working sets") +
    muscleRows(list, true) +
    `<h2>${selected.name}</h2>` +
    (Object.entries(selected.counts)
      .map(([i, n]) =>
        row("record:" + i, esc(db.exercises[i].name), plural(n, "set")),
      )
      .join("") || hint("No sets for this muscle yet.")) +
    hint(
      "Each set counts toward every listed muscle. Days count unique training dates.",
    )
  );
};
pages.records = () => {
  const best = bestFor(recordId),
    history = historyFor(recordId),
    dates = [...new Set(history.map((h) => h.date))].slice(0, 7).reverse();
  const values = dates.map((d) =>
      Math.max(...history.filter((h) => h.date === d).map((h) => h.weight)),
    ),
    min = Math.min(...values),
    max = Math.max(...values);
  const points = values.map((v, i) => [
    15 + (i * 300) / Math.max(1, values.length - 1),
    100 - (82 * (v - min)) / Math.max(max - min, 1),
  ]);
  return (
    topbar() +
    title("Records") +
    select(
      "Exercise",
      "record",
      db.exercises.map((e) => e.name),
      recordId,
    ) +
    `<h2>${performance(best)}</h2>` +
    (best
      ? hint("Heaviest set · " + pretty(best.date)) +
        `<svg class="plot" viewBox="0 0 330 143" role="img" aria-label="Highest weight per session date"><path d="M10 18H320M10 59H320M10 100H320" stroke="var(--rule)"/><polyline points="${points.join(" ")}" stroke="currentColor" stroke-width="2.5" fill="none"/>${points.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4" fill="currentColor"/><text x="${x}" y="127" text-anchor="middle" font-size="12">${dates[i].slice(5).replace("-", "/")}</text>`).join("")}</svg>`
      : "") +
    line(
      "Lifetime volume",
      weight(sessions().reduce((sum, s) => sum + volume(s.sets), 0)),
    ) +
    cap("Personal bests") +
    db.exercises
      .map((e, i) =>
        bestFor(i)
          ? row("record:" + i, esc(e.name), performance(bestFor(i)))
          : "",
      )
      .join("")
  );
};
function finish() {
  const a = active(),
    sets = a.blocks.flatMap((b) =>
      b.sets
        .filter((s) => s.done)
        .map((s) => ({ id: b.id, weight: s.weight, reps: s.reps })),
    );
  if (!sets.length) return notify("Complete at least one set first.");
  const prs = [
    ...new Set(
      sets
        .filter((s) => {
          const best = bestFor(s.id);
          return (
            !best ||
            s.weight > best.weight ||
            (s.weight === best.weight && s.reps > best.reps)
          );
        })
        .map((s) => s.id),
    ),
  ];
  const session = {
    user: me(),
    name: a.name,
    date: a.date || offset(),
    seconds: elapsed(),
    sets,
  };
  sheet(
    "Finish workout?",
    hint("Only checked sets will be saved.") +
      line("Completed sets", sets.length) +
      line("Volume", weight(volume(sets))) +
      line("Personal records", prs.length),
    () => {
      db.sessions.unshift(session);
      db.sessions.sort((a, b) => b.date.localeCompare(a.date));
      db.active[me()] = null;

      recordId = prs[0] ?? sets[0].id;
      save();
      root("train");
      go("records");
      notify("Workout complete · " + plural(prs.length, "PR"));
    },
    "Save workout",
  );
}
Object.assign(actions, {
  start: () => {
    const r = db.routines[db.plan[me()]];
    startSession(r.name, r.ids);
  },
  empty: () => startSession("Free workout", []),
  repeat: () => {
    const s = sessions()[0];
    startSession(s.name, [...new Set(s.sets.map((x) => x.id))]);
  },
  routine: (id) => {
    const r = db.routines[id];
    if (r)
      return sheet(
        esc(r.name),
        r.ids.map((i) => line(esc(db.exercises[i].name), "3 sets")).join("") +
          btn("choose:" + id, "Set as next routine", "link") +
          primary(
            "begin:" + id,
            active() ? "Resume current workout" : "Start workout",
          ),
      );
    sheet(
      "New routine",
      field("Routine name", "name", "", "Leg day", "required") +
        cap("Exercises") +
        db.exercises
          .map(
            (e, i) =>
              `<label class="line">${esc(e.name)}<input type="checkbox" name="ex${i}"></label>`,
          )
          .join(""),
      (v) => {
        const ids = db.exercises.map((_, i) => i).filter((i) => v["ex" + i]);
        if (!ids.length) return notify("Select at least one exercise.");
        db.plan[me()] = db.routines.push({ name: v.name, ids }) - 1;
        update("Routine saved");
      },
    );
  },
  choose: (i) => {
    db.plan[me()] = +i;
    update("Next routine updated");
  },
  begin: (i) => {
    if (!active()) db.plan[me()] = +i;
    actions.start();
  },
  custom: () =>
    sheet(
      "New exercise",
      field("Name", "name", "", "Exercise name", "required") +
        `<label>Muscle group<select name="muscle">${options(groups, 0)}</select></label>`,
      (v) => {
        db.exercises.push({
          name: v.name,
          muscles: [+v.muscle],
          weight: 0,
          reps: 10,
        });
        filterMuscle = -1;
        searchExercise = "";
        update("Exercise added");
      },
    ),
  addExercise: (i) => {
    if (!active()) return startSession("Free workout", [+i]);
    active().blocks.push(block(+i));
    save();
    if (stack.at(-1)?.[0] === "workout") back();
    else go("workout");
  },
  removeBlock: (i) =>
    sheet(
      "Remove exercise?",
      hint(
        "All sets for this exercise in the current workout will be removed.",
      ),
      () => {
        active().blocks.splice(i, 1);
        update();
      },
      "Remove",
    ),
  moreSet: (i) => {
    const sets = active().blocks[i].sets;
    sets.push({ ...sets.at(-1), done: false });
    update();
  },
  lessSet: (i) => {
    const sets = active().blocks[i].sets;
    if (sets.at(-1).done) return notify("Uncheck the last set to remove it.");
    sets.pop();
    update();
  },
  done: (i, j) => {
    const s = active().blocks[i].sets[j];
    if (
      s.weight === null ||
      !Number.isFinite(s.weight) ||
      s.weight < 0 ||
      !Number.isInteger(s.reps) ||
      s.reps <= 0
    )
      return notify("Enter a weight and positive whole reps.");
    s.done = !s.done;
    active().rest = s.done ? Date.now() + 90000 : 0;
    update();
  },
  logSet: () => {
    for (const [i, b] of active().blocks.entries()) {
      const j = b.sets.findIndex((s) => !s.done);
      if (j >= 0) return actions.done(i, j);
    }
    if (!active().blocks.length) return go("exercises");
    finish();
  },
  finish,
  skip: () => {
    active().rest = 0;
    update();
  },
  discard: () =>
    sheet(
      "Discard workout?",
      hint("This will remove the current session."),
      () => {
        db.active[me()] = null;
        save();
        root("train");
      },
      "Discard",
    ),
  monthStep: (i) => {
    monthOffset += +i;
    render();
  },
  session: (i) => {
    const s = db.sessions[i];
    sheet(esc(s.name), sessionDetails(s));
  },
  day: (d) =>
    sheet(
      pretty(d),
      sessions()
        .filter((s) => s.date === d)
        .map((s) => `<strong>${esc(s.name)}</strong>` + sessionDetails(s))
        .join(""),
    ),
  showMuscle: (i) => {
    muscle = +i;
    groupPeriod = 0;
    go("muscles");
  },
  muscle: (i) => {
    muscle = +i;
    render();
  },
  period: (i) => {
    groupPeriod = +i;
    render();
  },
  record: (i) => {
    recordId = +i;
    if (page === "records") {
      render();
      window.scrollTo(0, 0);
    } else go("records");
  },
});
changes.filter = (v) => {
  filterMuscle = +v;
  render();
};
changes.record = (v) => {
  recordId = +v;
  render();
};
document.addEventListener("input", (e) => {
  const t = e.target;
  if (db && t.id === "exerciseQuery") {
    searchExercise = t.value;
    $("#exerciseList").innerHTML = exerciseList();
  }
  if (db && t.dataset.key && active()) {
    const { block, index, key } = t.dataset,
      s = active().blocks[block].sets[index];
    s[key] =
      t.value === ""
        ? null
        : t.valueAsNumber / (key === "weight" ? factor() : 1);
    if (s.done) {
      s.done = false;
      t.closest(".set").querySelector(".tick").classList.remove("solid");
      t.closest(".set")
        .querySelector(".tick")
        .setAttribute("aria-label", "Complete set");
    }
    save();
  }
});

changes.workDate = (v) => {
  if (v && v <= offset()) {
    active().date = v;
    save();
  } else render();
};
