// Fictional, device-local demo. Display names are editable in Settings.
const defaults = ["Avery", "Arlo"];
const groups = [
  "Quads",
  "Glutes",
  "Hamstrings",
  "Calves",
  "Chest",
  "Shoulders",
  "Triceps",
  "Back",
  "Biceps",
  "Core",
];
const dateKey = (d) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
function offset(days = 0, from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return dateKey(d);
}
const dateOf = (s) => new Date(s + "T12:00:00");
const pretty = (s, format = { month: "short", day: "numeric" }) =>
  dateOf(s).toLocaleDateString("en-US", format);
const monday = (s) => offset(-((dateOf(s).getDay() + 6) % 7), dateOf(s));
function seed() {
  const places = [
    ["Lilia", "Williamsburg", "Italian", "pasta", 0.4, 43, 55],
    ["Via Carota", "West Village", "Italian", "via", 2.2, 21, 27],
    ["Misi", "Williamsburg", "Italian", "misi", 1.2, 67, 77],
    ["Win Son", "Brooklyn", "Taiwanese", "bun", 0.8, 73, 21],
    ["Estela", "SoHo", "Mediterranean", "wine", 2.8, 31, 85],
    ["Sunday Coffee", "Brooklyn", "Café", "coffee", 1.5, 85, 48],
  ].map(([name, area, cuisine, img, miles, x, y], id) => ({
    id,
    name,
    area,
    cuisine,
    img,
    miles,
    x,
    y,
    saved: [[], [0, 1], [0], [1], [0], []][id],
  }));
  const exercises = [
    ["Barbell squat", [0, 1], 135, 8],
    ["Hip thrust", [1], 155, 10],
    ["Romanian deadlift", [2, 1], 125, 8],
    ["Leg extension", [0], 90, 10],
    ["Calf raise", [3], 90, 12],
    ["Bench press", [4, 6], 115, 8],
    ["Shoulder press", [5], 45, 8],
    ["Triceps pushdown", [6], 40, 10],
    ["Lat pulldown", [7], 90, 10],
    ["Dumbbell curl", [8], 25, 10],
    ["Cable row", [7], 85, 10],
    ["Cable crunch", [9], 60, 12],
  ].map(([name, muscles, weight, reps]) => ({ name, muscles, weight, reps }));
  const routines = [
    { name: "Lower body", ids: [0, 1, 2, 3, 4] },
    { name: "Push", ids: [5, 6, 7] },
    { name: "Pull", ids: [8, 9, 10] },
  ];
  const visits = [
    [
      0,
      -2,
      "toast",
      "Agnolotti,Rigatoni",
      "Get the agnolotti again.",
      "Loved the pasta. Skip the starter.",
      5,
      4,
    ],
    [
      2,
      -9,
      "misi",
      "Ricotta toast",
      "Best part of the night.",
      "Worth the wait.",
      4,
      5,
    ],
    [
      1,
      -17,
      "via",
      "Cacio e pepe",
      "Sit outside next time.",
      "Loved the pepper.",
      5,
      4,
    ],
    [
      3,
      -20,
      "pancake",
      "Scallion pancake",
      "",
      "Get the scallion pancake.",
      0,
      4,
      1,
    ],
    [0, -32, "pasta", "Agnolotti", "Perfect pasta.", "Would go back.", 5, 4],
    [0, -53, "lilia", "Rigatoni", "So good.", "Great date spot.", 4, 5],
  ].map(([place, days, photo, order, a, b, sa, sb, solo = null], i) => ({
    id: i,
    place,
    date: offset(days),
    photos: [photo],
    dishes: order.split(",").map((name) => ({ name, who: solo ?? 2 })),
    solo,
    reviews: [
      sa ? { stars: sa, note: a } : null,
      sb ? { stars: sb, note: b } : null,
    ],
  }));
  const sessions = [];
  for (let user = 0; user < 2; user++)
    for (let week = 5; week >= 0; week--) {
      const days = user ? [0, 2, 4] : [0, 3, 4];
      days.forEach((day, i) => {
        const date = offset(day - week * 7, dateOf(monday(offset())));
        if (date > offset()) return;
        const routine = routines[(i + 1) % 3];
        sessions.unshift({
          date,
          user,
          name: routine.name,
          seconds: 2340,
          sets: routine.ids.flatMap((id) =>
            Array.from({ length: 3 }, () => ({
              id,
              weight: exercises[id].weight - week * 2.5,
              reps: exercises[id].reps,
            })),
          ),
        });
      });
    }
  return {
    names: [...defaults],
    user: 1,
    units: "lb",
    goals: [3, 4],
    share: [true, true],
    places,
    exercises,
    routines,
    visits,
    sessions,
    events: [],
    active: [null, null],
    plan: [0, 0],
  };
}
const storageKey = "a2-journal-v1";
function restore() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || seed();
  } catch {
    return seed();
  }
}
let db = restore();
const me = () => db.user,
  other = () => 1 - me();
const visible = () =>
  db.visits
    .filter((v) => v.solo === null || v.solo === me())
    .sort((a, b) => b.date.localeCompare(a.date));
const visitsAt = (id) => visible().filter((v) => v.place === id);
const sessions = (u = me()) => db.sessions.filter((s) => s.user === u);
const daysFor = (u = me()) => new Set(sessions(u).map((s) => s.date));
function weekDays(u = me(), date = offset()) {
  const start = monday(date);
  return [...daysFor(u)].filter((d) => monday(d) === start);
}
function streak() {
  let count = 0,
    d = monday(offset());
  if (!weekDays(me(), d).length) d = offset(-7, dateOf(d));
  while (weekDays(me(), d).length) {
    count++;
    d = offset(-7, dateOf(d));
  }
  return count;
}
function matchesFor(source, cuisine) {
  return db.places.filter(
    (p) =>
      (source === "All saved"
        ? p.saved.length
        : source === "Both saved"
          ? p.saved.length === 2
          : p.saved.includes(Number(source))) &&
      (cuisine === "Any cuisine" || p.cuisine === cuisine),
  );
}
const volume = (sets) => sets.reduce((sum, s) => sum + s.weight * s.reps, 0);
function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(db));
    return true;
  } catch {
    notify("Storage full or unavailable. Changes are in memory only.");
    return false;
  }
}
