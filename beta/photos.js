const bucket = () => client.storage.from("a2-memories");
const imageCache = new Map();
const pic = (f, cls = "", alt = "") =>
  f
    ? `<img class="photo ${cls}" alt="${esc(alt)}" data-photo="${esc(f.id)}">`
    : `<span aria-hidden="true" class="emptyArt ${cls}">${icon("Utensils", 24)}</span>`;
const findPhoto = (id) =>
  db?.visits.flatMap((v) => v.photos).find((f) => f.id === id);
function releasePhotos() {
  for (const val of imageCache.values())
    if (typeof val === "string") URL.revokeObjectURL(val);
  imageCache.clear();
}
async function downloadPhoto(f) {
  if (imageCache.has(f.id)) return imageCache.get(f.id);
  const version = epoch;
  const req = checked(bucket().download(f.path))
    .then((blob) => {
      if (version !== epoch) return "";
      const object = URL.createObjectURL(blob);
      imageCache.set(f.id, object);
      if (imageCache.size > 60) {
        const first = imageCache.keys().next().value;
        const entry = imageCache.get(first);
        if (typeof entry === "string") {
          URL.revokeObjectURL(entry);
          imageCache.delete(first);
        }
      }
      return object;
    })
    .catch(() => {
      imageCache.delete(f.id);
      return "";
    });
  imageCache.set(f.id, req);
  return req;
}
async function loadPhoto(img) {
  const f = findPhoto(img.dataset.photo);
  if (!f) return;
  const src = await downloadPhoto(f);
  if (img.isConnected && src) img.src = src;
  else img.alt = "Photo unavailable. Tap to retry.";
}
const observer =
  typeof IntersectionObserver !== "undefined"
    ? new IntersectionObserver(
        (entries) => {
          for (const e of entries)
            if (e.isIntersecting) {
              observer.unobserve(e.target);
              loadPhoto(e.target);
            }
        },
        { rootMargin: "250px" },
      )
    : null;
function hydratePhotos(el) {
  if (el === main) observer?.disconnect();
  for (const img of el.querySelectorAll("[data-photo]"))
    observer ? observer.observe(img) : loadPhoto(img);
}
async function compressPhoto(file) {
  if (!file || file.size > 35000000) throw Error("size");
  const img = new Image(),
    url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const scale = Math.min(
      1,
      1800 / Math.max(img.naturalWidth, img.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d", { alpha: false });
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.83),
    );
    canvas.width = canvas.height = 1;
    if (!blob || blob.size > 5242880) throw Error("size");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function uploadPhoto(visit, file) {
  const id = uid(),
    path = [visit, activeId, id + ".jpg"].join("/"),
    version = epoch;
  const body = await compressPhoto(file);
  if (version !== epoch) return;
  await checked(
    bucket().upload(path, body, {
      contentType: "image/jpeg",
      cacheControl: "0",
      upsert: false,
    }),
  );
  if (version !== epoch) return;
  const { error } = await client
    .from("a2_photos")
    .insert({ visit_id: visit, id });
  if (error) {
    const lookup = await client
      .from("a2_photos")
      .select("id")
      .eq("id", id)
      .maybeSingle();
    if (lookup.data) return;
    if (!lookup.error) await bucket().remove([path]);
    throw error;
  }
}
const uploadInput = (id = "") =>
  `<label class="outline upload">${icon("Camera", 19)} Add photos<input type="file" accept="image/*" multiple data-upload="${esc(id)}" aria-label="Add photos"></label><small id="files"></small>`;
function photoStrip(v) {
  return (
    (v.photos.length
      ? '<div class="roll">' +
        v.photos
          .map((f, i) =>
            btn(
              "light:" + f.id,
              pic(f, "feature", v.restaurant) +
                `<small>${nameOf(f.user)} · ${i + 1} / ${v.photos.length}</small>`,
            ),
          )
          .join("") +
        "</div>"
      : "") + uploadInput(v.id)
  );
}
async function addFiles(id, files) {
  let failures = 0;
  for (const [i, file] of files.entries()) {
    if (!db) break;
    notify("Adding photo " + (i + 1) + " of " + files.length + "…");
    try {
      await uploadPhoto(id, file);
    } catch {
      failures++;
    }
  }
  return failures;
}
document.addEventListener("change", (e) => {
  const t = e.target;
  if (!db || !t.hasAttribute("data-upload") || !t.files.length) return;
  const files = Array.from(t.files);
  if (!t.dataset.upload) {
    $("#files").textContent = plural(files.length, "photo") + " selected";
    return;
  }
  change(
    () => addFiles(t.dataset.upload, files),
    (n) => {
      render();
      notify(
        n
          ? plural(n, "photo") + " failed. Try again with a smaller image."
          : "Photos added",
      );
    },
  );
});
actions.light = (id) => {
  const f = findPhoto(id);
  if (!f) return;
  const v = visitBy(f.visit);
  sheet(
    esc(v.restaurant),
    pic(f, "fullPhoto") +
      hint(nameOf(f.user) + " · " + pretty(v.date)) +
      row("visit:" + v.id, "View dinner") +
      (f.user === me() ? btn("removePhoto:" + id, "Remove photo", "link") : ""),
  );
};
actions.removePhoto = (id) =>
  sheet(
    "Remove photo?",
    hint("This permanently removes your photo from this dinner."),
    () => {
      const f = findPhoto(id);
      if (!f || f.user !== me()) return;
      change(
        async () => {
          await checked(bucket().remove([f.path]));
          await checked(client.from("a2_photos").delete().eq("id", id));
        },
        () => render(),
        "Photo removed",
      );
    },
    "Remove",
  );
