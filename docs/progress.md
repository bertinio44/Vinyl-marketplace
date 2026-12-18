# S0 — Analyse et conception à valider

## État initial

Branche main, dernier commit local af5cbbe. Le README annonce un backend REST. Le manifeste CommonJS et le verrou npm concordent (Express 5.3.0, Mongoose 9.13.4, dotenv 18.0.10). Aucun point d'entrée présent malgré la mention index.js, aucun test applicatif. Le .gitignore protège les fichiers locaux .env et autorise .env.example. Le dossier .agents est local et non suivi.

Le skill nodejs-project fournit le cadrage. Aucun support de cours ni AGENTS.md trouvé dans le dépôt. Deux semaines, 30 heures en binôme. Priorité au socle et à une démonstration reproductible.

## Besoins

Un visiteur consulte les annonces. Un compte peut publier, gérer uniquement ses propres annonces et acheter auprès d'un autre compte. Le cours laisse le choix entre achat et offres. Il demande une API Express, MongoDB persistant, des mots de passe hachés, des actions privées authentifiées, une validation des entrées, des erreurs cohérentes, une fonctionnalité WebSocket et un MCD. Aucun frontend requis.

Propositions en attente de validation du binôme — [modèle MongoDB](database-model.md), [contrat des routes](api-routes.md), architecture ci-dessous. Achat direct simulé, retrait logique, notification privée au vendeur. Reporter les bonus.

## Architecture proposée

Conserver CommonJS et Express 5. Construire progressivement les modules sous src/.

- app.js assemble Express, les routes, le traitement des routes inconnues puis des erreurs. Son export permet de tester l'application sans lancer le serveur principal.
- server.js configure HTTP et l'écoute, attend MongoDB dès S2 avant d'écouter et intègre les sockets en S4.
- routes associe les chemins aux middlewares de contrôle d'accès et de validation, puis aux controllers qui traduisent HTTP en appels métier et en réponses.
- services applique les règles métier sans dépendre de req ou res. models définit les schémas Mongoose et les opérations sur les documents en S2. Isoler l'accès mémoire en S1 pour conserver le contrat HTTP lors du changement de stockage.
- sockets gère les connexions authentifiées. Vérifier les consignes S4 avant de choisir ws ou Socket.IO.

## Synchrone et asynchrone

Garder synchrones les contrôles courts en mémoire (format, bornes du prix, comparaison d'identifiants) et les projections JSON de taille limitée. Une Promise ne rend pas un calcul lourd non bloquant.

Attendre les opérations MongoDB et utiliser les API asynchrones de bcrypt pour laisser la boucle événementielle traiter les autres clients. Hacher avant d'insérer le compte. Attendre la confirmation de vente avant de notifier. Traiter séparément les échecs de notification. Retourner les Promises des handlers pour que les rejets remontent au middleware d'erreur Express 5.

Réserver Promise.all aux opérations indépendantes, par exemple deux lectures distinctes lors d'un test. La protection contre la double vente repose sur la condition d'écriture MongoDB.

## Vérifications et suite

Inspection statique uniquement. node et npm introuvables dans le terminal. Prévoir une version Node LTS compatible avec le cours et le minimum 20.19.0 déclaré par Mongoose. Aucun test applicatif exécuté.

1. S0 — valider le mode de vente, le modèle, le contrat et l'architecture avant tout code.
2. S1 — CRUD Express en mémoire, tests HTTP nominaux et entrées invalides. Identités fictives éventuelles limitées aux exercices.
3. S2 — persistance et index sur base de test dédiée, vérification après redémarrage.
4. S3 — authentification, droits, erreurs et historique privé. Tester doublons simultanés, absence de fuite de hash, achat interdit, deux achats concurrents (un 201, un 409, une seule vente), achat face à une modification de prix ou un retrait.
5. S4 — vérifier avec deux clients que seul le vendeur reçoit la notification après écriture, puis tester le vendeur hors ligne.
6. S5 à S7 — consolidation, cas limites, documentation de lancement, clone propre et démonstration en binôme.

## S1 — Base locale en attente de validation

Feu vert pour démarrer la base du projet. Les décisions sur l'achat et les sockets restent ouvertes. Cinq routes d'annonces sous Express, Map en mémoire, vendeur fixe et annonce témoin d'un autre vendeur. Les handlers restent dans listing.routes.js tant que les opérations sont simples. Validation et accès mémoire synchrones. Les tests attendent l'écoute et les réponses HTTP de manière asynchrone.

Node 24.24.0 temporaire dans /tmp/vinyl-node, npm ci avec le verrou existant. Les tests HTTP nécessitent l'accès local bloqué dans le bac à sable. Avec cet accès, 3 tests réussis sur 3 et démarrage vérifié par GET 200. Ping MongoDB 8 réussi sur une instance isolée temporaire (27189), arrêtée ensuite. Aucun branchement MongoDB dans Express. Voir le README pour le démarrage WSL.

Prochaine étape après validation de S1 et du modèle — connecter Mongoose, remplacer le stockage mémoire et tester la persistance après redémarrage.

## S2 — Persistance MongoDB en attente de validation

La Map a été remplacée par Mongoose. Initialisation des collections et index avant écoute HTTP. Les deux initialisations indépendantes sont attendues en parallèle. Les contrôles de format restent synchrones. Les contrôleurs attendent les lectures et écritures asynchrones. Le service vérifie le vendeur et le statut dans le filtre atomique des modifications et retraits. Express 5 transmet les rejets au middleware d'erreurs. Seuls les champs publics sont renvoyés.

Six tests HTTP et MongoDB réussis sur une base isolée (CRUD, droits, entrées, unicité et confidentialité, ventes, modifications concurrentes et reconnexion). Sur la base locale de développement, vérification de users, listings, des index et du GET initial vide. Test complémentaire sur base temporaire réussi — création par POST, arrêt complet, nouveau processus et lecture par GET. En cas de MongoDB inaccessible, le processus quitte avec le code 1 avant écoute HTTP. Aucun achat ni compte réel activé.

### Préparation S3 — S3_Robust_API_Auth.pptx, 16 diapositives

- Diapositives 2 à 4 et 8 à 10 — validation manuelle avant accès aux données, services et HttpError. Les champs inconnus sont rejetés en 400 conformément au contrat initial. Les offres servent d'exemple dans le support. Le mode de vente reste à confirmer.
- Diapositives 5 à 7 et 12 — inscrire et connecter deux comptes avec bcrypt asynchrone (coût 12 dans l'exemple). Remplacer demoSeller par requireAuth écrit dans le projet pour toutes les écritures. Vérifier 401 sans identité, 403 sans droit, 409 en conflit. Utiliser GET /api/v1/auth/me conformément à la diapositive 12.
- Diapositives 6, 15 et 16 — sessions avec cookie ou JWT au choix. JWT proposé pour le client API et la future authentification WebSocket. Aucune décision imposée par le cours.
- Diapositives 11, 13 et 14 — secrets dans .env, erreurs filtrées, Helmet et limitation du débit facultatifs. Préparer une collection Bruno versionnée pour démontrer les parcours de deux utilisateurs sans frontend.

## S3 — Authentification et achat direct en attente de validation

Le vendeur fictif a été retiré du code sans suppression de données. Le projet retient le JWT Bearer parmi les deux options du support pour partager ensuite la vérification d'identité avec les WebSockets. Signature HS256, expiration obligatoire et contrôle du compte en base. La durée par défaut est une heure. Le secret aléatoire local reste dans .env.

La validation de formats, la projection des réponses et les opérations HMAC sur de petits jetons restent synchrones. bcrypt.hash et bcrypt.compare utilisent leur API asynchrone au coût 12 pour ne pas bloquer les autres requêtes. Le hachage précède l'insertion. Les accès MongoDB sont attendus. La vente vérifie disponibilité, vendeur et prix dans une écriture conditionnelle sur une seule annonce. Promise.all lance des requêtes concurrentes dans les tests pour vérifier cette protection.

Après correction d'une erreur de syntaxe dans le fichier de tests, npm test a réussi les dix scénarios sur une base MongoDB locale dédiée. Couverture des droits, identités, doublons, limites bcrypt, historiques privés, ventes concurrentes, changements de prix et retraits. Aucun accès WebSocket en S3. Bruno, Helmet et la limitation du débit restent à évaluer. Prochaine étape après validation du binôme — notification privée du vendeur en S4.

## S4 — Notification de vente en attente de validation

Passage à S4 demandé après essai de S3. Aucun support S4 trouvé. Choix de ws pour le protocole WebSocket standard sur le port HTTP existant. Le serveur vérifie le JWT et attend la lecture du compte avant d'accepter la connexion. La sélection des destinataires dans la Map est synchrone. Après confirmation MongoDB, l'envoi réseau est asynchrone et indépendant de la réponse HTTP. Une déconnexion ne remet jamais la vente en cause.

Les 14 tests passent, dont quatre scénarios WebSocket avec clients réels. Vérification du refus de jetons invalides, de la réception uniquement par les deux connexions du vendeur, de la confidentialité face à l'acheteur, de l'expiration, de la consultation hors ligne et de la fermeture 1001. La démonstration avec npm run listen a révélé une coupure 1006 à l'arrêt, corrigée et couverte par le dernier test.

Le registre reste en mémoire dans un processus unique. Aucun rejeu des messages après déconnexion. Prochaine étape après validation — S5, événements et flux selon le support du cours.

## S5 — Événements et flux en attente de validation

Aucun support S5 trouvé dans le dépôt. Choix pédagogique fondé sur le skill et la demande de poursuivre en backend uniquement. Aucune nouvelle dépendance. Chaque application Express utilise son EventEmitter pour émettre listing:sold après confirmation de l'achat. L'appel des abonnés est synchrone. L'envoi WebSocket reste asynchrone et indépendant du succès de la vente.

GET /api/v1/users/me/listings.csv exporte les annonces du vendeur connecté, avec filtre facultatif status. Les lignes sont formatées de manière synchrone. Un curseur MongoDB par lots de 100 et un générateur asynchrone alimentent pipeline, qui tient compte du débit de la réponse HTTP. La première lecture précède les en-têtes pour conserver le traitement des erreurs JSON. Le curseur est fermé dans finally même après interruption.

npm test — 19 tests réussis après correction d'une assertion qui exigeait des guillemets autour du nom de fichier renvoyé par Express. Trois tests d'intégration CSV sur base dédiée dont 205 annonces, deux tests unitaires avec erreurs simulées, 14 tests précédents conservés. Le README contient la démonstration curl. Prochaine étape après validation — S6, consolidation et choix des bonus.

## S6 — Consolidation et recherche dans le catalogue
- Départ et version Node [révision et version réellement utilisées]
- Contribution [travail réalisé, adaptation du guide et aide reçue]
- Décision [raison du choix des filtres et de la pagination facultative]
- Tests ciblés [commande et bilan]
- Suite complète [réussites, échecs et corrections]
- Essais manuels [réponses observées, droits et notifications]
- Limites [points ouverts et impact]
- Relecture du binôme [date et résultat, ou en attente]
- Prochaine étape [S7 après validation commune]
## Compléments S6 en parallèle du catalogue

Chat HTML limité aux comptes connectés, présence et messages temporaires sans collection supplémentaire. Le serveur attend la vérification du JWT et du compte avant la connexion. Le routage local est synchrone et les écritures WebSocket asynchrones. Le canal de vente reste distinct. Support du professeur sur les WebSockets encore absent lors de cette révision.

Après correction de la synchronisation du test de présence, npm test donne 20 réussites sur 20. Essai Chromium réussi avec deux onglets et messages dans les deux sens. Les tests emploient des bases temporaires.

Dockerfile et Compose pour Node 24 et MongoDB 8 avec volume dédié. docker compose config --quiet réussi. Le moteur Docker local est arrêté et sudo demande un mot de passe. Construction, démarrage et persistance du volume à vérifier avant validation. Travaux du binôme sur le catalogue encore à intégrer.

## Relecture du support S4

Lecture des 12 diapositives de S4_WebSockets.pptx fourni hors dépôt. Le chat temporaire diffère de l'exercice de la diapositive 11. Voir [la proposition de migration](chat-design.md) pour le modèle, le contrat et les tests à prévoir. Validation du binôme en attente avant modification des collections et du protocole.

## Migration S4 validée pour implémentation — Pug et Socket.IO

Remplacement du chat temporaire par des conversations privées persistantes par annonce. Le serveur partage son port avec Socket.IO, stocke io dans Express et vérifie le JWT. Les routes et join_room partagent le contrôle des participants. Le POST attend l'enregistrement du message avant new_message. Les ventes gardent leurs notifications privées. Le rendu Pug et les assets sont inclus dans le Dockerfile.

Les contrôles de format et la projection JSON sont synchrones. Les accès MongoDB et HTTP sont asynchrones. Le navigateur charge annonces et conversations en parallèle puis rejoint la room avant de charger l'historique pour éviter les messages manqués. Les identifiants servent à dédupliquer.

Le premier lancement a trouvé MongoDB arrêté. Sur une instance temporaire dédiée, npm test a réussi les 20 tests. Vérifications avec deux acheteurs sur une annonce, interdiction d'accès croisé, usurpation refusée, historique après redémarrage du serveur HTTP et notification de vente. Un essai Chromium à deux comptes a validé Pug, les échanges bidirectionnels en texte brut et la récupération après rechargement. docker compose config --quiet réussi. Le moteur Docker reste indisponible pour la construction et le lancement. Le catalogue du binôme reste à intégrer.
