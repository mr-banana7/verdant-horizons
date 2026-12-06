// Copies the web app into www/, the folder Capacitor packs into the Android app.
// The app has no build step of its own: the same files run in the browser and in the APK.
import { cpSync, mkdirSync, rmSync } from "node:fs";

const files = ["index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "css", "js"];
rmSync("www", { recursive: true, force: true });
mkdirSync("www");
for (const f of files) cpSync(f, "www/" + f, { recursive: true });
console.log("www/ pronto:", files.join(", "));
