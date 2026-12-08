"use strict";

// ───────── Utilidades ─────────
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));


const LABEL = { si: "Sí", cond: "Con condiciones", no: "Mejor no" };
const ICON = { si: "✓", cond: "!", no: "✕", unk: "?" };

// ───────── Estado guardado en el móvil ─────────
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem("pc." + k)) ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem("pc." + k, JSON.stringify(v)); },
};
const getToxo = () => store.get("toxo", null); // "si" | "no" | "nose" | null
const getProducts = () => store.get("productos", {});
function saveProduct(ean, data) {
  const all = getProducts();
  all[ean] = { ...all[ean], ...data, t: Date.now() };
  store.set("productos", all);
}

function verdictOf(food) {
  if (food.inm && getToxo() === "si") return food.inm;
  return food.v;
}

// ───────── Búsqueda ─────────
const STOP = new Set(["de", "del", "la", "el", "los", "las", "con", "y", "en", "al", "a", "sin", "para", "por", "e"]);
const queryTokens = (q) => stem(q).split(" ").filter((t) => t.length > 1 && !STOP.has(t));
// ¿Aparece el token como palabra (o inicio de palabra, mientras se escribe) en el texto?
const hasToken = (padded, tk) => padded.includes(" " + tk + " ") || (tk.length >= 3 && padded.includes(" " + tk));

// Tipos de alimento. Basta con que coincida alguna palabra: «provoleta ferrarini» encuentra «provoleta».
FOODS.forEach((f) => { f._sterms = f._terms.map((t) => " " + stem(t) + " "); });
function search(q) {
  const nq = stem(q);
  const tokens = queryTokens(q);
  if (!nq || !tokens.length) return [];
  const res = new Map();
  for (const f of FOODS) {
    let best = 0, term = null;
    f._sterms.forEach((t, i) => {
      let s = 0;
      if (t === " " + nq + " ") s = 100;
      else if (t.startsWith(" " + nq)) s = 70;
      else if (t.includes(" " + nq + " ")) s = 55;
      else {
        const hits = tokens.filter((tk) => hasToken(t, tk)).length;
        if (hits) s = 15 + 25 * (hits / tokens.length) + hits;
      }
      if (s && i === 0) s += 5; // el nombre principal pesa algo más
      if (s > best) { best = s; term = i === 0 ? null : (f.a || [])[i - 1]; }
    });
    if (best) res.set(f.id, { f, s: best, term });
  }
  // Lo que deduciría el clasificador a partir del texto escrito («boquerones al vinagre de la marca X»)
  classifyScored({ name: q }).slice(0, 2).forEach((x, i) => {
    const prev = res.get(x.f.id);
    const s = (i === 0 ? 45 : 30);
    if (!prev || prev.s < s) res.set(x.f.id, { f: x.f, s, term: prev?.term });
  });
  // A igualdad, primero los platos de bar (b): al buscar «albóndigas» interesa el plato servido, no el producto crudo del súper
  return [...res.values()].sort((a, b) => b.s - a.s || (b.f.b ? 1 : 0) - (a.f.b ? 1 : 0) || a.f.n.length - b.f.n.length).slice(0, 12);
}

// Productos concretos del catálogo y de los que has clasificado tú
let catalogIndex = null;
function searchProducts(q) {
  const tokens = queryTokens(q);
  if (!tokens.length || tokens.join("").length < 3) return [];
  if (!catalogIndex) {
    catalogIndex = Object.entries(CATALOG).map(([ean, v]) => ({ ean, f: v[0], n: v[1], m: v[2], t: " " + stem(v[1] + " " + v[2]) + " " }));
  }
  const mine = Object.entries(getProducts()).filter(([, p]) => p.f && p.src !== "catalogo").map(([ean, p]) => ({ ean, f: p.f, n: p.n || ean, m: p.m || "", t: " " + stem((p.n || "") + " " + (p.m || "")) + " ", mio: true }));
  const pool = [...mine, ...catalogIndex];
  const need = Math.max(1, tokens.length - 1); // perdona una palabra (p. ej. una marca que no tenemos)
  const out = [];
  const seen = new Set();
  for (const p of pool) {
    if (seen.has(p.ean)) continue;
    const hits = tokens.filter((tk) => hasToken(p.t, tk)).length;
    if (hits >= need) { out.push({ ...p, s: hits * 10 + (p.t.startsWith(" " + tokens[0]) ? 5 : 0) + (p.mio ? 3 : 0) - p.n.length / 100 }); seen.add(p.ean); }
  }
  return out.sort((a, b) => b.s - a.s).slice(0, 15);
}

// Open Food Facts en directo (gratis, sin tokens): para lo que no está en el catálogo
const offCache = new Map();
async function searchOFF(q, signal) {
  const tokens = queryTokens(q).filter((t) => t.length >= 3).map((t) => t.replace(/[^a-z0-9]/g, "")).filter(Boolean);
  if (!tokens.length) return [];
  const key = tokens.join(" ");
  if (offCache.has(key)) return offCache.get(key);
  const query = `(${tokens.map((t) => t + "*").join(" OR ")}) AND countries:"en:spain"`;
  const url = "https://search.openfoodfacts.org/search?" + new URLSearchParams({ q: query, page_size: "20", langs: "es", fields: "code,product_name,product_name_es,brands,categories" });
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error("http " + r.status);
  const j = await r.json();
  const hits = (j.hits || []).map((h) => {
    const name = String(h.product_name_es || h.product_name || "").trim();
    const brand = (Array.isArray(h.brands) ? h.brands[0] : String(h.brands || "").split(",")[0] || "").replace(/^\w\w:/, "").replace(/-/g, " ");
    const prod = { name, categoriesTags: Array.isArray(h.categories) ? h.categories : [] };
    const c = classifyScored(prod)[0];
    const t = " " + stem(name + " " + brand) + " ";
    return { ean: String(h.code || ""), n: name, m: brand ? brand[0].toUpperCase() + brand.slice(1) : "", f: c?.f.id, hits: tokens.filter((tk) => hasToken(t, tk)).length };
  }).filter((h) => h.ean && h.n).sort((a, b) => b.hits - a.hits);
  offCache.set(key, hits);
  return hits;
}


// ───────── Open Food Facts (gratis, sin tokens) ─────────
async function fetchOFF(ean) {
  const fields = "product_name,product_name_es,generic_name_es,brands,categories,categories_tags,ingredients_text_es,ingredients_text,labels_tags,image_front_small_url";
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${ean}.json?fields=${fields}`, { signal: ctrl.signal });
    if (!r.ok && r.status !== 404) throw new Error("http " + r.status);
    const j = await r.json();
    if (j.status !== 1 || !j.product) return null;
    const p = j.product;
    return {
      name: p.product_name_es || p.product_name || p.generic_name_es || "",
      brand: (p.brands || "").split(",")[0].trim(),
      categories: p.categories || "",
      categoriesTags: p.categories_tags || [],
      ingredients: p.ingredients_text_es || p.ingredients_text || "",
      labelsTags: p.labels_tags || [],
      img: p.image_front_small_url || "",
    };
  } finally { clearTimeout(timer); }
}

// ───────── Vistas ─────────
const app = $("#app");
const dot = (v) => `<span class="dot ${v}" aria-hidden="true">${ICON[v]}</span>`;
const foodItem = (f, extra) => {
  const v = verdictOf(f);
  return `<li><a href="#/f/${f.id}">${dot(v)}<span class="txt"><span class="t1">${esc(f.n)}</span><span class="t2">${esc(extra || LABEL[v])}</span></span></a></li>`;
};
const productItem = (p, nota) => {
  const f = FOOD_BY_ID[p.f];
  const v = f ? verdictOf(f) : "unk";
  const sub = [p.m, f ? f.n : "Sin clasificar", nota].filter(Boolean).join(" · ");
  return `<li><a href="#/p/${esc(p.ean)}">${dot(v)}<span class="txt"><span class="t1">${esc(p.n)}</span><span class="t2">${esc(sub)}</span></span></a></li>`;
};
const DISCLAIMER =`<p class="disclaimer">Orientación general basada en AESAN, NHS y ACOG. No sustituye el consejo de tu ginecóloga/o o matrona.</p>`;

function viewHome(q = "") {
  const prods = Object.entries(getProducts()).sort((a, b) => b[1].t - a[1].t).slice(0, 8);
  app.innerHTML = `
    <div class="search-wrap">
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5Zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14Z"/></svg>
      <input id="q" class="search" type="search" placeholder="Busca un alimento: brie, sushi, jamón…" value="${esc(q)}" autocomplete="off" aria-label="Buscar alimento">
    </div>
    <button class="scan-btn" id="scanBtn">
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 5v4h2V5h4V3H5a2 2 0 0 0-2 2Zm2 10H3v4a2 2 0 0 0 2 2h4v-2H5v-4Zm14 4h-4v2h4a2 2 0 0 0 2-2v-4h-2v4Zm0-16h-4v2h4v4h2V5a2 2 0 0 0-2-2ZM7 7h2v10H7V7Zm4 0h1v10h-1V7Zm3 0h3v10h-3V7Z"/></svg>
      Escanear producto
    </button>
    <a class="scan-btn alt" href="#/c/${encodeURIComponent("Bar y restaurante")}">
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M11 9H9V2H7v7H5V2H3v7c0 2.12 1.66 3.84 3.75 3.97V22h2.5v-9.03C11.34 12.84 13 11.12 13 9V2h-2v7Zm5-3v8h2.5v8H21V2c-2.76 0-5 2.24-5 4Z"/></svg>
      Comer fuera
    </a>
    <div id="results"></div>`;
  const input = $("#q");
  const results = $("#results");
  const render = () => {
    const val = input.value;
    history.replaceState(null, "", val ? "#/?q=" + encodeURIComponent(val) : "#/");
    if (!val.trim()) {
      results.innerHTML = `
        ${prods.length ? `<h2>Mis productos</h2><ul class="list">${prods.map(([ean, p]) => {
          const f = FOOD_BY_ID[p.f];
          const v = f ? verdictOf(f) : "unk";
          return `<li><a href="#/p/${ean}">${dot(v)}<span class="txt"><span class="t1">${esc(p.n || ean)}</span><span class="t2">${esc([p.m, f ? f.n : "Sin clasificar"].filter(Boolean).join(" · "))}</span></span></a></li>`;
        }).join("")}</ul>` : ""}
        <h2>Explorar por tipo</h2>
        <div class="chips">${CATEGORIAS.map((c) => `<a class="chip" href="#/c/${encodeURIComponent(c)}">${esc(c)}</a>`).join("")}</div>
        ${DISCLAIMER}`;
      return;
    }
    const foods = search(val);
    const found = searchProducts(val);
    const shown = new Set(found.map((p) => p.ean));
    results.innerHTML = `
      ${foods.length ? `<h2>Tipos de alimento</h2><ul class="list">${foods.map((r) => foodItem(r.f, r.term && !norm(r.f.n).includes(norm(r.term)) && `${LABEL[verdictOf(r.f)]} · incluye «${r.term}»`)).join("")}</ul>` : ""}
      ${found.length ? `<h2>Productos</h2><ul class="list">${found.map((p) => productItem(p, p.mio ? "Clasificado por ti" : "")).join("")}</ul>` : ""}
      <div id="offres"></div>
      ${!foods.length && !found.length ? `<div class="empty" id="noneMsg"><p>No encuentro «${esc(val)}» en la app.</p></div>` : ""}`;
    // Open Food Facts en directo, con un pequeño retardo para no lanzar una búsqueda por cada letra
    clearTimeout(offTimer); offCtrl?.abort();
    const off = $("#offres");
    if (!navigator.onLine || queryTokens(val).join("").length < 3) return;
    off.innerHTML = `<h2>En Open Food Facts</h2><p class="muted" style="margin:0 4px">Buscando…</p>`;
    offTimer = setTimeout(async () => {
      offCtrl = new AbortController();
      try {
        const hits = (await searchOFF(val, offCtrl.signal)).filter((h) => !shown.has(h.ean)).slice(0, 12);
        if (input.value !== val) return;
        off.innerHTML = hits.length
          ? `<h2>En Open Food Facts</h2><p class="muted" style="margin:0 4px 8px">Productos que aún no están en la app. El veredicto es una estimación por el nombre: tócalo para confirmarlo.</p><ul class="list">${hits.map((h) => productItem(h, "Estimado")).join("")}</ul>`
          : `<h2>En Open Food Facts</h2><p class="muted" style="margin:0 4px">Sin resultados.</p>`;
        if (!hits.length && !foods.length && !found.length) $("#noneMsg")?.insertAdjacentHTML("beforeend", `<p class="muted">Prueba con el tipo de alimento (p. ej. «queso azul») o escanea el producto.</p>`);
      } catch (e) {
        if (e.name !== "AbortError") off.innerHTML = `<h2>En Open Food Facts</h2><p class="muted" style="margin:0 4px">No he podido consultar Open Food Facts ahora mismo.</p>`;
      }
    }, 450);
  };
  let offTimer = 0, offCtrl = null;
  input.addEventListener("input", render);
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") input.blur(); });
  $("#scanBtn").addEventListener("click", openScanner);
  render();
  if (!q) input.blur();
}

const CONSEJOS_FUERA = [
  ["Carne muy hecha", "El chuletón, el secreto, la presa y las hamburguesas «gourmet» se sirven poco hechos por defecto: pide que no quede nada rosa."],
  ["Huevo cuajado", "Huevos rotos, revueltos jugosos, tortilla poco hecha, huevo poché y benedict llevan la yema líquida."],
  ["Nada crudo", "Sushi y sashimi, poke, tartar, carpaccio, ceviche, tataki, boquerones en vinagre, ostras y salmón ahumado."],
  ["Mercurio", "Ni emperador, ni atún rojo, ni cazón (el «adobo» suele ser cazón)."],
  ["Quesos", "Pregunta si son pasteurizados. Azules, brie, camembert, rulo de cabra y torta del Casar, solo bien calientes."],
  ["Salsas", "En bares y restaurantes la mayonesa, el alioli y las cremas deben hacerse con huevo pasteurizado; las caseras de una fiesta, no."],
  ["Bebidas", "Solo cerveza 0,0; la «sin alcohol» puede llevar hasta un 1 %. Nada de caña, clara, tinto de verano ni vermut."],
];
function viewCategory(cat) {
  const list = FOODS.filter((f) => f.c === cat);
  const toxo = getToxo();
  const consejos = cat === "Bar y restaurante" ? `
    <div class="card how"><h3>Al pedir fuera</h3>${CONSEJOS_FUERA.map(([t, d]) => `<p><b>${esc(t)}.</b> ${esc(d)}</p>`).join("")}
      ${toxo === "si" ? "" : `<p><b>Toxoplasmosis.</b> Si no eres inmune: sin jamón ni embutido curado, y ensaladas solo donde confíes en que lavan bien la verdura.</p>`}
    </div>` : "";
  app.innerHTML = `<a class="back" href="#/">‹ Volver</a><h2 style="margin-top:0">${esc(cat)}</h2>${consejos}<ul class="list">${list.map((f) => foodItem(f)).join("")}</ul>${DISCLAIMER}`;
}

function foodDetailHTML(f) {
  const v = verdictOf(f);
  const toxo = getToxo();
  const usingInm = f.inm && toxo === "si";
  let html = `<div class="verdict ${v}"><div class="big">${dot(v)} ${LABEL[v]}</div><div class="name">${esc(f.n)}</div></div>`;
  if (usingInm && f.inmNota) html += `<div class="card toxo"><h3>Eres inmune a la toxoplasmosis</h3><p>${esc(f.inmNota)}</p></div>`;
  if (f.ok && !usingInm) html += `<div class="card how"><h3>${v === "no" ? "Cuándo sí se puede" : v === "cond" ? "Condición" : "Ten en cuenta"}</h3><p>${esc(f.ok)}</p></div>`;
  if (f.inm && toxo !== "si") html += `<div class="card toxo"><p class="muted">${toxo === "no" ? "Si en algún momento te confirman que eres inmune a la toxoplasmosis, este alimento pasaría a «Sí»." : "Si eres inmune a la toxoplasmosis, este alimento sería «Sí». Puedes indicarlo en <a href=\"#/ajustes\">Ajustes</a>."}</p></div>`;
  html += `<div class="card"><h3>Por qué</h3><p>${esc(f.por)}</p>${(f.r || []).map((k) => RIESGOS[k] ? `<div class="risk"><b>${esc(RIESGOS[k].n)}</b><span>${esc(RIESGOS[k].d)}</span></div>` : "").join("")}</div>`;
  return html;
}

function viewFood(id) {
  const f = FOOD_BY_ID[id];
  if (!f) return viewHome();
  app.innerHTML = `<a class="back" href="javascript:history.back()">‹ Volver</a>${foodDetailHTML(f)}${DISCLAIMER}`;
}

async function viewProduct(ean) {
  const saved = getProducts()[ean];
  // Un mismo producto puede leerse como UPC (12 cifras) o EAN-13 con un 0 delante
  const cat = CATALOG[ean] || CATALOG["0" + ean] || CATALOG[ean.replace(/^0+/, "")];
  // 1) Producto que clasificaste tú (manda sobre el catálogo) o del catálogo precalculado
  if (saved?.f && saved.src !== "catalogo" && FOOD_BY_ID[saved.f]) return renderProduct(ean, { name: saved.n, brand: saved.m, alerts: saved.al || [] }, FOOD_BY_ID[saved.f], "manual");
  if (cat && FOOD_BY_ID[cat[0]]) {
    const [f, n, m, , al] = cat;
    const alerts = al ? String(al).split(",").map((i) => ALERTAS[+i]?.t).filter(Boolean) : [];
    saveProduct(ean, { f, n, m, src: "catalogo" }); // solo para el historial «Mis productos»
    return renderProduct(ean, { name: n, brand: m, alerts }, FOOD_BY_ID[f], "catalogo");
  }
  // 2) Open Food Facts
  app.innerHTML = `<div class="spinner"></div><p class="empty">Buscando ${esc(ean)}…</p>`;
  let prod = null, offline = false;
  try { prod = await fetchOFF(ean); } catch { offline = true; }
  if (location.hash !== "#/p/" + ean) return; // el usuario ya navegó a otra parte
  if (prod) {
    const cands = classify(prod);
    const alerts = alertsFor(prod).map((a) => a.t);
    return renderUnconfirmed(ean, prod, cands, alerts);
  }
  // 3) No lo conocemos: que lo asigne el usuario
  renderUnconfirmed(ean, { name: saved?.n || "", brand: saved?.m || "" }, [], [], offline);
}

function renderProduct(ean, prod, f, src) {
  const alerts = prod.alerts || [];
  app.innerHTML = `
    <a class="back" href="#/">‹ Inicio</a>
    ${foodDetailHTML(f).replace(`<div class="name">${esc(f.n)}</div>`, `<div class="name">${esc(prod.name || "Producto " + ean)}</div><div class="sub">${esc([prod.brand, f.n].filter(Boolean).join(" · "))}</div>`)}
    ${alerts.length ? `<div class="card alert"><h3>Revisa la etiqueta</h3>${alerts.map((a) => `<p>⚠ ${esc(a)}</p>`).join("")}</div>` : ""}
    <div class="card"><p class="muted">Código ${esc(ean)} · ${src === "catalogo" ? "del catálogo" : "clasificado por ti"}</p>
      <div class="row"><a class="btn small" href="#/asignar/${ean}">Cambiar tipo</a><button class="btn small danger" id="del">Olvidar producto</button></div></div>
    ${DISCLAIMER}`;
  $("#del").onclick = () => {
    const all = getProducts(); delete all[ean]; store.set("productos", all); location.hash = "#/";
  };
}

function renderUnconfirmed(ean, prod, cands, alerts, offline) {
  const top = cands[0];
  app.innerHTML = `
    <a class="back" href="#/">‹ Inicio</a>
    <div class="card">
      <h3>${esc(prod.name || "Producto desconocido")}</h3>
      <p class="muted">${esc([prod.brand, "Código " + ean].filter(Boolean).join(" · "))}</p>
      ${offline ? `<p class="muted" style="margin-top:8px">Sin conexión: no he podido consultar Open Food Facts.</p>` : ""}
    </div>
    ${alerts.length ? `<div class="card alert"><h3>Revisa la etiqueta</h3>${alerts.map((a) => `<p>⚠ ${esc(a)}</p>`).join("")}</div>` : ""}
    ${top ? `
      <h2>¿Qué tipo de alimento es?</h2>
      <p class="muted" style="margin:0 4px 10px">Por el nombre y la categoría, creo que es uno de estos. Toca el correcto y lo recordaré.</p>
      <ul class="list" id="cands">${cands.map((f) => { const v = verdictOf(f); return `<li><a href="#" data-f="${f.id}">${dot(v)}<span class="txt"><span class="t1">${esc(f.n)}</span><span class="t2">${LABEL[v]}</span></span></a></li>`; }).join("")}</ul>
      <div class="row"><a class="btn" href="#/asignar/${ean}">Ninguno: buscar otro tipo</a></div>`
    : `
      <h2>No conozco este producto</h2>
      <p class="muted" style="margin:0 4px 10px">Dime qué es y lo recordaré para la próxima vez.</p>
      <div class="row"><a class="btn primary" href="#/asignar/${ean}">Elegir tipo de alimento</a></div>`}
    ${DISCLAIMER}`;
  app.querySelectorAll("#cands a").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    saveProduct(ean, { f: a.dataset.f, n: prod.name, m: prod.brand, al: alerts, src: "manual" });
    viewProduct(ean);
  }));
  // Guarda nombre/marca aunque aún no tenga tipo, para el paso de asignar
  if (prod.name) sessionStorage.setItem("pc.pending." + ean, JSON.stringify({ n: prod.name, m: prod.brand, al: alerts }));
}

function viewAssign(ean) {
  const pending = JSON.parse(sessionStorage.getItem("pc.pending." + ean) || "null") || getProducts()[ean] || {};
  app.innerHTML = `
    <a class="back" href="#/p/${ean}">‹ Volver</a>
    <div class="card"><h3>¿Qué es este producto?</h3>
      <p class="muted">Código ${esc(ean)}</p>
      <input id="pname" class="search" style="padding-left:14px;margin-top:10px" placeholder="Nombre (opcional), p. ej. Fuet Hacendado" value="${esc(pending.n || "")}">
    </div>
    <div class="search-wrap"><input id="q" class="search" style="padding-left:14px" placeholder="Busca el tipo: queso fresco, fuet, yogur…" autocomplete="off"></div>
    <ul class="list" id="opts" style="margin-top:10px"></ul>`;
  const q = $("#q"), opts = $("#opts");
  const render = () => {
    const r = q.value.trim() ? search(q.value).map((x) => x.f) : FOODS;
    opts.innerHTML = r.map((f) => { const v = verdictOf(f); return `<li><a href="#" data-f="${f.id}">${dot(v)}<span class="txt"><span class="t1">${esc(f.n)}</span><span class="t2">${esc(f.c)}</span></span></a></li>`; }).join("");
  };
  opts.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-f]"); if (!a) return;
    e.preventDefault();
    saveProduct(ean, { f: a.dataset.f, n: $("#pname").value.trim(), m: pending.m || "", al: pending.al || [], src: "manual" });
    location.hash = "#/p/" + ean;
  });
  q.addEventListener("input", render);
  render();
  q.focus();
}

function viewSettings() {
  const toxo = getToxo();
  const n = Object.keys(getProducts()).length;
  app.innerHTML = `
    <a class="back" href="#/">‹ Inicio</a>
    <div class="card"><h3>¿Eres inmune a la toxoplasmosis?</h3>
      <p class="muted">Viene en la analítica del primer trimestre (IgG positiva = inmune). Cambia el veredicto del jamón, los embutidos curados y la verdura cruda.</p>
      <div class="seg" id="toxo">
        <button data-v="si" aria-pressed="${toxo === "si"}">Sí, inmune</button>
        <button data-v="no" aria-pressed="${toxo === "no"}">No</button>
        <button data-v="nose" aria-pressed="${toxo === "nose" || toxo === null}">No lo sé</button>
      </div>
    </div>
    <div class="card"><h3>Mis productos (${n})</h3>
      <p class="muted">Los productos que has escaneado y clasificado se guardan solo en este móvil. Haz una copia de vez en cuando.</p>
      <div class="row"><button class="btn small" id="exp">Exportar copia</button><label class="btn small">Importar copia<input type="file" id="imp" accept="application/json" hidden></label></div>
    </div>
    <div class="card"><h3>Revisión médica</h3>
      <p class="muted">Todas las reglas de la app en una tabla imprimible, con los puntos dudosos primero, para revisarla con la matrona o la ginecóloga.</p>
      <div class="row"><a class="btn small" href="revision-medica.html" target="_blank" rel="noopener">Abrir tabla para revisar</a></div>
    </div>
    <div class="card"><h3>Fuentes</h3>
      <p class="muted">AESAN – Recomendaciones de seguridad alimentaria para embarazadas · NHS – Foods to avoid when pregnant · ACOG – Nutrition during pregnancy. Datos de productos: Open Food Facts (licencia ODbL).</p>
    </div>
    <div class="card"><h3>Aviso</h3><p class="muted">Esta app es una orientación general para uso personal. Ante cualquier duda, consulta con tu ginecóloga/o o matrona.</p></div>`;
  $("#toxo").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    store.set("toxo", b.dataset.v); viewSettings();
  });
  $("#exp").onclick = () => {
    const blob = new Blob([JSON.stringify({ productos: getProducts(), toxo: getToxo() }, null, 1)], { type: "application/json" });
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "puedo-comerlo-copia.json" });
    a.click();
  };
  $("#imp").onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      store.set("productos", { ...getProducts(), ...(data.productos || {}) });
      if (data.toxo) store.set("toxo", data.toxo);
      viewSettings();
    } catch { alert("El archivo no es una copia válida."); }
  };
}

function firstRun() {
  if (getToxo() !== null) return;
  const bg = document.createElement("div");
  bg.className = "modal-bg";
  bg.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mt">
    <h2 id="mt">Antes de empezar</h2>
    <p>Esta app te orienta sobre qué alimentos evitar en el embarazo según AESAN, NHS y ACOG. No sustituye a tu ginecóloga/o o matrona.</p>
    <p><b>¿Eres inmune a la toxoplasmosis?</b><br><span class="muted">Viene en la analítica del primer trimestre (IgG positiva = inmune). Se puede cambiar después en Ajustes.</span></p>
    <div class="seg"><button data-v="si">Sí, inmune</button><button data-v="no">No</button><button data-v="nose">No lo sé</button></div>
  </div>`;
  bg.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-v]"); if (!b) return;
    store.set("toxo", b.dataset.v); bg.remove(); route();
  });
  document.body.appendChild(bg);
}

// ───────── Escáner ─────────
let stream = null, scanning = false;
const scanner = $("#scanner"), video = $("#video");

async function openScanner() {
  scanner.hidden = false;
  $("#manualEan").value = "";
  const hint = $("#scanHint");
  if (!("BarcodeDetector" in window)) {
    hint.textContent = "Este navegador no puede leer códigos con la cámara. Escribe los números del código.";
    $("#manualEan").focus();
    return;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false });
    video.srcObject = stream;
    await video.play();
    hint.textContent = "Apunta al código de barras";
    const det = new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
    scanning = true;
    const tick = async () => {
      if (!scanning) return;
      try {
        const codes = await det.detect(video);
        if (codes.length) { navigator.vibrate?.(80); return found(codes[0].rawValue); }
      } catch { /* frame no listo */ }
      setTimeout(tick, 120);
    };
    tick();
  } catch {
    hint.textContent = "No tengo acceso a la cámara. Permítelo en el navegador o escribe el código.";
  }
}
function closeScanner() {
  scanning = false;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  scanner.hidden = true;
}
function found(code) {
  closeScanner();
  location.hash = "#/p/" + code.replace(/\D/g, "");
}
$("#scanClose").onclick = closeScanner;
$("#manualForm").onsubmit = (e) => {
  e.preventDefault();
  const v = $("#manualEan").value.replace(/\D/g, "");
  if (v.length >= 6) found(v);
};

// ───────── Enrutado ─────────
function route() {
  if (!scanner.hidden) closeScanner();
  const h = decodeURIComponent(location.hash.slice(1) || "/");
  let m;
  if ((m = h.match(/^\/f\/(.+)$/))) viewFood(m[1]);
  else if ((m = h.match(/^\/c\/(.+)$/))) viewCategory(m[1]);
  else if ((m = h.match(/^\/p\/(\d+)$/))) viewProduct(m[1]);
  else if ((m = h.match(/^\/asignar\/(\d+)$/))) viewAssign(m[1]);
  else if (h === "/ajustes") viewSettings();
  else viewHome((h.match(/^\/\?q=(.*)$/) || [])[1] || "");
  if (!h.startsWith("/?q=")) window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
route();
firstRun();

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
