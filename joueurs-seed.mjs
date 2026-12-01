// Liste officielle du 22 nov. 2026, d'après data.py (outils/src) et les
// corrections du README LMBV (Becrit Véronique, Hardy-Dessources, etc.).
// On n'invente rien : le seul doute est signalé par un drapeau.

export const VALURTA_FLAG = "partenaire d'Antonella Valurta à confirmer (Brunel Jennifer selon une source, Honrubia selon une autre ; prénom Jennifer non confirmé)";

function p(id, nom, prenom, category, flag) {
  return { id, nom, prenom, category, flag: flag || "" };
}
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

export function seedDatabase() {
  const players = {};
  SEED_PLAYERS.forEach((x) => (players[x.id] = { ...x }));
  return { players, seededFrom: "lmbv-22-nov-2026" };
}
