// Normalización, clasificación de productos y alertas por ingredientes.
// Lo usan la app (navegador) y tools/generar_catalogo.js (Node), así el catálogo y el escáner aplican las mismas reglas.
"use strict";

const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ñ/g, "n").replace(/[^a-z0-9,.]+/g, " ").replace(/(?<!\d)[,.]|[,.](?!\d)/g, " ").replace(/\s+/g, " ").trim(); // comas y puntos solo dentro de números («0,0»)
const hasWord = (text, kw) => (" " + text + " ").includes(" " + kw + " ");

// Singular aproximado para que «aceitunas», «melones» o «nueces» encuentren «aceituna», «melon», «nuez».
const stemWord = (w) => {
  if (w.length <= 3 || /\d/.test(w)) return w;
  if (w.endsWith("ces")) return w.slice(0, -3) + "z";
  if (/[aeiou][lnrdy]es$/.test(w)) return w.slice(0, -2);
  if (w.endsWith("s")) return w.slice(0, -1);
  return w;
};
const stem = (s) => norm(s).split(" ").map(stemWord).join(" ");

const FOOD_BY_ID = Object.fromEntries(FOODS.map((f) => [f.id, f]));
FOODS.forEach((f) => {
  f._terms = [f.n, ...(f.a || [])].map(norm);
  // Los platos de bar (b) solo sirven para el buscador, no para clasificar productos del súper
  f._kw = f.b ? [] : [...new Set([...f._terms, ...(f.kw || []).map(norm)].map(stem))].filter((k) => k.length > 2);
});

// ───────── Clasificación de productos escaneados ─────────
// Usa nombre y categorías (no ingredientes: un «huevo» en la lista de ingredientes de unas galletas no las convierte en huevo crudo).
// En español el tipo de producto suele ir primero («Pizza de jamón», «Zumo de naranja», «Pollo relleno de queso»),
// así que en el nombre gana la coincidencia que aparece antes y, a igualdad, la más larga.
// Palabras demasiado genéricas para decidir solas: «Queso gorgonzola» debe ser queso azul, no «queso».
const GENERICAS = new Set(["queso", "cheese", "carne", "pescado", "fruta", "verdura", "marisco", "conserva", "fiambre", "huevo", "leche", "infusion", "ensalada"]);
const NAME_BONUS = 1000; // una coincidencia en el nombre siempre pesa más que en la categoría
function classifyScored(prod) {
  const name = " " + stem(prod.name) + " ";
  // Categorías de OFF: van de general a específica, así que la última que coincide pesa más.
  const cats = [...String(prod.categories || "").split(","), ...(prod.categoriesTags || [])].filter(Boolean).map((t) => " " + stem(t.replace(/^\w\w:/, "").replace(/-/g, " ")) + " ");
  const scores = [];
  for (const f of FOODS) {
    let s = 0;
    for (const k of f._kw) {
      const i = name.indexOf(" " + k + " ");
      if (i >= 0 && GENERICAS.has(k)) s = Math.max(s, 3); // «queso», «carne»…: pista más débil que cualquier categoría
      else if (i >= 0) s = Math.max(s, NAME_BONUS + Math.max(0, 60 - i) * 4 + k.length + (f.p || 0));
      else for (let j = 0; j < cats.length; j++) if (cats[j].includes(" " + k + " ")) s = Math.max(s, 4 + j * 2 + k.length / 4 + (f.p || 0) / 4); // máx. ~60
    }
    if (s) scores.push({ f, s });
  }
  scores.sort((a, b) => b.s - a.s);
  // Modificadores que cambian el veredicto del tipo principal
  const texto = norm([prod.name, (prod.labelsTags || []).join(" "), (prod.categoriesTags || []).join(" ")].join(" ")).replace(/-/g, " ");
  for (const m of MODIFICADORES) {
    if (scores[0] && m.re.test(texto) && m.map[scores[0].f.id]) scores[0] = { f: FOOD_BY_ID[m.map[scores[0].f.id]], s: scores[0].s };
  }
  const seen = new Set();
  return scores.filter((x) => !seen.has(x.f.id) && seen.add(x.f.id)).slice(0, 4);
}
function classify(prod) { return classifyScored(prod).map((x) => x.f); }

const MODIFICADORES = [
  { re: /leche cruda|sin pasteurizar|raw milk|lait cru/, map: { "queso-curado-pasteurizado": "queso-curado-crudo", "queso-fresco": "queso-fresco-crudo", "mozzarella": "queso-fresco-crudo", "feta": "queso-fresco-crudo", "leche-pasteurizada": "leche-cruda" } },
  { re: /\brulo\b|\bbrie\b|camembert|corteza enmohecida/, map: { "queso-curado-pasteurizado": "queso-corteza-blanca", "queso-fresco": "queso-corteza-blanca", "queso-procesado": "queso-procesado" } },
  { re: /\bcrud[oa]s?\b|\bcongelad[oa]s? crud/, map: { "marisco-cocido": "marisco-fresco" } },
  { re: /\blicor\b/, map: { "chocolate": "bombones-licor", "bolleria": "bombones-licor", "golosinas": "bombones-licor", "postres-industriales": "bombones-licor" } },
  { re: /\b0[,.]0\b/, map: { "alcohol": "cerveza-00", "sin-alcohol": "cerveza-00" } },
  { re: /sin alcohol|alcohol free|non alcoholic/, map: { "alcohol": "sin-alcohol" } },
  { re: /\bfresc[ao]s?\b/, map: { "embutido-curado": "carne-picada" } },
  { re: /\bcocid[oa]s?\b|\bbraseado|\bal horno\b|\ben su jugo\b/, map: { "jamon-serrano": "fiambre-cocido", "embutido-curado": "fiambre-cocido" } },
  { re: /ahumad|smoked/, map: { "pescado-azul": "pescado-ahumado", "pescado-blanco": "pescado-ahumado", "atun-fresco": "pescado-ahumado" } },
];

// Alertas por ingredientes o etiquetas, independientes de la clasificación.
const ALERTAS = [
  { re: /leche cruda|leche sin pasteurizar|sin pasteurizar|raw milk|lait cru/, t: "Indica leche cruda o sin pasteurizar", r: "listeria" },
  { re: /\bhigado\b/, t: "Contiene hígado", r: "vitA" },
  { re: /pez espada|atun rojo|thunnus thynnus|tiburon|\bcazon\b|marrajo|tintorera/, t: "Contiene pescado con mucho mercurio", r: "mercurio" },
  { re: /\balcohol\b|\blicor|\bron\b|brandy|whisky|conac|\bvino\b|\bcava\b|\bjerez\b|\bvodka\b|ginebra|\banis\b|orujo/, t: "Puede contener alcohol", r: "alcohol", pre: (s) => s.replace(/vinagre de vino|vinagre de jerez|vinagre de cava|sin alcohol|0,0|0\.0/g, "") },
  { re: /cafeina|guarana/, t: "Contiene cafeína", r: "cafeina" },
  { re: /\bregaliz\b|glicirri/, t: "Contiene regaliz", r: "glicirricina" },
  { re: /\bpoleo\b/, t: "Contiene poleo", r: "hierbas" },
  { re: /\bahumad/, t: "Producto ahumado", r: "listeria" },
];
function alertsFor(prod) {
  const text = norm([prod.name, prod.ingredients, (prod.labelsTags || []).join(" ")].join(" "));
  return ALERTAS.filter((a) => a.re.test(a.pre ? a.pre(text) : text));
}
