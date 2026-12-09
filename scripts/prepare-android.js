const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const web = path.join(root, "www");

fs.mkdirSync(web, { recursive: true });

for (const file of [
  "index.html",
  "admin.html",
  "barrio-integration.js",
  "barrio-menu-publico.js",
  "manifest.webmanifest",
  "sw.js"
]) {
  fs.copyFileSync(path.join(root, file), path.join(web, file));
}

for (const folder of ["images", "music", "assets-productos"]) {
  const source = path.join(root, folder);
  if (fs.existsSync(source)) {
    fs.cpSync(source, path.join(web, folder), {
      recursive: true,
      force: true
    });
  }
}

console.log("Carpeta www conservada y actualizada para LA RUSTI-K Food Android.");
