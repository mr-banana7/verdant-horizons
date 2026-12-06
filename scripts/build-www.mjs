// Copies the web app into www/, the folder Capacitor packs into the Android app.
// The app has no build step of its own: the same files run in the browser and in the APK.
import { cpSync, mkdirSync, readFileSync, rmSync } from "node:fs";

// The in-app update check relies on js/version.js matching package.json.
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const appVersion = Number(readFileSync("js/version.js", "utf8").match(/APP_VERSION = (\d+)/)?.[1]);
if (appVersion !== parseInt(pkg.version, 10))
  throw Error(`js/version.js (${appVersion}) e package.json (${pkg.version}) non coincidono`);

const files = ["index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "css", "js"];
rmSync("www", { recursive: true, force: true });
mkdirSync("www");
for (const f of files) cpSync(f, "www/" + f, { recursive: true });
console.log("www/ pronto:", files.join(", "));
