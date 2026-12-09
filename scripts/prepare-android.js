const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const web = path.join(root, "www");
const assets = path.join(root, "assets");

fs.mkdirSync(web, { recursive: true });
fs.mkdirSync(assets, { recursive: true });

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

const appIcon = path.join(root, "images", "icons", "icon-512.png");
if (!fs.existsSync(appIcon)) {
  throw new Error("No se encontró images/icons/icon-512.png para el icono Android.");
}

fs.copyFileSync(appIcon, path.join(assets, "icon.png"));

console.log("Archivos web preparados y logotipo listo para generar el icono nativo Android.");
