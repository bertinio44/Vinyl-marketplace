# S4 — Messagerie par annonce

Migration validée avec Pug et Socket.IO. Source examinée — S4_WebSockets.pptx, 12 diapositives.

## Comparaison avec le cours

- Diapositives 2 à 5 et 11. Remplacer la sélection d'un compte connecté par une conversation liée à une annonce. Joindre une room Socket.IO par identifiant de conversation après vérification des droits.
- Diapositives 6 et 7. Conserver le serveur HTTP commun. Enregistrer io avec app.set et y accéder depuis req.app.get. Créer le message par POST puis diffuser new_message après acquittement de MongoDB.
- Diapositives 8 et 9. Utiliser le modèle Pug et textContent. Charger /socket.io/socket.io.js avant chat.js. Pug est utilisé dans l'exemple de rendu. La diapositive 11 ne l'impose pas.
- Diapositive 10. Les notifications de vente sont une variante plus simple. Conserver listing:sold dans une room user:<id> distincte de celles des conversations. Migrer également scripts/listen.js et ses tests vers socket.io-client pour éviter deux protocoles.

## Modèle retenu

```mermaid
erDiagram
    USER ||--o{ CHAT : initiates
    USER ||--o{ CHAT : sells
    LISTING ||--o{ CHAT : concerns
    CHAT ||--o{ MESSAGE : contains
    USER ||--o{ MESSAGE : writes
```

- chats contient listingId, buyerId et sellerId (ObjectId requis et immuables), createdAt et updatedAt. Index unique (listingId, buyerId) pour éviter deux conversations simultanées du même acheteur sur ce disque. Le vendeur vient de l'annonce. L'acheteur potentiel peut poser une question avant la vente.
- messages contient chatId et from (ObjectId requis), text (1 à 500 caractères après trim), createdAt (date serveur). Index (chatId, createdAt, _id). Une collection dédiée évite de faire grossir sans limite le document de conversation.
- Règle retenue. Ouvrir une nouvelle conversation seulement si l'annonce est disponible. Préserver les conversations existantes pour leurs deux membres après vente ou retrait. Aucun transfert des messages temporaires S4, qui ne sont pas stockés.

## Contrat retenu

Préfixe /api/v1 et authentification JWT. Les routes de création et de liste facilitent l'utilisation de la page HTML.

| Méthode et route | Entrée | Succès |
|---|---|---|
| POST /chats | {"listingId":"…"} | 201 ou 200 si la conversation existe déjà |
| GET /chats | Aucune | 200, conversations du compte uniquement |
| GET /chats/:chatId/messages | Aucune | 200, historique chronologique réservé aux membres |
| POST /chats/:chatId/messages | {"text":"Le disque est-il rayé ?"} | 201, message enregistré |

Réponse message prévue — `{"id":"…","chatId":"…","from":"…","text":"Le disque est-il rayé ?","createdAt":"2026-12-18T10:00:00.000Z"}`. Refuser les champs supplémentaires. 400 pour entrée invalide, 401 pour JWT invalide, 403 pour tiers ou auto-contact, 404 pour ressource absente, 409 pour nouvelle conversation sur annonce indisponible.

Vérifier le JWT à la connexion et couper la socket à expiration. Réutiliser la vérification d'appartenance pour join_room, GET et POST. Ne jamais autoriser le client à rejoindre directement une room utilisateur. À la reconnexion, rejoindre la room puis recharger l'historique et dédupliquer par identifiant. Le serveur fixe from. Les vérifications de forme sont synchrones. Attendre les lectures et écritures MongoDB avant diffusion. Si la diffusion échoue, le message reste accessible par GET.

## Validation prévue

Tester avec un vendeur et deux acheteurs sur la même annonce. Vérifier deux rooms isolées, refus du tiers sur GET, POST et join_room, usurpation de from, absence de doublons, persistance après redémarrage, vendeur hors ligne, JWT expiré et maintien des notifications de vente. Rejouer les tests du socle et le scénario HTML dans deux onglets.
