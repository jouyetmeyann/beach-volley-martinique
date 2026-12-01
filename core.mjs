// Logique du tournoi LMVB — sans dépendance, utilisée par l'appli et les tests.
export const CATEGORIES = ["Féminin", "Masculin", "Mixte"];
export const BYE = "BYE";
export const uid = (p = "") => p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);

export function emptyDoc(id) {
  return {
    id, version: 6,
    meta: { name: "", category: "Féminin", date: "", place: "", sets: 1, created: Date.now(), updated: Date.now() },
    teams: {}, pools: {}, matches: {}, pairs: {},
    bracket: { seeds: [], results: {}, info: {}, nTeams: null, size: null },
  };
}

// ---------- Accès ----------
const vals = (m) => Object.entries(m || {}).map(([id, v]) => ({ ...v, id }));
export const teamsOf = (d) => vals(d.teams).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
export const pairsOf = (d) => vals(d.pairs).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
export function nTeamsOf(d) {
  const manual = d.bracket && d.bracket.nTeams;
  if (manual && manual > 0) return manual;
  const np = pairsOf(d).length;
  if (np) return np;
  return teamsOf(d).length;
}
export function autoSizeFor(n) { return n <= 8 ? 8 : n <= 16 ? 16 : 32; }
export function sizeOf(d) {
  const s = d.bracket && d.bracket.size;
  if (s === 8 || s === 16 || s === 32) return s;
  return autoSizeFor(nTeamsOf(d) || 16);
}
export const specOf = (d) => bracketSpec(sizeOf(d));
export const poolsOf = (d) => vals(d.pools).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
export const poolTeams = (d, pid) => vals(d.teams).filter((t) => t.poolId === pid).sort((a, b) => (a.poolOrder ?? 0) - (b.poolOrder ?? 0));
export const poolMatches = (d, pid) => vals(d.matches).filter((m) => m.poolId === pid).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
export const teamName = (d, id) => (id === BYE ? "exempt" : d.teams[id] ? d.teams[id].name : "—");
export const shortName = (d, id) => { const t = d.teams[id]; if (!t) return id === BYE ? "exempt" : "—"; return t.short || t.name.split("/")[0].trim() || t.name; };
export const LETTERS = "ABCDEFGHIJ";

// ---------- Scores ----------
// sets : [[a,b], ...] ; forfeit : "A" | "B" (équipe forfait)
export function scoreOf(sets, forfeit, nSets = 1) {
  if (forfeit === "A" || forfeit === "B") {
    const need = nSets === 1 ? 1 : 2;
    const w = forfeit === "A" ? "B" : "A";
    const pts = 21 * need;
    return { setsA: w === "A" ? need : 0, setsB: w === "B" ? need : 0, ptsA: w === "A" ? pts : 0, ptsB: w === "B" ? pts : 0, winner: w, forfeit };
  }
  if (!Array.isArray(sets)) return null;
  let sa = 0, sb = 0, pa = 0, pb = 0, n = 0;
  for (const s of sets) {
    if (!Array.isArray(s) || s[0] === "" || s[1] === "" || s[0] == null || s[1] == null) continue;
    const a = Number(s[0]), b = Number(s[1]);
    if (!Number.isFinite(a) || !Number.isFinite(b) || a === b) continue;
    n++; pa += a; pb += b; a > b ? sa++ : sb++;
  }
  if (!n || sa === sb) return null;
  return { setsA: sa, setsB: sb, ptsA: pa, ptsB: pb, winner: sa > sb ? "A" : "B", forfeit: null };
}
export const fmtSets = (sets) => (sets || []).filter((s) => s && s[0] !== "" && s[1] !== "" && s[0] != null && s[1] != null).map((s) => `${s[0]}-${s[1]}`).join(", ");

// Ratio : points marqués / points encaissés. 0 encaissé => ratio « infini » (très élevé), jamais 0.
export function ratioOf(pf, pa) { if (pa === 0) return pf > 0 ? Infinity : 0; return pf / pa; }
export const fmtRatio = (r) => (r === Infinity ? "∞" : r.toFixed(3).replace(".", ","));
const cmp = (a, b) => (a === b ? 0 : a > b ? 1 : -1);

function blankStat(t) { return { id: t.id, name: t.name, played: 0, wins: 0, losses: 0, forfeits: 0, pf: 0, pa: 0, sw: 0, sl: 0, bestWin: null }; }
function addGame(st, A, B, sc, label) {
  const sa = st[A], sb = st[B];
  for (const [s, me, op, mySets, opSets, w] of [[sa, sc.ptsA, sc.ptsB, sc.setsA, sc.setsB, sc.winner === "A"], [sb, sc.ptsB, sc.ptsA, sc.setsB, sc.setsA, sc.winner === "B"]]) {
    if (!s) continue;
    s.played++; s.pf += me; s.pa += op; s.sw += mySets; s.sl += opSets;
    if (w) { s.wins++; const diff = me - op; if (!sc.forfeit && (!s.bestWin || diff > s.bestWin.diff)) s.bestWin = { diff, label }; }
    else { s.losses++; if (sc.forfeit) s.forfeits++; }
  }
}
const finish = (s) => ({ ...s, diff: s.pf - s.pa, ratio: ratioOf(s.pf, s.pa), pts: 2 * s.wins + (s.losses - s.forfeits), avg: s.played ? s.pf / s.played : 0 });

// Classement de poule : victoires, puis ratio, puis confrontation directe (puis points marqués).
export function rankPool(d, pid) {
  const teams = poolTeams(d, pid), st = {}, games = [];
  teams.forEach((t) => (st[t.id] = blankStat(t)));
  for (const m of poolMatches(d, pid)) {
    if (!st[m.a] || !st[m.b]) continue;
    const sc = scoreOf(m.s, m.forfeit, d.meta.sets);
    if (!sc) continue;
    addGame(st, m.a, m.b, sc, `${fmtSets(m.s) || "forfait"} c. ${shortName(d, sc.winner === "A" ? m.b : m.a)}`);
    games.push({ a: m.a, b: m.b, w: sc.winner === "A" ? m.a : m.b });
  }
  const list = Object.values(st).map(finish).sort((x, y) => y.wins - x.wins || cmp(y.ratio, x.ratio));
  const out = [];
  for (let i = 0; i < list.length;) {
    let j = i + 1;
    while (j < list.length && list[j].wins === list[i].wins && list[j].ratio === list[i].ratio) j++;
    const grp = list.slice(i, j);
    if (grp.length > 1) {
      const ids = new Set(grp.map((g) => g.id)), h = {};
      grp.forEach((g) => (h[g.id] = 0));
      games.forEach((g) => { if (ids.has(g.a) && ids.has(g.b)) h[g.w]++; });
      grp.sort((x, y) => h[y.id] - h[x.id] || y.pf - x.pf || x.name.localeCompare(y.name));
    }
    out.push(...grp); i = j;
  }
  return out.map((s, i) => ({ ...s, rank: i + 1 }));
}
export const poolDone = (d, pid) => poolMatches(d, pid).every((m) => scoreOf(m.s, m.forfeit, d.meta.sets));

// Têtes de série : tous les 1ers de poule, puis tous les 2es, etc. (départage : % victoires, ratio, points marqués)
export function crossPoolOrder(d) {
  const pools = poolsOf(d).map((p) => rankPool(d, p.id));
  const out = [], maxLen = Math.max(0, ...pools.map((p) => p.length));
  for (let pos = 0; pos < maxLen; pos++) {
    const tier = pools.map((p) => p[pos]).filter(Boolean);
    tier.sort((x, y) => cmp(y.played ? y.wins / y.played : 0, x.played ? x.wins / x.played : 0) || cmp(y.ratio, x.ratio) || y.pf - x.pf);
    out.push(...tier.map((t) => t.id));
  }
  return out;
}

// Répartition des équipes (dans l'ordre du classement) en n poules.
// Les premières poules reçoivent l'équipe en plus quand la division ne tombe pas juste (ex. 14 en 4 : 4,4,3,3).
// mode "snake" = serpentin (1 2 3 4 / 4 3 2 1 ...) ; mode "wrap" = retour à la ligne (1 2 3 4 / 1 2 3 4 ...).
export function snakePools(ids, n, mode = "snake") {
  const pools = Array.from({ length: n }, () => []);
  const cap = Array.from({ length: n }, (_, i) => Math.floor(ids.length / n) + (i < ids.length % n ? 1 : 0));
  let row = 0, k = 0;
  for (const id of ids) {
    for (;;) {
      const col = k % n, rev = mode === "snake" && row % 2 === 1;
      const pi = rev ? n - 1 - col : col;
      k++; if (k % n === 0) row++;
      if (pools[pi].length < cap[pi]) { pools[pi].push(id); break; }
    }
  }
  return pools;
}
// Ordre des matchs de poule (feuilles LMVB) : [A, B, arbitre] en indices
export const POOL_ORDER = {
  2: [[0, 1, null]],
  3: [[0, 1, 2], [0, 2, 1], [1, 2, 0]],
  4: [[0, 1, 2], [2, 3, 0], [0, 2, 3], [1, 3, 2], [0, 3, 1], [1, 2, 0]],
  5: [[0, 1, 2], [2, 3, 4], [0, 4, 1], [1, 2, 3], [3, 4, 0], [0, 2, 1], [1, 3, 4], [2, 4, 0], [0, 3, 2], [1, 4, 3]],
};
export function poolSchedule(n) {
  if (POOL_ORDER[n]) return POOL_ORDER[n];
  const out = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) out.push([i, j, null]);
  return out;
}

// ---------- Tableau double élimination (8, 16 ou 32) ----------
// Taille 16 : modèle de Louis, numérotation et flux M1–M30 conservés tels quels.
function seedOrder(n) {
  let o = [1];
  while (o.length < n) {
    const s = o.length * 2;
    o = o.flatMap((x) => [x, s + 1 - x]);
  }
  return o;
}
function ordinalFr(n) { return n === 1 ? "1er" : n === 2 ? "2e" : n === 3 ? "3e" : n === 4 ? "4e" : n === 5 ? "5e" : `${n}e`; }

function buildDE(size) {
  const G = {}, STAGE = {}, titles = {}, LB = new Set(), ORDER = [];
  const wRounds = Math.log2(size) - 1;
  const W = [];
  const lGroups = [];
  let next = 1;
  const mid = () => { const id = next++; ORDER.push(id); return id; };

  const r1 = [];
  const seeds = seedOrder(size);
  for (let i = 0; i < size; i += 2) {
    const id = mid();
    G[id] = [["S", seeds[i]], ["S", seeds[i + 1]]];
    STAGE[id] = `TG · ${ordinalFr(1)} tour`;
    r1.push(id);
  }
  W[1] = r1;
  for (let r = 2; r <= wRounds; r++) {
    const prev = W[r - 1], cur = [];
    for (let i = 0; i < prev.length / 2; i++) {
      const id = mid();
      G[id] = [["W", prev[2 * i]], ["W", prev[2 * i + 1]]];
      STAGE[id] = `TG · ${ordinalFr(r)} tour`;
      cur.push(id);
    }
    W[r] = cur;
  }

  let L = [];
  const wr1 = W[1];
  for (let i = 0; i < wr1.length / 2; i++) {
    const id = mid();
    G[id] = [["L", wr1[2 * i]], ["L", wr1[2 * i + 1]]];
    STAGE[id] = `TP · ${ordinalFr(1)} tour`;
    LB.add(id);
    L.push(id);
  }
  lGroups.push(L.slice());
  let lTour = 2;
  for (let r = 2; r <= wRounds; r++) {
    const wr = W[r];
    if (L.length !== wr.length) throw new Error(`tableau ${size} : écart au tour ${r} (TP ${L.length}, TG ${wr.length})`);
    const fed = [];
    for (let i = 0; i < L.length; i++) {
      const id = mid();
      G[id] = [["W", L[i]], ["L", wr[wr.length - 1 - i]]];
      STAGE[id] = `TP · ${ordinalFr(lTour)} tour`;
      LB.add(id);
      fed.push(id);
    }
    lTour++;
    lGroups.push(fed);
    L = fed;
    if (r < wRounds && L.length > 2) {
      const cons = [];
      for (let i = 0; i < L.length / 2; i++) {
        const id = mid();
        G[id] = [["W", L[2 * i]], ["W", L[2 * i + 1]]];
        STAGE[id] = `TP · ${ordinalFr(lTour)} tour`;
        LB.add(id);
        cons.push(id);
      }
      lTour++;
      lGroups.push(cons);
      L = cons;
    }
  }
  if (L.length !== 2 || W[wRounds].length !== 2) throw new Error(`tableau ${size} : finales mal formées`);

  const [wa, wb] = W[wRounds];
  const [la, lb] = L;
  const demi1 = mid();
  G[demi1] = [["W", wa], ["W", la]];
  STAGE[demi1] = "Demi-finale";
  titles[demi1] = `M${demi1} · ½`;
  const demi2 = mid();
  G[demi2] = [["W", wb], ["W", lb]];
  STAGE[demi2] = "Demi-finale";
  titles[demi2] = `M${demi2} · ½`;
  const third = mid();
  G[third] = [["L", demi1], ["L", demi2]];
  STAGE[third] = "Match 3e place";
  titles[third] = `M${third} · 3e pl.`;
  const finale = mid();
  G[finale] = [["W", demi1], ["W", demi2]];
  STAGE[finale] = "Finale";
  titles[finale] = `M${finale} · FINALE`;

  const nMatches = 2 * size - 2;
  if (ORDER.length !== nMatches) throw new Error(`tableau ${size} : ${ORDER.length} matchs au lieu de ${nMatches}`);

  return { size, G, STAGE, titles, LB, ORDER, W, lGroups, demi: [demi1, demi2], third, finale, nMatches };
}

// Formule FFvolley / Louis, M1 à M30 — ne pas modifier le graphe ni les numéros.
export const R1 = { 1: [1, 16], 2: [9, 8], 3: [5, 12], 4: [13, 4], 5: [3, 14], 6: [11, 6], 7: [7, 10], 8: [15, 2] };
export const G = {};
for (const [m, [a, b]] of Object.entries(R1)) G[m] = [["S", a], ["S", b]];
Object.assign(G, {
  13: [["W", 1], ["W", 2]], 14: [["W", 3], ["W", 4]], 15: [["W", 5], ["W", 6]], 16: [["W", 7], ["W", 8]],
  9: [["L", 1], ["L", 2]], 10: [["L", 3], ["L", 4]], 11: [["L", 5], ["L", 6]], 12: [["L", 7], ["L", 8]],
  17: [["W", 12], ["L", 13]], 18: [["W", 11], ["L", 14]], 19: [["W", 10], ["L", 15]], 20: [["W", 9], ["L", 16]],
  21: [["W", 13], ["W", 14]], 22: [["W", 15], ["W", 16]],
  23: [["W", 17], ["W", 18]], 24: [["W", 19], ["W", 20]],
  25: [["W", 23], ["L", 22]], 26: [["W", 24], ["L", 21]],
  27: [["W", 21], ["W", 25]], 28: [["W", 22], ["W", 26]],
  29: [["L", 27], ["L", 28]], 30: [["W", 27], ["W", 28]],
});
export const LB = new Set([9, 10, 11, 12, 17, 18, 19, 20, 23, 24, 25, 26]);
export const ORDER = Array.from({ length: 30 }, (_, i) => i + 1);
export const STAGE = {};
for (let m = 1; m <= 8; m++) STAGE[m] = "TG · 1er tour (8es)";
for (let m = 13; m <= 16; m++) STAGE[m] = "TG · 2e tour";
STAGE[21] = STAGE[22] = "TG · 3e tour";
for (let m = 9; m <= 12; m++) STAGE[m] = "TP · 1er tour";
for (let m = 17; m <= 20; m++) STAGE[m] = "TP · 2e tour";
STAGE[23] = STAGE[24] = "TP · 3e tour"; STAGE[25] = STAGE[26] = "TP · 4e tour";
STAGE[27] = STAGE[28] = "Demi-finale"; STAGE[29] = "Match 3e place"; STAGE[30] = "Finale";

const SPEC16 = {
  size: 16, G, STAGE, titles: { 27: "M27 · ½", 28: "M28 · ½", 30: "M30 · FINALE", 29: "M29 · 3e pl." },
  LB, ORDER, finale: 30, third: 29, demi: [27, 28], nMatches: 30,
  lGroups: [[9, 10, 11, 12], [17, 18, 19, 20], [23, 24], [25, 26]],
  W: { 1: [1, 2, 3, 4, 5, 6, 7, 8], 2: [13, 14, 15, 16], 3: [21, 22] },
};

const SPEC8 = buildDE(8);
const SPEC32 = buildDE(32);
const SPECS = { 8: SPEC8, 16: SPEC16, 32: SPEC32 };
export function bracketSpec(size) { return SPECS[size] || SPEC16; }

export function dest(m, Gmap = G) {
  let w = null, l = null;
  for (const [x, [a, b]] of Object.entries(Gmap)) for (const s of [a, b]) { if (s[1] === m && s[0] === "W") w = +x; if (s[1] === m && s[0] === "L") l = +x; }
  return [w, l];
}

function placingsFrom(spec, res) {
  const placings = [];
  const put = (place, ids) => { const x = ids.filter((t) => t && t !== BYE); if (x.length) placings.push({ place, ids: x }); };
  const fin = res[spec.finale], thi = res[spec.third];
  if (fin && fin.status === "done") { put(1, [fin.winner]); put(2, [fin.loser]); }
  if (thi && thi.status === "done") { put(3, [thi.winner]); put(4, [thi.loser]); }
  const lost = (ms) => ms.map((m) => res[m]).filter((r) => r && r.status === "done").map((r) => r.loser);
  let place = 5;
  for (let i = spec.lGroups.length - 1; i >= 0; i--) {
    const grp = spec.lGroups[i];
    put(place, lost(grp));
    place += grp.length;
  }
  return placings;
}

// Résout tout le tableau à partir des têtes de série et des résultats saisis.
export function resolveBracket(d) {
  const spec = specOf(d);
  const seeds = d.bracket.seeds || [], results = d.bracket.results || {};
  const res = {};
  const seedTeam = (s) => { const t = seeds[s - 1]; return t && d.teams[t] ? t : BYE; };
  const slot = ([k, v]) => { if (k === "S") return seedTeam(v); const r = res[v]; if (!r || !r.winner) return null; return k === "W" ? r.winner : r.loser; };
  for (const m of spec.ORDER) {
    const [sa, sb] = spec.G[m];
    const a = slot(sa), b = slot(sb);
    const o = { m, a, b, winner: null, loser: null, status: "pending", s: null, forfeit: null };
    if (a !== null && b !== null) {
      if (a === BYE && b === BYE) Object.assign(o, { winner: BYE, loser: BYE, status: "void" });
      else if (a === BYE || b === BYE) Object.assign(o, { winner: a === BYE ? b : a, loser: BYE, status: "bye" });
      else {
        const r = results[m];
        const sc = r && r.a === a && r.b === b ? scoreOf(r.s, r.forfeit, d.meta.sets) : null;
        if (sc) Object.assign(o, { winner: sc.winner === "A" ? a : b, loser: sc.winner === "A" ? b : a, status: "done", s: r.s, forfeit: r.forfeit || null, sc });
        else o.status = "ready";
      }
    } else if ((a === BYE && b === null) || (b === BYE && a === null)) o.status = "waiting-bye";
    res[m] = o;
  }
  return { res, placings: placingsFrom(spec, res), champion: res[spec.finale] && res[spec.finale].status === "done" ? res[spec.finale].winner : null, spec };
}

// Progression d'une équipe dans le tableau
export function bracketPath(d, br, tid) {
  const out = [];
  const order = (br.spec || specOf(d)).ORDER;
  for (const m of order) {
    const r = br.res[m];
    if (r.a !== tid && r.b !== tid) continue;
    if (r.status === "done") out.push({ m, won: r.winner === tid, vs: r.a === tid ? r.b : r.a, s: r.s, forfeit: r.forfeit, me: r.a === tid ? "A" : "B" });
    else if (r.status === "bye") out.push({ m, bye: true });
    else if (r.status === "ready") out.push({ m, next: true, vs: r.a === tid ? r.b : r.a });
  }
  return out;
}

// Statistiques globales (poules + tableau)
export function overallStats(d) {
  const st = {};
  teamsOf(d).forEach((t) => (st[t.id] = blankStat(t)));
  for (const p of poolsOf(d)) for (const m of poolMatches(d, p.id)) {
    const sc = scoreOf(m.s, m.forfeit, d.meta.sets);
    if (sc && st[m.a] && st[m.b]) addGame(st, m.a, m.b, sc, `${fmtSets(m.s) || "forfait"} (poule ${p.name})`);
  }
  const br = resolveBracket(d);
  for (const m of br.spec.ORDER) {
    const r = br.res[m];
    if (r.status === "done" && st[r.a] && st[r.b]) addGame(st, r.a, r.b, r.sc, `${fmtSets(r.s) || "forfait"} (M${m})`);
  }
  return { stats: Object.fromEntries(Object.entries(st).map(([k, v]) => [k, finish(v)])), br };
}

// Classement final : places du tableau, puis équipes hors tableau classées par résultats de poule.
export function finalRanking(d) {
  const { stats, br } = overallStats(d);
  const placed = new Map();
  br.placings.forEach((p) => p.ids.forEach((id) => placed.set(id, p.place)));
  const cross = crossPoolOrder(d);
  const crossIdx = new Map(cross.map((id, i) => [id, i]));
  const rows = Object.values(stats).map((s) => ({ ...s, place: placed.get(s.id) ?? null }));
  rows.sort((x, y) => {
    if (x.place != null || y.place != null) { if (x.place == null) return 1; if (y.place == null) return -1; if (x.place !== y.place) return x.place - y.place; }
    return y.wins - x.wins || cmp(y.ratio, x.ratio) || (crossIdx.get(x.id) ?? 99) - (crossIdx.get(y.id) ?? 99);
  });
  return { rows, br, complete: !!br.champion };
}
