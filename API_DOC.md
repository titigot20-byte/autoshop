# API Revendeur — Documentation

Cette API permet de gérer des produits, du stock, et des soldes clients, à brancher sur ton propre
bot Telegram ou une IA. Toutes les requêtes nécessitent le header :

```
X-API-Key: TA_CLE_API
```

URL de base : celle donnée par l'admin (variable `API_BASE_URL`), ex: `http://localhost:8000`.

## Format du stock (texte)

Un item de stock peut contenir plusieurs lignes. Pour ajouter plusieurs items en une seule requête,
sépare-les avec une ligne contenant uniquement `()` :

```
login1:motdepasse1
note: valable 30 jours
()
login2:motdepasse2
```

→ ça crée 2 items distincts, chacun livré à un client différent lors d'une vente.

## Endpoints

### `GET /me`
Infos sur ton compte revendeur.

### `GET /categories`
Liste toutes les catégories. Réponse : `[{"id": "...", "name": "..."}]`

### `POST /categories`
Body : `{"name": "Comptes Netflix"}`

### `GET /products?category_id=...` (paramètre optionnel)
Liste les produits (et leur quantité de stock restante).

### `POST /products`
Body : `{"name": "Compte Netflix 1 mois", "category_id": "...", "price": 4.99}`

### `GET /products/:productId`
Détail d'un produit.

### `POST /products/:productId/stock`
Ajoute du stock. Body : `{"text": "item1\n()\nitem2"}`

### `GET /users/:telegramId/balance`
Solde d'un client (en €).

### `POST /users/:telegramId/balance`
Crédite ou débite un solde. Body : `{"amount": 5}` (positif = crédit, négatif = débit).

### `POST /sell`
Vend un produit à un client : déduit son solde, retire un item du stock et le retourne.
Body : `{"telegram_id": 123456789, "product_id": "..."}`
Réponse : `{"product_name": "...", "price": 4.99, "content": "login2:motdepasse2"}`
→ à toi de renvoyer ce `content` au client depuis ton propre bot.

## Exemple d'utilisation avec une IA

Tu peux donner ce fichier en contexte à une IA (ex: Claude, GPT) connectée à ton bot Telegram, avec
une instruction du type :

> "Tu gères un shop Telegram. Quand un client demande à acheter un produit, appelle `GET /products`
> pour trouver le bon `product_id`, vérifie son solde avec `GET /users/:telegramId/balance`, puis
> appelle `POST /sell` pour finaliser la vente et renvoie-lui le contenu reçu."

## Lancer le serveur API (pour l'admin du projet)

```bash
npm run api
```

Pense à le mettre derrière un reverse proxy HTTPS (nginx + certbot, ou un service comme Render/Fly.io)
si tu veux que des revendeurs externes puissent y accéder en production.
