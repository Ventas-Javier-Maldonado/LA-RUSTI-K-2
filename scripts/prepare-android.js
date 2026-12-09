const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const web = path.join(root, "www");

fs.rmSync(web, { recursive: true, force: true });
fs.mkdirSync(web, { recursive: true });

for (const file of ["index.html", "admin.html", "barrio-integration.js"]) {
  fs.copyFileSync(path.join(root, file), path.join(web, file));
}

for (const folder of ["images"]) {
  fs.cpSync(path.join(root, folder), path.join(web, folder), { recursive: true });
}

console.log("Archivos web preparados para LA RUSTI-K Food Android.");
