import L from "leaflet";
let mapInstance = null,
  results = [],
  lastSearch = 0,
  searching = false,
  searchError = "";
const located = (p) => p?.latitude != null && p?.longitude != null;
function locationInputs(p) {
  return `<details class="location" ${located(p) ? "open" : ""}><summary>${icon("MapPin", 18)} Map pin · optional</summary>
 <small>Search by name, use GPS at the restaurant or enter coordinates. The pin follows this entry’s visibility.</small>
 ${btn("findPin", "Find a restaurant", "outline")}<div class="flex">${btn("gps", "Use my location", "text")}${btn("clearGPS", "Clear", "text")}</div>
 <div class="pair"><label>Latitude<input type="number" min="-90" max="90" step="any" name="latitude" value="${esc(p.latitude ?? "")}"></label><label>Longitude<input type="number" min="-180" max="180" step="any" name="longitude" value="${esc(p.longitude ?? "")}"></label></div></details>`;
}
function coordinates(f) {
  const a = f.get("latitude"),
    o = f.get("longitude");
  if (!a && !o) return { latitude: null, longitude: null };
  if (
    !a ||
    !o ||
    !Number.isFinite(+a) ||
    !Number.isFinite(+o) ||
    Math.abs(+a) > 90 ||
    Math.abs(+o) > 180
  ) {
    notify("Enter both coordinates or clear the pin.");
    return null;
  }
  return { latitude: +a, longitude: +o };
}
function gps() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject();
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          latitude: +p.coords.latitude.toFixed(5),
          longitude: +p.coords.longitude.toFixed(5),
        }),
      reject,
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 },
    );
  });
}
actions.clearGPS = () => {
  $('[name="latitude"]').value = $('[name="longitude"]').value = "";
};
actions.gps = async () => {
  const field = $('[name="latitude"]');
  notify("Finding your location…");
  try {
    const point = await gps();
    if (!field.isConnected) return;
    field.value = point.latitude;
    $('[name="longitude"]').value = point.longitude;
    notify("Pin ready. Save to keep it.");
  } catch {
    notify("Location unavailable. Enter coordinates or skip the pin.");
  }
};
pages.pinEdit = () =>
  topbar() +
  title("Edit pin") +
  hint(esc(visitBy(arg).restaurant)) +
  '<form class="edit" id="pinEdit">' +
  locationInputs(visitBy(arg)).replace(
    '<details class="location" >',
    '<details class="location" open>',
  ) +
  '<button class="primary">Save pin</button></form>';
actions.editPin = (id) => go("pinEdit", id);
function discoverPage() {
  return (
    `<form id="search" class="search"><input type="search" name="q" required minlength="2" maxlength="120" aria-label="Restaurant and city" placeholder="Restaurant and city" value="${esc(query)}"><button class="primary">Search</button></form>` +
    btn(
      "near",
      icon("Navigation", 18) + " Use location for this search",
      "text",
    ) +
    hint(
      'Search uses Photon and <a target="_blank" rel="noreferrer" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>. Only the location button sends an approximate area.',
    ) +
    '<div id="results" aria-live="polite">' +
    searchRows() +
    "</div>" +
    row("newLog", "Log a place manually", "", icon("Plus")) +
    row("suggest", "Suggest a place", "", icon("Heart"))
  );
}
function libraryResults() {
  const q = query.toLowerCase().trim();
  return Object.values(db.places)
    .filter(
      (p) =>
        q && [p.name, p.area, p.cuisine].join(" ").toLowerCase().includes(q),
    )
    .map(savedRow)
    .join("");
}
function searchRows() {
  return (
    libraryResults() +
    (searching
      ? hint("Searching…")
      : searchError
        ? hint(searchError)
        : results
            .map((p, i) =>
              row(
                "result:" + i,
                "<strong>" +
                  esc(p.name) +
                  "</strong><small>" +
                  placeInfo(p) +
                  "</small>",
                "",
                "",
                icon("Plus"),
              ),
            )
            .join(""))
  );
}
function drawSearch() {
  if ($("#results")) $("#results").innerHTML = searchRows();
}
async function searchPlaces(q, nearby = false) {
  if (searching || Date.now() - lastSearch < 1200) return;
  query = q.trim();
  if (!query && !nearby) return;
  lastSearch = Date.now();
  searchError = "";
  searching = true;
  results = [];
  drawSearch();
  const version = epoch;
  try {
    const params = new URLSearchParams({
      q: query || "restaurant",
      limit: "12",
      lang: "en",
    });
    if (nearby) {
      const pos = await gps();
      if (version !== epoch) return;
      params.set("lat", pos.latitude.toFixed(2));
      params.set("lon", pos.longitude.toFixed(2));
    }
    const found = await photon(params);
    if (version !== epoch) return;
    results = found;
    if (!results.length)
      searchError =
        "No matches. Add a city, try a different spelling or enter the place manually.";
  } catch {
    searchError = nearby
      ? "Location or search unavailable. Try the restaurant and city."
      : "Search is unavailable. You can still add a place manually.";
  } finally {
    searching = false;
    if (epoch === version) drawSearch();
  }
}
actions.near = () => searchPlaces($("#search input").value, true);
actions.result = (i) => {
  const p = results[i];
  sheet(
    esc(p.name),
    hint(esc(p.area)) +
      openMaps(p) +
      primary("use:log:" + i, "Log a visit") +
      btn("use:suggest:" + i, "Suggest this place", "outline"),
  );
};
actions.use = (type, i) => {
  draft = { id: uid(), place: results[i] };
  go(type);
};
function mapPlaces() {
  return Object.values(db.places).filter(
    (p) => !mapTab || (mapTab === 1 ? p.saved.length : visitsAt(p.id).length),
  );
}
function destroyMap() {
  if (mapInstance) {
    mapInstance.remove();
    mapInstance = null;
  }
}
function mountMap() {
  const node = $("#atlas"),
    places = mapPlaces().filter(located);
  if (!node || !places.length) return;
  const map = (mapInstance = L.map(node, {
    scrollWheelZoom: false,
    attributionControl: false,
  }));
  L.control.attribution({ prefix: false }).addTo(map);
  const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution:
      '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>',
  }).addTo(map);
  tiles.once("tileerror", () => {
    const el = $("#tileNotice");
    if (el)
      el.textContent =
        "Map tiles unavailable. Choose a place below to open it in Maps.";
  });
  const bounds = [];
  for (const p of places) {
    const point = [p.latitude, p.longitude];
    bounds.push(point);
    const visited = visitsAt(p.id).length > 0;
    const marker = L.marker(point, {
      title: p.name,
      alt: p.name,
      icon: L.divIcon({
        className: "a2Marker " + (visited ? "ate" : "liked"),
        html: icon(visited ? "Utensils" : "Heart", 17),
        iconSize: [34, 34],
      }),
    }).addTo(map);
    const label = document.createElement("span");
    label.textContent = p.name;
    marker.bindTooltip(label, { direction: "top" });
    marker.on("click", () => go("place", p.id));
  }
  map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
}
pages.map = () => {
  const list = mapPlaces(),
    pins = list.filter(located);
  return (
    topbar() +
    title("Our map") +
    segments(["All", "Saved", "Visited"], mapTab, "mapTab") +
    (pins.length
      ? '<div id="atlas" aria-label="Restaurant map"></div><small id="tileNotice"></small>' +
        hint("Green forks mark visits. Burgundy hearts mark saved places.") +
        pins
          .map((p) =>
            placeRow(p, visitsAt(p.id).length ? visitCount(p.id) : whoSaved(p)),
          )
          .join("")
      : hint(
          "Add a pin when logging a visit or choose a restaurant in Discover.",
        )) +
    (list.length > pins.length
      ? cap("Without a pin") +
        list
          .filter((p) => !located(p))
          .map((p) => placeRow(p, p.area ? area(p) : "Open place"))
          .join("")
      : "") +
    primary("discover", "Find a place")
  );
};
actions.mapTab = (i) => {
  mapTab = +i;
  render();
};

// The lookup is explicit so no journal data is sent while typing.
let candidates = [];
actions.findPin = () => {
  const name =
    $('[name="restaurant"]')?.value ?? visitBy(arg)?.restaurant ?? "";
  const district = $('[name="area"]')?.value ?? visitBy(arg)?.area ?? "";
  sheet(
    "Find a pin",
    field(
      "Restaurant and city",
      "pinQuery",
      [name, district].filter(Boolean).join(", ").slice(0, 120),
    ) +
      hint(
        'Search sends the text above to Photon. Results from <a href="https://www.openstreetmap.org/copyright" rel="noreferrer" target="_blank">© OpenStreetMap contributors</a>.',
      ) +
      btn("pinSearch", "Search", "primary") +
      '<div id="candidates" aria-live="polite"></div>',
  );
};
actions.pinSearch = async () => {
  const q = $('[name="pinQuery"]').value.trim(),
    target = $("#candidates");
  if (q.length < 2) {
    target.textContent = "Enter a restaurant and city.";
    return;
  }
  if (Date.now() - lastSearch < 1200) return;
  lastSearch = Date.now();
  target.textContent = "Searching…";
  try {
    const list = await photon(
      new URLSearchParams({ q, limit: "8", lang: "en" }),
    );
    if (!target.isConnected || !$("dialog").open) return;
    candidates = list;
    target.innerHTML =
      candidates
        .map((p, i) =>
          row(
            "usePin:" + i,
            "<b>" + esc(p.name) + "</b><small>" + esc(p.area) + "</small>",
            "",
            "",
            icon("MapPin", 18),
          ),
        )
        .join("") || hint("No results. Try the street or city.");
  } catch {
    target.textContent =
      "Search unavailable. Enter your pin manually or use GPS.";
  }
};
actions.usePin = (i) => {
  const p = candidates[i];
  const name = $('[name="restaurant"]');
  if (name && !name.value.trim()) name.value = p.name;
  const district = $('[name="area"]');
  if (district && !district.value.trim()) district.value = p.area;
  $('[name="latitude"]').value = p.latitude;
  $('[name="longitude"]').value = p.longitude;
  notify("Pin ready. Save to keep it.");
};

async function photon(params) {
  const res = await fetch("https://photon.komoot.io/api/?" + params, {
    credentials: "omit",
    signal: AbortSignal.timeout?.(11000),
  });
  if (!res.ok) throw Error("provider");
  const body = await res.json();
  return body.features
    .filter((f) => f.properties?.name && f.geometry?.type === "Point")
    .map((f) => {
      const p = f.properties,
        [lon, lat] = f.geometry.coordinates;
      const type = p.osm_value?.replaceAll("_", " ");
      return {
        name: p.name.slice(0, 160),
        area: [p.street, p.city || p.district, p.state || p.country]
          .filter(Boolean)
          .join(", ")
          .slice(0, 120),
        cuisine: "",
        latitude: lat,
        longitude: lon,
        type,
      };
    });
}
