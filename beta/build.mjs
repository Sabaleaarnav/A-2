import { build } from "esbuild";
import { copyFile, mkdir, rm, readFile, writeFile } from "node:fs/promises";
const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key } = process.env;
if (
  !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url) ||
  !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)
)
  throw Error("Provide the Supabase project URL and publishable key only.");
const output = process.env.A2_TEST === "1" ? "test-build" : "build";
await rm(output, { recursive: true, force: true });
await mkdir(output + "/assets", { recursive: true });
for (const name of [
  "style.css",
  "mark.svg",
  "manifest.webmanifest",
  "assets/lucide-LICENSE.txt",
  ...["newsreader", "dm-sans"].flatMap((font) =>
    ["-latin-wght-normal.woff2", "-LICENSE.txt"].map(
      (ext) => "assets/" + font + ext,
    ),
  ),
])
  await copyFile("../dist/" + name, output + "/" + name);
for (const name of ["index.html", "beta.css", "touch.png"])
  await copyFile(name, output + "/" + name);
await copyFile(
  "node_modules/leaflet/dist/leaflet.css",
  output + "/leaflet.css",
);
await copyFile(
  "node_modules/leaflet/LICENSE",
  output + "/assets/leaflet-LICENSE.txt",
);
await mkdir(output + "/images");
for (const name of ["layers.png", "layers-2x.png", "marker-icon.png"])
  await copyFile(
    "node_modules/leaflet/dist/images/" + name,
    output + "/images/" + name,
  );
const sources = [
  "../dist/icons.js",
  "model.js",
  "app.mjs",
  "ui.js",
  "storage.js",
  "photos.js",
  "home.js",
  "recap.js",
  "eats.js",
  "places.js",
  "training.js",
];
const contents =
  (await Promise.all(sources.map((f) => readFile(f, "utf8")))).join("\n;\n") +
  "\nstart();";
await build({
  stdin: {
    contents,
    resolveDir: process.cwd(),
    sourcefile: "journal-client.js",
  },
  outfile: output + "/app.js",
  bundle: true,
  minify: true,
  format: "esm",
  target: "safari16",
  define: {
    PROJECT_URL: JSON.stringify(url),
    PUBLISHABLE_KEY: JSON.stringify(key),
  },
});

const manifest = JSON.parse(
  await readFile(output + "/manifest.webmanifest", "utf8"),
);
manifest.icons.unshift({
  src: "touch.png",
  sizes: "512x512",
  type: "image/png",
});
await writeFile(output + "/manifest.webmanifest", JSON.stringify(manifest));
