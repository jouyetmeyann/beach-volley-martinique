# beach-volley-martinique

Outil LMVB de gestion de tournois de beach-volley (Martinique) : https://beach-volley-martinique.netlify.app

- Un tournoi par catégorie (féminin, masculin, mixte), nom, date et lieu enregistrés.
- Inscriptions par tournoi : on compose les paires à partir de l'annuaire (une personne ne peut pas être dans deux paires du même tournoi).
- Équipes et poules libres (3 à 5 équipes par poule), génération en serpentin, matchs dans l'ordre des feuilles LMVB.
- Classement de poule : victoires, puis ratio de points (∞ si aucun point encaissé), puis confrontation directe.
- Tableau double élimination à 8, 16 ou 32 places, dimensionné automatiquement d'après le nombre de paires inscrites. En 16 équipes, le format reste celui du modèle (M1 à M30).
- Direct en ligne pour les participants : l'organisation saisit les scores (ordinateur ou téléphone), le tournoi est enregistré sur le serveur. Les participants ouvrent https://beach-volley-martinique.netlify.app/live — poules, classement et tableau se mettent à jour tout seuls. Ils ne peuvent rien modifier. Les écritures sont protégées par un code organisateur (côté serveur). Sauvegarde locale, export et import restent disponibles hors ligne.
- Classement final, statistiques, documents imprimables / PDF.
- Annuaire des 54 joueuses et joueurs (liste du 22 novembre 2026), chargé seulement si l'annuaire de l'appareil est vide.
- Interface pensée pour le téléphone des spectateurs (gros scores, matchs en cours et à suivre) et pour la saisie sur ordinateur.

Site : `index.html`, `app.js`, `core.mjs`, `style.css`, fonction Netlify `netlify/functions/live.mts` et stockage Blobs. Le code organisateur n'est pas dans le dépôt.
