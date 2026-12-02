# beach-volley-martinique

Outil LMVB de gestion de tournois de beach-volley (Martinique) : https://beach-volley-martinique.netlify.app

**v9.** Espace joueurs et joueuses (classements du championnat et des tournois 1, 2 et 3, règlement, calendrier, direct). L'organisateur peut ouvrir ou fermer l'accès public (page de maintenance). Les classements sont repris des documents officiels, sans donnée inventée.

- Un tournoi contient les deux tableaux, masculin et féminin, menés en même temps. Chaque tableau a ses inscriptions, poules, classements, tableau et PDF.
- Inscriptions par tableau : on compose les paires à partir de l'annuaire (filtré par genre). Une personne ne peut pas être dans deux paires du même tableau.
- Onglet Modalités : points (15, 21 ou autre), sets gagnants, poules, qualifiés, départages, retraites d'équipe en cours de tournoi — pour le tournoi et pour chaque tableau, même en cours d'étape.
- Onglet Règlement & charte : documents LMBV 2026–2027 et compléments des règles officielles FIVB 2025–2028 / FFVolley, visibles aussi en direct public.
- Équipes et poules libres (3 à 5 équipes par poule), génération en serpentin, matchs dans l'ordre des feuilles LMVB.
- Classement de poule : victoires, puis ratio de points (∞ si aucun point encaissé), puis confrontation directe.
- Tableau double élimination à 8, 16 ou 32 places, dimensionné automatiquement d'après le nombre de paires inscrites. En 16 équipes, le format reste celui du modèle (M1 à M30).
- Direct en ligne pour les participants : l'organisation saisit les scores (ordinateur ou téléphone), le tournoi est enregistré sur le serveur. Les participants ouvrent https://beach-volley-martinique.netlify.app/live — poules, classement et tableau se mettent à jour tout seuls. Ils ne peuvent rien modifier. Les écritures sont protégées par un code organisateur (côté serveur). Sauvegarde locale, export et import restent disponibles hors ligne.
- Classement final, statistiques, documents imprimables / PDF.
- Annuaire des 54 joueuses et joueurs (liste du 22 novembre 2026), chargé seulement si l'annuaire est vide ; les personnes déjà présentes sont conservées, et Brunel Jennifer (paire de Valurta dans l'organigramme du 22 nov.) est ajoutée si elle manque. Les paires se composent dans chaque tournoi.
- Interface pensée pour le téléphone des spectateurs (gros scores, matchs en cours et à suivre) et pour la saisie sur ordinateur.

Site : `index.html`, `app.js`, `core.mjs`, `style.css`, fonction Netlify `netlify/functions/live.mts` et stockage Blobs. Le code organisateur n'est pas dans le dépôt.
