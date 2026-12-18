# Vinyl Marketplace

API REST Node.js et Express 5 pour une marketplace de vinyles. Étape S5 avec MongoDB local, bcrypt, JWT, WebSockets (ws) et export CSV. Achat direct simulé sans paiement. Ne pas exposer cette version sur Internet.

## 1. Préparer Node.js dans WSL

Depuis la racine du dépôt, utiliser Node.js 24 LTS avec npm dans le même terminal WSL. Si nvm est déjà installé, utiliser `nvm install 24` puis `nvm use 24`. Sinon, installer Node 24 pour Linux depuis [Node.js](https://nodejs.org/en/download).

```bash
node -v
npm -v
npm ci
cp -n .env.example .env
```

Sur un nouveau clone, générer le secret local une seule fois après la copie du fichier. La commande suivante remplit uniquement une ligne JWT_SECRET vide.

```bash
sed -i "s/^JWT_SECRET=$/JWT_SECRET=$(openssl rand -hex 32)/" .env
```

Si le .env date de S2 et que cette ligne manque, ajouter une ligne vide `JWT_SECRET=` avant cette commande. La durée par défaut est `JWT_EXPIRES_IN=1h`. Le fichier .env reste local. Modifier PORT si 3000 est occupé.

## 2. Vérifier MongoDB dans WSL

Les commandes suivantes supposent mongod et mongosh installés dans WSL. Vérifier si une instance répond déjà.

```bash
mongod --version
mongosh --version
mongosh 'mongodb://127.0.0.1:27017/?serverSelectionTimeoutMS=2000' --quiet --eval 'db.runCommand({ping:1})'
```

Si le résultat contient ok: 1, garder cette instance si elle est dédiée au développement. En cas de ECONNREFUSED, ouvrir un terminal WSL dédié et démarrer MongoDB sans systemd. Stocker les données dans le système de fichiers Linux, hors du dépôt et de OneDrive.

```bash
mkdir -p "$HOME/.local/share/vinyl-marketplace/mongodb"
mongod --dbpath "$HOME/.local/share/vinyl-marketplace/mongodb" --bind_ip 127.0.0.1 --port 27017
```

Laisser le terminal ouvert. Dans un autre terminal, vérifier la connexion.

```bash
mongosh 'mongodb://127.0.0.1:27017/vinyl_marketplace' --quiet --eval 'db.runCommand({ping:1})'
```

Le ping vérifie seulement la connexion. Le serveur Express attend MongoDB, initialise les collections et leurs index. Arrêter son propre processus mongod avec Ctrl+C puis réutiliser le même dbpath au prochain lancement. Réserver cette configuration à une machine de développement de confiance.

## 3. Tester et lancer Express

```bash
npm test
npm run dev
```

Le mode dev redémarre automatiquement après chaque modification. Utiliser `npm start` pour un lancement simple. Arrêter avec Ctrl+C.

### Démonstration avec deux comptes

Dans un second terminal Bash, exécuter ce scénario sur une instance locale de développement. Chaque exécution crée deux comptes et une annonce persistante. Les mots de passe et jetons restent dans les variables du terminal. Les réponses privées utilisent le jeton du compte connecté.

```bash
api=http://127.0.0.1:3000/api/v1
field() { node -pe "JSON.parse(require('node:fs').readFileSync(0,'utf8')).$1"; }
create_account() {
  local email="$1-$(openssl rand -hex 6)@example.invalid"
  local password="$(openssl rand -hex 16)"
  curl -fsS "$api/auth/register" --json "{\"username\":\"$1\",\"email\":\"$email\",\"password\":\"$password\"}" >/dev/null || return 1
  curl -fsS "$api/auth/login" --json "{\"email\":\"$email\",\"password\":\"$password\"}" | field token
}
seller=$(create_account Seller)
buyer=$(create_account Buyer)
printf '%s\n' "$seller" | npm run --silent listen &
```

Attendre la ligne `Connected. Waiting for sales.` avant de continuer dans le même terminal. Le client lit le JWT du vendeur sur son entrée standard et reste actif en arrière-plan. Pour vérifier manuellement la confidentialité, ouvrir également un client WebSocket avec un autre compte dans un outil acceptant les en-têtes HTTP. Utiliser `ws://127.0.0.1:3000/api/v1/ws` et `Authorization: Bearer <token>`. Seul le vendeur doit recevoir la vente. Les tests automatisés réalisent cette vérification avec trois connexions.

```bash
curl -fsS "$api/auth/me" -H "Authorization: Bearer $seller"
id=$(curl -fsS "$api/listings" -H "Authorization: Bearer $seller" \
  --json '{"vinyl":{"title":"Blue","artist":"Joni Mitchell"},"price":1800,"condition":"NM"}' | field id)
curl -i "$api/listings/$id"
curl -i -X PATCH "$api/listings/$id" -H "Authorization: Bearer $buyer" --json '{"price":1}'
curl -i -X POST "$api/listings/$id/purchase" -H "Authorization: Bearer $buyer"
curl -i -X POST "$api/listings/$id/purchase" -H "Authorization: Bearer $buyer"
curl -i "$api/users/me/purchases" -H "Authorization: Bearer $buyer"
curl -i "$api/users/me/listings" -H "Authorization: Bearer $seller"
```

Le détail public répond 200. La modification par l'acheteur renvoie 403. Le premier achat renvoie 201 avec un montant de 1800 centimes et le second 409. Les deux historiques privés renvoient 200. Le client affiche un seul événement `listing:sold`. Arrêter le serveur avec Ctrl+C dans le premier terminal pour déconnecter les clients. Le JWT expire après une heure par défaut. Les ventes hors ligne restent accessibles par l'historique.

Pour tester uniquement la partie temps réel sur une base temporaire, exécuter depuis la racine du dépôt avec MongoDB actif.

```bash
npm test -- --test-name-pattern='WebSocket|seller connections'
```

### Exporter ses annonces et ses ventes

Dans le terminal de la démonstration, conserver les variables `api` et `seller` et laisser le serveur actif. Les commandes suivantes affichent les annonces puis enregistrent uniquement les ventes dans un fichier temporaire privé.

```bash
curl -fsS "$api/users/me/listings.csv" -H "Authorization: Bearer $seller"
sales_file=$(mktemp --suffix=.csv)
curl -fsS "$api/users/me/listings.csv?status=sold" -H "Authorization: Bearer $seller" -o "$sales_file" && cat "$sales_file"
```

Le fichier UTF-8 utilise la virgule comme séparateur. Les montants sont en centimes EUR, les dates en UTC. Utiliser `?status=available` pour les annonces disponibles. Le vendeur ne voit que ses données, hors annonces retirées. Une apostrophe précède les textes commençant par un caractère de formule pour limiter leur interprétation dans un tableur.

Pour lancer les seuls tests d'export avec MongoDB actif, utiliser `npm test -- --test-name-pattern=CSV`.

## 4. Contrôler la persistance

Dans Compass, actualiser la connexion locale puis ouvrir `vinyl_marketplace`. Actualiser users et listings après la démonstration. Un ancien vendeur S2 peut rester visible, sans accès de connexion. Arrêter Express avec Ctrl+C, relancer `npm run dev` puis vérifier que GET /api/v1/listings/:id retourne toujours l'annonce vendue. La liste publique exclut les annonces vendues. Seules les annonces disponibles peuvent être retirées.

Les tests nécessitent MongoDB local sur 127.0.0.1:27017. Chaque exécution crée et nettoie sa propre base vinyl_test_<UUID>, indépendamment de MONGODB_URI. Ne jamais utiliser un serveur de production pour ces essais.

## 5. Rechercher des vinyles
Le catalogue public accepte artist, genre, maxPrice, sort, order, page
et limit. Les filtres de texte sont exacts et sensibles à la casse.
maxPrice est exprimé en centimes EUR. Le tri est stable à données fixes.
```bash
url=http://127.0.0.1:3000/api/v1/listings
curl -i "$url"
curl -i "$url?artist=Daft%20Punk&maxPrice=2500"
curl -i "$url?sort=price&order=asc&page=1&limit=10"
curl -i "$url?limit=51"
```
Les trois premiers appels répondent 200 avec un tableau, éventuellement
vide. Le dernier répond 400 avec le code INVALID_QUERY.
Le contrat détaillé figure dans [docs/api-routes.md](docs/api-routes.md).

## Conception

Consulter le [modèle](docs/database-model.md), le [contrat API](docs/api-routes.md) et le [suivi des séances](docs/progress.md).
