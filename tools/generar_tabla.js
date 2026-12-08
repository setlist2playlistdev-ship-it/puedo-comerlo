// Genera revision-medica.html: todas las reglas de la app en una tabla imprimible
// para que la matrona o la ginecóloga las revise.  Uso:  node tools/generar_tabla.js
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
global.window = global;
eval(fs.readFileSync(path.join(ROOT, "data/foods.js"), "utf8"));

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const LABEL = { si: "Sí", cond: "Con condiciones", no: "Mejor no" };

// Decisiones discutibles: las que más conviene que revise una profesional.
const DUDOSOS = [
  ["jamon-serrano", "Jamón y embutidos curados si no es inmune: ¿aceptáis congelarlos antes (48–72 h a -20 ºC) o mejor evitarlos siempre?"],
  ["queso-curado-crudo", "Quesos curados de leche cruda: AESAN dice evitar; NHS los acepta si son duros. La app dice «con condiciones»."],
  ["parmesano", "Parmesano y grana padano (leche cruda, muy curados): la app dice «con condiciones»."],
  ["fiambre-cocido", "Jamón cocido y pavo: la app los permite envasados, dentro de fecha y en 2–3 días tras abrir."],
  ["anchoas", "Anchoas en salazón: la app las permite con moderación."],
  ["pate-lata", "Paté en lata no refrigerado: la app lo permite de forma ocasional si es de hígado."],
  ["mozzarella", "Mozzarella y burrata pasteurizadas: la app las permite."],
  ["pescado-crudo", "Sushi y pescado crudo: la app los desaconseja aunque esté congelado (por listeria)."],
  ["fruta-verdura-cruda", "Verdura cruda si no es inmune: la app la permite lavada a fondo."],
  ["ensalada-bolsa", "Ensalada de bolsa lista para comer: la app la permite dentro de fecha y el día de apertura."],
  ["cafe", "Cafeína: la app usa un máximo de 200 mg al día."],
  ["infusiones-comunes", "Manzanilla, tila, rooibos, jengibre: la app las permite con moderación (1–2 al día)."],
  ["algas", "Algas: nori y wakame en pequeñas cantidades sí, kombu no."],
  ["atun-lata", "Atún en lata: la app lo permite sin límite explícito."],
  ["r-postres-bar", "Postres de restaurante con huevo (tiramisú, mousse): la app confía en que la hostelería use huevo pasteurizado."],
];

const byId = Object.fromEntries(FOODS.map((f) => [f.id, f]));
const fila = (f) => `
  <tr class="${f.v}">
    <td><b>${esc(f.n)}</b>${f.a?.length ? `<div class="alias">${esc(f.a.slice(0, 8).join(", "))}${f.a.length > 8 ? "…" : ""}</div>` : ""}</td>
    <td class="v"><span class="tag ${f.v}">${LABEL[f.v]}</span>${f.inm ? `<div class="inm">Inmune a toxo: ${LABEL[f.inm]}</div>` : ""}</td>
    <td>${esc(f.ok || "")}${f.inmNota ? `<div class="inm">${esc(f.inmNota)}</div>` : ""}</td>
    <td>${esc(f.por)}</td>
    <td class="chk">☐ OK<br>☐ Cambiar</td>
  </tr>`;

const secciones = CATEGORIAS.map((c) => {
  const list = FOODS.filter((f) => f.c === c);
  return `<h2>${esc(c)} <small>(${list.length})</small></h2>
  <table><thead><tr><th style="width:24%">Alimento</th><th style="width:11%">Veredicto</th><th style="width:30%">Condición o cuándo sí</th><th>Por qué</th><th style="width:8%">Revisión</th></tr></thead>
  <tbody>${list.map(fila).join("")}</tbody></table>`;
}).join("\n");

const fecha = new Date().toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>¿Puedo comerlo? · Tabla para revisión médica</title>
<style>
  body { font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #1f2a27; margin: 0; padding: 24px; max-width: 1100px; margin-inline: auto; font-size: 13px; line-height: 1.4; }
  h1 { font-size: 22px; margin: 0 0 4px; } h2 { font-size: 16px; margin: 28px 0 8px; color: #2f5d50; } h2 small { color: #5f6b67; font-weight: 400; }
  .intro { background: #f6f3ee; border-radius: 10px; padding: 14px 16px; margin: 14px 0; }
  .intro p { margin: 6px 0; }
  table { width: 100%; border-collapse: collapse; page-break-inside: auto; }
  th, td { border: 1px solid #e4ded4; padding: 6px 8px; vertical-align: top; text-align: left; }
  th { background: #f6f3ee; font-size: 12px; }
  tr { page-break-inside: avoid; }
  .alias { color: #5f6b67; font-size: 11px; margin-top: 2px; }
  .inm { color: #2f5d50; font-size: 11px; margin-top: 4px; }
  .tag { display: inline-block; padding: 2px 7px; border-radius: 99px; font-weight: 600; font-size: 11px; white-space: nowrap; }
  .tag.si { background: #e3f3ea; color: #1f7a4d; } .tag.cond { background: #fdf0d9; color: #9a5b00; } .tag.no { background: #fbe4e2; color: #b3261e; }
  .chk { font-size: 11px; color: #5f6b67; white-space: nowrap; }
  ol li { margin: 6px 0; }
  .notas { border: 1px dashed #b9b2a6; border-radius: 10px; min-height: 120px; padding: 10px; color: #5f6b67; }
  @media print { body { padding: 0; font-size: 10.5px; } .noprint { display: none; } h2 { page-break-after: avoid; } }
  .btn { display: inline-block; padding: 8px 14px; border-radius: 8px; background: #2f5d50; color: #fff; text-decoration: none; font-weight: 600; border: 0; cursor: pointer; font-size: 13px; }
</style></head>
<body>
  <h1>¿Puedo comerlo? · Reglas para revisar</h1>
  <p style="color:#5f6b67;margin:0">App personal de consulta de alimentos en el embarazo · ${FOODS.length} reglas · generado el ${fecha}</p>
  <div class="intro">
    <p><b>Qué es:</b> una app que usamos en casa para consultar si un alimento es seguro en el embarazo. Clasifica productos del supermercado y platos de restaurante en <span class="tag si">Sí</span> <span class="tag cond">Con condiciones</span> <span class="tag no">Mejor no</span>, siguiendo estas reglas.</p>
    <p><b>Fuentes:</b> AESAN (Recomendaciones de seguridad alimentaria para embarazadas), NHS (Foods to avoid when pregnant) y ACOG. Las reglas las hemos redactado nosotros a partir de ellas, por eso os pedimos que las reviséis.</p>
    <p><b>Cómo revisar:</b> basta con mirar primero los <b>puntos dudosos</b> de abajo. Si algo no os parece correcto, marcad «Cambiar» y anotad el criterio.</p>
    <p class="noprint"><button class="btn" onclick="print()">Imprimir o guardar en PDF</button></p>
  </div>

  <h2>Puntos dudosos (lo más importante)</h2>
  <ol>${DUDOSOS.filter(([id]) => byId[id]).map(([id, t]) => `<li>${esc(t)} <span class="tag ${byId[id].v}">${LABEL[byId[id].v]}</span> ☐ OK ☐ Cambiar</li>`).join("")}</ol>

  <h2>Notas de la revisión</h2>
  <div class="notas">Profesional que revisa: ______________________ Fecha: ____________</div>

  ${secciones}
</body></html>
`;
fs.writeFileSync(path.join(ROOT, "revision-medica.html"), html);
console.log("revision-medica.html:", FOODS.length, "reglas,", DUDOSOS.length, "puntos dudosos");
