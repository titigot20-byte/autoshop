# Telegram Autoshop Bot — Version Node.js

Bot Telegram de vente de produits numériques (texte) avec paiement automatique en cryptomonnaie
(Solana, Bitcoin, Litecoin, USDT ERC20/TRC20) et panel administrateur intégré + API revendeur.

Portage Node.js (Telegraf + MongoDB + Express) du projet Python d'origine — fonctionnalités identiques.

## 1. Installation

```bash
npm install
```

Il te faut aussi une instance MongoDB (locale ou gratuite sur MongoDB Atlas) :
- En local : installe MongoDB Community Server, lance-le, utilise `MONGO_URI=mongodb://localhost:27017`
- En ligne (recommandé, gratuit) : crée un cluster sur https://www.mongodb.com/cloud/atlas et récupère ton URI (`mongodb+srv://...`)

## 2. Configuration

```bash
cp .env.example .env
```

Remplis ensuite :
- `BOT_TOKEN` : via [@BotFather](https://t.me/BotFather), commande `/newbot`.
- `ADMIN_SECRET` : code secret demandé après `/admin`.
- `ADMIN_USERNAMES` : ton/tes username(s) Telegram (sans `@`), séparés par des virgules.
- `SUPPORT_USERNAMES` : déjà rempli, modifie si besoin.
- `SOL_ADDRESS`, `BTC_ADDRESS`, `LTC_ADDRESS`, `USDT_ERC20_ADDRESS`, `USDT_TRC20_ADDRESS` : tes adresses crypto.
- `ETHERSCAN_API_KEY` : nécessaire pour la vérification auto des paiements USDT ERC20 (gratuite sur etherscan.io/myapikey).
- `TRONGRID_API_KEY` : optionnel pour USDT TRC20.
- `SOLANA_RPC_URL` : RPC public par défaut, ou un RPC dédié (Helius, QuickNode...) pour plus de fiabilité.

## 3. Lancer le bot

```bash
npm start
```

## 4. Lancer l'API revendeur (optionnel, processus séparé)

```bash
npm run api
```

## 5. Comment ça marche

### Côté utilisateur
- `/start` : ID Telegram, solde, boutons **Boutique**, **Ajouter du solde**, **API revendeur**.
- **Ajouter du solde** : montant (min 1€) → choix de la crypto (SOL/BTC/LTC/USDT ERC20/TRC20) → adresse +
  montant exact à envoyer (avec décimales aléatoires uniques permettant l'identification automatique du
  paiement sur une adresse partagée). Crédit automatique dès détection sur la blockchain (vérification
  toutes les `PAYMENT_CHECK_INTERVAL` secondes). En cas d'échec → contact support → validation manuelle
  par l'admin.
- **Boutique** : catégories → produits → achat (déduction solde + livraison du texte en stock).
- **API revendeur** : affiche "Pas encore débloqué" tant que l'admin n'a pas activé l'accès ; une fois
  débloqué, affiche la clé API et la doc résumée.

### Côté admin (`/admin`)
Vérifie `@username` dans `ADMIN_USERNAMES`, puis demande `ADMIN_SECRET`. Menu :
- **📊 Statistiques**
- **➕ Ajouter catégorie** (juste un nom)
- **➕ Ajouter produit** (nom → catégorie → prix)
- **📦 Ajouter du stock** : un item peut contenir plusieurs lignes ; pour en ajouter plusieurs en une
  fois, sépare-les avec une ligne contenant uniquement `()`.
- **✅ Valider un paiement** : en cas d'échec auto-check, validation manuelle (par ID de dépôt Mongo,
  ou directement `user_id montant`).
- **🔑 Gérer API revendeur** : débloquer/régénérer ou révoquer l'accès API d'un utilisateur (par son ID Telegram).
- **👥 Gérer utilisateurs** : envoie l'ID Telegram d'un client → voir son solde et son statut, le créditer,
  le débiter, le bannir ou le débannir. Un utilisateur banni ne peut plus accéder à la boutique ni déposer
  de solde (message d'erreur explicite).
- **🗂️ Gérer catégories** : liste toutes les catégories (🟢 active / 🔴 supprimée) → supprimer (masque la
  catégorie côté boutique sans effacer les produits) ou restaurer.
- **🛍️ Gérer produits** : liste tous les produits → modifier le prix, vider le stock instantanément, recharger
  le stock en envoyant un fichier `.txt` (remplace tout l'ancien stock), supprimer/restaurer le produit.

## 6. API Revendeur

Documentation complète et exemples dans `API_DOC.md`. Résumé :
- Header requis : `X-API-Key: ta_clé`
- Endpoints : `/me`, `/categories`, `/products`, `/products/:id/stock`, `/users/:telegramId/balance`, `/sell`.
- Pensée pour être branchée sur un bot externe ou une IA (donne-lui `API_DOC.md` en contexte).

## 7. Notes importantes

- **Adresses partagées** : une seule adresse par crypto pour tout le monde → identification des paiements
  par montant exact (décimales aléatoires uniques). D'où l'insistance sur "montant exact" dans les messages.
- **Litecoin** : vérifié via l'API publique Blockcypher (gratuite mais limitée en débit).
- **APIs publiques** : Blockstream (BTC), RPC Solana public, Blockcypher (LTC) sont gratuites mais peuvent
  être lentes/rate-limitées avec beaucoup de trafic.
- **Sécurité du `.env`** : jamais commité, contient ton token bot et tes adresses.
- **Stock = livraison unique** : chaque item est retiré du stock après achat (qu'il vienne du bot ou de l'API).
- À tester avec de petits montants avant mise en prod réelle.

## 8. Structure du projet

```
telegram-autoshop-node/
├── bot.js                   # point d'entrée du bot Telegram
├── apiServer.js             # serveur API revendeur (Express)
├── config.js                # lecture du .env
├── db.js                    # accès MongoDB (driver natif)
├── keyboards.js             # claviers inline Telegram (Telegraf)
├── package.json
├── .env.example
├── API_DOC.md
├── handlers/
│   ├── start.js
│   ├── shop.js
│   ├── deposit.js
│   ├── admin.js
│   └── apiReseller.js
└── services/
    ├── prices.js             # taux de change crypto (CoinGecko)
    └── paymentChecker.js     # vérification blockchain (BTC/LTC/SOL/USDT)
```
