export const columns =
  "id,restaurant,area,cuisine,dishes,visited_on,shared,latitude,longitude";
export function localDate(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}
export function dinner(form, id) {
  const value = (k) => form.get(k)?.trim() || "";
  const dishes = value("dishes")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!value("restaurant") || !value("date") || dishes.length > 60)
    throw Error("invalid");
  return {
    id,
    restaurant: value("restaurant"),
    area: value("area") || null,
    cuisine: value("cuisine") || null,
    dishes,
    visited_on: value("date"),
    shared: value("visibility") === "both",
  };
}
export async function membership(db, user) {
  const own = () => db.from("a2_members").select("seat").maybeSingle();
  let result = await own();
  if (result.error || result.data) return result;
  const name =
    String(user.user_metadata?.given_name || "")
      .trim()
      .slice(0, 64) || "Member";
  result = await db
    .from("a2_members")
    .insert({ display_name: name })
    .select("seat")
    .single();
  if (result.error?.code === "23505") return own();
  return result;
}
export async function saveDinner(db, row) {
  const { error } = await db.from("a2_visits").insert(row);
  if (!error) return;
  if (error.code === "23505") {
    const check = await db
      .from("a2_visits")
      .select(columns)
      .eq("id", row.id)
      .single();
    if (
      !check.error &&
      Object.keys(row).every(
        (k) => JSON.stringify(row[k]) === JSON.stringify(check.data?.[k]),
      )
    )
      return;
  }
  throw error;
}
export async function saveRating(db, id, userId, previous, form, votes) {
  const values = {
    ...(votes ? { votes } : {}),
    stars: Number(form.get("stars")),
    note: form.get("note").trim(),
    would_return: { yes: true, no: false }[form.get("again")] ?? null,
  };
  const table = db.from("a2_reviews");
  const write = previous
    ? table.update(values).eq("visit_id", id).eq("author_id", userId)
    : table.insert({ visit_id: id, ...values });
  const { error } = await write.select("stars").single();
  if (error) throw error;
}
