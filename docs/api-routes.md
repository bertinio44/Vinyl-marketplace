# Contrat REST V1 — S6

Les seize routes sont disponibles. La connexion renvoie un JWT signé en HS256, valable une heure par défaut. Achat direct simulé sans paiement.

Préfixe `/api/v1`. JSON sauf 204 sans corps et téléchargement CSV. Le catalogue public et l'export CSV acceptent des paramètres de requête. Chaque `:id` désigne un ObjectId d'annonce sérialisé. Accès privé par `Authorization: Bearer <token>` vérifié, identité extraite du token. Les exemples utilisent des identifiants abrégés.

| Méthode et chemin | Accès | Corps | Succès et exemple | Erreurs propres à la route |
|---|---|---|---|---|
| POST /auth/register | Public | username, email, password | 201 Profile | 400, 409 email pris |
| POST /auth/login | Public | email, password | 200 `{"token":"…"}` | 400, 401 identifiants incorrects |
| GET /auth/me | Privé | Aucun | 200 Profile | 401 |
| GET /users/me/listings | Privé, vendeur courant | Aucun | 200 [Listing], hors deleted, avec purchase si vendu | 401 |
| GET /users/me/listings.csv | Privé, vendeur courant | Aucun | 200 CSV, filtre status facultatif | 400, 401 |
| GET /users/me/purchases | Privé, acheteur courant | Aucun | 200 [Receipt] | 401 |
| GET /listings | Public | Aucun | 200 [Listing], voir catalogue | 400 |
| GET /listings/:id | Public | Aucun | 200 Listing, y compris sold | 400, 404 |
| POST /listings | Privé | Publication | 201 Listing | 400 |
| PATCH /listings/:id | Privé, vendeur | Publication partielle | 200 Listing | 400, 403, 404, 409 |
| DELETE /listings/:id | Privé, vendeur | Aucun | 204 | 400, 403, 404, 409 |
| POST /listings/:id/purchase | Privé, autre utilisateur | Aucun | 201 Receipt | 400, 403, 404, 409 |

## Catalogue public

GET /api/v1/listings retourne un tableau JSON d'annonces disponibles.
Aucun jeton ni corps requis. Tous les paramètres sont facultatifs.- artist et genre, correspondance exacte sensible à la casse.
  Espaces extérieurs retirés, 1 à 150 et 1 à 60 caractères.- maxPrice, plafond inclus en centimes EUR, entier positif sûr.- sort, createdAt par défaut ou price.- order, desc par défaut ou asc. Même sens pour le départage par _id.- page, de 1 à 1000. limit, de 1 à 50.
  Fournir l'un active la pagination. Valeurs implicites 1 et 20.
  Sans les deux, tous les résultats correspondants sont renvoyés.
Les nombres utilisent uniquement les chiffres décimaux sans zéro initial.
Clé inconnue, répétée ou valeur invalide donnent HTTP 400, code INVALID_QUERY.
Aucun résultat ou page vide donne HTTP 200 avec [].
Exemple de filtre et tri sur un prix maximal de 25 EUR
GET /api/v1/listings?artist=Daft%20Punk&maxPrice=2500&sort=price&order=asc
## Conversations privées

| Méthode et chemin | Accès | Corps | Succès | Erreurs |
|---|---|---|---|---|
| POST /chats | Acheteur potentiel connecté | {"listingId":"…"} | 201 ou 200 si existante | 400, 401, 403, 404, 409 |
| GET /chats | Compte connecté | Aucun | 200 tableau de ses conversations | 401 |
| GET /chats/:chatId/messages | Membre | Aucun | 200 tableau chronologique | 400, 401, 403, 404 |
| POST /chats/:chatId/messages | Membre | {"text":"Bonjour"} | 201 message sauvegardé | 400, 401, 403, 404 |

Une conversation renvoie id, listingId, buyerId et sellerId. La liste ajoute peer (pseudo du correspondant) et vinyl. Le serveur fixe from. Les champs supplémentaires sont refusés. Texte de 1 à 500 caractères après trim. Un nouveau fil exige une annonce disponible appartenant à un autre compte. Les anciens restent ouverts.

## Export CSV privé

`GET /api/v1/users/me/listings.csv` télécharge `listings.csv` en UTF-8. Par défaut, toutes les annonces disponibles ou vendues du vendeur authentifié sont incluses. Utiliser `?status=sold` ou `?status=available` pour filtrer. Toute autre valeur, clé inconnue ou répétition est refusée (400). Jeton absent, invalide ou expiré (401). Aucune identité d'acheteur ni donnée de compte dans le fichier.

Exemple de réponse 200, montants en centimes EUR et dates UTC. Les deux dernières cellules sont vides pour une annonce disponible. Un compte sans résultat reçoit seulement la ligne de colonnes.

```csv
listingId,title,artist,condition,status,priceCents,amountCents,purchasedAt
"507f1f77bcf86cd799439011","Blue","Joni Mitchell","NM","sold","1800","1800","2026-01-01T12:00:00.000Z"
```

En cas d'erreur serveur avant le début du transfert, réponse JSON 500. Un transfert interrompu doit être retéléchargé.

## Exemples de réponses

- Profile — `{"id":"u1","username":"Lou","email":"lou@example.org"}`
- Listing — `{"id":"l1","sellerId":"u1","vinyl":{"artist":"Daft Punk","title":"Discovery"},"condition":"VG+","price":2500,"status":"available"}`
- Receipt — `{"listingId":"l1","amount":2500,"purchasedAt":"2026-01-01T12:00:00Z"}`

Les crochets indiquent un tableau, éventuellement vide. Seul le vendeur voit sur ses annonces vendues le sous-objet purchase avec amount et purchasedAt. Aucun acheteur identifié publiquement. Aucun hash dans les réponses.

## Entrées et erreurs

Publication accepte uniquement vinyl, price, condition et description facultative selon le [modèle](database-model.md). PATCH exige au moins une propriété autorisée et préserve les sous-champs omis. Refuser les champs serveur, opérateurs et types inattendus. Mot de passe à l'inscription de 8 caractères minimum et 72 octets UTF-8 maximum avec bcrypt, sans troncature.

Exemple d'erreur — `{"error":{"code":"VALIDATION_ERROR","message":"Invalid price"}}`.

400 pour entrée ou identifiant invalide, 401 sur toute route privée sans token valide, 403 pour absence de droits ou achat de sa propre annonce, 404 pour annonce inconnue ou retirée, 409 pour doublon, vente déjà réalisée ou prix modifié pendant l'achat. Toute route peut retourner 500 sans détails internes.

## Socket.IO et pages

GET /health renvoie 200 si MongoDB est connecté, sinon 503. GET /chat/ et /chat/:chatId servent le formulaire Pug sans données privées. Les requêtes REST exigent le JWT Bearer pour toutes les conversations.

Socket.IO utilise le chemin standard /socket.io/ sur le port HTTP. Passer auth.token à io(). Un JWT invalide déclenche connect_error. À expiration, le serveur déconnecte le client. Les anciennes URL /api/v1/ws et /api/v1/chat sont retirées.

- join_room reçoit chatId et une fonction de confirmation. Réponse `{"ok":true}` ou `{"ok":false,"status":403}` pour un tiers. Un ID invalide donne 400 et un fil absent 404. leave_room quitte le fil.
- new_message transporte le même objet que le POST, par exemple `{"id":"…","chatId":"…","from":"…","text":"Bonjour","createdAt":"2026-12-18T10:00:00.000Z"}`. Après reconnexion, rejoindre le fil puis relire l’historique.
- listing:sold est envoyé uniquement à la room personnelle du vendeur, par exemple `{"listingId":"…","status":"sold","amount":1800,"purchasedAt":"2026-12-18T10:00:00.000Z"}`. Une notification manquée reste consultable via les ventes du compte.
