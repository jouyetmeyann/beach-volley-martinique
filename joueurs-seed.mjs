// Liste officielle du 22 nov. 2026, d'après data.py (outils/src) et les
// corrections du README LMBV (Becrit Véronique, Hardy-Dessources, etc.).
// On n'invente rien : le seul doute est signalé par un drapeau.

function p(id, nom, prenom, category, flag) {
  return { id, nom, prenom, category, flag: flag || "" };
}
function pair(id, a, b, short, category, flag) {
  return { id, a, b, short, category, flag: flag || "" };
}

// Partenaire de Valurta : Brunel (19 nov. matin et poules du 20) ou Honrubia
// (photos et feuilles du 19 nov. soir). Le prénom Jennifer n'est pas confirmé.
const VALURTA_FLAG = "Partenaire de Valurta Antonella : Brunel ou Honrubia ; le prénom Jennifer (données du 19 nov. matin) reste à confirmer.";

export const SEED_PLAYERS = [
  p("f-kaltenbacher-julie", "Kaltenbacher", "Julie", "F"),
  p("f-nold-camille", "Nold", "Camille", "F"),
  p("f-valurta-antonella", "Valurta", "Antonella", "F"),
  p("f-valurta-partenaire", "", "", "F", VALURTA_FLAG),
  p("f-choux-cristelle-katia", "Choux", "Cristelle-Katia", "F"),
  p("f-frydman-sarah", "Frydman", "Sarah", "F"),
  p("f-gossel-yvette", "Gossel", "Yvette", "F"),
  p("f-fleurival-emeraude", "Fleurival", "Emeraude", "F"),
  p("f-pelletier-nina", "Pelletier", "Nina", "F"),
  p("f-becrit-veronique", "Becrit", "Véronique", "F"),
  p("f-lebon-sarah", "Lebon", "Sarah", "F"),
  p("f-lutz-shanon", "Lutz", "Shanon", "F"),
  p("f-colibeau-calie", "Colibeau", "Calie", "F"),
  p("f-copaver-melissa", "Copaver", "Mélissa", "F"),
  p("f-garcy-camille", "Garcy", "Camille", "F"),
  p("f-homo-martin-amelie", "Homo Martin", "Amélie", "F"),
  p("f-alamelou-christine", "Alamelou", "Christine", "F"),
  p("f-filomin-sabrina", "Filomin", "Sabrina", "F"),
  p("f-choux-carole", "Choux", "Carole", "F"),
  p("f-cornaud-clementine", "Cornaud", "Clémentine", "F"),
  p("f-brunet-morgane", "Brunet", "Morgane", "F"),
  p("f-francois-karine", "François", "Karine", "F"),
  p("f-le-roux-leana", "Le Roux", "Leana", "F"),
  p("f-mence-pellen-melissa", "Mence Pellen", "Melissa", "F"),
  p("f-comolet-nina", "Comolet", "Nina", "F"),
  p("f-jolivet-lea", "Jolivet", "Léa", "F"),
  p("f-nema-karolina", "Nema", "Karolina", "F"),
  p("f-dehout-marie", "Dehout", "Marie", "F"),

  p("h-deloy-nagui", "Deloy", "Nagui", "M"),
  p("h-chevalet-augustin", "Chevalet", "Augustin", "M"),
  p("h-lhopitallier-antoine", "Lhopitallier", "Antoine", "M"),
  p("h-privat-mike", "Privat", "Mike", "M"),
  p("h-bingue-mael", "Bingue", "Mael", "M"),
  p("h-bingue-ylann", "Bingue", "Ylann", "M"),
  p("h-durand-louis", "Durand", "Louis", "M"),
  p("h-mourane-rayan", "Mourane", "Rayan", "M"),
  p("h-denis-alexandre", "Denis", "Alexandre", "M"),
  p("h-gandon-emilien", "Gandon", "Emilien", "M"),
  p("h-agat-anthony", "Agat", "Anthony", "M"),
  p("h-neris-mickael", "Neris", "Mickael", "M"),
  p("h-laturaze-pierre", "Laturaze", "Pierre", "M"),
  p("h-hardy-dessources-brice", "Hardy-Dessources", "Brice", "M"),
  p("h-hoaher-victor", "Hoaher", "Victor", "M"),
  p("h-deswarte-quentin", "Deswarte", "Quentin", "M"),
  p("h-christine-aymeric", "Christine", "Aymeric", "M"),
  p("h-lefaivre-david", "Lefaivre", "David", "M"),
  p("h-berard-benoit", "Berard", "Benoit", "M"),
  p("h-berard-simon", "Berard", "Simon", "M"),
  p("h-rocher-leo-paul", "Rocher", "Léo-Paul", "M"),
  p("h-choux-noah", "Choux", "Noah", "M"),
  p("h-modeste-kevin", "Modeste", "Kevin", "M"),
  p("h-bod-cyril", "Bod", "Cyril", "M"),
  p("h-grienenberger-yoan", "Grienenberger", "Yoan", "M"),
  p("h-colibo-luca", "Colibo", "Luca", "M"),
];

export const SEED_PAIRS = [
  pair("b-kaltenbacher", "f-kaltenbacher-julie", "f-nold-camille", "Kaltenbacher / Nold", "F"),
  pair("b-valurta", "f-valurta-antonella", "f-valurta-partenaire", "Valurta / à confirmer", "F", VALURTA_FLAG),
  pair("b-choux-ck", "f-choux-cristelle-katia", "f-frydman-sarah", "Choux C.-K. / Frydman", "F"),
  pair("b-gossel", "f-gossel-yvette", "f-fleurival-emeraude", "Gossel / Fleurival", "F"),
  pair("b-pelletier", "f-pelletier-nina", "f-becrit-veronique", "Pelletier / Becrit", "F"),
  pair("b-lebon", "f-lebon-sarah", "f-lutz-shanon", "Lebon / Lutz", "F"),
  pair("b-colibeau", "f-colibeau-calie", "f-copaver-melissa", "Colibeau / Copaver", "F"),
  pair("b-garcy", "f-garcy-camille", "f-homo-martin-amelie", "Garcy / Homo Martin", "F"),
  pair("b-alamelou", "f-alamelou-christine", "f-filomin-sabrina", "Alamelou / Filomin", "F"),
  pair("b-choux-c", "f-choux-carole", "f-cornaud-clementine", "Choux C. / Cornaud", "F"),
  pair("b-brunet", "f-brunet-morgane", "f-francois-karine", "Brunet / François", "F"),
  pair("b-le-roux", "f-le-roux-leana", "f-mence-pellen-melissa", "Le Roux / Mence Pellen", "F"),
  pair("b-comolet", "f-comolet-nina", "f-jolivet-lea", "Comolet / Jolivet", "F"),
  pair("b-nema", "f-nema-karolina", "f-dehout-marie", "Nema / Dehout", "F"),

  pair("b-deloy", "h-deloy-nagui", "h-chevalet-augustin", "Deloy / Chevalet", "M"),
  pair("b-lhopitallier", "h-lhopitallier-antoine", "h-privat-mike", "Lhopitallier / Privat", "M"),
  pair("b-bingue", "h-bingue-mael", "h-bingue-ylann", "Bingue / Bingue", "M"),
  pair("b-durand", "h-durand-louis", "h-mourane-rayan", "Durand / Mourane", "M"),
  pair("b-denis", "h-denis-alexandre", "h-gandon-emilien", "Denis / Gandon", "M"),
  pair("b-agat", "h-agat-anthony", "h-neris-mickael", "Agat / Neris", "M"),
  pair("b-laturaze", "h-laturaze-pierre", "h-hardy-dessources-brice", "Laturaze / Hardy-Dessources", "M"),
  pair("b-hoaher", "h-hoaher-victor", "h-deswarte-quentin", "Hoaher / Deswarte", "M"),
  pair("b-christine", "h-christine-aymeric", "h-lefaivre-david", "Christine / Lefaivre", "M"),
  pair("b-berard", "h-berard-benoit", "h-berard-simon", "Berard / Berard", "M"),
  pair("b-rocher", "h-rocher-leo-paul", "h-choux-noah", "Rocher / Choux", "M"),
  pair("b-modeste", "h-modeste-kevin", "h-bod-cyril", "Modeste / Bod", "M"),
  pair("b-grienenberger", "h-grienenberger-yoan", "h-colibo-luca", "Grienenberger / Colibo", "M"),
];

export function seedDatabase() {
  const players = {};
  const pairs = {};
  SEED_PLAYERS.forEach((x) => (players[x.id] = { ...x }));
  SEED_PAIRS.forEach((x) => (pairs[x.id] = { ...x }));
  return { players, pairs, seededFrom: "lmbv-22-nov-2026" };
}
