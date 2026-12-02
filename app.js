import * as C from "./core.mjs";
import { seedDatabase } from "./joueurs-seed.mjs";

const $app = document.getElementById("app");
const $sheet = document.getElementById("sheet");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const VER = "v7";
const PREV_VERS = ["v6", "v5"];
const IDX = `lmbv:${VER}:index`, KEY = (id) => `lmbv:${VER}:t:${id}`, PDB = `lmbv:${VER}:players`;
const CODE_KEY = "lmbv:organiser-code";
const readJson = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
function normalizeDoc(d) {
  if (!d) return d;
  if (!d.pairs) d.pairs = {};
  if (!d.bracket) d.bracket = { seeds: [], results: {}, info: {}, nTeams: null, size: null };
  if (!("nTeams" in d.bracket)) d.bracket.nTeams = null;
  if (!("size" in d.bracket)) d.bracket.size = null;
  return d;
}

// ---------------- Stockage local (sauvegarde automatique) ----------------
const store = {
  index() {
    try {
      const cur = JSON.parse(localStorage.getItem(IDX));
      if (Array.isArray(cur)) return cur;
    } catch {}
    for (const prev of PREV_VERS) {
      const old = readJson(`lmbv:${prev}:index`);
      if (Array.isArray(old) && old.length) {
        old.forEach((t) => {
          const d = readJson(`lmbv:${prev}:t:${t.id}`);
          if (d) localStorage.setItem(KEY(d.id), JSON.stringify(normalizeDoc(d)));
        });
        localStorage.setItem(IDX, JSON.stringify(old));
        return old;
      }
    }
    return [];
  },
  load(id) { try { return normalizeDoc(JSON.parse(localStorage.getItem(KEY(id)))); } catch { return null; } },
  save(doc) {
    doc.meta.updated = Date.now();
    localStorage.setItem(KEY(doc.id), JSON.stringify(doc));
    const idx = store.index().filter((x) => x.id !== doc.id);
    idx.push({ id: doc.id, name: doc.meta.name, category: doc.meta.category, date: doc.meta.date, updated: doc.meta.updated, teams: Object.keys(doc.teams).length });
    localStorage.setItem(IDX, JSON.stringify(idx));
  },
  remove(id) { localStorage.removeItem(KEY(id)); localStorage.setItem(IDX, JSON.stringify(store.index().filter((x) => x.id !== id))); },
  clearAll() {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith("lmbv:") || k === "bv-martinique")) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  },
};

// Annuaire : chargé depuis le stockage. La liste officielle n'est injectée
// que si aucune base n'existe encore, pour ne jamais écraser une modification.
const annuaire = {
  load() {
    try {
      const raw = localStorage.getItem(PDB);
      if (raw !== null) {
        const db = JSON.parse(raw);
        if (db && typeof db.players === "object") {
          if (db.pairs) { delete db.pairs; this.save(db); }
          return db;
        }
      }
    } catch {}
    for (const prev of PREV_VERS) {
      const old = readJson(`lmbv:${prev}:players`);
      if (old && typeof old.players === "object" && Object.keys(old.players).length) {
        const db = { players: old.players, seededFrom: old.seededFrom, userTouched: old.userTouched, migratedFrom: prev };
        this.save(db);
        return db;
      }
    }
    const db = seedDatabase();
    this.save(db);
    return db;
  },
  save(db) { localStorage.setItem(PDB, JSON.stringify(db)); },
};
const personName = (p) => {
  if (!p) return "—";
  const n = [p.prenom, p.nom].filter(Boolean).join(" ").trim();
  return n || "à confirmer";
};
const pairLabel = (db, b) => {
  if (!b) return "—";
  if (b.short) return b.short;
  return `${personName(db.players[b.a])} / ${personName(db.players[b.b])}`;
};

const catCode = (label) => (label === "Masculin" ? "M" : label === "Mixte" ? null : "F");

// Recherche insensible aux accents et à la casse (Véronique se trouve avec « vero »).
const fold = (s) => String(s || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const textMatches = (q, ...parts) => {
  const f = fold(q);
  if (!f) return true;
  return parts.some((p) => fold(p).includes(f));
};
const playerSearch = (p) => [p?.nom, p?.prenom, personName(p)].filter(Boolean).join(" ");
const pairSearch = (db, b) => [pairLabel(db, b), playerSearch(db.players[b?.a]), playerSearch(db.players[b?.b])].join(" ");

function comboHTML({ name = "", id = "", value = "", placeholder = "Rechercher…", options = [], blank = "", dataCh = "", attrs = "", cls = "grow" }) {
  const selected = options.find((o) => o.value === value);
  const shown = selected ? selected.label : "";
  const items = (blank ? [{ value: "", label: blank, search: "" }] : []).concat(options).map((o) =>
    `<li role="option" data-value="${esc(o.value)}" data-label="${esc(o.label)}" data-search="${esc(o.search || o.label)}" ${o.value === value ? "aria-selected=\"true\"" : ""} ${o.disabled ? "aria-disabled=\"true\"" : ""}>${esc(o.label)}</li>`
  ).join("");
  const hidden = `<input type="hidden" ${name ? `name="${esc(name)}"` : ""} ${id ? `id="${esc(id)}"` : ""} value="${esc(value)}" ${dataCh ? `data-ch="${esc(dataCh)}"` : ""} ${attrs}>`;
  return `<div class="combo ${cls}"><div class="combo-wrap">${hidden}<input type="text" class="combo-q" role="combobox" aria-expanded="false" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="${esc(placeholder)}" value="${esc(shown)}" aria-label="${esc(placeholder)}"></div><ul class="combo-list" role="listbox" hidden>${items}</ul></div>`;
}
function comboFilter(combo, q) {
  const list = combo.querySelector(".combo-list");
  let n = 0, first = null;
  list.querySelectorAll("[role=option]").forEach((li) => {
    const ok = textMatches(q, li.dataset.search, li.dataset.label);
    const blocked = li.getAttribute("aria-disabled") === "true";
    li.hidden = !ok;
    li.classList.remove("on");
    if (ok && !blocked) { n++; if (!first) first = li; }
  });
  if (first) first.classList.add("on");
  let empty = list.querySelector(".combo-empty");
  if (!empty) {
    empty = document.createElement("li");
    empty.className = "combo-empty";
    empty.textContent = "Aucun résultat";
    empty.setAttribute("role", "presentation");
    list.appendChild(empty);
  }
  empty.hidden = n > 0;
}
function comboClose(combo, restore) {
  if (!combo) return;
  const q = combo.querySelector(".combo-q");
  const hidden = combo.querySelector("input[type=hidden]");
  const list = combo.querySelector(".combo-list");
  combo.classList.remove("open");
  if (list) list.hidden = true;
  if (q) q.setAttribute("aria-expanded", "false");
  if (restore && q && hidden) {
    const sel = [...(list?.querySelectorAll("[role=option]") || [])].find((li) => li.dataset.value === hidden.value);
    q.value = sel ? sel.dataset.label : "";
  }
}
function comboOpen(combo, keepQuery) {
  const q = combo.querySelector(".combo-q");
  const list = combo.querySelector(".combo-list");
  document.querySelectorAll(".combo.open").forEach((c) => { if (c !== combo) comboClose(c, true); });
  combo.classList.add("open");
  list.hidden = false;
  q.setAttribute("aria-expanded", "true");
  comboFilter(combo, keepQuery ? q.value : "");
  if (!keepQuery) { q.value = ""; comboFilter(combo, ""); }
}
function comboPick(combo, li) {
  if (!li || li.getAttribute("aria-disabled") === "true" || li.classList.contains("combo-empty") || li.hidden) return;
  const hidden = combo.querySelector("input[type=hidden]");
  const q = combo.querySelector(".combo-q");
  hidden.value = li.dataset.value;
  q.value = li.dataset.label || "";
  comboClose(combo, false);
  if (hidden.dataset.ch) hidden.dispatchEvent(new Event("change", { bubbles: true }));
}
function comboMove(combo, dir) {
  const vis = [...combo.querySelectorAll("[role=option]")].filter((li) => !li.hidden && li.getAttribute("aria-disabled") !== "true");
  if (!vis.length) return;
  const i = vis.findIndex((li) => li.classList.contains("on"));
  vis.forEach((li) => li.classList.remove("on"));
  const next = vis[Math.max(0, Math.min(vis.length - 1, (i < 0 ? (dir > 0 ? 0 : vis.length - 1) : i + dir)))];
  next.classList.add("on");
  next.scrollIntoView({ block: "nearest" });
}
function filterAnnuaire(q) {
  ui.annuaireQ = q;
  document.querySelectorAll("[data-annuaire-item]").forEach((li) => {
    li.hidden = !textMatches(q, li.dataset.search, li.textContent);
  });
}


let doc = null;          // tournoi ouvert
let readOnly = false;    // vue publique
let ui = { tab: "inscriptions", zoom: 1, armed: null, print: null, savedAt: 0, openPath: null, editPair: null };

function commit(fn, opts = {}) {
  if (readOnly || !doc) return;
  fn(doc);
  store.save(doc);
  ui.savedAt = Date.now();
  schedulePush();
  if (!opts.silent) render();
  else updateSaveBadge();
}
function toast(msg) {
  const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}

// ---------------- Direct en ligne (Function + Blobs) ----------------
const getCode = () => { try { return localStorage.getItem(CODE_KEY) || ""; } catch { return ""; } };
const setCode = (c) => { try { if (c) localStorage.setItem(CODE_KEY, c.trim()); else localStorage.removeItem(CODE_KEY); } catch {} };
async function api(path, { method = "GET", body, code } = {}) {
  const headers = { accept: "application/json" };
  if (body != null) headers["content-type"] = "application/json";
  const c = code !== undefined ? code : getCode();
  if (c) headers["x-organiser-code"] = c;
  const res = await fetch(`/api/live${path}`, { method, headers, body: body != null ? JSON.stringify(body) : undefined, cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}
let pushTimer = null, pollTimer = null;
function schedulePush() {
  if (readOnly || !doc || !getCode()) return;
  ui.cloud = "pending";
  updateSaveBadge();
  clearTimeout(pushTimer);
  pushTimer = setTimeout(pushDoc, 450);
}
async function pushDoc() {
  if (!doc || !getCode()) return;
  ui.cloud = "pending";
  try {
    const { ok, status } = await api("/" + encodeURIComponent(doc.id), { method: "PUT", body: { doc } });
    if (status === 401) { ui.cloud = "auth"; ui.codeOk = false; }
    else if (ok) { ui.cloud = "ok"; ui.cloudAt = Date.now(); ui.codeOk = true; }
    else ui.cloud = "err";
  } catch { ui.cloud = "offline"; }
  updateSaveBadge();
}
function stopPoll() { if (pollTimer) { clearInterval(pollTimer); pollTimer = null; } }
function startPoll(id) {
  stopPoll();
  pollTimer = setInterval(async () => {
    if (!readOnly) return;
    try {
      const { ok, data } = await api("/" + encodeURIComponent(id));
      if (ok && data.doc && data.doc.meta && data.doc.meta.updated !== doc?.meta?.updated) {
        doc = normalizeDoc(data.doc);
        render();
      }
    } catch {}
  }, 4000);
}
function liveUrl(id) { return `${location.origin}/live/${encodeURIComponent(id)}`; }
function parseRoute() {
  const path = (location.pathname.replace(/\/+$/, "") || "/");
  const hash = location.hash.replace(/^#\/?/, "");
  const q = new URLSearchParams(location.search);
  if (path === "/live" || path.startsWith("/live/")) {
    const parts = path.split("/").filter(Boolean);
    const tabCand = (hash.split("/")[0] || "").replace(/^#/, "");
    const tab = ["poules", "tableau", "classement", "documents"].includes(tabCand) ? tabCand : "poules";
    return { kind: "live", id: parts[1] || "", tab };
  }
  if (q.has("live")) return { kind: "live", id: q.get("live") || "", tab: "poules" };
  const [kind, a, b] = hash.split("/");
  return { kind: kind || "home", a, b };
}

// ---------------- Lien public (données compressées dans l'adresse) ----------------
async function encodeDoc(d) {
  const json = JSON.stringify(d);
  const cs = new Blob([json]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  const buf = new Uint8Array(await new Response(cs).arrayBuffer());
  let bin = ""; buf.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function decodeDoc(s) {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64); const buf = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const ds = new Blob([buf]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return JSON.parse(await new Response(ds).text());
}

// ---------------- Routage ----------------
async function route() {
  stopPoll();
  ui.print = null; closeSheet();
  const r = parseRoute();
  if (r.kind === "live") {
    readOnly = true; ui.page = "live"; ui.tab = r.tab || "poules"; ui.liveId = r.id;
    if (!r.id) {
      doc = null;
      try { const { ok, data } = await api(""); ui.liveList = ok ? (data.tournaments || []) : []; }
      catch { ui.liveList = []; ui.cloud = "offline"; }
      render(); return;
    }
    try {
      const { ok, data } = await api("/" + encodeURIComponent(r.id));
      if (!ok || !data.doc) {
        doc = null;
        $app.innerHTML = `<header class="top"><div class="top-row wrap"><a href="/live" class="back">‹</a><h1>Tournoi introuvable</h1></div></header><main class="wrap"><div class="card"><p>Ce lien en direct ne correspond à aucun tournoi publié, ou il a été retiré.</p><p><a class="b sec" href="/live">Voir les tournois en direct</a></p></div></main>`;
        return;
      }
      doc = normalizeDoc(data.doc);
      render();
      startPoll(r.id);
    } catch {
      doc = null;
      $app.innerHTML = `<main class="wrap"><div class="card"><h2>Hors ligne</h2><p>Impossible de charger le tournoi en direct. Vérifie la connexion et réessaie.</p></div></main>`;
    }
    return;
  }
  if (r.kind === "t" && r.a) {
    const d = store.load(r.a);
    if (!d) { location.hash = "#/"; return; }
    doc = d; readOnly = false; ui.page = "tournoi"; ui.tab = r.b || ui.tab || "inscriptions";
    if (getCode()) {
      try {
        const { ok, data } = await api("/" + encodeURIComponent(d.id));
        if (ok && data.doc && (data.doc.meta?.updated || 0) > (d.meta?.updated || 0)) {
          doc = normalizeDoc(data.doc); store.save(doc);
        } else schedulePush();
      } catch { ui.cloud = "offline"; }
    }
  } else if (r.kind === "r" && r.a) {
    try { doc = await decodeDoc(r.a); readOnly = true; ui.page = "public"; ui.tab = ["poules", "tableau", "classement", "documents"].includes(r.b) ? r.b : "classement"; }
    catch { doc = null; readOnly = true; $app.innerHTML = `<main class="wrap"><div class="card"><h2>Lien invalide</h2><p>Ce lien de résultats est incomplet. Demande un nouveau lien à l'organisation.</p></div></main>`; return; }
  } else if (r.kind === "joueurs") {
    doc = null; readOnly = false; ui.page = "joueurs";
  } else { doc = null; readOnly = false; ui.page = "home"; }
  render();
}
window.addEventListener("hashchange", route);
window.addEventListener("popstate", route);
window.addEventListener("online", () => { if (!readOnly && doc && getCode()) schedulePush(); });

// ---------------- Rendu ----------------
function render() {
  const keep = [...document.querySelectorAll("[data-keep-scroll]")].map((el) => [el.dataset.keepScroll, el.scrollLeft, el.scrollTop]);
  const ae = document.activeElement, fsel = ae && ae.dataset && ae.dataset.ch ? `[data-ch="${ae.dataset.ch}"]` + ["id", "i", "side", "k"].filter((k) => ae.dataset[k] != null).map((k) => `[data-${k}="${ae.dataset[k]}"]`).join("") : null;
  document.body.dataset.mode = readOnly ? "public" : "org";
  if (ui.print) $app.innerHTML = renderPrint();
  else if (ui.page === "joueurs") $app.innerHTML = renderJoueurs();
  else if (ui.page === "live" && !doc) $app.innerHTML = renderLiveList();
  else if (!doc) $app.innerHTML = renderHome();
  else $app.innerHTML = renderTournament();
  if (fsel) { const f = document.querySelector(fsel); if (f) f.focus({ preventScroll: true }); }
  keep.forEach(([k, l, t]) => { const el = document.querySelector(`[data-keep-scroll="${k}"]`); if (el) { el.scrollLeft = l; el.scrollTop = t; } });
}
function updateSaveBadge() {
  const el = document.querySelector(".savebadge");
  if (el) el.innerHTML = saveBadge();
}
function saveBadge() {
  if (readOnly && ui.page === "live") return `<span class="sync live">En direct</span>`;
  if (readOnly) return `<span class="sync readonly">Lecture seule</span>`;
  if (ui.cloud === "ok") return `<span class="sync ok">Enregistré · en ligne</span>`;
  if (ui.cloud === "pending") return `<span class="sync pending">Publication…</span>`;
  if (ui.cloud === "offline") return `<span class="sync off">Hors ligne · copie locale</span>`;
  if (ui.cloud === "auth") return `<span class="sync err">Code organisateur refusé</span>`;
  if (ui.cloud === "err") return `<span class="sync err">Publication impossible</span>`;
  return `<span class="sync ok">Enregistré sur cet appareil</span>`;
}
const catClass = (c) => (c === "Masculin" ? "H" : c === "Mixte" ? "M" : "F");
const fmtDate = (s) => { if (!s) return ""; const d = new Date(s + "T12:00:00"); return isNaN(d) ? s : d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); };

function renderHome() {
  const list = store.index().sort((a, b) => (b.updated || 0) - (a.updated || 0));
  const db = annuaire.load();
  const nPlay = Object.keys(db.players || {}).length;
  return `
  <header class="top"><div class="top-row wrap"><img src="/lmvb-logo.svg" alt="" class="logo"><h1>LMVB · Tournois de beach-volley</h1></div></header>
  <main class="wrap">
    <div class="home-grid">
      <div class="card"><h2>Mes tournois</h2>
        ${list.length ? `<div class="tlist">${list.map((t) => `<a href="#/t/${esc(t.id)}/inscriptions"><span><b>${esc(t.name || "Sans nom")}</b> <span class="badge ${catClass(t.category)}">${esc(t.category)}</span><br><span class="muted">${esc(fmtDate(t.date))} · ${t.teams || 0} équipes</span></span><span class="chev">›</span></a>`).join("")}</div>`
          : `<p class="muted">Aucun tournoi pour l'instant. Les champs ci-contre sont vides : remplis-les pour en créer un.</p>`}
        <p class="muted small">Chaque catégorie (féminin, masculin) est un tournoi à part. Sauvegarde automatique sur cet appareil, et en ligne si le code organisateur est enregistré.</p>
        <div class="row mt">${armBtn("wipeall", "Nouveau tournoi / Tout effacer", "Tout effacer sur cet appareil ?")}</div>
        <p class="muted small">Efface tous les tournois et scores de cet appareil. L'annuaire officiel des joueuses et joueurs du 22 novembre sera rechargé (les modifications faites à l'annuaire seront aussi perdues).</p>
      </div>
      <div class="card"><h2>Nouveau tournoi</h2>
        <form data-form="create">
          <label class="f">Nom du tournoi</label><input name="name" required placeholder="Nom du tournoi" value="">
          <div class="two"><div><label class="f">Catégorie</label><select name="category" required><option value="" selected disabled>Choisir…</option>${C.CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join("")}</select></div>
          <div><label class="f">Date</label><input name="date" type="date" value=""></div></div>
          <label class="f">Lieu</label><input name="place" placeholder="Lieu" value="">
          <label class="f">Format des matchs</label><select name="sets" required><option value="" selected disabled>Choisir…</option><option value="1">1 set de 21 points</option><option value="3">2 sets gagnants de 21 (3e set en 15)</option></select>
          <div class="row mt"><button class="b" type="submit">Créer le tournoi</button></div>
        </form>
        <hr><h3>Annuaire</h3>
        <p class="muted small">${nPlay} joueuses et joueurs enregistrés (liste du 22 novembre 2026). Les paires se composent dans chaque tournoi.</p>
        <a class="b sec" href="#/joueurs">Voir et modifier l'annuaire</a>
        <hr><h3>Reprendre une sauvegarde</h3>
        <p class="muted small">Pour passer d'un ordinateur à un téléphone : exporte le fichier depuis l'onglet Documents, puis importe-le ici. Utile aussi hors ligne.</p>
        <input type="file" accept="application/json,.json" data-ch="import">
      </div>
      <div class="card"><h2>Code organisateur</h2>
        ${getCode() ? `<p class="ok-msg">Code mémorisé sur cet appareil. Les scores saisis ici sont publiés en direct pour les participants.</p>
          <div class="row mt"><button class="b sm sec" data-act="code-forget">Oublier le code de cet appareil</button></div>`
          : `<p class="muted small">Pour publier le tournoi en direct, entre une fois le code organisateur (le même pour Meyann et Louis). Il reste sur cet appareil, il n'est pas renvoyé aux participants.</p>
          <form data-form="orgcode" class="row mt"><input class="grow" name="code" type="password" autocomplete="off" spellcheck="false" placeholder="Code organisateur" required><button class="b">Enregistrer</button></form>
          ${ui.cloud === "auth" ? `<p class="err">Ce code a été refusé. Vérifie-le et réessaie.</p>` : ""}`}
        <p class="muted small mt">Les participants n'ont pas besoin de code : ils ouvrent <a href="/live">le tableau en direct</a>.</p>
        <a class="b sec mt" href="/live">Voir le tableau en direct</a>
      </div>
    </div>
  </main>`;
}
function renderLiveList() {
  const list = ui.liveList || [];
  return `
  <header class="top"><div class="top-row wrap"><img src="/lmvb-logo.svg" alt="" class="logo"><h1>LMVB · En direct</h1></div></header>
  <main class="wrap">
    <div class="card">
      <p class="live-kicker">Beach-volley · Martinique</p>
      <h2>Tournois en cours</h2>
      ${list.length ? `<div class="tlist">${list.map((t) => `<a href="/live/${esc(t.id)}"><span><b>${esc(t.name || "Sans nom")}</b> <span class="badge ${catClass(t.category)}">${esc(t.category)}</span><br><span class="muted">${esc(fmtDate(t.date))}${t.place ? " · " + esc(t.place) : ""}</span></span><span class="chev">›</span></a>`).join("")}</div>`
        : `<p class="muted">Aucun tournoi n'est publié en direct pour le moment.</p>`}
    </div>
  </main>`;
}

function renderJoueurs() {
  const db = annuaire.load();
  const q = ui.annuaireQ || "";
  const list = (cat) => Object.values(db.players).filter((p) => p.category === cat)
    .sort((a, b) => (a.nom || "ÿ").localeCompare(b.nom || "ÿ", "fr") || (a.prenom || "").localeCompare(b.prenom || "", "fr"));
  const rowP = (p) => `<li data-annuaire-item data-search="${esc(playerSearch(p))}" ${q && !textMatches(q, playerSearch(p)) ? "hidden" : ""}>${p.flag ? `<span class="flag" title="${esc(p.flag)}">!</span>` : ""}<span class="grow"><b>${esc(personName(p))}</b>${p.flag ? `<br><span class="warn small">${esc(p.flag)}</span>` : ""}</span>
    ${ui.armed === "delplayer:" + p.id ? `<button class="icon armed" data-act="player-del" data-id="${p.id}">Suppr.?</button>` : `<button class="icon" data-act="arm" data-v="delplayer:${p.id}" aria-label="Supprimer">✕</button>`}</li>`;
  const block = (cat, title) => `<div class="card"><h2>${title} (${list(cat).length})</h2>
    <ul class="list">${list(cat).map(rowP).join("") || `<li class="muted">Personne pour l'instant.</li>`}</ul>
    <form data-form="addplayer" data-cat="${cat}" class="row mt"><input name="prenom" placeholder="Prénom"><input name="nom" placeholder="Nom" required><button class="b sm">Ajouter</button></form>
  </div>`;
  return `
  <header class="top"><div class="wrap"><div class="top-row"><a class="back" href="#/" title="Accueil">‹</a><h1>Annuaire LMVB</h1></div></div></header>
  <main class="wrap">
    <p class="banner">Liste officielle du 22 novembre 2026 (joueuses et joueurs uniquement). Elle n'est chargée que si l'annuaire de cet appareil est vide : tes modifications ne sont jamais écrasées automatiquement. Les paires se composent dans chaque tournoi, elles ne sont pas enregistrées ici.</p>
    <div class="card"><label class="f" for="annuaire-q">Rechercher un nom ou un prénom</label>
      <input type="search" id="annuaire-q" placeholder="Ex. vero, hardy, garcy" value="${esc(q)}" autocomplete="off" spellcheck="false"></div>
    <div class="cols">${block("F", "Féminin")}${block("M", "Masculin")}</div>
  </main>`;
}


// ---------- Onglet Inscriptions / Composer les paires ----------
function inscriptionLabel(db, p) {
  if (p.name) return p.name;
  const a = p.nameA || personName(db.players[p.a]);
  const b = p.nameB || personName(db.players[p.b]);
  return `${a} / ${b}`;
}
function lastTournamentWithPairs(exceptId, category) {
  const list = store.index().filter((t) => t.id !== exceptId).sort((a, b) => (b.updated || 0) - (a.updated || 0));
  const tryDocs = [...list.filter((t) => t.category === category), ...list.filter((t) => t.category !== category)];
  for (const t of tryDocs) {
    const d = store.load(t.id);
    if (d && C.pairsOf(d).length) return d;
  }
  return null;
}
function addInscription(d, a, b, name) {
  if (!a || !b || a === b) return "Choisis deux personnes différentes";
  const used = new Set();
  C.pairsOf(d).forEach((p) => { used.add(p.a); used.add(p.b); });
  if (used.has(a) || used.has(b)) return "Cette personne est déjà dans une autre paire de ce tournoi";
  const db = annuaire.load();
  const id = C.uid("b"), teamId = C.uid("t");
  const nameA = personName(db.players[a]), nameB = personName(db.players[b]);
  const label = (name || "").trim() || `${nameA} / ${nameB}`;
  d.pairs = d.pairs || {};
  d.pairs[id] = { id, a, b, name: (name || "").trim(), nameA, nameB, teamId, order: nextOrder(d.pairs) };
  d.teams[teamId] = { name: label, order: nextOrder(d.teams), pairId: id, playerA: a, playerB: b };
  return null;
}
function updateInscription(d, id, a, b, name) {
  const p = (d.pairs || {})[id];
  if (!p) return "Paire introuvable";
  if (!a || !b || a === b) return "Choisis deux personnes différentes";
  const used = new Set();
  C.pairsOf(d).forEach((x) => { if (x.id !== id) { used.add(x.a); used.add(x.b); } });
  if (used.has(a) || used.has(b)) return "Cette personne est déjà dans une autre paire de ce tournoi";
  const db = annuaire.load();
  p.a = a; p.b = b;
  p.name = (name || "").trim();
  p.nameA = personName(db.players[a]);
  p.nameB = personName(db.players[b]);
  const label = p.name || `${p.nameA} / ${p.nameB}`;
  if (p.teamId && d.teams[p.teamId]) {
    d.teams[p.teamId].name = label;
    d.teams[p.teamId].playerA = a;
    d.teams[p.teamId].playerB = b;
  }
  return null;
}
function deleteInscription(d, id) {
  const p = (d.pairs || {})[id];
  if (!p) return;
  const tid = p.teamId;
  delete d.pairs[id];
  if (tid && d.teams[tid]) {
    for (const [mid, m] of Object.entries(d.matches)) if (m.a === tid || m.b === tid) delete d.matches[mid];
    d.bracket.seeds = (d.bracket.seeds || []).map((s) => (s === tid ? null : s));
    delete d.teams[tid];
  }
}
function tabInscriptions() {
  const db = annuaire.load();
  const pairs = C.pairsOf(doc);
  const n = pairs.length;
  const code = catCode(doc.meta.category);
  const players = Object.values(db.players).filter((p) => !code || p.category === code)
    .sort((a, b) => (a.nom || "ÿ").localeCompare(b.nom || "ÿ", "fr") || (a.prenom || "").localeCompare(b.prenom || "", "fr"));
  const used = new Set();
  pairs.forEach((p) => { used.add(p.a); used.add(p.b); });
  const editing = ui.editPair && doc.pairs[ui.editPair] ? doc.pairs[ui.editPair] : null;
  if (editing) { used.delete(editing.a); used.delete(editing.b); }
  const unpaired = players.filter((p) => !used.has(p.id) && !(editing && (p.id === editing.a || p.id === editing.b))).length;
  // recount unpaired among all category players not in a pair (including those reserved by the form)
  const trulyUnpaired = players.filter((p) => !C.pairsOf(doc).some((x) => x.a === p.id || x.b === p.id)).length;
  const opts = (except) => players.map((p) => ({
    value: p.id, label: personName(p), search: playerSearch(p),
    disabled: used.has(p.id) && p.id !== except,
  }));
  const prev = lastTournamentWithPairs(doc.id, doc.meta.category);
  const row = (p, i) => {
    const lab = inscriptionLabel(db, p);
    const editingThis = ui.editPair === p.id;
    return `<li class="${editingThis ? "pair-edit" : ""}"><span class="num-badge">${i + 1}</span>
      <span class="grow"><b>${esc(lab)}</b><br><span class="muted small">${esc(p.nameA || personName(db.players[p.a]))} · ${esc(p.nameB || personName(db.players[p.b]))}</span></span>
      ${readOnly ? "" : `${editingThis ? `<button class="icon" data-act="pair-cancel">Annuler</button>` : `<button class="icon" data-act="pair-edit" data-id="${p.id}" aria-label="Modifier">✎</button>`}
      ${ui.armed === "delinspair:" + p.id ? `<button class="icon armed" data-act="inspair-del" data-id="${p.id}">Suppr.?</button>` : `<button class="icon" data-act="arm" data-v="delinspair:${p.id}" aria-label="Supprimer">✕</button>`}`}</li>`;
  };
  const formTitle = editing ? "Modifier la paire" : "Composer une paire";
  return `
  <div class="cols">
  <div class="card"><h2>Inscriptions / Composer les paires</h2>
    <p class="insc-count"><b>${n}</b> paire${n > 1 ? "s" : ""} inscrite${n > 1 ? "s" : ""}</p>
    <p class="muted small">${players.length ? `${trulyUnpaired} joueur·euse${trulyUnpaired > 1 ? "s" : ""} encore sans paire dans cette catégorie.` : "Ajoute des personnes dans l'annuaire pour les inscrire."}
      ${n ? ` Ce nombre sert automatiquement de « Nombre d'équipes » pour le tableau (${C.autoSizeFor(n) } places, ajustable dans l'onglet Tableau).` : ""}</p>
    <ol class="list teams">${pairs.map(row).join("") || `<li class="muted">Aucune paire pour l'instant. Choisis deux personnes ci-dessous.</li>`}</ol>
    ${readOnly ? "" : `<form data-form="addinsc" class="mt">
      <h3>${formTitle}</h3>
      <div class="row combo-row">
        ${comboHTML({ name: "a", placeholder: "Joueur·euse 1", value: editing ? editing.a : "", options: opts(editing ? editing.a : "") })}
        ${comboHTML({ name: "b", placeholder: "Joueur·euse 2", value: editing ? editing.b : "", options: opts(editing ? editing.b : "") })}
      </div>
      <div class="row mt"><input class="grow" name="name" placeholder="Nom de l'équipe (optionnel)" value="${esc(editing ? (editing.name || "") : "")}">
        ${editing ? `<input type="hidden" name="id" value="${esc(editing.id)}"><button class="b">Enregistrer la modification</button>` : `<button class="b">Inscrire la paire</button>`}
      </div>
    </form>
    ${prev ? `<div class="row mt">${armBtn("reuse-pairs", "Reprendre les paires du dernier tournoi", n ? "Remplacer les paires actuelles ?" : "Reprendre ces paires ?")}</div>
      <p class="muted small">Part de ${esc(prev.meta.name || "Sans nom")} (${esc(prev.meta.category)}, ${C.pairsOf(prev).length} paires). Rien n'est copié tant que tu ne cliques pas.</p>` : `<p class="muted small">Tu pourras reprendre les paires d'un tournoi précédent une fois qu'un autre tournoi aura des inscriptions.</p>`}
    <p class="muted small mt">Les personnes déjà inscrites n'apparaissent plus comme choix libre. Une même personne ne peut pas être dans deux paires de ce tournoi.</p>`}
  </div>
  </div>`;
}

const TABS = [["inscriptions", "Inscriptions"], ["equipes", "Équipes"], ["poules", "Poules"], ["tableau", "Tableau"], ["classement", "Classement"], ["documents", "Documents"]];
function renderTournament() {
  const tabs = readOnly ? TABS.filter(([k]) => k !== "equipes" && k !== "inscriptions") : TABS;
  if (!tabs.find(([k]) => k === ui.tab)) ui.tab = tabs[0][0];
  const m = doc.meta;
  const back = ui.page === "live" ? `<a class="back" href="/live" title="Tournois en direct">‹</a>` : (readOnly ? `<img src="/lmvb-logo.svg" alt="" class="logo">` : `<a class="back" href="#/" title="Mes tournois">‹</a>`);
  return `
  <header class="top"><div class="wrap">
    <div class="top-row">
      ${back}
      <h1>${esc(m.name || "Tournoi")} <span class="badge ${catClass(m.category)}">${esc(m.category)}</span></h1>
      <span class="savebadge">${saveBadge()}</span>
    </div>
    <div class="sub">${esc(fmtDate(m.date))}${m.place ? " · " + esc(m.place) : ""} · ${m.sets == 3 ? "2 sets gagnants de 21" : "1 set de 21"}</div>
    <nav class="tabs" aria-label="Sections du tournoi">${tabs.map(([k, l]) => `<button data-act="tab" data-v="${k}" class="${ui.tab === k ? "on" : ""}">${l}</button>`).join("")}</nav>
  </div></header>
  <main class="wrap">
    ${ui.page === "live" ? `<div class="banner live-banner"><span class="pulse" aria-hidden="true"></span> Résultats en direct — la page se met à jour toute seule.</div>` : (readOnly ? `<div class="banner">Résultats publiés par l'organisation LMVB — lecture seule.</div>` : "")}
    ${!readOnly && !getCode() ? `<div class="banner">Pour que les participants voient les scores en direct, enregistre le code organisateur depuis l'accueil.</div>` : ""}
    ${ui.tab === "inscriptions" ? tabInscriptions() : ui.tab === "equipes" ? tabTeams() : ui.tab === "poules" ? tabPools() : ui.tab === "tableau" ? tabBracket() : ui.tab === "classement" ? tabRanking() : tabDocs()}
  </main>`;
}

// ---------- Onglet Équipes ----------
function armBtn(key, label, armedLabel, cls = "danger") {
  const on = ui.armed === key;
  return `<button class="b sm ${on ? "armed" : cls}" data-act="arm" data-v="${esc(key)}">${on ? armedLabel : label}</button>`;
}
function tabTeams() {
  const m = doc.meta, teams = C.teamsOf(doc), n = teams.length;
  const nPools = ui.nPools || Math.max(1, Math.round(n / 4));
  const mode = ui.mode || "snake";
  const sizes = C.snakePools(teams.map((t) => t.id), nPools, mode).map((p) => p.length);
  const bad = sizes.some((s) => s < 3 || s > 5);
  return `
  <div class="cols">
  <div class="card"><h2>Réglages du tournoi</h2>
    <label class="f">Nom du tournoi</label><input data-ch="meta" data-k="name" value="${esc(m.name)}">
    <div class="two"><div><label class="f">Catégorie</label><select data-ch="meta" data-k="category">${C.CATEGORIES.map((c) => `<option ${c === m.category ? "selected" : ""}>${c}</option>`).join("")}</select></div>
    <div><label class="f">Date</label><input type="date" data-ch="meta" data-k="date" value="${esc(m.date)}"></div></div>
    <label class="f">Lieu</label><input data-ch="meta" data-k="place" value="${esc(m.place)}">
    <label class="f">Format des matchs</label><select data-ch="meta" data-k="sets"><option value="1" ${m.sets != 3 ? "selected" : ""}>1 set de 21 points</option><option value="3" ${m.sets == 3 ? "selected" : ""}>2 sets gagnants de 21 (3e set en 15)</option></select>
    <div class="row mt">${armBtn("deltour", "Supprimer ce tournoi", "Confirmer la suppression")}</div>
  </div>
  <div class="card"><h2>Équipes (${n})</h2>
    <p class="muted small">Les équipes viennent de l'onglet <a href="#/t/${esc(doc.id)}/inscriptions">Inscriptions / Composer les paires</a>. L'ordre sert de classement de départ pour le serpentin (meilleure équipe en premier). Utilise ↑ ↓ pour l'ajuster. Tu peux encore ajouter une équipe à la main si besoin.</p>
    <ol class="list teams">${teams.map((t, i) => `<li><span class="num-badge">${i + 1}</span>
      <input class="grow" data-ch="team-name" data-id="${t.id}" value="${esc(t.name)}" aria-label="Nom de l'équipe">
      <button class="icon" data-act="team-up" data-id="${t.id}" ${i === 0 ? "disabled" : ""} aria-label="Monter">↑</button>
      <button class="icon" data-act="team-down" data-id="${t.id}" ${i === n - 1 ? "disabled" : ""} aria-label="Descendre">↓</button>
      ${ui.armed === "delteam:" + t.id ? `<button class="icon armed" data-act="team-del" data-id="${t.id}" aria-label="Confirmer">Suppr.?</button>` : `<button class="icon" data-act="arm" data-v="delteam:${t.id}" aria-label="Supprimer">✕</button>`}
    </li>`).join("")}</ol>
    <form data-form="addteam" class="row mt"><input class="grow" name="name" placeholder="Nom / Nom" required><button class="b">Ajouter à la main</button></form>
    <details class="mt"><summary>Coller une liste d'équipes</summary>
      <form data-form="bulk"><textarea name="list" placeholder="Une équipe par ligne, dans l'ordre du classement"></textarea><button class="b mt">Ajouter la liste</button></form>
    </details>
  </div>
  <div class="card"><h2>Générer les poules</h2>
    <p class="muted small">Répartition selon l'ordre de la liste. Poules de 3, 4 ou 5 équipes. Les matchs sont créés dans l'ordre des feuilles LMVB (arbitrage compris).</p>
    <label class="f">Mode de répartition</label><select data-ch="mode"><option value="snake" ${mode === "snake" ? "selected" : ""}>Serpentin (1-2-3-4 puis 4-3-2-1)</option><option value="wrap" ${mode === "wrap" ? "selected" : ""}>Retour à la ligne (1-2-3-4 puis 1-2-3-4)</option></select>
    <div class="row"><label class="f grow">Nombre de poules</label><input class="num" type="number" min="1" max="12" value="${nPools}" data-ch="npools"></div>
    <p>${n ? `Tailles : ${sizes.map((s, i) => `Poule ${i + 1} : <b>${s}</b>`).join(" · ")}` : "Ajoute d'abord des équipes."}</p>
    ${bad && n ? `<p class="warn">Attention : une poule n'aurait pas entre 3 et 5 équipes. Change le nombre de poules.</p>` : ""}
    <label class="f">Terrains (optionnel, séparés par des virgules, dans l'ordre des poules)</label><input data-ch="courts" value="${esc(ui.courts || "")}" placeholder="Terrains, séparés par une virgule">
    <div class="row mt">${C.poolsOf(doc).length ? armBtn("genpools", "Générer les poules", "Remplacer les poules actuelles ?", "") : `<button class="b" data-act="genpools" ${!n || bad ? "disabled" : ""}>Générer les poules</button>`}</div>
  </div>
  </div>`;
}

// ---------- Onglet Poules ----------
function setInputs(kind, id, sets, nSets, dis) {
  const rows = nSets == 3 ? 3 : 1;
  let h = "";
  for (let i = 0; i < rows; i++) {
    const s = (sets && sets[i]) || ["", ""];
    h += `<span class="set"><input class="num" inputmode="numeric" type="number" min="0" max="99" data-ch="${kind}-set" data-id="${id}" data-i="${i}" data-side="0" value="${esc(s[0])}" ${dis ? "disabled" : ""} aria-label="Set ${i + 1} équipe A"><span class="dash">-</span><input class="num" inputmode="numeric" type="number" min="0" max="99" data-ch="${kind}-set" data-id="${id}" data-i="${i}" data-side="1" value="${esc(s[1])}" ${dis ? "disabled" : ""} aria-label="Set ${i + 1} équipe B"></span>`;
  }
  return h;
}
function rankTable(rows, opts = {}) {
  return `<div class="tscroll"><table class="rank"><thead><tr><th>Rg</th><th>Équipe</th><th class="n">J</th><th class="n">V</th><th class="n">D</th><th class="n">Pts</th><th class="n">PM</th><th class="n">PE</th><th class="n">Diff</th><th class="n">Ratio</th></tr></thead><tbody>
  ${rows.map((r) => `<tr class="${opts.q && r.rank <= opts.q ? "q" : ""}"><td><span class="num-badge">${r.rank}</span></td><td>${esc(r.name)}</td><td class="n">${r.played}</td><td class="n">${r.wins}</td><td class="n">${r.losses}</td><td class="n"><b>${r.pts}</b></td><td class="n">${r.pf}</td><td class="n">${r.pa}</td><td class="n">${r.diff > 0 ? "+" : ""}${r.diff}</td><td class="n">${C.fmtRatio(r.ratio)}</td></tr>`).join("")}
  </tbody></table></div>`;
}
function fmtScoreSets(m) {
  if (m.forfeit) return "forfait";
  const s = (m.s || []).filter((x) => x && x[0] !== "" && x[0] != null && x[1] !== "" && x[1] != null);
  return s.length ? s.map((x) => `${x[0]}–${x[1]}`).join("  ") : "–";
}
function matchState(m) {
  if (C.scoreOf(m.s, m.forfeit, doc.meta.sets)) return "done";
  if (m.live) return "live";
  return "next";
}
function stateLabel(st) { return st === "live" ? "En cours" : st === "done" ? "Terminé" : "À venir"; }
function boardCard(item) {
  const { a, b, label, court, time, state, score, act } = item;
  return `<article class="mc ${state}">
    <div class="mc-top"><span class="st">${state === "live" ? `<span class="pulse"></span>` : ""}${stateLabel(state)}</span>
      <span class="muted small">${esc(label)}${court ? " · T. " + esc(court) : ""}${time ? " · " + esc(time) : ""}</span></div>
    <div class="mc-grid">
      <div class="mc-team ${item.wa ? "w" : ""}">${esc(a)}</div>
      <div class="mc-score">${esc(score)}</div>
      <div class="mc-team r ${item.wb ? "w" : ""}">${esc(b)}</div>
    </div>
    ${act || ""}
  </article>`;
}
function liveBoard() {
  const items = [];
  for (const p of C.poolsOf(doc)) {
    C.poolMatches(doc, p.id).forEach((m) => {
      const sc = C.scoreOf(m.s, m.forfeit, doc.meta.sets);
      items.push({
        state: matchState(m), a: C.teamName(doc, m.a), b: C.teamName(doc, m.b),
        wa: sc && sc.winner === "A", wb: sc && sc.winner === "B",
        score: fmtScoreSets(m), label: "Poule " + p.name, court: p.court, time: m.time, order: m.order ?? 0, key: "p-" + m.id,
      });
    });
  }
  const br = C.resolveBracket(doc);
  for (const mid of br.spec.ORDER) {
    const r = br.res[mid];
    if (r.status !== "ready" && r.status !== "done") continue;
    const info = (doc.bracket.info || {})[mid] || {};
    const state = r.status === "done" ? "done" : (info.live ? "live" : "next");
    items.push({
      state, a: C.teamName(doc, r.a), b: C.teamName(doc, r.b),
      wa: r.status === "done" && r.winner === r.a, wb: r.status === "done" && r.winner === r.b,
      score: r.status === "done" ? (r.forfeit ? "forfait" : C.fmtSets(r.s).replace(/-/g, "–").replace(/, /g, "  ") || "–") : "–",
      label: "M" + mid + (br.spec.STAGE[mid] ? " · " + br.spec.STAGE[mid] : ""), time: info.time, court: info.court,
      order: 1000 + mid, key: "b-" + mid,
    });
  }
  const live = items.filter((x) => x.state === "live");
  const next = items.filter((x) => x.state === "next").slice(0, 8);
  if (!live.length && !next.length) return "";
  return `<section class="live-board">
    ${live.length ? `<h2>En ce moment</h2><div class="mc-list">${live.map(boardCard).join("")}</div>` : ""}
    ${next.length ? `<h2>À suivre</h2><div class="mc-list">${next.map(boardCard).join("")}</div>` : ""}
  </section>`;
}
function tabPools() {
  const pools = C.poolsOf(doc);
  const unassigned = C.teamsOf(doc).filter((t) => !t.poolId || !doc.pools[t.poolId]);
  return `
  ${liveBoard()}
  ${!readOnly && unassigned.length ? `<div class="banner">${unassigned.length} équipe(s) sans poule : ${unassigned.map((t) => esc(t.name)).join(", ")}.</div>` : ""}
  ${!pools.length ? `<div class="card"><p>Aucune poule. ${readOnly ? "" : "Génère-les depuis l'onglet <b>Équipes</b>, ou ajoute une poule ci-dessous."}</p></div>` : ""}
  <div class="pools-grid">${pools.map((p) => poolCard(p, unassigned)).join("")}</div>
  ${readOnly ? "" : `<div class="card"><form data-form="addpool" class="row"><input class="grow" name="name" placeholder="Nom de la poule" required><input name="court" placeholder="Terrain" style="max-width:8rem"><button class="b">Ajouter une poule</button></form></div>`}`;
}
function poolCard(p, unassigned) {
  const teams = C.poolTeams(doc, p.id), matches = C.poolMatches(doc, p.id), rank = C.rankPool(doc, p.id);
  const L = (id) => C.LETTERS[teams.findIndex((t) => t.id === id)] || "?";
  const played = matches.filter((m) => C.scoreOf(m.s, m.forfeit, doc.meta.sets)).length;
  const sizeWarn = teams.length && (teams.length < 3 || teams.length > 5);
  return `<section class="card pool">
    <div class="pool-head"><h2>Poule ${esc(p.name)}${p.court ? ` · <span class="muted">Terrain ${esc(p.court)}</span>` : ""}</h2><span class="muted">${played}/${matches.length} matchs</span></div>
    ${readOnly ? "" : `<div class="row small-edit"><label>Nom <input data-ch="pool-name" data-id="${p.id}" value="${esc(p.name)}"></label><label>Terrain <input data-ch="pool-court" data-id="${p.id}" value="${esc(p.court || "")}"></label></div>`}
    <ul class="list">${teams.map((t, i) => `<li><span class="num-badge">${C.LETTERS[i]}</span><span class="grow">${esc(t.name)}</span>${readOnly ? "" : `
      <button class="icon" data-act="pt-up" data-id="${t.id}" ${i === 0 ? "disabled" : ""} aria-label="Monter">↑</button>
      <button class="icon" data-act="pt-remove" data-id="${t.id}" aria-label="Retirer de la poule">✕</button>`}</li>`).join("")}</ul>
    ${sizeWarn ? `<p class="warn">Une poule doit avoir entre 3 et 5 équipes (ici ${teams.length}).</p>` : ""}
    ${!readOnly && teams.length < 5 && unassigned.length ? `<div class="row">${comboHTML({ dataCh: "pt-add", attrs: `data-id="${p.id}"`, placeholder: "Ajouter une équipe à la poule…", options: unassigned.map((t) => ({ value: t.id, label: t.name, search: t.name })) })}</div>` : ""}
    <h3>Matchs</h3>
    ${matches.map((m, i) => {
      const sc = C.scoreOf(m.s, m.forfeit, doc.meta.sets);
      const wa = sc && sc.winner === "A", wb = sc && sc.winner === "B";
      const st = matchState(m);
      return `<div class="pm ${st}">
        <div class="pm-top"><span class="st">${st === "live" ? `<span class="pulse"></span>` : ""} ${stateLabel(st)}</span>
        <span class="muted">${i + 1}${m.time ? " · " + esc(m.time) : ""}${m.ref ? " · arb. " + L(m.ref) : ""}</span>
        ${readOnly ? "" : `${sc ? "" : `<button class="b sm ${m.live ? "armed" : "sec"}" data-act="pm-live" data-id="${m.id}">${m.live ? "Arrêter le direct" : "En cours"}</button>`}
          <input class="time" data-ch="pm-time" data-id="${m.id}" value="${esc(m.time || "")}" placeholder="Heure" aria-label="Heure">
          <select class="ff" data-ch="pm-ff" data-id="${m.id}" aria-label="Forfait"><option value="">Pas de forfait</option><option value="A" ${m.forfeit === "A" ? "selected" : ""}>Forfait ${L(m.a)}</option><option value="B" ${m.forfeit === "B" ? "selected" : ""}>Forfait ${L(m.b)}</option></select>
          <button class="icon" data-act="pm-del" data-id="${m.id}" aria-label="Supprimer le match">✕</button>`}</div>
        <div class="pm-body"><span class="tn ${wa ? "w" : ""}"><b>${L(m.a)}</b> ${esc(C.shortName(doc, m.a))}</span>
          <span class="sets">${readOnly ? `<b class="score-read">${sc ? (m.forfeit ? "forfait" : esc(C.fmtSets(m.s).replace(/-/g, "–"))) : "–"}</b>` : setInputs("pm", m.id, m.s, doc.meta.sets, !!m.forfeit)}</span>
          <span class="tn r ${wb ? "w" : ""}">${esc(C.shortName(doc, m.b))} <b>${L(m.b)}</b></span></div>
      </div>`;
    }).join("")}
    ${readOnly ? "" : `<div class="row mt">${comboHTML({ id: "nm-a-" + p.id, value: teams[0] ? teams[0].id : "", placeholder: "Équipe A", options: teams.map((t, i) => ({ value: t.id, label: C.LETTERS[i] + " " + C.shortName(doc, t.id), search: t.name + " " + C.shortName(doc, t.id) })) })}<span>contre</span>${comboHTML({ id: "nm-b-" + p.id, value: teams[1] ? teams[1].id : "", placeholder: "Équipe B", options: teams.map((t, i) => ({ value: t.id, label: C.LETTERS[i] + " " + C.shortName(doc, t.id), search: t.name + " " + C.shortName(doc, t.id) })) })}<button class="b sm sec" data-act="pm-add" data-id="${p.id}">+ Match</button></div>
      <div class="row mt">${armBtn("regen:" + p.id, "Recréer tous les matchs", "Effacer les scores et recréer ?", "sec")} ${armBtn("delpool:" + p.id, "Supprimer la poule", "Confirmer la suppression")}</div>`}
    <h3>Classement</h3>${rankTable(rank, { q: 2 })}
  </section>`;
}

// ---------- Onglet Tableau (8, 16 ou 32 ; taille 16 = modèle de Louis M1–M30) ----------
const W = 40.0, RH = 3.6, HH = 3.3, BH = HH + 2 * RH;
const LAYOUT16 = (() => {
  const pos = {}, X = [10, 56, 102, 148], XSF = 196, XF = 243;
  for (let i = 0; i < 8; i++) pos[i + 1] = [X[0], 29 + i * 11];
  [[13, 1, 2], [14, 3, 4], [15, 5, 6], [16, 7, 8]].forEach(([m, a, b]) => (pos[m] = [X[1], (pos[a][1] + pos[b][1]) / 2]));
  pos[21] = [X[2], (pos[13][1] + pos[14][1]) / 2]; pos[22] = [X[2], (pos[15][1] + pos[16][1]) / 2];
  [12, 11, 10, 9].forEach((m, i) => (pos[m] = [X[0], 129.5 + i * 16.8]));
  [17, 18, 19, 20].forEach((m, i) => (pos[m] = [X[1], 129.5 + i * 16.8]));
  pos[23] = [X[2], (pos[17][1] + pos[18][1]) / 2]; pos[24] = [X[2], (pos[19][1] + pos[20][1]) / 2];
  pos[25] = [X[3], pos[23][1]]; pos[26] = [X[3], pos[24][1]];
  pos[27] = [XSF, 90]; pos[28] = [XSF, 126]; pos[30] = [XF + 3, 98]; pos[29] = [XF + 3, 140];
  return { pos, X, XSF, XF, pageW: 297, pageH: 210, yWlabel: 21, yWcol: 25.4, yLlabel: 119.6, yLcol: 125.2, yFlabel: 83, note: [198, 21, 91, 59], format: [196, 158, 44, 28], podium: [245, 166], podiumLabel: [244, 182.5] };
})();
function wRoundsOf(spec) {
  const out = [];
  for (let r = 1; spec.W && spec.W[r]; r++) out.push(spec.W[r]);
  return out;
}
function layoutFor(spec) {
  if (spec.size === 16) return LAYOUT16;
  const colW = 46, pitchW = spec.size === 32 ? 8.6 : 14, pitchL = spec.size === 32 ? 13.2 : 22;
  const y0 = 29, pos = {}, X = [];
  const wr = wRoundsOf(spec);
  const nCols = Math.max(wr.length, spec.lGroups.length) + 2;
  for (let i = 0; i < nCols; i++) X[i] = 10 + i * colW;
  wr[0].forEach((m, i) => (pos[m] = [X[0], y0 + i * pitchW]));
  for (let r = 1; r < wr.length; r++) {
    wr[r].forEach((m, i) => {
      const a = wr[r - 1][2 * i], b = wr[r - 1][2 * i + 1];
      pos[m] = [X[r], (pos[a][1] + pos[b][1]) / 2];
    });
  }
  const lastW = wr[wr.length - 1];
  const yL0 = Math.max(...lastW.map((m) => pos[m][1])) + BH + 20;
  spec.lGroups.forEach((grp, gi) => {
    const prev = spec.lGroups[gi - 1];
    if (gi === 0) grp.forEach((m, i) => (pos[m] = [X[gi], yL0 + i * pitchL]));
    else if (prev && grp.length === prev.length) grp.forEach((m, i) => (pos[m] = [X[gi], pos[prev[i]][1]]));
    else grp.forEach((m, i) => {
      const a = prev[2 * i], b = prev[2 * i + 1];
      pos[m] = [X[gi], (pos[a][1] + pos[b][1]) / 2];
    });
  });
  const XSF = X[Math.max(wr.length, spec.lGroups.length)];
  const XF = XSF + colW;
  const midY = (pos[lastW[0]][1] + pos[spec.lGroups[spec.lGroups.length - 1][0]][1]) / 2;
  const [d1, d2] = spec.demi;
  pos[d1] = [XSF, midY - 18];
  pos[d2] = [XSF, midY + 18];
  pos[spec.finale] = [XF + 3, midY - 10];
  pos[spec.third] = [XF + 3, midY + 32];
  const maxY = Math.max(...Object.values(pos).map((p) => p[1])) + BH + 24;
  const pageW = Math.max(297, XF + 60);
  const pageH = Math.max(210, maxY + 16);
  return { pos, X, XSF, XF, pageW, pageH, yWlabel: 21, yWcol: 25.4, yLlabel: yL0 - 10, yLcol: yL0 - 5.5, yFlabel: midY - 25, note: [XSF, 8, 90, 36], format: [XSF, pageH - 48, 44, 28], podium: [XF + 2, pageH - 44], podiumLabel: [XF + 1, pageH - 27.5] };
}
const boxW = (m, spec) => (spec.demi.includes(m) || m === spec.finale || m === spec.third ? 45 : W);
function seedOf(tid) { const i = (doc.bracket.seeds || []).indexOf(tid); return i >= 0 ? i + 1 : null; }
function teamLabel(tid) { const s = seedOf(tid); return `${s ? `<b>TS${s}</b> ` : ""}${esc(C.shortName(doc, tid))}`; }
function srcLabel(br, slot) {
  const [k, v] = slot;
  if (k === "S") { const t = (doc.bracket.seeds || [])[v - 1]; return t && doc.teams[t] ? ["team", teamLabel(t), t] : ["bye", "exempt"]; }
  const r = br.res[v];
  if (r.winner) { const t = k === "W" ? r.winner : r.loser; if (t === C.BYE) return ["bye", "exempt"]; return ["team", teamLabel(t), t]; }
  if (k === "L" && (r.status === "bye" || r.status === "void")) return ["bye", "exempt"];
  return ["ph", (k === "W" ? "Vainq. " : "Perd. ") + "M" + v];
}
function dests(m, spec) {
  const [w, l] = C.dest(m, spec.G);
  if (m === spec.finale) return "V = 1<sup>er</sup> · P = 2<sup>e</sup>";
  if (m === spec.third) return "V = 3<sup>e</sup>";
  return `V→M${w} · ${spec.LB.has(m) ? "P éliminé" : "P→M" + l}`;
}
function bracketBox(br, m, interactive, spec, lay) {
  const [x, y] = lay.pos[m], w = boxW(m, spec), r = br.res[m], info = (doc.bracket.info || {})[m] || {};
  const st = `left:calc(${x}*var(--u));top:calc(${y}*var(--u));width:calc(${w}*var(--u));height:calc(${BH}*var(--u))`;
  const isBye = r.status === "bye" || r.status === "void" || r.status === "waiting-bye";
  if (isBye) {
    const a = srcLabel(br, spec.G[m][0]), b = srcLabel(br, spec.G[m][1]);
    const adv = a[0] !== "bye" ? a : b;
    const [wd] = C.dest(m, spec.G);
    const r1 = wRoundsOf(spec)[0] || [];
    return `<div class="bx bye" style="${st}"><div class="bh"><span class="mn">M${m}</span><span class="dd">pas de match</span></div>
      <div class="byet">${r.status === "void" ? "—" : adv[1]}<br><span class="ex">${r1.includes(m) ? "exempt → directement au" : "qualifié(e) d'office →"} M${wd}</span></div></div>`;
  }
  const sides = spec.G[m].map((slot, k) => {
    const [t, lab, tid] = srcLabel(br, slot);
    const won = r.status === "done" && r.winner === tid, lost = r.status === "done" && r.loser === tid;
    const sets = r.status === "done" ? (r.s || []) : [];
    const cells = [0, 1, 2].map((i) => { const s = sets[i]; return `<div class="sc">${s && s[0] !== "" && s[0] != null ? esc(s[k]) : r.forfeit && i === 0 ? (r.forfeit === (k ? "B" : "A") ? "F" : "") : ""}</div>`; }).join("");
    return `<div class="tr ${won ? "w" : ""} ${lost ? "l" : ""}"><div class="tn ${t === "ph" ? "ph" : ""}">${lab}</div>${cells}</div>`;
  }).join("");
  const when = [info.time, info.court].filter(Boolean).map(esc).join(" · ");
  const click = interactive && (r.status === "ready" || r.status === "done");
  const liveOn = !!(info.live && r.status !== "done");
  return `<div class="bx ${r.status} ${liveOn ? "live" : ""} ${click ? "click" : ""}" style="${st}" ${click ? `data-act="bm" data-v="${m}" role="button" tabindex="0" aria-label="Saisir le résultat du match ${m}"` : ""}>
    <div class="bh"><span class="mn">${spec.titles[m] || "M" + m}</span>${when ? `<span class="tt">${when}</span>` : ""}<span class="dd">${dests(m, spec)}</span></div>${sides}</div>`;
}
function bracketSVG(br, spec, lay) {
  const { pos } = lay, color = "var(--c)";
  const yrow = (m, k) => pos[m][1] + HH + RH * (k + 0.5);
  const lines = [];
  for (const [mS, [a, b]] of Object.entries(spec.G)) {
    const m = +mS;
    [a, b].forEach((s, k) => {
      if (s[0] !== "W") return;
      const src = s[1], x1 = pos[src][0] + boxW(src, spec), y1 = pos[src][1] + BH / 2, x2 = pos[m][0], y2 = yrow(m, k);
      const xm = x2 - x1 > 12 ? (m !== spec.demi[1] ? x2 - 3 : x2 - 5.5) : (x1 + x2) / 2;
      const dashed = br.res[src].status === "bye" || br.res[src].status === "void" || br.res[src].status === "waiting-bye";
      lines.push(`<polyline points="${x1.toFixed(2)},${y1.toFixed(2)} ${xm.toFixed(2)},${y1.toFixed(2)} ${xm.toFixed(2)},${y2.toFixed(2)} ${x2.toFixed(2)},${y2.toFixed(2)}" fill="none" stroke="${color}" stroke-width="0.35"${dashed ? ' stroke-dasharray="1,0.8"' : ""}/>`);
    });
  }
  return `<svg class="ln" viewBox="0 0 ${lay.pageW} ${lay.pageH}" preserveAspectRatio="none">${lines.join("")}</svg>`;
}
function bracketSheet(interactive) {
  const spec = C.specOf(doc), lay = layoutFor(spec), br = C.resolveBracket(doc);
  const { X, XSF, XF, pageW, pageH } = lay;
  const size = spec.size;
  const seeds = (doc.bracket.seeds || []).map((t, i) => (t && doc.teams[t] ? `TS${i + 1} ${esc(C.shortName(doc, t))}` : null)).filter(Boolean);
  const n = seeds.length;
  const wr1 = wRoundsOf(spec)[0] || [];
  const byesR1 = wr1.filter((m) => br.res[m].status !== "ready" && br.res[m].status !== "done").length;
  const real = spec.ORDER.filter((m) => ["ready", "done", "pending"].includes(br.res[m].status)).length;
  const absent = []; for (let s = 1; s <= size; s++) if (!(doc.bracket.seeds || [])[s - 1]) absent.push(s);
  const nm = (m, k) => { const r = br.res[m]; const t = k === "w" ? r.winner : r.loser; return r.status === "done" && t ? esc(C.shortName(doc, t)) : ""; };
  const col = (x, y, t) => `<div class="col" style="left:calc(${x}*var(--u));top:calc(${y}*var(--u))">${t}</div>`;
  const sec = (x, y, t) => `<div class="sec" style="left:calc(${x}*var(--u));top:calc(${y}*var(--u))">${t}</div>`;
  const cat = doc.meta.category, cc = catClass(cat);
  const wLabs = wr1.map((_, i) => null) && wRoundsOf(spec).map((grp, i) => {
    const st = (C.specOf(doc).STAGE[grp[0]] || "").replace(/^TG · /, "");
    return st || `${i + 1}e tour`;
  });
  const lLabs = spec.lGroups.map((grp) => (spec.STAGE[grp[0]] || "").replace(/^TP · /, "TP "));
  const [nx, ny, nw, nh] = lay.note, [fx, fy, fw, fh] = lay.format, [px, py] = lay.podium, [lx, ly] = lay.podiumLabel;
  return `<div class="de16 ${cc}" data-keep-scroll="de16" style="--pw:${pageW};--ph:${pageH}">
    <div class="hdr" style="left:calc(8*var(--u));right:calc(8*var(--u));top:calc(6*var(--u));height:calc(13*var(--u))"><div class="dbadge">LMVB</div><div class="htxt"><div class="h1">Tableau ${size} double élimination — ${esc(doc.meta.name)} (${n} équipes${byesR1 ? `, ${byesR1} exemptée${byesR1 > 1 ? "s" : ""}` : ""})</div>
      <div class="h2"><b>${esc(fmtDate(doc.meta.date))}</b>${doc.meta.place ? " · " + esc(doc.meta.place) : ""}</div></div>
      <div class="hright"><div class="sexe">Tournoi ${esc(cat.toLowerCase())}</div><div class="phase">${real} matchs</div></div></div>
    ${sec(10, lay.yWlabel, "TABLEAU GAGNANT · 0 défaite")}
    ${wLabs.map((t, i) => col(X[i] + 1, lay.yWcol, t)).join("")}
    ${sec(10, lay.yLlabel, "TABLEAU PERDANT · 1 défaite (2e défaite = éliminé)")}
    ${lLabs.map((t, i) => col(X[i] + 1, lay.yLcol, t)).join("")}
    ${sec(XSF, lay.yFlabel, "PHASES FINALES · élimination directe")}
    ${bracketSVG(br, spec, lay)}
    ${spec.ORDER.map((m) => bracketBox(br, m, interactive, spec, lay)).join("")}
    <div class="note" style="left:calc(${nx}*var(--u));top:calc(${ny}*var(--u));width:calc(${nw}*var(--u));height:calc(${nh}*var(--u))"><h4>Lecture du tableau</h4>
      <b>${n} équipes</b> sur un tableau de ${size}${absent.length ? ` : TS${absent[0]}${absent.length > 1 ? ` à TS${absent[absent.length - 1]}` : ""} absentes, donc <b>${byesR1} exemptée${byesR1 > 1 ? "s" : ""} au 1er tour</b>` : ""}.
      <b>${real} matchs réels</b>. À 4 équipes, <b>demi-finales croisées</b> puis finale et match pour la 3e place.<br>
      <b>Têtes de série :</b> ${seeds.join(" · ") || "à remplir"}.</div>
    <div class="note" style="left:calc(${fx}*var(--u));top:calc(${fy}*var(--u));width:calc(${fw}*var(--u));height:calc(${fh}*var(--u))"><h4>Format</h4>${doc.meta.sets == 3 ? "2 sets gagnants de 21 pts, 3e set en 15 pts." : "1 set de 21 points."} Arbitrage : l'équipe qui vient de perdre sur le terrain, ou une équipe éliminée.</div>
    <div class="pod" style="left:calc(${px}*var(--u));top:calc(${py}*var(--u))"><div style="height:calc(10*var(--u))">2<span>${nm(spec.finale, "l")}</span></div><div style="height:calc(14*var(--u))">1<span>${nm(spec.finale, "w")}</span></div><div style="height:calc(7*var(--u))">3<span>${nm(spec.third, "w")}</span></div></div>
    <div class="col" style="left:calc(${lx}*var(--u));top:calc(${ly}*var(--u));text-transform:none">Podium</div>
    <div class="foot" style="left:calc(8*var(--u));right:calc(8*var(--u));bottom:calc(4*var(--u))"><span>LMVB · Tableau ${size} double élimination${size === 16 ? " (formule FFvolley)" : ""} · ${esc(cat)}</span><span>${esc(doc.meta.name)}</span></div>
  </div>`;
}
function tabBracket() {
  const teams = C.teamsOf(doc), seeds = doc.bracket.seeds || [];
  const used = new Set(seeds.filter(Boolean));
  const nAuto = C.pairsOf(doc).length || teams.length;
  const nTeams = C.nTeamsOf(doc);
  const size = C.sizeOf(doc);
  const autoSize = C.autoSizeFor(nTeams || 16);
  const manualN = doc.bracket.nTeams != null && doc.bracket.nTeams > 0;
  const manualS = doc.bracket.size === 8 || doc.bracket.size === 16 || doc.bracket.size === 32;
  const seedEditor = readOnly ? "" : `<div class="card"><h2>Taille du tableau</h2>
    <p class="muted small">${nAuto ? `${nAuto} paire${nAuto > 1 ? "s" : ""} inscrite${nAuto > 1 ? "s" : ""}` : "Aucune paire inscrite pour l'instant"}. Le nombre d'équipes suit automatiquement les inscriptions, et la taille du tableau s'ajuste (8, 16 ou 32). Tu peux forcer l'un ou l'autre ci-dessous.</p>
    <div class="two"><div><label class="f">Nombre d'équipes</label>
      <input class="num" type="number" min="2" max="32" data-ch="nteams" value="${esc(nTeams || "")}" placeholder="${nAuto || ""}">
      <p class="muted small">${manualN ? `Valeur forcée (le compteur d'inscriptions est à ${nAuto}).` : "Défini automatiquement d'après les inscriptions."}</p>
    </div><div><label class="f">Taille du tableau</label>
      <select data-ch="bsize">
        <option value="auto" ${manualS ? "" : "selected"}>Automatique (${autoSize})</option>
        <option value="8" ${doc.bracket.size === 8 ? "selected" : ""}>8 équipes</option>
        <option value="16" ${doc.bracket.size === 16 ? "selected" : ""}>16 équipes (modèle Louis, M1–M30)</option>
        <option value="32" ${doc.bracket.size === 32 ? "selected" : ""}>32 équipes</option>
      </select>
    </div></div>
    ${manualN || manualS ? `<div class="row mt"><button class="b sm sec" data-act="bracket-auto">Revenir à l'automatique</button></div>` : ""}
    <details ${seeds.filter(Boolean).length ? "" : "open"} class="mt"><summary>Têtes de série (TS1 à TS${size})</summary>
    <p class="muted small">Remplis depuis les poules (tous les 1ers, puis tous les 2es…), depuis l'ordre des inscriptions, ou à la main. Les places vides deviennent des exempts.</p>
    <div class="row">${armBtnIf(seeds.some(Boolean) && Object.keys(doc.bracket.results || {}).length, "seedpools", "Remplir depuis les poules", "Les résultats du tableau seront à ressaisir. Confirmer ?")}
      ${armBtnIf(seeds.some(Boolean) && Object.keys(doc.bracket.results || {}).length, "seedorder", "Remplir depuis l'ordre des équipes", "Confirmer ?")}
      ${armBtnIf(seeds.some(Boolean) && Object.keys(doc.bracket.results || {}).length, "seedinsc", "Remplir depuis les inscriptions", "Confirmer ?")}</div>
    ${teams.length > size ? `<p class="warn">${teams.length} équipes : le tableau a ${size} places, seules les ${size} premières têtes de série y entrent.</p>` : ""}
    <div class="seedgrid">${Array.from({ length: size }, (_, i) => `<label><b>TS${i + 1}</b></label>${comboHTML({ dataCh: "seed", attrs: `data-i="${i}"`, value: seeds[i] || "", blank: "— exempt —", placeholder: "Rechercher une équipe…", options: teams.map((t) => ({ value: t.id, label: t.name, search: t.name, disabled: used.has(t.id) && seeds[i] !== t.id })) })}`).join("")}</div>
  </details></div>`;
  return `${seedEditor}
  <div class="card"><div class="row"><h2 class="grow">Tableau double élimination · ${size} places</h2>
    <button class="icon" data-act="zoom" data-v="-1" aria-label="Réduire">−</button><button class="icon" data-act="zoom" data-v="1" aria-label="Agrandir">+</button></div>
    ${readOnly ? "" : `<p class="muted small">Touche un match encadré en bleu pour saisir le score : le vainqueur avance et le perdant descend dans la bonne case du tableau perdant.</p>`}
    <div class="bracket-scroll" data-keep-scroll="bscroll" style="--u:${(4.6 * ui.zoom).toFixed(2)}px">${bracketSheet(!readOnly)}</div>
  </div>`;
}
function armBtnIf(cond, key, label, armedLabel) {
  return cond ? armBtn(key, label, armedLabel, "sec") : `<button class="b sm sec" data-act="${key}">${label}</button>`;
}
function openMatchSheet(m) {
  const br = C.resolveBracket(doc), r = br.res[m], spec = br.spec;
  if (!(r.status === "ready" || r.status === "done")) return;
  const res = (doc.bracket.results || {})[m];
  const sets = res && res.a === r.a && res.b === r.b ? res.s : null;
  const ff = res && res.a === r.a && res.b === r.b ? res.forfeit : "";
  const info = (doc.bracket.info || {})[m] || {};
  const [w, l] = C.dest(m, spec.G);
  const rows = doc.meta.sets == 3 ? 3 : 1;
  let setRows = "";
  for (let i = 0; i < rows; i++) {
    const s = (sets && sets[i]) || ["", ""];
    setRows += `<div class="setrow"><span class="l">Set ${i + 1}${i === 2 ? " (15 pts)" : ""}</span><input class="num" type="number" inputmode="numeric" id="bs-${i}-0" value="${esc(s[0])}" aria-label="Set ${i + 1} ${esc(C.shortName(doc, r.a))}"><span>-</span><input class="num" type="number" inputmode="numeric" id="bs-${i}-1" value="${esc(s[1])}" aria-label="Set ${i + 1} ${esc(C.shortName(doc, r.b))}"></div>`;
  }
  $sheet.innerHTML = `<div class="sheet-in"><div class="row"><h2 class="grow">M${m} · ${esc(spec.STAGE[m])}</h2><button class="icon" data-act="sheet-close" aria-label="Fermer">✕</button></div>
    <p class="muted small">Vainqueur → ${w ? "M" + w : m === spec.finale ? "1re place" : "3e place"} · Perdant → ${m === spec.finale ? "2e place" : m === spec.third ? "4e place" : spec.LB.has(m) ? "éliminé" : "M" + l}</p>
    <div class="vs"><b>A</b> ${esc(C.teamName(doc, r.a))}<br><b>B</b> ${esc(C.teamName(doc, r.b))}</div>
    <div class="setrow head"><span class="l"></span><span class="hh">A</span><span></span><span class="hh">B</span></div>
    ${setRows}
    <label class="f">Forfait</label><select id="bs-ff"><option value="">Pas de forfait</option><option value="A" ${ff === "A" ? "selected" : ""}>Forfait de A (${esc(C.shortName(doc, r.a))})</option><option value="B" ${ff === "B" ? "selected" : ""}>Forfait de B (${esc(C.shortName(doc, r.b))})</option></select>
    <div class="two"><div><label class="f">Heure</label><input id="bs-time" value="${esc(info.time || "")}" placeholder="Heure"></div><div><label class="f">Terrain</label><input id="bs-court" value="${esc(info.court || "")}" placeholder="Terrain"></div></div>
    <p class="err" id="bs-err"></p>
    ${r.status !== "done" ? `<div class="row mt"><button class="b sm ${info.live ? "armed" : "sec"}" data-act="bm-live" data-v="${m}">${info.live ? "Retirer « en cours »" : "Marquer en cours"}</button></div>` : ""}
    <div class="row mt"><button class="b grow" data-act="bm-save" data-v="${m}">Valider</button>${res ? `<button class="b danger" data-act="bm-clear" data-v="${m}">Effacer</button>` : ""}</div></div>`;
  $sheet.classList.remove("hidden"); $sheet.setAttribute("aria-hidden", "false");
  setTimeout(() => document.getElementById("bs-0-0")?.focus(), 50);
}
function closeSheet() { $sheet.classList.add("hidden"); $sheet.setAttribute("aria-hidden", "true"); $sheet.innerHTML = ""; }

// ---------- Onglet Classement ----------
function pathText(br, tid) {
  return C.bracketPath(doc, br, tid).map((p) => p.bye ? `M${p.m} exempt` : p.next ? `M${p.m} à jouer c. ${esc(C.shortName(doc, p.vs))}` : `M${p.m} ${p.won ? "gagné" : "perdu"} c. ${esc(C.shortName(doc, p.vs))}${p.forfeit ? " (forfait)" : p.s ? " " + esc(C.fmtSets(p.me === "A" ? p.s : p.s.map((s) => [s[1], s[0]]))) : ""}`).join(" → ");
}
function finalTable(fr, opts = {}) {
  return `<div class="tscroll"><table class="rank big"><thead><tr><th>Place</th><th>Équipe</th><th class="n">J</th><th class="n" title="Matchs gagnés">V</th><th class="n" title="Matchs perdus">D</th><th class="n" title="Points marqués">PM</th><th class="n" title="Points encaissés">PE</th><th class="n">Diff</th><th class="n">Ratio</th><th class="n" title="Sets gagnés-perdus">Sets</th><th class="n" title="Points marqués par match">Moy.</th></tr></thead><tbody>
  ${fr.rows.map((r, i) => `<tr class="${r.place && r.place <= 3 ? "pod" + r.place : ""}"><td><span class="num-badge">${r.place ?? (fr.complete ? "–" : i + 1)}</span></td><td>${esc(r.name)}</td><td class="n">${r.played}</td><td class="n">${r.wins}</td><td class="n">${r.losses}</td><td class="n">${r.pf}</td><td class="n">${r.pa}</td><td class="n">${r.diff > 0 ? "+" : ""}${r.diff}</td><td class="n">${C.fmtRatio(r.ratio)}</td><td class="n">${r.sw}-${r.sl}</td><td class="n">${r.avg.toFixed(1).replace(".", ",")}</td></tr>`).join("")}
  </tbody></table></div>`;
}
function statsBlock(fr) {
  const rows = fr.rows.filter((r) => r.played);
  if (!rows.length) return `<p class="muted">Pas encore de match joué.</p>`;
  const best = (f, inv) => rows.slice().sort((a, b) => (inv ? f(a) - f(b) : f(b) - f(a)))[0];
  const bigWin = rows.filter((r) => r.bestWin).sort((a, b) => b.bestWin.diff - a.bestWin.diff)[0];
  const totalMatches = rows.reduce((s, r) => s + r.played, 0) / 2, totalPts = rows.reduce((s, r) => s + r.pf, 0);
  const att = best((r) => r.pf / r.played), def = best((r) => r.pa / r.played, true), unb = rows.filter((r) => r.losses === 0 && r.played);
  return `<ul class="stats">
    <li><b>${totalMatches}</b> matchs joués · <b>${totalPts}</b> points marqués · moyenne <b>${totalMatches ? (totalPts / totalMatches).toFixed(1).replace(".", ",") : 0}</b> points par match</li>
    ${bigWin ? `<li>Plus large victoire : <b>${esc(bigWin.name)}</b> (+${bigWin.bestWin.diff}, ${esc(bigWin.bestWin.label)})</li>` : ""}
    <li>Meilleure attaque : <b>${esc(att.name)}</b> (${(att.pf / att.played).toFixed(1).replace(".", ",")} pts marqués par match)</li>
    <li>Meilleure défense : <b>${esc(def.name)}</b> (${(def.pa / def.played).toFixed(1).replace(".", ",")} pts encaissés par match)</li>
    ${unb.length ? `<li>Invaincu(e)s : ${unb.map((r) => `<b>${esc(r.name)}</b>`).join(", ")}</li>` : ""}
  </ul>`;
}
function tabRanking() {
  const fr = C.finalRanking(doc), pools = C.poolsOf(doc);
  const inBracket = fr.rows.filter((r) => (doc.bracket.seeds || []).includes(r.id));
  return `<div class="cols2">
  <div class="card wide"><h2>${fr.complete ? "Classement final" : "Classement provisoire"}</h2>
    <p class="muted small">${fr.complete ? "Places 1 à 4 d'après les finales, puis selon le tour d'élimination du tableau perdant. " : "Le classement devient définitif quand la finale est jouée. "}Toutes les rencontres comptent (poules et tableau). Ratio = points marqués ÷ points encaissés (∞ si aucun point encaissé).</p>
    ${finalTable(fr)}</div>
  <div class="card"><h2>Statistiques</h2>${statsBlock(fr)}</div>
  ${inBracket.length ? `<div class="card"><h2>Parcours dans le tableau</h2><ul class="list paths">${inBracket.map((r) => `<li><div><b>${esc(r.name)}</b><br><span class="muted small">${pathText(fr.br, r.id) || "pas encore joué"}</span></div></li>`).join("")}</ul></div>` : ""}
  ${pools.length ? `<div class="card wide"><h2>Classements des poules</h2><div class="pools-grid">${pools.map((p) => `<div><h3>Poule ${esc(p.name)}</h3>${rankTable(C.rankPool(doc, p.id), { q: 2 })}</div>`).join("")}</div></div>` : ""}
  </div>`;
}

// ---------- Onglet Documents ----------
function tabDocs() {
  return `<div class="cols">
  <div class="card"><h2>Imprimer ou enregistrer en PDF</h2>
    <p class="muted small">Ouvre l'aperçu, puis choisis « Enregistrer au format PDF » dans la fenêtre d'impression pour obtenir un fichier à envoyer aux participants.</p>
    <div class="docbtns">
      <button class="b" data-act="print" data-v="pools">Feuilles de résultats par poule</button>
      <button class="b" data-act="print" data-v="ranking">Classement final et statistiques</button>
      <button class="b" data-act="print" data-v="bracket">Tableau double élimination</button>
      <button class="b sec" data-act="print" data-v="all">Tout (poules + tableau + classement)</button>
    </div></div>
  ${readOnly ? "" : `<div class="card"><h2>Lien public en direct</h2>
    <p class="muted small">Les participants ouvrent ce lien sur leur téléphone : poules, classement et tableau se mettent à jour tout seuls, toutes les quelques secondes. Ils ne peuvent rien modifier. ${getCode() ? "Le tournoi est publié dès que tu saisis un score (ou dès l'enregistrement)." : "Enregistre d'abord le code organisateur sur l'accueil pour activer la publication."}</p>
    <div class="live-url-box"><input readonly value="${esc(liveUrl(doc.id))}" id="livelink-in" class="mt"></div>
    <div class="row mt"><button class="b" data-act="copylive">Copier le lien</button><a class="b sec" href="${esc(liveUrl(doc.id))}" target="_blank" rel="noopener">Ouvrir</a>
      ${armBtn("unpublish", "Retirer du direct", "Retirer ce tournoi du direct ?")}</div>
    </div>
  <div class="card"><h2>Copie figée (lien dans l'adresse)</h2>
    <p class="muted small">Ancien mode : une photo des résultats au moment où tu crées le lien. Après de nouveaux scores, il faut en recréer un. Pratique si tu es hors ligne.</p>
    <button class="b sec" data-act="publish">Créer un lien figé</button>
    <div id="publink"></div></div>
  <div class="card"><h2>Sauvegarde</h2>
    <p class="muted small">Tout est enregistré automatiquement dans ce navigateur, et en ligne si le code organisateur est présent. Pour une copie de secours, exporte le fichier puis importe-le depuis l'accueil.</p>
    <button class="b sec" data-act="export">Exporter le fichier du tournoi</button></div>`}
  </div>`;
}

// ---------- Vues imprimables ----------
function poolSheet(p, idx) {
  const teams = C.poolTeams(doc, p.id), matches = C.poolMatches(doc, p.id), rank = C.rankPool(doc, p.id);
  const L = (id) => C.LETTERS[teams.findIndex((t) => t.id === id)] || "?";
  const cat = doc.meta.category;
  return `<section class="page portrait ${catClass(cat)}">
    <div class="ps-head"><img src="/lmvb-logo.svg" alt=""><div><div class="ps-title">POULE ${esc(p.name)}</div><div class="ps-sub">Feuille de score — résultats</div></div></div>
    <div class="ps-bar"><span class="pill">TOURNOI ${esc(cat.toUpperCase())}</span> ${esc(doc.meta.name)} · Poule ${esc(p.name)}${p.court ? " · Terrain " + esc(p.court) : ""} · ${esc(fmtDate(doc.meta.date))}${doc.meta.place ? " — " + esc(doc.meta.place) : ""}</div>
    <h3>Noms des équipes</h3>
    <table class="ps"><thead><tr><th style="width:16mm">Équipe</th><th>Nom de l'équipe</th></tr></thead><tbody>${teams.map((t, i) => `<tr><td class="lt">${C.LETTERS[i]}</td><td><b>${esc(t.name)}</b></td></tr>`).join("")}</tbody></table>
    <h3>Matchs</h3>
    <table class="ps"><thead><tr><th>Tour / Heure</th><th>Terrain</th><th>Équipe</th><th>Score</th><th>Score</th><th>Équipe</th><th>Arbitrage</th></tr></thead><tbody>
    ${matches.map((m, i) => { const sc = C.scoreOf(m.s, m.forfeit, doc.meta.sets); const sa = (m.s || []).filter((s) => s && s[0] !== "" && s[0] != null);
      const cell = (k) => sc ? (m.forfeit ? (m.forfeit === (k ? "B" : "A") ? "forfait" : "") : sa.map((s) => s[k]).join(" / ")) : "";
      return `<tr><td class="c"><b>${i + 1}</b><br><span class="small">${esc(m.time || "")}</span></td><td class="c"><b>${esc(p.court || "")}</b></td>
      <td class="c team ${sc && sc.winner === "A" ? "w" : ""}"><b>${L(m.a)}</b><br><span class="small">${esc(C.shortName(doc, m.a))}</span></td><td class="c score">${cell(0)}</td><td class="c score">${cell(1)}</td>
      <td class="c team ${sc && sc.winner === "B" ? "w" : ""}"><b>${L(m.b)}</b><br><span class="small">${esc(C.shortName(doc, m.b))}</span></td><td class="c">${m.ref ? `<b>${L(m.ref)}</b><br><span class="small">${esc(C.shortName(doc, m.ref))}</span>` : ""}</td></tr>`; }).join("")}
    </tbody></table>
    <h3>Classement final de la poule</h3>
    <table class="ps"><thead><tr><th>Équipe</th><th>V</th><th>D</th><th>Pts</th><th>PM</th><th>PE</th><th>Diff</th><th>Ratio</th><th>Rang</th></tr></thead><tbody>
    ${rank.map((r) => `<tr><td class="lt2">${L(r.id)} — ${esc(C.shortName(doc, r.id))}</td><td class="c">${r.wins}</td><td class="c">${r.losses}</td><td class="c">${r.pts}</td><td class="c">${r.pf}</td><td class="c">${r.pa}</td><td class="c">${r.diff > 0 ? "+" : ""}${r.diff}</td><td class="c">${C.fmtRatio(r.ratio)}</td><td class="c"><b>${r.played ? r.rank : ""}</b></td></tr>`).join("")}
    </tbody></table>
    <p class="small note2">${doc.meta.sets == 3 ? "Match en 2 sets gagnants de 21 points (3e set en 15)" : "Match en 1 set de 21 points"}. Victoire = 2 pts, défaite = 1 pt, forfait = 0. Diff = points marqués − points encaissés. Classement : victoires, puis ratio de points (marqués ÷ encaissés ; ∞ si aucun point encaissé), puis confrontation directe (RPE FFvolley, art. 43.5).</p>
    <div class="pfoot"><span>LMVB · ${esc(doc.meta.name)} · ${esc(cat)} · Poule ${esc(p.name)}</span><span>Page ${idx}</span></div>
  </section>`;
}
function rankingSheet() {
  const fr = C.finalRanking(doc), cat = doc.meta.category;
  const pod = fr.rows.filter((r) => r.place && r.place <= 3);
  return `<section class="page portrait ${catClass(cat)}">
    <div class="ps-head"><img src="/lmvb-logo.svg" alt=""><div><div class="ps-title">${fr.complete ? "CLASSEMENT FINAL" : "CLASSEMENT PROVISOIRE"}</div><div class="ps-sub">${esc(doc.meta.name)}</div></div></div>
    <div class="ps-bar"><span class="pill">TOURNOI ${esc(cat.toUpperCase())}</span> ${esc(fmtDate(doc.meta.date))}${doc.meta.place ? " — " + esc(doc.meta.place) : ""}</div>
    ${pod.length ? `<div class="podline">${pod.map((r) => `<span><b>${r.place === 1 ? "1er" : r.place + "e"}</b> ${esc(r.name)}</span>`).join("")}</div>` : ""}
    ${finalTable(fr)}
    <p class="small note2">J = matchs joués · V = gagnés · D = perdus · PM = points marqués · PE = points encaissés · Diff = PM − PE · Ratio = PM ÷ PE (∞ si aucun point encaissé) · Sets = gagnés-perdus · Moy. = points marqués par match. Poules et tableau compris.</p>
    <h3>Statistiques</h3>${statsBlock(fr)}
    <h3>Parcours dans le tableau</h3>
    <table class="ps small"><tbody>${fr.rows.filter((r) => (doc.bracket.seeds || []).includes(r.id)).map((r) => `<tr><td style="width:45mm"><b>${esc(r.name)}</b></td><td>${pathText(fr.br, r.id) || "—"}</td></tr>`).join("")}</tbody></table>
    <div class="pfoot"><span>LMVB · ${esc(doc.meta.name)} · ${esc(cat)}</span><span>Édité le ${new Date().toLocaleDateString("fr-FR")}</span></div>
  </section>`;
}
function renderPrint() {
  const what = ui.print, pools = C.poolsOf(doc);
  let pages = "";
  if (what === "pools" || what === "all") pages += pools.map((p, i) => poolSheet(p, i + 1)).join("") || `<section class="page portrait"><p>Aucune poule.</p></section>`;
  if (what === "bracket" || what === "all") {
    const lay = layoutFor(C.specOf(doc));
    const u = Math.min(297 / lay.pageW, 210 / lay.pageH);
    pages += `<section class="page landscape" style="--u:${u}mm">${bracketSheet(false)}</section>`;
  }
  if (what === "ranking" || what === "all") pages += rankingSheet();
  return `<div class="printbar no-print wrap"><button class="b sec" data-act="print-close">‹ Retour</button><button class="b" data-act="print-now">Imprimer / PDF</button><span class="muted small">Dans la fenêtre d'impression, choisis « Enregistrer au format PDF ».</span></div><div class="pages">${pages}</div>`;
}

// ---------------- Actions ----------------
function nextOrder(map) { return Math.max(-1, ...Object.values(map).map((x) => x.order ?? 0)) + 1; }
function addTeams(names) {
  commit((d) => { let o = nextOrder(d.teams); names.map((s) => s.trim()).filter(Boolean).forEach((name) => { d.teams[C.uid("t")] = { name: name.slice(0, 80), order: o++ }; }); });
}
function regenPoolMatches(d, pid) {
  for (const [id, m] of Object.entries(d.matches)) if (m.poolId === pid) delete d.matches[id];
  const teams = C.poolTeams(d, pid);
  C.poolSchedule(teams.length).forEach(([a, b, r], i) => { d.matches[C.uid("m")] = { poolId: pid, a: teams[a].id, b: teams[b].id, ref: r != null ? teams[r].id : null, s: [], order: i }; });
}
function swapOrder(list, id, dir, key) {
  const i = list.findIndex((t) => t.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  const a = list[i], b = list[j];
  commit((d) => { list.forEach((t, k) => (d.teams[t.id][key] = k)); d.teams[a.id][key] = j; d.teams[b.id][key] = i; });
}
const actions = {
  tab: (v) => { ui.tab = v; ui.armed = null; const url = ui.page === "live" && doc ? `/live/${doc.id}#/${v}` : (readOnly && location.hash.startsWith("#/r/") ? location.hash.replace(/^(#\/r\/[^/]+).*/, `$1/${v}`) : `#/t/${doc.id}/${v}`); history.replaceState(null, "", url); render(); window.scrollTo(0, 0); },

  arm: (v) => {
    if (ui.armed === v) { ui.armed = null; return doArmed(v); }
    ui.armed = v; render(); clearTimeout(ui.armTimer); ui.armTimer = setTimeout(() => { if (ui.armed === v) { ui.armed = null; render(); } }, 4000);
  },
  "team-up": (_, el) => swapOrder(C.teamsOf(doc), el.dataset.id, -1, "order"),
  "team-down": (_, el) => swapOrder(C.teamsOf(doc), el.dataset.id, 1, "order"),
  "team-del": (_, el) => { ui.armed = null; doArmed("delteam:" + el.dataset.id); },
  "player-del": (_, el) => { ui.armed = null; doArmed("delplayer:" + el.dataset.id); },
  "inspair-del": (_, el) => { ui.armed = null; doArmed("delinspair:" + el.dataset.id); },
  "pair-edit": (_, el) => { ui.editPair = el.dataset.id; render(); },
  "pair-cancel": () => { ui.editPair = null; render(); },
  "bracket-auto": () => commit((d) => { d.bracket.nTeams = null; d.bracket.size = null; }),
  "reuse-pairs": () => doArmed("reuse-pairs"),
  seedinsc: () => doArmed("seedinsc"),
  genpools: () => doArmed("genpools"),
  "pt-up": (_, el) => { const t = doc.teams[el.dataset.id]; swapOrder(C.poolTeams(doc, t.poolId), el.dataset.id, -1, "poolOrder"); },
  "pt-remove": (_, el) => commit((d) => { const t = d.teams[el.dataset.id]; const pid = t.poolId; delete t.poolId; for (const [id, m] of Object.entries(d.matches)) if (m.poolId === pid && (m.a === t.id || m.b === t.id)) delete d.matches[id]; }),
  "pm-del": (_, el) => commit((d) => delete d.matches[el.dataset.id]),
  "pm-add": (_, el) => { const pid = el.dataset.id, a = document.getElementById("nm-a-" + pid).value, b = document.getElementById("nm-b-" + pid).value; if (!a || !b || a === b) return toast("Choisis deux équipes différentes"); commit((d) => { d.matches[C.uid("m")] = { poolId: pid, a, b, s: [], order: nextOrder(Object.fromEntries(Object.entries(d.matches).filter(([, m]) => m.poolId === pid))) }; }); },
  "pm-live": (_, el) => commit((d) => { const m = d.matches[el.dataset.id]; if (m) m.live = !m.live; }),
  "bm-live": (v) => commit((d) => { d.bracket.info = d.bracket.info || {}; const info = d.bracket.info[+v] || {}; info.live = !info.live; d.bracket.info[+v] = info; }),
  "code-forget": () => { setCode(""); ui.cloud = null; ui.codeOk = false; toast("Code oublié sur cet appareil"); render(); },
  copylive: async () => { const v = document.getElementById("livelink-in")?.value || (doc ? liveUrl(doc.id) : ""); try { await navigator.clipboard.writeText(v); toast("Lien copié"); } catch { document.getElementById("livelink-in")?.select(); toast("Sélectionné : copie-le"); } },
  zoom: (v) => { ui.zoom = Math.min(2.2, Math.max(0.5, ui.zoom * (v > 0 ? 1.2 : 1 / 1.2))); render(); },
  seedpools: () => doArmed("seedpools"),
  seedorder: () => doArmed("seedorder"),
  bm: (v) => openMatchSheet(+v),
  "sheet-close": () => closeSheet(),
  "bm-save": (v) => {
    const m = +v, br = C.resolveBracket(doc), r = br.res[m];
    const rows = doc.meta.sets == 3 ? 3 : 1, s = [];
    for (let i = 0; i < rows; i++) { const a = document.getElementById(`bs-${i}-0`).value, b = document.getElementById(`bs-${i}-1`).value; if (a !== "" || b !== "") s.push([a === "" ? "" : +a, b === "" ? "" : +b]); }
    const forfeit = document.getElementById("bs-ff").value || null;
    const time = document.getElementById("bs-time").value.trim(), court = document.getElementById("bs-court").value.trim();
    if (!forfeit && !C.scoreOf(s, null, doc.meta.sets)) { document.getElementById("bs-err").textContent = "Score incomplet : saisis au moins un set avec un vainqueur (ou un forfait)."; return; }
    commit((d) => { d.bracket.results = d.bracket.results || {}; d.bracket.info = d.bracket.info || {}; d.bracket.results[m] = { a: r.a, b: r.b, s, forfeit }; d.bracket.info[m] = { time, court, live: false }; });
    closeSheet(); toast(`M${m} enregistré`);
  },
  "bm-clear": (v) => { commit((d) => delete d.bracket.results[+v]); closeSheet(); },
  print: (v) => { ui.print = v; render(); window.scrollTo(0, 0); setTimeout(() => window.print(), 400); },
  "print-now": () => window.print(),
  "print-close": () => { ui.print = null; render(); },
  publish: async () => {
    const url = `${location.origin}/#/r/${await encodeDoc(doc)}/classement`;
    const box = document.getElementById("publink");
    box.innerHTML = `<input readonly value="${esc(url)}" class="mt" id="publink-in"><div class="row mt"><button class="b sm" data-act="copylink">Copier le lien</button>${navigator.share ? `<button class="b sm sec" data-act="sharelink">Partager…</button>` : ""}<a class="b sm sec" href="${esc(url)}" target="_blank" rel="noopener">Ouvrir</a></div><p class="muted small">Lien de ${url.length} caractères, résultats à la date du ${new Date().toLocaleString("fr-FR")}.</p>`;
  },
  copylink: async () => { const v = document.getElementById("publink-in").value; try { await navigator.clipboard.writeText(v); toast("Lien copié"); } catch { document.getElementById("publink-in").select(); toast("Sélectionné : copie-le"); } },
  sharelink: () => navigator.share({ title: doc.meta.name, text: `Résultats — ${doc.meta.name}`, url: document.getElementById("publink-in").value }).catch(() => {}),
  export: () => {
    const blob = new Blob([JSON.stringify(doc, null, 1)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `${(doc.meta.name || "tournoi").replace(/[^\p{L}\p{N}]+/gu, "-")}-${doc.meta.category}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
};
function doArmed(key) {
  const [k, id] = key.split(":");
  if (k === "wipeall") {
    store.clearAll();
    doc = null; ui.page = "home"; ui.armed = null;
    if (location.hash && location.hash !== "#/") location.hash = "#/";
    else { annuaire.load(); render(); }
    toast("Tournois effacés. L'annuaire officiel a été rechargé.");
    return;
  }
  if (k === "deltour") { store.remove(doc.id); location.hash = "#/"; return; }
  if (k === "unpublish") {
    if (!getCode()) return toast("Enregistre le code organisateur pour retirer le tournoi du direct");
    api("/" + encodeURIComponent(doc.id), { method: "DELETE" }).then(({ ok, status }) => {
      if (status === 401) { ui.cloud = "auth"; toast("Code refusé"); }
      else if (ok) toast("Tournoi retiré du direct");
      else toast("Impossible de retirer le tournoi");
      render();
    }).catch(() => toast("Hors ligne"));
    return;
  }
  if (k === "delplayer") {
    const db = annuaire.load();
    delete db.players[id];
    db.userTouched = true; annuaire.save(db); return render();
  }
  if (k === "delinspair") return commit((d) => { deleteInscription(d, id); ui.editPair = null; });
  if (k === "reuse-pairs") {
    const src = lastTournamentWithPairs(doc.id, doc.meta.category);
    if (!src) return toast("Aucun tournoi précédent avec des paires");
    return commit((d) => {
      Object.keys(d.pairs || {}).forEach((pid) => deleteInscription(d, pid));
      const db = annuaire.load();
      let n = 0;
      C.pairsOf(src).forEach((p) => {
        if (p.a && p.b && db.players[p.a] && db.players[p.b]) {
          const err = addInscription(d, p.a, p.b, p.name);
          if (!err) n++;
        }
      });
      toast(n ? `${n} paire${n > 1 ? "s" : ""} reprise${n > 1 ? "s" : ""}` : "Aucune paire n'a pu être reprise");
    });
  }
  if (k === "delteam") return commit((d) => {
    const t = d.teams[id];
    if (t && t.pairId) deleteInscription(d, t.pairId);
    else {
      delete d.teams[id];
      for (const [mid, m] of Object.entries(d.matches)) if (m.a === id || m.b === id) delete d.matches[mid];
      d.bracket.seeds = (d.bracket.seeds || []).map((s) => (s === id ? null : s));
    }
  });
  if (k === "delpool") return commit((d) => { delete d.pools[id]; for (const t of Object.values(d.teams)) if (t.poolId === id) delete t.poolId; for (const [mid, m] of Object.entries(d.matches)) if (m.poolId === id) delete d.matches[mid]; });
  if (k === "regen") return commit((d) => regenPoolMatches(d, id));
  if (k === "genpools") {
    const teams = C.teamsOf(doc), n = Math.max(1, ui.nPools || Math.round(teams.length / 4));
    const groups = C.snakePools(teams.map((t) => t.id), n, ui.mode || "snake");
    const courts = (ui.courts || "").split(",").map((s) => s.trim());
    return commit((d) => {
      d.pools = {}; d.matches = {};
      groups.forEach((ids, i) => { const pid = C.uid("p"); d.pools[pid] = { name: String(i + 1), court: courts[i] || "", order: i }; ids.forEach((tid, k) => { d.teams[tid].poolId = pid; d.teams[tid].poolOrder = k; }); regenPoolMatches(d, pid); });
      ui.tab = "poules"; history.replaceState(null, "", `#/t/${d.id}/poules`);
    });
  }
  if (k === "seedpools") return commit((d) => { const o = C.crossPoolOrder(d), size = C.sizeOf(d); d.bracket.seeds = Array.from({ length: size }, (_, i) => o[i] || null); d.bracket.results = {}; });
  if (k === "seedorder") return commit((d) => { const o = C.teamsOf(d).map((t) => t.id), size = C.sizeOf(d); d.bracket.seeds = Array.from({ length: size }, (_, i) => o[i] || null); d.bracket.results = {}; });
  if (k === "seedinsc") return commit((d) => { const o = C.pairsOf(d).map((p) => p.teamId).filter((id) => d.teams[id]); const size = C.sizeOf(d); d.bracket.seeds = Array.from({ length: size }, (_, i) => o[i] || null); d.bracket.results = {}; });
  render();
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el.dataset.v, el); }
});
document.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".bx.click")) { e.preventDefault(); openMatchSheet(+e.target.dataset.v); }
  if (e.key === "Escape") closeSheet();
});
document.addEventListener("submit", (e) => {
  const f = e.target.closest("form[data-form]"); if (!f) return;
  e.preventDefault();
  const data = Object.fromEntries(new FormData(f));
  if (f.dataset.form === "orgcode") {
    const code = (data.code || "").trim();
    if (!code) return toast("Entre le code organisateur");
    api("", { method: "POST", code }).then(({ ok, status }) => {
      if (ok) { setCode(code); ui.cloud = "ok"; ui.codeOk = true; toast("Code enregistré sur cet appareil"); render(); if (doc) schedulePush(); }
      else { ui.cloud = status === 401 ? "auth" : "err"; toast(status === 401 ? "Code refusé" : "Vérification impossible"); render(); }
    }).catch(() => { toast("Hors ligne : le code sera vérifié dès que le réseau revient"); setCode(code); ui.cloud = "offline"; render(); });
    return;
  }
  if (f.dataset.form === "create") {
    if (!data.category || !data.sets || !data.name.trim()) return toast("Indique le nom, la catégorie et le format");
    const d = C.emptyDoc(C.uid("x"));
    Object.assign(d.meta, { name: data.name.trim(), category: data.category, date: data.date, place: (data.place || "").trim(), sets: +data.sets });
    store.save(d); location.hash = `#/t/${d.id}/inscriptions`;
    if (getCode()) { doc = d; schedulePush(); }
  } else if (f.dataset.form === "addteam") { addTeams([data.name]); setTimeout(() => document.querySelector('form[data-form="addteam"] input')?.focus(), 0); }
  else if (f.dataset.form === "bulk") addTeams(String(data.list).split(/\r?\n/));
  else if (f.dataset.form === "addpool") commit((d) => { const pid = C.uid("p"); d.pools[pid] = { name: data.name.trim(), court: (data.court || "").trim(), order: nextOrder(d.pools) }; });
  else if (f.dataset.form === "addplayer") {
    const nom = (data.nom || "").trim(), prenom = (data.prenom || "").trim();
    if (!nom && !prenom) return;
    const db = annuaire.load();
    const id = C.uid("p");
    db.players[id] = { id, nom, prenom, category: f.dataset.cat, flag: "" };
    db.userTouched = true; annuaire.save(db); render();
  } else if (f.dataset.form === "addinsc") {
    let err = null;
    commit((d) => {
      err = data.id ? updateInscription(d, data.id, data.a, data.b, data.name) : addInscription(d, data.a, data.b, data.name);
    }, { silent: true });
    if (err) return toast(err);
    ui.editPair = null;
    render();
  }
});
function readSets(kind, id) {
  const ins = [...document.querySelectorAll(`[data-ch="${kind}-set"][data-id="${id}"]`)];
  const sets = [];
  ins.forEach((i) => { const k = +i.dataset.i; sets[k] = sets[k] || ["", ""]; sets[k][+i.dataset.side] = i.value === "" ? "" : +i.value; });
  while (sets.length && sets[sets.length - 1][0] === "" && sets[sets.length - 1][1] === "") sets.pop();
  return sets;
}
document.addEventListener("change", (e) => {
  const el = e.target, ch = el.dataset?.ch; if (!ch) return;
  const id = el.dataset.id;
  if (ch === "import") {
    const file = el.files[0]; if (!file) return;
    file.text().then((t) => { const d = JSON.parse(t); if (!d || !d.meta || !d.teams) throw new Error(); if (!d.id) d.id = C.uid("x"); if (store.load(d.id)) d.id = C.uid("x"); store.save(d); location.hash = `#/t/${d.id}/inscriptions`; }).catch(() => toast("Fichier non reconnu"));
    return;
  }
  if (ch === "meta") return commit((d) => { d.meta[el.dataset.k] = el.dataset.k === "sets" ? +el.value : el.value; });
  if (ch === "team-name") return commit((d) => {
    if (!el.value.trim()) return;
    const name = el.value.trim().slice(0, 80);
    d.teams[id].name = name;
    const pid = d.teams[id].pairId;
    if (pid && d.pairs[pid]) d.pairs[pid].name = name;
  });
  if (ch === "nteams") {
    const v = el.value === "" ? null : Math.max(2, Math.min(32, +el.value || 0));
    return commit((d) => { d.bracket.nTeams = v; const size = C.sizeOf(d); const cur = d.bracket.seeds || []; d.bracket.seeds = Array.from({ length: size }, (_, i) => cur[i] || null); });
  }
  if (ch === "bsize") {
    const v = el.value === "8" || el.value === "16" || el.value === "32" ? +el.value : null;
    return commit((d) => { d.bracket.size = v; const size = C.sizeOf(d); const cur = d.bracket.seeds || []; d.bracket.seeds = Array.from({ length: size }, (_, i) => cur[i] || null); });
  }
  if (ch === "npools") { ui.nPools = Math.max(1, Math.min(12, +el.value || 1)); return render(); }
  if (ch === "courts") { ui.courts = el.value; return; }
  if (ch === "mode") { ui.mode = el.value; return render(); }
  if (ch === "pool-name") return commit((d) => { if (el.value.trim()) d.pools[id].name = el.value.trim(); });
  if (ch === "pool-court") return commit((d) => { d.pools[id].court = el.value.trim(); });
  if (ch === "pt-add") return el.value && commit((d) => { const t = d.teams[el.value]; t.poolId = id; t.poolOrder = C.poolTeams(d, id).length; });
  if (ch === "pm-set") return commit((d) => { d.matches[id].s = readSets("pm", id); if (C.scoreOf(d.matches[id].s, d.matches[id].forfeit, d.meta.sets)) d.matches[id].live = false; }, { silent: !C.scoreOf(readSets("pm", id), null, doc.meta.sets) });
  if (ch === "pm-time") return commit((d) => { d.matches[id].time = el.value.trim(); }, { silent: true });
  if (ch === "pm-ff") return commit((d) => { d.matches[id].forfeit = el.value || null; });
  if (ch === "seed") return commit((d) => { const size = C.sizeOf(d); d.bracket.seeds = Array.from({ length: size }, (_, i) => (d.bracket.seeds || [])[i] || null); d.bracket.seeds[+el.dataset.i] = el.value || null; });
});

document.addEventListener("focusin", (e) => {
  const q = e.target.closest?.(".combo-q");
  if (q) comboOpen(q.closest(".combo"), false);
});
document.addEventListener("input", (e) => {
  if (e.target.id === "annuaire-q") { filterAnnuaire(e.target.value); return; }
  const q = e.target.closest?.(".combo-q");
  if (!q) return;
  const combo = q.closest(".combo");
  if (!combo.classList.contains("open")) comboOpen(combo, true);
  else comboFilter(combo, q.value);
});
document.addEventListener("keydown", (e) => {
  const q = e.target.closest?.(".combo-q");
  if (!q) return;
  const combo = q.closest(".combo");
  if (e.key === "ArrowDown") { e.preventDefault(); if (!combo.classList.contains("open")) comboOpen(combo, true); else comboMove(combo, 1); }
  else if (e.key === "ArrowUp") { e.preventDefault(); if (!combo.classList.contains("open")) comboOpen(combo, true); else comboMove(combo, -1); }
  else if (e.key === "Enter") {
    const on = combo.querySelector("[role=option].on:not([hidden])");
    if (combo.classList.contains("open") && on) { e.preventDefault(); comboPick(combo, on); }
  } else if (e.key === "Escape") { e.preventDefault(); comboClose(combo, true); }
  else if (e.key === "Tab") comboClose(combo, true);
});
document.addEventListener("pointerdown", (e) => {
  const li = e.target.closest?.(".combo-list [role=option]");
  if (li) { e.preventDefault(); comboPick(li.closest(".combo"), li); return; }
  const combo = e.target.closest?.(".combo");
  document.querySelectorAll(".combo.open").forEach((c) => { if (c !== combo) comboClose(c, true); });
});

route();
