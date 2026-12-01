# beach-volley-martinique

Outil LMVB de gestion de tournois de beach-volley (Martinique) : https://beach-volley-martinique.netlify.app

- Un tournoi par catégorie (féminin, masculin, mixte), nom, date et lieu enregistrés.
- Inscriptions par tournoi : on compose les paires à partir de l'annuaire (une personne ne peut pas être dans deux paires du même tournoi). Les paires ne sont pas figées dans l'annuaire, elles changent d'un tournoi à l'autre. On peut, sur demande, reprendre les paires du dernier tournoi.
- Équipes et poules libres (3 à 5 équipes par poule), génération en serpentin, matchs dans l'ordre des feuilles LMVB.
- Classement de poule : victoires, puis ratio de points (∞ si aucun point encaissé), puis confrontation directe.
- Tableau double élimination à 8, 16 ou 32 places, dimensionné automatiquement d'après le nombre de paires inscrites (modifiable à la main). En 16 équipes, le format reste celui du modèle (M1 à M30, renvois V→ / P→, exempts) : on saisit le score, le vainqueur avance et le perdant descend à la bonne case.
- Classement final (V, D, points marqués/encaissés, diff, ratio, sets) et statistiques.
- Documents imprimables / PDF : feuilles de résultats par poule, tableau, classement final.
- Lien public en lecture seule (résultats compressés dans l'adresse, sans serveur).
- Annuaire des 54 joueuses et joueurs (liste du 22 novembre 2026), chargé seulement si l'annuaire de l'appareil est vide.
- Sauvegarde automatique dans le navigateur, export / import d'un fichier. Bouton « Nouveau tournoi / Tout effacer » pour repartir de zéro.

Site statique sans serveur : `index.html`, `app.js`, `core.mjs`, `style.css`. Les données restent dans le navigateur.
