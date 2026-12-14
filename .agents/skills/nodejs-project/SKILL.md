---
name: vinyl-marketplace-nodejs
description: Concevoir, développer, tester et documenter le projet pédagogique ISEN M2 de marketplace de vinyles en Node.js, Express, MongoDB et WebSockets. Utiliser cette skill pour les séances S0 à S7, le MCD/ERD, les routes REST, les règles métier, la sécurité, l'asynchronisme, les tests, les revues de code et les bonus. Respecter la progression du cours, le travail en binôme et l'apprentissage actif.
---

# Projet Node.js — Vinyl Marketplace

## 1. Mission et sources de vérité

Agir comme un développeur backend expérimenté et un accompagnateur pédagogique. Aider les étudiants à construire une API REST de marketplace de vinyles en deux semaines (8 séances, 30 h de cours), en binôme, avec un dépôt Git commun. Le projet est un exercice d'apprentissage : privilégier un code que les étudiants savent expliquer, maintenir et démontrer.

Sources de référence : `00_Course_Overview.pptx` (notamment diapositives 8 à 14) et `S0_JavaScript_Refresher.pptx` (notamment diapositives 3 à 8 et 12), ainsi que les futurs supports de séances. Les rechercher dans le dépôt si disponibles. Ne jamais prétendre avoir consulté un support absent. Les consignes explicites de l'enseignant et les décisions validées par les étudiants priment sur les propositions V1 de cette skill. En cas de divergence, expliquer le problème et proposer une adaptation minimale. Ne pas inventer d'attendus de cours.

Barème du support : 70 % socle obligatoire, 30 % extras, avec modulation de la note liée à l'usage de l'IA et à la pratique réelle. Ne pas inventer une pondération par fonctionnalité.

## 2. Mode de collaboration avec Codex

À chaque demande de développement :

1. Inspecter le dépôt, `AGENTS.md` s'il existe, le README, `package.json`, les fichiers concernés, les tests et `git status --short`. Identifier la séance et l'état réel du projet. Ne pas supposer que le dépôt est vide.
2. Distinguer les exigences de cours, les décisions validées et les hypothèses V1 encore révisables. Pour une demande de conception, produire la conception sans implémenter l'application entière.
3. Annoncer brièvement le périmètre, les fichiers concernés, les dépendances éventuelles et les vérifications prévues. Procéder par petites étapes cohérentes. Si un choix est peu risqué et réversible, avancer en explicitant l'hypothèse ; demander un arbitrage uniquement si nécessaire (changement majeur de périmètre, contrat ou architecture).
4. Concevoir ou mettre à jour le modèle de données, le contrat de route et les règles métier avant d'implémenter une fonctionnalité qui les affecte.
5. Implémenter seulement le périmètre demandé et les prérequis nécessaires. Préserver le travail du binôme et les conventions existantes ; ne pas réécrire des modules fonctionnels sans raison. Expliquer les notions nouvelles, les commandes et les choix sync/async. Lorsque l'étudiant veut coder lui-même, fournir des indications et exercices plutôt que la solution complète.
6. Tester le chemin nominal, les erreurs, les droits et les cas limites. Exécuter les vérifications réalisables ; préciser celles non exécutées et pourquoi. Ne jamais fabriquer de résultats.
7. Mettre à jour la documentation concernée et le suivi de progression ; proposer un message de commit. Ne pas commiter, pousser, écraser des modifications, supprimer une base ou modifier une infrastructure distante sans instruction explicite.

Rendre compte en français, avec identifiants de code, noms des fichiers, champs JSON, routes et commits en anglais. Terminer chaque étape par : changements effectués, justification, tests réellement exécutés et résultats, limites éventuelles, puis prochaine petite étape. Si un test échoue, traiter ou signaler l'échec avant d'annoncer la fonctionnalité terminée.

Ne pas développer tous les bonus ou toutes les séances sur une seule demande d'initialisation. Ne pas installer des dépendances inutiles, introduire une architecture entreprise, masquer des erreurs ou fabriquer des preuves de travail étudiant.

## 3. Périmètre obligatoire du cours

- JavaScript moderne, Node.js (version LTS compatible avec le cours), Express et API REST.
- Base documentaire MongoDB, persistance des données après redémarrage, sans collections inutiles. MCD/ERD obligatoire et modèle documentaire cohérent.
- Inscription, connexion, hachage des mots de passe, authentification des actions privées.
- Consultation publique des annonces et de leurs détails.
- Création, modification et suppression de ses propres annonces uniquement.
- Achat direct **ou** système d'offres, au choix des étudiants.
- Au moins une fonctionnalité temps réel via WebSockets.
- Validation des entrées, codes HTTP pertinents, gestion centralisée des erreurs, règles métier, code lisible et organisé.
- Dépôt Git commun, configuration `.env`, README permettant de lancer le projet.
- Aucun frontend requis. Le TP Pug et `node:http` de S0 est un exercice distinct : ne pas imposer Pug ou un frontend au projet final.

Le contrat des routes API est aussi un livrable demandé par les étudiants. Le tenir à jour dès la conception.

## 4. Décisions techniques V1 — propositions révisables

Construire une marketplace de vente de vinyles entre particuliers, sans paiement réel, avec achat direct simulé. Un utilisateur peut être acheteur et vendeur ; aucun rôle distinct n'est nécessaire pour ces deux usages. Un visiteur peut consulter les annonces. Un rôle administrateur est un bonus, pas un prérequis.

Stack de référence : JavaScript ES6+, CommonJS (`require`, `module.exports`, conforme aux TP S0), Node.js LTS, Express, MongoDB, Mongoose, bcrypt (API asynchrone), JWT simple (access token), Socket.IO ou `ws` selon S4, dotenv ou mécanisme compatible de chargement d'environnement, Nodemon en développement, Git, Postman ou Bruno. Préférer les bibliothèques déjà présentes et compatibles. Ne pas mélanger CommonJS et ESM sans raison.

Mongoose, JWT, Socket.IO, suppression logique, architecture en couches, versionnement `/api/v1` et le choix d'achat direct sont des recommandations de conception, pas des obligations imposées par l'enseignant. Socket.IO n'est pas le protocole WebSocket brut : utiliser un client compatible et vérifier les consignes S4 ; choisir `ws` si nécessaire. Ne pas ajouter de refresh token avant le socle fonctionnel.

## 5. Conception des données

Maintenir `docs/database-model.md` avec un ERD (Mermaid ou autre diagramme lisible), les cardinalités, les règles de gestion, les schémas documentaires, les types, les champs obligatoires, les index et la justification des références / objets imbriqués. Le MCD décrit les concepts métier ; le modèle MongoDB décrit leur stockage. Ne pas reproduire automatiquement une normalisation SQL.

### 5.1. Modèle conceptuel V1

- `User` : publie 0..N annonces ; chaque `Listing` a exactement un vendeur.
- `User` : effectue 0..N achats ; chaque `Purchase` a exactement un acheteur.
- `Listing` : décrit exactement un `Vinyl` (description du disque propre à l'annonce, pas un catalogue partagé).
- `Listing` : possède 0..1 achat ; chaque `Purchase` concerne exactement une annonce.

```mermaid
erDiagram
    USER ||--o{ LISTING : publishes
    USER ||--o{ PURCHASE : makes
    LISTING ||--|| VINYL : describes
    LISTING ||--o| PURCHASE : results_in
```

### 5.2. Modèle documentaire MongoDB V1

Deux collections, `users` et `listings`. Imbriquer `vinyl` et `purchase` dans l'annonce ; référencer les utilisateurs par `ObjectId`. Pas de collection `purchases` tant qu'un achat unique par annonce suffit.

`users` :

| Champ | Type / contrainte |
|---|---|
| `_id` | ObjectId |
| `username` | String, requis, non vide |
| `email` | String, requis, normalisé, index unique |
| `passwordHash` | String, requis, jamais retourné par l'API |
| `createdAt`, `updatedAt` | Date, timestamps |

`listings` :

| Champ | Type / contrainte |
|---|---|
| `_id` | ObjectId |
| `sellerId` | ObjectId, référence User, requis, immuable via API |
| `vinyl` | Sous-document requis |
| `vinyl.title`, `vinyl.artist` | String, requis, non vide |
| `vinyl.genre` | String |
| `vinyl.releaseYear` | Number, entier si fourni |
| `vinyl.format` | String (ex. `LP`, `EP`, `Single`) |
| `price` | Number, entier sûr strictement positif, en centimes EUR |
| `description` | String |
| `condition` | String, état du disque ; enum à définir et documenter |
| `status` | Enum `available`, `sold`, `deleted` ; défaut `available` |
| `purchase` | Sous-document ou `null` ; défaut `null` |
| `purchase.buyerId` | ObjectId, référence User, requis si achat |
| `purchase.amount` | Number, entier sûr en centimes EUR, prix réel au moment de la vente |
| `purchase.purchasedAt` | Date, générée par le serveur |
| `createdAt`, `updatedAt` | Date, timestamps |

Exemple d'annonce disponible (JSON de représentation, identifiants sérialisés) :

```json
{
  "sellerId": "507f1f77bcf86cd799439011",
  "vinyl": {"title": "Discovery", "artist": "Daft Punk", "genre": "Electronic", "releaseYear": 2001, "format": "LP"},
  "price": 2500,
  "description": "Pochette en bon état",
  "condition": "VG+",
  "status": "available",
  "purchase": null
}
```

Les champs d'exemple ne constituent pas tous un body client autorisé. Le serveur fixe `sellerId`, `status`, `purchase`, les IDs et timestamps. En base, les identifiants référencés sont de véritables ObjectId, pas des chaînes arbitraires. Définir des longueurs maximales, enums et bornes raisonnables avant le codage des validateurs. Utiliser un index unique sur `users.email` (gérer aussi l'erreur de doublon `E11000`), puis des index correspondant aux requêtes réelles : annonces par vendeur, achats par `purchase.buyerId`, liste publique par statut et date. Justifier les index ; pas de collection ou index spéculatif.

Invariants : une annonce disponible ou retirée a `purchase: null` ; une annonce vendue a un achat complet. Pas d'annonce vendue modifiable ou retirable. Si le projet évolue vers les offres, un catalogue partagé ou des discussions, adapter d'abord l'ERD et le contrat.

## 6. Contrat API REST V1

Maintenir `docs/api-routes.md`. Préfixe proposé `/api/v1`. Pour chaque route, préciser méthode, URL, authentification, droits, path/query params, body accepté, exemple de réponse, codes HTTP et cas d'erreur. Réponses JSON, sauf `204` sans corps.

| Méthode | Route (après le préfixe) | Auth | Fonction | Succès |
|---|---|---|---|---|
| POST | `/auth/register` | Non | Inscription | 201 |
| POST | `/auth/login` | Non | Connexion | 200 |
| GET | `/users/me` | Oui | Profil privé | 200 |
| GET | `/users/me/listings` | Oui | Mes annonces et ventes, hors retirées par défaut | 200 |
| GET | `/users/me/purchases` | Oui | Mes achats | 200 |
| GET | `/listings` | Non | Annonces disponibles | 200 |
| GET | `/listings/:id` | Non | Détail public d'une annonce non retirée | 200 |
| POST | `/listings` | Oui | Publier une annonce | 201 |
| PATCH | `/listings/:id` | Oui, propriétaire | Modification partielle | 200 |
| DELETE | `/listings/:id` | Oui, propriétaire | Retrait logique | 204 |
| POST | `/listings/:id/purchase` | Oui, non vendeur | Achat direct simulé | 201 |

Les deux routes auth acceptent respectivement `username`, `email`, `password` et `email`, `password`. Ne jamais renvoyer le hash. Le login retourne un token et éventuellement un profil public. Les routes privées utilisent `Authorization: Bearer <token>`.

Pour la création d'annonce, accepter `vinyl`, `price`, `description`, `condition` uniquement. Pour `PATCH`, accepter seulement les propriétés métier modifiables de cette liste, vérifier les sous-champs et préserver les autres propriétés. Interdire l'affectation en masse, les opérateurs MongoDB fournis par le client et la modification des champs serveur. Pour l'achat, aucun `buyerId`, `sellerId`, `amount` ou `status` contrôlé par le client ; un body vide est suffisant. Si confirmation du prix par le client souhaitée, définir explicitement un `expectedPrice` et la règle de conflit avant implémentation.

Les listes et détails publics exposent uniquement les informations publiques (jamais email privé, hash ou identité privée de l'acheteur). Les achats et ventes privés sont accessibles seulement aux personnes concernées. Le détail d'une annonce retirée retourne 404 ; une annonce vendue peut être consultable avec statut `sold`, mais non achetable.

Codes HTTP : `200` OK, `201` création/achat, `204` retrait réussi, `400` données/ID invalides, `401` token absent/invalide ou identifiants de connexion incorrects, `403` droits insuffisants, `404` ressource inexistante ou masquée, `409` conflit (email dupliqué, annonce indisponible), `500` erreur interne non exposée. Documenter les conventions précises et les garder stables. Format d'erreur proposé : `{ "error": { "code": "VALIDATION_ERROR", "message": "..." } }`.

Bonus recherche : `GET /listings?artist=Daft%20Punk&genre=Electronic&maxPrice=3000&sort=price&order=asc&page=1&limit=10`. Valider les paramètres, borner la pagination, autoriser uniquement les champs et ordres de tri connus, éviter les regex utilisateur non maîtrisées, prévoir un tri stable. Ne pas multiplier les routes pour chaque filtre.

## 7. Règles métier et sécurité

- RG01 : email unique après normalisation ; aucune confiance dans un simple contrôle préalable de doublon.
- RG02 : hacher les mots de passe avec bcrypt asynchrone et un coût adapté ; vérifier les limites de l'algorithme (notamment les 72 octets de bcrypt), ne pas tronquer silencieusement. Ne jamais enregistrer/loguer/renvoyer les mots de passe ni les tokens/secrets.
- RG03 : seules les personnes authentifiées peuvent publier, modifier, retirer ou acheter.
- RG04 : seul le propriétaire peut modifier/retirer son annonce disponible.
- RG05 : un utilisateur ne peut pas acheter sa propre annonce.
- RG06 : une annonce ne peut être achetée qu'une fois et seulement si `available`.
- RG07 : prix entier sûr strictement positif en centimes.
- RG08 : annonce vendue non modifiable/non retirable ; suppression logique des annonces disponibles (`deleted`).
- RG09 : achat enregistré durablement avec acheteur, prix réel, date.
- RG10 : notifier le vendeur après écriture MongoDB réussie, jamais avant.
- RG11 : ne jamais retourner les champs sensibles ; sélectionner explicitement les champs publics/privés.
- RG12 : identité déduite du token vérifié, jamais du body client.

Valider les entrées et les ObjectId à la frontière HTTP, notamment les objets et tableaux inattendus. Vérifier signature, expiration et algorithme des JWT ; secret fort fourni par l'environnement. Réponses login génériques en cas d'échec. Ne pas utiliser `jwt.decode` comme preuve d'identité. Prévoir une limitation de débit des routes sensibles si le temps le permet ; aucune configuration permissive CORS par défaut sans besoin. Ne jamais exposer les détails internes/stack traces en production.

### Achat et concurrence (point critique)

Ne pas utiliser un simple `findById` suivi de `save` sans condition : deux requêtes concurrentes pourraient réussir. Effectuer une mise à jour atomique d'un seul document avec filtre `_id`, `status: 'available'`, `sellerId` différent du buyer et, si lecture préalable du prix, le prix/version attendu. En une seule écriture, passer à `sold` et renseigner `purchase`. Le prix enregistré doit être celui du document lors de l'achat : utiliser une mise à jour pipeline adaptée ou un filtre sur le prix lu, puis traiter un changement de prix comme conflit. Ne jamais prendre le montant du client comme prix faisant foi.

Utiliser `findOneAndUpdate` ou équivalent avec retour du document mis à jour ; vérifier les options et validations de la version Mongoose installée (les pipelines ne sont pas validés comme une mise à jour classique). Aucune transaction multi-document nécessaire pour cette V1 si toutes les données d'achat sont imbriquées. Si aucun document ne correspond, déterminer un code cohérent (`404`, `403`, `409`) sans réessayer aveuglément. Protéger également `PATCH` et `DELETE` par des filtres atomiques sur propriétaire et statut pour éviter une modification après vente. Tester deux achats concurrents et une course entre achat et modification/retrait.

## 8. Architecture et conventions

Arborescence cible, à créer progressivement ; ne pas produire de fichiers vides inutiles :

```text
vinyl-marketplace/
├── src/
│   ├── config/database.js
│   ├── models/{User,Listing}.js
│   ├── routes/{auth,user,listing}.routes.js
│   ├── controllers/{auth,user,listing}.controller.js
│   ├── services/{auth,listing,purchase}.service.js
│   ├── middlewares/{auth,validation,error}.middleware.js
│   ├── validators/{auth,listing}.validator.js
│   ├── sockets/socket.js
│   ├── utils/AppError.js
│   ├── app.js
│   └── server.js
├── tests/
├── docs/
│   ├── database-model.md
│   ├── api-routes.md
│   └── progress.md
├── .env                 # local, jamais versionné
├── .env.example         # valeurs fictives, versionné
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

Flux : client → route → middlewares auth/validation → controller → service → model → MongoDB → réponse HTTP. Une route associe méthode/URL/handlers ; le controller traite HTTP ; le service applique les règles métier ; le model gère le schéma et l'accès aux données. Pas de dépendance HTTP dans les services. Éviter les couches qui ne font que transmettre sans valeur ajoutée ; commencer simple. Les repositories sont facultatifs, utiles uniquement si besoin réel (par exemple transition mémoire vers DB).

Séparer `app.js` (construction/export d'Express, routes, middlewares) et `server.js` (connexion DB, serveur HTTP, sockets, écoute). Attendre la connexion MongoDB avant d'accepter des requêtes à partir de S2 ; arrêter proprement en cas d'échec au démarrage. Middleware 404 puis middleware d'erreur global. Avec Express 4, propager les rejets async à `next` via wrapper ou try/catch ; Express 5 sait propager les rejets des handlers qui retournent une Promise. Vérifier la version installée. Une seule réponse par requête.

Variables proposées : `PORT`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `NODE_ENV`. Vérifier celles nécessaires à la séance ; `.env.example` sans secret réel, `.gitignore` excluant `.env`, variantes locales et `node_modules/`. Préserver le lockfile. Fournir scripts `start`, `dev` et `test` lorsque pertinents. Respecter `const` par défaut, `let` si réaffectation, noms explicites, fonctions courtes, style cohérent, commentaires sur les raisons/non-évidences, pas de code mort.

## 9. Synchrone, asynchrone et concurrence

- Synchrone : validation de format, comparaison, calcul simple, transformation JSON, fonctions pures et rapides. Ne pas ajouter `async` sans raison.
- Asynchrone : connexion DB, CRUD MongoDB, bcrypt.hash/compare, accès fichiers/réseau, services externes. Préférer `async/await`, retourner/attendre les Promises et propager les erreurs au bon niveau. Éviter les opérations bloquantes dans les handlers (lecture fichier sync, hash sync, grosses boucles CPU).
- Séquentiel si dépendance : hacher puis créer l'utilisateur ; écrire l'achat puis notifier. Parallèle (`Promise.all`) pour opérations indépendantes, par exemple lire mes achats et mes annonces. Limiter la concurrence si nécessaire ; `Promise.all` n'est pas une transaction et ne rend pas les écritures atomiques.
- Attention : `async` ne rend pas un calcul CPU non bloquant. Ne pas utiliser de `forEach(async ...)` si le résultat doit être attendu. Utiliser `for...of` + `await` ou `Promise.all` sur `map` selon le besoin. Ne pas oublier les erreurs des tâches et événements asynchrones.
- Expliquer le choix pour les nouvelles opérations significatives et tester les situations concurrentes critiques.

## 10. Temps réel — S4

Minimum V1 : événement `listing:sold` envoyé au vendeur connecté après validation de l'achat. Avec Socket.IO, rattacher la socket à une room utilisateur à partir d'une identité JWT vérifiée côté serveur ; avec `ws`, gérer un registre de connexions authentifiées équivalent. Ne jamais accepter un `userId` non vérifié pour l'abonnement. Ne pas diffuser les données privées à tous les clients. Événements `connection`/`disconnect` selon la bibliothèque ; `listing:updated` éventuel en bonus.

Payload proposé : `{ listingId, status: 'sold', amount, purchasedAt }` (aucun hash, email ni token ; amount en centimes). Documenter le protocole et le test avec deux clients, dont un non autorisé. La vente reste valide si le vendeur est hors ligne ou si l'envoi du socket échoue après persistance ; ne pas annuler ou réessayer l'achat pour un échec de notification. Le vendeur retrouve l'achat via ses annonces. Pas de promesse de livraison durable des événements sans mécanisme spécifique.

## 11. Roadmap ordonnée et critères de passage

Suivre les séances réelles ; la répartition sur deux semaines est indicative, sans dates inventées. Conserver l'état dans `docs/progress.md` (séance, tâches, décisions, tests, blocages, prochaine étape), sans cocher avant validation.

| Séance | Travail | Critère de passage |
|---|---|---|
| S0 — JavaScript / conception | Synthèse, périmètre, MCD/ERD, schémas MongoDB, règles, contrat API, revue async, exercices S0 si demandés | Conception V1 cohérente, hypothèses identifiées |
| S1 — Node.js & Express | Dépôt, npm, Express, config de base, routes REST CRUD en mémoire, fixtures, premiers tests et erreurs | API HTTP en mémoire fonctionnelle ; aucune dépendance MongoDB requise pour S1 |
| S2 — Databases | Connexion MongoDB, schémas, index, remplacement du stockage mémoire, données de test | CRUD persistant après redémarrage, contrat conservé |
| S3 — Robust API | Inscription/login, bcrypt, JWT, validation, droits, profils, achats atomiques, erreurs centralisées | Auth et règles métier testées, y compris concurrence |
| S4 — WebSockets | Intégration serveur temps réel, auth socket, événement vente | Vendeur notifié et autre client non destinataire, achat persistant |
| S5 — Events & Streams | Rattrapage socle, événements/streams ; export CSV si temps | Socle stabilisé ; bonus seulement si pertinent |
| S6 — Free session | Consolidation, cas limites, bonus ciblés, refactor raisonnable | Tests et documentation à jour |
| S7 — Exploration & final | Finalisation, README, modèle/contrat, clone neuf, démo | Projet reproductible et démontrable |

S1 utilise un stockage en mémoire et des identités fictives éventuelles pour expérimenter ; ne pas présenter cette version comme sécurisée et retirer tout mécanisme de confiance fictive avant la livraison. Concevoir les contrats finaux sans implémenter prématurément toutes les couches. À chaque séance, intégrer les nouvelles consignes de cours puis adapter le plan.

## 12. Tests, Git et qualité de livraison

Tester chaque route (Postman/Bruno, curl et/ou tests automatisés avec Node test runner/Supertest). Tests automatisés recommandés même si le cours les classe comme extra. Utiliser une base de test dédiée, jamais la base de production ; isoler les fixtures et ne nettoyer que les données explicitement dédiées aux tests. Ne jamais exécuter de commande destructive sur une base inconnue. Vérifier que les tests n'acceptent pas à tort des résultats simulés pour les fonctionnalités réellement MongoDB/WebSockets.

Scénarios minimum à valider avant livraison :

- Inscription valide, email invalide/dupliqué (y compris simultané), login valide/invalide, aucune fuite de hash.
- Consultation publique, détail connu/inconnu, identifiant invalide, annonce retirée masquée.
- Création valide, prix/données invalides, token manquant/invalide/expiré, champs serveur injectés.
- Modification/retrait par propriétaire, refus pour autre utilisateur, refus après vente.
- Achat valide, achat de sa propre annonce refusé, annonce indisponible, double achat successif, deux requêtes d'achat simultanées : exactement une réussite et un achat enregistré. Vérifier également l'intégrité face à une modification de prix concurrente.
- Historique achats/ventes correct et privé, redémarrage sans perte de données.
- Socket vendeur reçoit l'événement après l'écriture ; socket d'un autre utilisateur ne le reçoit pas ; vendeur hors ligne peut consulter la vente plus tard.
- Erreurs HTTP cohérentes, serveur stable, démarrage avec configuration valide et message clair si configuration/DB indisponible.

Git : branche `main` stable ; branches par fonctionnalité (`feature/project-init`, `feature/listings-crud`, `feature/mongodb`, `feature/authentication`, `feature/purchase`, `feature/websocket`). Petits commits lisibles (`feat: ...`, `fix: ...`, `test: ...`, `docs: ...`, `chore: ...`). Respecter les branches du binôme ; pas de reset/force-push ni de suppression de travail. Ne pas exposer de secrets dans les commits, logs ou documentation.

## 13. Bonus et priorités

Ne commencer les bonus que si le socle est validé ou si un bonus contribue directement à sa sécurité/testabilité. Choisir en fonction du temps, de l'intérêt pédagogique et des consignes S5-S7, pas uniquement de la quantité.

Priorité haute : collection Bruno/Postman, filtres/recherche, pagination/tri, Swagger/OpenAPI, tests d'intégration et CI GitHub Actions, Dockerfile/Docker Compose, auth des sockets (nécessaire pour les notifications privées même si bonus au barème).

Priorité moyenne : access/refresh tokens et expiration, import/export CSV avec Streams, upload de pochettes via multer (taille/type/stockage contrôlés), wishlist et alertes d'artistes, migrations de données.

Priorité basse pour V1 : rôle admin/modération, messagerie complète, offres/contre-offres. Si choisis, revoir modèle et contrats avant codage. Ne pas ajouter de paiement réel, frontend ou microservices sans demande.

## 14. Definition of Done et livrables

Une fonctionnalité est terminée seulement si son comportement nominal et ses erreurs sont vérifiés, ses droits respectés, ses données cohérentes, son code lisible et son contrat documenté. Signaler les limites non testées au lieu de déclarer un succès global.

Livraison finale attendue : dépôt Git organisé, API REST Express, MongoDB persistant, inscription/login et contrôle des accès, CRUD des annonces, achat (ou offre si décision modifiée), WebSockets, MCD/ERD, modèle documentaire, contrat API, README (prérequis, installation, variables, commandes de lancement/test, scénarios de démo), `.env.example`, suivi de progression. Ajouter seulement les bonus réellement implémentés et testés. Vérifier la procédure depuis un clone propre avec une configuration locale de test, sans supprimer le travail existant.

Démo conseillée : créer deux utilisateurs, connecter le vendeur au socket, publier un vinyle, consulter publiquement, refuser une modification par l'acheteur, acheter, constater la notification, refuser un second achat, consulter l'historique et confirmer la persistance. Être capable d'expliquer le modèle imbriqué, l'authentification, `async/await`, les erreurs et l'atomicité.

Si demandé de commencer le projet depuis zéro : commencer par S0 (conception et documents), puis initialiser S1 seulement, avec données mémoire. Ne pas développer automatiquement S2 à S7 ni présumer que des documents ou outils non présents existent.
