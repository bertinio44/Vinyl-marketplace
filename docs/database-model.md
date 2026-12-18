# Modèle MongoDB

Achat direct simulé, un exemplaire par annonce, sans paiement réel.

## MCD

```mermaid
erDiagram
    USER ||--o{ LISTING : publishes
    USER ||--o{ PURCHASE : makes
    LISTING ||--|| VINYL : describes
    LISTING ||--o| PURCHASE : results_in
    USER ||--o{ CHAT : initiates
    USER ||--o{ CHAT : sells
    LISTING ||--o{ CHAT : concerns
    CHAT ||--o{ MESSAGE : contains
    USER ||--o{ MESSAGE : writes
```

Un utilisateur peut vendre et acheter plusieurs disques. Chaque annonce a un seul vendeur et décrit un disque propre à cette annonce. Elle peut donner lieu à un seul achat, par un seul autre utilisateur.

## Stockage MongoDB

Quatre collections. Les références aux comptes évitent de recopier leurs données privées. La description du disque suit le cycle de vie de l'annonce. Imbriquer l'achat permet d'enregistrer la vente et son montant en une seule écriture. Des offres multiples imposeraient de revoir cette cardinalité.

Champs requis sauf mention contraire. Les collections users et listings portent un `_id` ObjectId et des dates `createdAt` et `updatedAt` gérées par le serveur.

| Collection | Champ | Type et contraintes proposées |
|---|---|---|
| users | username | String, 1 à 50 caractères |
| users | email | String, format email, espaces externes retirés, minuscules, 254 caractères maximum |
| users | passwordHash | String, jamais exposé |
| listings | sellerId | ObjectId vers users, immuable |
| listings | vinyl | Objet imbriqué |
| listings | vinyl.title, vinyl.artist | String, 1 à 150 caractères chacun |
| listings | vinyl.genre, vinyl.format | String facultatif, respectivement 60 et 30 caractères maximum |
| listings | vinyl.releaseYear | Number facultatif, entier entre 1900 et l'année courante |
| listings | price | Number, entier sûr positif en centimes EUR, zéro exclu |
| listings | condition | String parmi M, NM, VG+, VG, G+, G, F, P |
| listings | description | String facultatif, 2 000 caractères maximum |
| listings | status | String, available par défaut, sold ou deleted |
| listings | purchase | null par défaut, objet obligatoire uniquement si sold |
| listings | purchase.buyerId | ObjectId vers users, différent de sellerId |
| listings | purchase.amount | Number, copie exacte du prix en centimes lors de la vente |
| listings | purchase.purchasedAt | Date du serveur |

Les textes requis restent non vides après retrait des espaces externes. Les trois champs d'achat sont indissociables.

## Écritures concurrentes

- Seul le vendeur peut modifier ou retirer une annonce. Filtrer chaque écriture par identifiant, vendeur et état available. Le retrait passe à deleted.
- Pour acheter, lire le prix en base puis conditionner la mise à jour à ce prix, à l'identifiant, à l'état available et à un vendeur différent de l'acheteur authentifié. Écrire sold et purchase ensemble. Si le prix change entre lecture et écriture, retourner 409. Un changement avant la lecture reste possible puisque le client ne confirme aucun prix.
- sold et deleted sont définitifs. Après une écriture sans correspondance, distinguer annonce absente ou retirée (404), action interdite (403) et conflit (409). Aucun nouvel essai automatique.

## Index candidats

- `users.email` unique après normalisation pour garantir l'unicité même en concurrence. Traduire E11000 sur cet index en 409.
- `listings { status: 1, createdAt: -1, _id: -1 }` pour les annonces disponibles récentes avec ordre stable à date identique.
- `listings { sellerId: 1 }` pour les annonces du vendeur et `listings { "purchase.buyerId": 1 }` pour les achats du compte. Index actifs depuis S3.

## Historique S2

En S2, le vendeur local de démonstration utilisait un ObjectId réservé et un compte sans connexion possible (marqueur ! dans passwordHash). Aucun identifiant de vendeur fourni par le client. Depuis S3, seuls les comptes inscrits peuvent publier. Les anciens documents sont conservés sans réattribution. Les tests emploient une base distincte par exécution.

## Conversations et messages

- chats contient listingId, buyerId et sellerId (ObjectId requis et immuables), createdAt et updatedAt (Date). Index unique sur listingId et buyerId. Des index séparés sur buyerId et sellerId accélèrent la liste des conversations du compte.
- messages contient chatId, from (ObjectId requis), text (String de 1 à 500 caractères après trim), createdAt (Date serveur). Index composé chatId, createdAt, _id pour la lecture chronologique. Les messages sont séparés pour que la taille du document chat reste bornée.
- Seuls les deux participants peuvent consulter et écrire. Le vendeur vient de l'annonce, l'auteur du JWT. Un acheteur potentiel peut contacter le vendeur avant tout achat. Les fils existants restent utilisables après vente ou retrait.
