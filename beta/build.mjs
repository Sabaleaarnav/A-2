import { build } from "esbuild";
import { mkdir, copyFile, rm } from "node:fs/promises";
const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key } = process.env;
if (
  !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url) ||
  !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)
)
  throw Error("Provide the Supabase project URL and publishable key only.");
await rm("build", { recursive: true, force: true });
await mkdir("build/assets", { recursive: true });
for (const name of [
  "style.css",
  "mark.svg",
  "manifest.webmanifest",
  ...["newsreader", "dm-sans"].flatMap((font) =>
    ["-latin-wght-normal.woff2", "-LICENSE.txt"].map(
      (ext) => "assets/" + font + ext,
    ),
  ),
]) {
  await copyFile("../dist/" + name, "build/" + name);
}
for (const name of ["index.html", "beta.css"])
  await copyFile(name, "build/" + name);
await build({
  entryPoints: ["app.mjs"],
  outfile: "build/app.js",
  bundle: true,
  minify: true,
  format: "esm",
  target: "safari16",
  define: {
    PROJECT_URL: JSON.stringify(url),
    PUBLISHABLE_KEY: JSON.stringify(key),
  },
});
