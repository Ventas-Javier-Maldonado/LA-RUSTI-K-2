const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const web = path.join(root, "www");
const assets = path.join(root, "assets");

fs.mkdirSync(web, { recursive: true });
for (const entry of fs.readdirSync(web, { withFileTypes: true })) {
  if (entry.name === ".gitkeep") continue;
  fs.rmSync(path.join(web, entry.name), { recursive: true, force: true });
}
fs.mkdirSync(assets, { recursive: true });

for (const file of [
  "index.html",
  "menu-publico.js",
  "manifest.webmanifest",
  "sw.js"
]) {
  const source = path.join(root, file);
  if (!fs.existsSync(source)) {
    throw new Error("Falta un archivo web requerido para Android: " + file);
  }
  fs.copyFileSync(source, path.join(web, file));
}

for (const file of [
  "barrio-integration.js",
  "barrio-menu-publico.js"
]) {
  const source = path.join(root, file);
  if (fs.existsSync(source)) {
    fs.copyFileSync(source, path.join(web, file));
  } else {
    console.log("Se omite archivo opcional no utilizado: " + file);
  }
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
