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
function initialGym() {
  const exercises = [
    ["Barbell squat", [0, 1], 0, 8],
    ["Hip thrust", [1], 0, 10],
    ["Romanian deadlift", [2, 1], 0, 8],
    ["Leg extension", [0], 0, 10],
    ["Calf raise", [3], 0, 12],
    ["Bench press", [4, 6], 0, 8],
    ["Shoulder press", [5], 0, 8],
    ["Triceps pushdown", [6], 0, 10],
    ["Lat pulldown", [7], 0, 10],
    ["Dumbbell curl", [8], 0, 10],
    ["Cable row", [7], 0, 10],
    ["Cable crunch", [9], 0, 12],
  ].map(([name, muscles, weight, reps]) => ({ name, muscles, weight, reps }));
  const routines = [
    { name: "Lower body", ids: [0, 1, 2, 3, 4] },
    { name: "Push", ids: [5, 6, 7] },
    { name: "Pull", ids: [8, 9, 10] },
  ];

  for (const [name, ...muscles] of [
    ["Leg press", 0, 1],
    ["Bulgarian split squat", 0, 1],
    ["Leg curl", 2],
    ["Glute kickback", 1],
    ["Deadlift", 2, 1, 7],
    ["Incline dumbbell press", 4, 5, 6],
    ["Lateral raise", 5],
    ["Pull-up", 7, 8],
    ["Push-up", 4, 6],
    ["Goblet squat", 0, 1],
    ["Hammer curl", 8],
    ["Face pull", 5, 7],
    ["Dumbbell row", 7, 8],
    ["Dips", 4, 6],
    ["Chest fly", 4],
    ["Reverse lunge", 0, 1],
    ["Hanging leg raise", 9],
    ["Hip abduction", 1],
  ])
    exercises.push({ name, muscles, weight: 0, reps: 10 });
  return {
    exercises,
    routines,
    sessions: [],
    active: null,
    plan: 0,
    units: "lb",
    goal: 3,
    share: false,
  };
}
let db = null;
const me = () => db.user,
  other = () => 1 - me();
const visible = () =>
  db.visits
    .filter((v) => v.solo === null || v.solo === me())
    .sort((a, b) => b.date.localeCompare(a.date));
const visitsAt = (id) => visible().filter((v) => v.place === id);
const sessions = (u = me()) => db.sessions.filter((s) => s.user === u);
const daysFor = (u = me()) =>
  new Set(u === me() ? sessions().map((s) => s.date) : db.partnerDates);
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
  return Object.values(db.places).filter(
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
