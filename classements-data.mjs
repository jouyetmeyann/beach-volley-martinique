/** Données reprises mot pour mot des documents officiels LMBV. Rien n'est inventé. */
export const SEASON = {
  title: "Championnat de Martinique de Beach-Volley",
  season: "2026-2027",
  organizer: "Ligue Martiniquaise de Volley-Ball | Commission Outdoor",
};

export const DEFAULT_SECTIONS = {
  general: true,
  etape1: true,
  etape2: true,
  etape3: true,
  reglement: true,
  calendrier: true,
  live: true,
};

export const SECTION_LABELS = {
  general: "Classement général",
  etape1: "Tournoi 1",
  etape2: "Tournoi 2",
  etape3: "Tournoi 3",
  reglement: "Règlement & charte",
  calendrier: "Calendrier",
  live: "Direct",
};

export const classements = [
  {
    id: "etape-2-m",
    kind: "etape",
    etape: 2,
    div: "M",
    section: "etape2",
    title: "Classement de la 2e étape",
    subtitle: "Seniors masculins",
    date: "2026-10-18",
    dateLabel: "18 octobre 2026",
    place: "Plage du Coin, Le Carbet",
    note: "Une ligne correspond à une paire de beach-volley (2 x 2).",
    footer: "LIGUE MARTINIQUAISE DE VOLLEY-BALL | COMMISSION OUTDOOR",
    columns: ["RANG", "JOUEUR 1", "JOUEUR 2", "POINTS"],
    file: "classement-etape-2-masculins.pdf",
    rows: [
      { rank: "1er", p1: "DESWARTE Quentin", p2: "HOARHER Victor", points: 150 },
      { rank: "2e", p1: "HARDY-DESSOURCES Brice", p2: "DURAND Louis", points: 135 },
      { rank: "3e", p1: "CHEVALET Augustin", p2: "DELOY Nagui", points: 120 },
      { rank: "4e", p1: "BLANC Tao", p2: "HOSPICE Rodolphe", points: 105 },
      { rank: "5e", p1: "PRIVAT Mike", p2: "LHOPITALLIER Antoine", points: 90 },
      { rank: "6e", p1: "BÉRARD Simon", p2: "GANDON Emilien", points: 90 },
      { rank: "7e", p1: "BOD Cyril", p2: "MODESTE Kevin", points: 75 },
      { rank: "8e", p1: "AGAT Anthony", p2: "NÉRIS Mickaël", points: 75 },
      { rank: "9e", p1: "CHOUX Noah", p2: "ROCHER Léo-Paul", points: 60 },
      { rank: "10e", p1: "KOUSSOU Matthys", p2: "GRIENENBERGER Yoan", points: 60 },
      { rank: "11e", p1: "BRIAS Cyril", p2: "DENIS Alexandre", points: 60 },
      { rank: "12e", p1: "BINGUE Maël", p2: "BINGUE Ylann", points: 60 },
    ],
  },
];

/** Calendrier officiel : vide tant qu'aucun document de calendrier n'a pu être lu. */
export const calendar = [];

export function publicPayload() {
  return { season: SEASON, classements, calendar };
}

export const DOC_FILES = Object.fromEntries(classements.filter((c) => c.file).map((c) => [c.id, c.file]));
