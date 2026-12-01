# beach-volley-martinique

Outil LMVB de gestion de tournois de beach-volley (Martinique) : https://beach-volley-martinique.netlify.app

- Un tournoi par catégorie (féminin, masculin, mixte), nom, date et lieu enregistrés.
- Équipes et poules libres (3 à 5 équipes par poule), génération en serpentin, matchs dans l'ordre des feuilles LMVB.
- Classement de poule : victoires, puis ratio de points (∞ si aucun point encaissé), puis confrontation directe.
- Tableau 16 double élimination au format du modèle (M1 à M30, renvois V→ / P→, exempts) : on saisit le score, le vainqueur avance et le perdant descend à la bonne case.
- Classement final (V, D, points marqués/encaissés, diff, ratio, sets) et statistiques.
- Documents imprimables / PDF : feuilles de résultats par poule, tableau, classement final.
- Lien public en lecture seule (résultats compressés dans l'adresse, sans serveur).
- Annuaire des 54 joueuses et joueurs et de leurs 27 binômes (liste du 22 novembre 2026), chargé seulement si l'annuaire de l'appareil est vide.
- Sauvegarde automatique dans le navigateur, export / import d'un fichier. Bouton « Nouveau tournoi / Tout effacer » pour repartir de zéro.

Site statique sans serveur : `index.html`, `app.js`, `core.mjs`, `style.css`. Les données restent dans le navigateur.
