// Genera data/catalog.js a partir de lo descargado en tools/raw con las mismas reglas que la app.
// Uso:  node tools/generar_catalogo.js
// Correcciones manuales: tools/correcciones.json  { "ean": "id-del-alimento" }  (o null para excluir).
// Deja en tools/revision.csv los productos ambiguos o sin clasificar, para revisarlos.
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const RAW = path.join(__dirname, "raw");
global.window = global;
eval(fs.readFileSync(path.join(ROOT, "data/foods.js"), "utf8") + "\n" + fs.readFileSync(path.join(ROOT, "data/classify.js"), "utf8") +
  "\n;Object.assign(global, { classifyScored, alertsFor, ALERTAS, FOOD_BY_ID, norm, NAME_BONUS });");

const correccionesPath = path.join(__dirname, "correcciones.json");
const correcciones = fs.existsSync(correccionesPath) ? JSON.parse(fs.readFileSync(correccionesPath, "utf8")) : {};

const str = (x) => (Array.isArray(x) ? x.join(", ") : x || "");
const untag = (t) => String(t).replace(/^\w\w:/, "").replace(/-/g, " ");
const titulo = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());

// 1) Unir y desduplicar productos
const productos = new Map();
for (const file of fs.readdirSync(RAW).filter((f) => f.endsWith(".json")).sort()) {
  const consulta = file.replace(/_\d+\.json$/, "");
  const data = JSON.parse(fs.readFileSync(path.join(RAW, file), "utf8"));
  for (const h of data.hits || []) {
    const ean = String(h.code || "").replace(/\D/g, "");
    if (ean.length < 8 || ean.length > 14) continue;
    const brands = (Array.isArray(h.brands) ? h.brands : String(h.brands || "").split(",")).map(untag).map((s) => s.trim()).filter(Boolean);
    const stores = (Array.isArray(h.stores) ? h.stores : String(h.stores || "").split(",")).map(untag);
    const tiendas = new Set(productos.get(ean)?.tiendas || []);
    if (consulta.startsWith("mercadona") || consulta.startsWith("hacendado") || stores.includes("mercadona") || brands.includes("hacendado")) tiendas.add("M");
    if (consulta.startsWith("dia") || stores.includes("dia") || brands.includes("dia")) tiendas.add("D");
    if (consulta.startsWith("auchan") || consulta.startsWith("alcampo") || stores.includes("alcampo") || brands.includes("auchan")) tiendas.add("A");
    productos.set(ean, {
      ean,
      name: (str(h.product_name_es) || str(h.product_name) || str(h.generic_name_es)).trim(),
      brand: titulo(brands[0] || ""),
      categoriesTags: Array.isArray(h.categories) ? h.categories : String(h.categories || "").split(",").filter(Boolean),
      ingredients: str(h.ingredients_text_es) || str(h.ingredients_text),
      labelsTags: Array.isArray(h.labels) ? h.labels : String(h.labels || "").split(",").filter(Boolean),
      tiendas: [...tiendas],
    });
  }
}

// 2) Clasificar
const catalogo = {};
const revision = [];
const stats = { total: productos.size, nombre: 0, categoria: 0, correccion: 0, ambiguo: 0, sin_clasificar: 0, sin_nombre: 0, excluido: 0 };
for (const p of productos.values()) {
  const al = alertsFor(p).map((a) => ALERTAS.indexOf(a));
  const fila = (f) => [f, p.name.slice(0, 60), p.brand.slice(0, 30), p.tiendas.join(""), ...(al.length ? [al.join(",")] : [])];
  if (p.ean in correcciones) {
    if (correcciones[p.ean] && FOOD_BY_ID[correcciones[p.ean]]) { catalogo[p.ean] = fila(correcciones[p.ean]); stats.correccion++; }
    else stats.excluido++;
    continue;
  }
  if (!p.name) { stats.sin_nombre++; continue; }
  const c = classifyScored(p);
  const [a, b] = c;
  if (!a) { stats.sin_clasificar++; revision.push([p.ean, p.name, p.brand, "sin_clasificar", "", p.categoriesTags.slice(-2).map(untag).join(" / ")]); continue; }
  // En el nombre (s >= NAME_BONUS) la palabra que va primero decide. Por categoría solo si no hay otra cercana con otro veredicto.
  const enNombre = a.s >= NAME_BONUS;
  const conflicto = a.s <= 3 || (!enNombre && b && b.f.v !== a.f.v && a.s - b.s < 2);
  if (conflicto) {
    stats.ambiguo++;
    revision.push([p.ean, p.name, p.brand, "ambiguo", c.map((x) => x.f.id).join(" | "), p.categoriesTags.slice(-2).map(untag).join(" / ")]);
    continue;
  }
  catalogo[p.ean] = fila(a.f.id);
  enNombre ? stats.nombre++ : stats.categoria++;
}

// 3) Escribir
const cabecera = `// Catálogo precalculado (generado por tools/generar_catalogo.js; no editar a mano).
// Fuente: Open Food Facts (ODbL), productos de Mercadona, Dia y Alcampo. Generado: ${new Date().toISOString().slice(0, 10)}
// ean: [id del alimento, nombre, marca, tiendas (M=Mercadona D=Dia A=Alcampo), alertas (índices de ALERTAS)?]
`;
const lineas = Object.keys(catalogo).sort().map((k) => JSON.stringify(k) + ":" + JSON.stringify(catalogo[k]));
fs.writeFileSync(path.join(ROOT, "data/catalog.js"), cabecera + "window.CATALOG = {\n" + lineas.join(",\n") + "\n};\n");

const csv = (v) => '"' + String(v).replace(/"/g, '""') + '"';
fs.writeFileSync(path.join(__dirname, "revision.csv"), "\ufeffean,nombre,marca,motivo,candidatos,categorias\n" + revision.map((r) => r.map(csv).join(",")).join("\n"));

const porVeredicto = { si: 0, cond: 0, no: 0 };
for (const v of Object.values(catalogo)) porVeredicto[FOOD_BY_ID[v[0]].v]++;
const porTienda = { M: 0, D: 0, A: 0 };
for (const v of Object.values(catalogo)) for (const t of v[3]) porTienda[t]++;
console.log({ ...stats, en_catalogo: lineas.length, porVeredicto, porTienda, kb: Math.round(fs.statSync(path.join(ROOT, "data/catalog.js")).size / 1024) });
