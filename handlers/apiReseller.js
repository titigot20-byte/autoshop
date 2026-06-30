const db = require("../db");
const config = require("../config");

async function apiInfo(ctx) {
  await ctx.answerCbQuery();
  const userId = ctx.from.id;
  const doc = await db.getApiKeyDoc(userId);

  if (!doc || doc.status !== "active") {
    await ctx.editMessageText(
      "🔑 *API Revendeur*\n\n🔒 Pas encore débloqué.\n\nContacte un administrateur pour obtenir l'accès.",
      { parse_mode: "Markdown" }
    );
    return;
  }

  const baseUrl = config.API_BASE_URL || "http://TON_SERVEUR:8000";
  const text =
    "🔑 *API Revendeur — débloqué ✅*\n\n" +
    `Ta clé : \`${doc.api_key}\`\n` +
    `URL de base : \`${baseUrl}\`\n\n` +
    "À mettre dans le header de chaque requête :\n" +
    `\`X-API-Key: ${doc.api_key}\`\n\n` +
    "Endpoints principaux :\n" +
    "• `GET /me` — infos de ton compte revendeur\n" +
    "• `GET /categories` / `POST /categories`\n" +
    "• `GET /products` / `POST /products`\n" +
    "• `POST /products/:id/stock` — ajouter du stock (texte, items séparés par une ligne `()`)\n" +
    "• `GET /users/:telegramId/balance`\n" +
    "• `POST /users/:telegramId/balance` — créditer/débiter un solde\n" +
    "• `POST /sell` — vendre un produit à un client (déduit le solde, livre un item de stock)\n\n" +
    "Tu peux brancher ça directement sur ton propre bot ou une IA : donne-lui la doc complète (`API_DOC.md`) en contexte, elle saura appeler les bons endpoints pour gérer stock et soldes automatiquement.";

  await ctx.editMessageText(text, { parse_mode: "Markdown" });
}

module.exports = { apiInfo };
