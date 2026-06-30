const config = require("../config");
const db = require("../db");
const kb = require("../keyboards");

function isAdminUsername(username) {
  if (!username) return false;
  return config.ADMIN_USERNAMES.includes(username.toLowerCase());
}

function requireAdmin(ctx) {
  return ctx.session.isAdmin === true;
}

// ---------- ENTRÉE /admin ----------
async function adminEntry(ctx) {
  if (!isAdminUsername(ctx.from.username)) {
    await ctx.reply("⛔ Tu n'es pas autorisé à utiliser cette commande.");
    return;
  }
  ctx.session.state = "ASK_ADMIN_SECRET";
  await ctx.reply("🔐 Entre le code secret admin :");
}

async function adminSecretCheck(ctx) {
  if (ctx.message.text.trim() !== config.ADMIN_SECRET) {
    await ctx.reply("❌ Code incorrect.");
    ctx.session.state = null;
    return;
  }
  ctx.session.isAdmin = true;
  ctx.session.state = null;
  await ctx.reply("✅ Accès admin accordé.", kb.adminMenuKb());
}

// ---------- STATS ----------
async function adminStats(ctx) {
  await ctx.answerCbQuery();
  if (!requireAdmin(ctx)) {
    await ctx.editMessageText("⛔ Session admin expirée, refais /admin.");
    return;
  }
  const s = await db.getStats();
  const text =
    "📊 *Statistiques*\n\n" +
    `👥 Utilisateurs : ${s.nbUsers}\n` +
    `🗂️ Catégories : ${s.nbCategories}\n` +
    `📦 Produits : ${s.nbProducts}\n` +
    `🧾 Commandes : ${s.nbOrders}\n` +
    `💶 Ventes totales : ${s.totalSales.toFixed(2)} €\n` +
    `💰 Solde cumulé des utilisateurs : ${s.totalBalance.toFixed(2)} €\n`;
  await ctx.editMessageText(text, { parse_mode: "Markdown", ...kb.adminMenuKb() });
}

// ---------- AJOUTER CATÉGORIE ----------
async function adminAddCatStart(ctx) {
  await ctx.answerCbQuery();
  if (!requireAdmin(ctx)) {
    await ctx.editMessageText("⛔ Session admin expirée, refais /admin.");
    return;
  }
  ctx.session.state = "ADD_CAT_NAME";
  await ctx.editMessageText("📂 Quel est le nom de la nouvelle catégorie ?");
}

async function adminAddCatName(ctx) {
  const name = ctx.message.text.trim();
  await db.createCategory(name);
  ctx.session.state = null;
  await ctx.reply(`✅ Catégorie *${name}* créée.`, { parse_mode: "Markdown", ...kb.adminMenuKb() });
}

// ---------- AJOUTER PRODUIT ----------
async function adminAddProdStart(ctx) {
  await ctx.answerCbQuery();
  if (!requireAdmin(ctx)) {
    await ctx.editMessageText("⛔ Session admin expirée, refais /admin.");
    return;
  }
  ctx.session.state = "ADD_PROD_NAME";
  await ctx.editMessageText("🛍️ Quel est le nom du produit ?");
}

async function adminAddProdName(ctx) {
  ctx.session.newProdName = ctx.message.text.trim();
  const categories = await db.listCategories();
  if (categories.length === 0) {
    ctx.session.state = null;
    await ctx.reply("⚠️ Crée d'abord une catégorie.", kb.adminMenuKb());
    return;
  }
  ctx.session.state = "ADD_PROD_CAT";
  await ctx.reply("📂 Choisis la catégorie :", kb.categoriesAdminKb(categories));
}

async function adminAddProdCat(ctx) {
  await ctx.answerCbQuery();
  const categoryId = ctx.callbackQuery.data.split("_")[1];
  ctx.session.newProdCat = categoryId;
  ctx.session.state = "ADD_PROD_PRICE";
  await ctx.editMessageText("💶 Quel est le prix en euros ? (ex: 5.99)");
}

async function adminAddProdPrice(ctx) {
  const price = parseFloat(ctx.message.text.trim().replace(",", "."));
  if (isNaN(price)) {
    await ctx.reply("❌ Prix invalide, réessaie (ex: 5.99)");
    return;
  }
  const name = ctx.session.newProdName;
  const categoryId = ctx.session.newProdCat;
  ctx.session.newProdName = null;
  ctx.session.newProdCat = null;
  ctx.session.state = null;
  await db.createProduct(name, categoryId, price);
  await ctx.reply(`✅ Produit *${name}* créé à ${price.toFixed(2)} €.`, { parse_mode: "Markdown", ...kb.adminMenuKb() });
}

// ---------- AJOUTER STOCK ----------
async function adminAddStockStart(ctx) {
  await ctx.answerCbQuery();
  if (!requireAdmin(ctx)) {
    await ctx.editMessageText("⛔ Session admin expirée, refais /admin.");
    return;
  }
  const products = await db.listAllProducts();
  if (products.length === 0) {
    await ctx.editMessageText("⚠️ Aucun produit existant.", kb.adminMenuKb());
    return;
  }
  ctx.session.state = "ADD_STOCK_CHOOSE";
  await ctx.editMessageText("📦 Choisis le produit à réapprovisionner :", kb.productsAdminKb(products));
}

async function adminAddStockChoose(ctx) {
  await ctx.answerCbQuery();
  const productId = ctx.callbackQuery.data.split("_")[1];
  ctx.session.stockProductId = productId;
  ctx.session.state = "ADD_STOCK_CONTENT";
  await ctx.editMessageText(
    "✍️ Envoie le(s) item(s) de stock à ajouter.\n\n" +
      "Chaque item peut contenir plusieurs lignes. Pour séparer deux items, mets une ligne contenant uniquement `()` entre eux.\n\n" +
      "Exemple :\n```\nlogin1:motdepasse1\ninfo supplémentaire\n()\nlogin2:motdepasse2\n```\n" +
      "→ ça créera 2 items distincts livrés à 2 clients différents.",
    { parse_mode: "Markdown" }
  );
}

async function adminAddStockContent(ctx) {
  const items = db.parseStockText(ctx.message.text);
  const productId = ctx.session.stockProductId;
  ctx.session.stockProductId = null;
  ctx.session.state = null;
  if (items.length === 0) {
    await ctx.reply("❌ Aucun item détecté, réessaie.");
    return;
  }
  await db.addStock(productId, items);
  await ctx.reply(`✅ ${items.length} item(s) ajouté(s) au stock.`, kb.adminMenuKb());
}

// ---------- VALIDER PAIEMENT MANUELLEMENT ----------
async function adminValidateStart(ctx) {
  await ctx.answerCbQuery();
  if (!requireAdmin(ctx)) {
    await ctx.editMessageText("⛔ Session admin expirée, refais /admin.");
    return;
  }
  ctx.session.state = "VALIDATE_DEPOSIT";
  await ctx.editMessageText(
    "✅ Envoie l'ID du dépôt (`_id` Mongo) à valider manuellement, ou l'ID Telegram de l'utilisateur suivi du montant en € séparés par un espace.\nEx: `123456789 10`",
    { parse_mode: "Markdown" }
  );
}

async function adminValidateContent(ctx) {
  const text = ctx.message.text.trim();
  const parts = text.split(/\s+/);
  ctx.session.state = null;

  if (parts.length === 2 && /^\d+$/.test(parts[0])) {
    const userId = parseInt(parts[0], 10);
    const amount = parseFloat(parts[1].replace(",", "."));
    if (isNaN(amount)) {
      await ctx.reply("❌ Montant invalide.");
      return;
    }
    await db.addBalance(userId, amount);
    await ctx.reply(`✅ ${amount.toFixed(2)}€ crédité manuellement à l'utilisateur ${userId}.`, kb.adminMenuKb());
    try {
      await ctx.telegram.sendMessage(userId, `✅ Ton solde a été crédité manuellement de ${amount.toFixed(2)}€ par le support.`);
    } catch {}
    return;
  }

  const deposit = await db.getDeposit(text);
  if (!deposit) {
    await ctx.reply("❌ Dépôt introuvable. Réessaie ou envoie 'user_id montant'.");
    ctx.session.state = "VALIDATE_DEPOSIT";
    return;
  }
  await db.markDepositCompleted(deposit._id);
  await db.addBalance(deposit.user_id, deposit.amount_eur);
  await ctx.reply("✅ Dépôt validé manuellement.", kb.adminMenuKb());
  try {
    await ctx.telegram.sendMessage(
      deposit.user_id,
      `✅ Ton paiement a été validé manuellement, ${deposit.amount_eur.toFixed(2)}€ ajoutés à ton solde.`
    );
  } catch {}
}

// ---------- GESTION API REVENDEUR ----------
async function adminApiStart(ctx) {
  await ctx.answerCbQuery();
  if (!requireAdmin(ctx)) {
    await ctx.editMessageText("⛔ Session admin expirée, refais /admin.");
    return;
  }
  ctx.session.state = "ASK_API_USER_ID";
  await ctx.editMessageText(
    "🔑 Envoie l'identifiant Telegram (ID numérique) de l'utilisateur pour lequel tu veux débloquer ou révoquer l'accès API revendeur."
  );
}

async function adminApiUserId(ctx) {
  const text = ctx.message.text.trim();
  if (!/^\d+$/.test(text)) {
    await ctx.reply("❌ Envoie un ID Telegram numérique valide.");
    return;
  }
  ctx.session.state = null;
  const userId = parseInt(text, 10);
  await ctx.reply(`Utilisateur ${userId} — que veux-tu faire ?`, kb.apiManageKb(userId));
}

async function adminApiGrant(ctx) {
  await ctx.answerCbQuery();
  if (!requireAdmin(ctx)) {
    await ctx.editMessageText("⛔ Session admin expirée, refais /admin.");
    return;
  }
  const userId = parseInt(ctx.callbackQuery.data.split("_")[1], 10);
  const token = await db.grantApiKey(userId);
  await ctx.editMessageText(`✅ Accès API débloqué pour ${userId}.\nClé : \`${token}\``, {
    parse_mode: "Markdown",
    ...kb.adminMenuKb(),
  });
  try {
    await ctx.telegram.sendMessage(
      userId,
      "🎉 Ton accès API revendeur a été débloqué ! Va dans le menu principal → 🔑 API revendeur pour récupérer ta clé."
    );
  } catch {}
}

async function adminApiRevoke(ctx) {
  await ctx.answerCbQuery();
  if (!requireAdmin(ctx)) {
    await ctx.editMessageText("⛔ Session admin expirée, refais /admin.");
    return;
  }
  const userId = parseInt(ctx.callbackQuery.data.split("_")[1], 10);
  await db.revokeApiKey(userId);
  await ctx.editMessageText(`🔒 Accès API révoqué pour ${userId}.`, kb.adminMenuKb());
  try {
    await ctx.telegram.sendMessage(userId, "🔒 Ton accès API revendeur a été révoqué.");
  } catch {}
}

// ---------- RETOUR MENU ADMIN ----------
async function backAdminMenu(ctx) {
  await ctx.answerCbQuery();
  if (!requireAdmin(ctx)) {
    await ctx.editMessageText("⛔ Session admin expirée, refais /admin.");
    return;
  }
  await ctx.editMessageText("🔐 Menu admin :", kb.adminMenuKb());
}

// ---------- GESTION UTILISATEURS (solde + ban) ----------
async function adminUsersStart(ctx) {
  await ctx.answerCbQuery();
  if (!requireAdmin(ctx)) {
    await ctx.editMessageText("⛔ Session admin expirée, refais /admin.");
    return;
  }
  ctx.session.state = "ASK_USER_ID_MANAGE";
  await ctx.editMessageText("👥 Envoie l'ID Telegram de l'utilisateur à gérer.");
}

async function adminUsersIdReceived(ctx) {
  const text = ctx.message.text.trim();
  if (!/^\d+$/.test(text)) {
    await ctx.reply("❌ Envoie un ID Telegram numérique valide.");
    return;
  }
  ctx.session.state = null;
  const userId = parseInt(text, 10);
  const user = await db.getUserInfo(userId);
  const balance = user ? user.balance : 0;
  const banned = user ? user.banned === true : false;
  await ctx.reply(
    `👤 Utilisateur \`${userId}\`\n💰 Solde : ${balance.toFixed(2)} €\n🚦 Statut : ${banned ? "🚫 banni" : "✅ actif"}`,
    { parse_mode: "Markdown", ...kb.userManageKb(userId, banned) }
  );
}

async function adminUserCreditStart(ctx) {
  await ctx.answerCbQuery();
  const userId = parseInt(ctx.callbackQuery.data.split("_")[1], 10);
  ctx.session.manageUserId = userId;
  ctx.session.state = "ASK_CREDIT_AMOUNT";
  await ctx.editMessageText(`➕ Quel montant créditer à l'utilisateur ${userId} ? (en €)`);
}

async function adminUserCreditAmount(ctx) {
  const amount = parseFloat(ctx.message.text.trim().replace(",", "."));
  if (isNaN(amount) || amount <= 0) {
    await ctx.reply("❌ Montant invalide.");
    return;
  }
  const userId = ctx.session.manageUserId;
  ctx.session.state = null;
  await db.addBalance(userId, amount);
  const newBalance = await db.getBalance(userId);
  await ctx.reply(`✅ ${amount.toFixed(2)}€ crédités. Nouveau solde : ${newBalance.toFixed(2)} €`, kb.adminMenuKb());
  try {
    await ctx.telegram.sendMessage(userId, `✅ Ton solde a été crédité de ${amount.toFixed(2)}€ par l'admin.`);
  } catch {}
}

async function adminUserDebitStart(ctx) {
  await ctx.answerCbQuery();
  const userId = parseInt(ctx.callbackQuery.data.split("_")[1], 10);
  ctx.session.manageUserId = userId;
  ctx.session.state = "ASK_DEBIT_AMOUNT";
  await ctx.editMessageText(`➖ Quel montant débiter à l'utilisateur ${userId} ? (en €)`);
}

async function adminUserDebitAmount(ctx) {
  const amount = parseFloat(ctx.message.text.trim().replace(",", "."));
  if (isNaN(amount) || amount <= 0) {
    await ctx.reply("❌ Montant invalide.");
    return;
  }
  const userId = ctx.session.manageUserId;
  ctx.session.state = null;
  await db.addBalance(userId, -amount); // peut aller en négatif volontairement si l'admin force le débit
  const newBalance = await db.getBalance(userId);
  await ctx.reply(`✅ ${amount.toFixed(2)}€ débités. Nouveau solde : ${newBalance.toFixed(2)} €`, kb.adminMenuKb());
  try {
    await ctx.telegram.sendMessage(userId, `ℹ️ ${amount.toFixed(2)}€ ont été débités de ton solde par l'admin.`);
  } catch {}
}

async function adminUserBan(ctx) {
  await ctx.answerCbQuery();
  const userId = parseInt(ctx.callbackQuery.data.split("_")[1], 10);
  await db.banUser(userId);
  await ctx.editMessageText(`🚫 Utilisateur ${userId} banni.`, kb.adminMenuKb());
  try {
    await ctx.telegram.sendMessage(userId, "🚫 Tu as été banni de ce bot. Contacte le support si tu penses qu'il y a une erreur.");
  } catch {}
}

async function adminUserUnban(ctx) {
  await ctx.answerCbQuery();
  const userId = parseInt(ctx.callbackQuery.data.split("_")[1], 10);
  await db.unbanUser(userId);
  await ctx.editMessageText(`✅ Utilisateur ${userId} débanni.`, kb.adminMenuKb());
  try {
    await ctx.telegram.sendMessage(userId, "✅ Tu as été débanni, tu peux à nouveau utiliser le bot.");
  } catch {}
}

// ---------- GESTION CATÉGORIES (supprimer / restaurer) ----------
async function adminManageCatsStart(ctx) {
  await ctx.answerCbQuery();
  if (!requireAdmin(ctx)) {
    await ctx.editMessageText("⛔ Session admin expirée, refais /admin.");
    return;
  }
  const categories = await db.listCategories(false);
  if (categories.length === 0) {
    await ctx.editMessageText("⚠️ Aucune catégorie existante.", kb.adminMenuKb());
    return;
  }
  await ctx.editMessageText("🗂️ Catégories (🟢 active / 🔴 supprimée) :", kb.categoriesManageKb(categories));
}

async function adminManageCatChoose(ctx) {
  await ctx.answerCbQuery();
  const catId = ctx.callbackQuery.data.split("_")[1];
  const cat = await db.getCategory(catId);
  if (!cat) {
    await ctx.editMessageText("Catégorie introuvable.", kb.adminMenuKb());
    return;
  }
  await ctx.editMessageText(`🗂️ Catégorie : *${cat.name}*`, {
    parse_mode: "Markdown",
    ...kb.categoryActionsKb(catId, cat.active),
  });
}

async function adminCatDelete(ctx) {
  await ctx.answerCbQuery();
  const catId = ctx.callbackQuery.data.split("_")[1];
  await db.deleteCategory(catId);
  await ctx.editMessageText("🗑️ Catégorie supprimée (les produits associés restent en base mais ne sont plus visibles côté boutique).", kb.adminMenuKb());
}

async function adminCatRestore(ctx) {
  await ctx.answerCbQuery();
  const catId = ctx.callbackQuery.data.split("_")[1];
  await db.restoreCategory(catId);
  await ctx.editMessageText("♻️ Catégorie restaurée.", kb.adminMenuKb());
}

// ---------- GESTION PRODUITS (prix / stock / supprimer / restaurer) ----------
async function adminManageProdsStart(ctx) {
  await ctx.answerCbQuery();
  if (!requireAdmin(ctx)) {
    await ctx.editMessageText("⛔ Session admin expirée, refais /admin.");
    return;
  }
  const products = await db.listAllProducts(false);
  if (products.length === 0) {
    await ctx.editMessageText("⚠️ Aucun produit existant.", kb.adminMenuKb());
    return;
  }
  await ctx.editMessageText("🛍️ Produits (🟢 actif / 🔴 supprimé) :", kb.productsManageKb(products));
}

async function adminManageProdChoose(ctx) {
  await ctx.answerCbQuery();
  const productId = ctx.callbackQuery.data.split("_")[1];
  const product = await db.getProduct(productId);
  if (!product) {
    await ctx.editMessageText("Produit introuvable.", kb.adminMenuKb());
    return;
  }
  await ctx.editMessageText(
    `🛍️ *${product.name}*\n💶 Prix : ${product.price.toFixed(2)} €\n📦 Stock : ${product.stock.length}`,
    { parse_mode: "Markdown", ...kb.productActionsKb(productId, product.active) }
  );
}

async function adminProdDelete(ctx) {
  await ctx.answerCbQuery();
  const productId = ctx.callbackQuery.data.split("_")[1];
  await db.deleteProduct(productId);
  await ctx.editMessageText("🗑️ Produit supprimé (plus visible côté boutique).", kb.adminMenuKb());
}

async function adminProdRestore(ctx) {
  await ctx.answerCbQuery();
  const productId = ctx.callbackQuery.data.split("_")[1];
  await db.restoreProduct(productId);
  await ctx.editMessageText("♻️ Produit restauré.", kb.adminMenuKb());
}

async function adminProdPriceStart(ctx) {
  await ctx.answerCbQuery();
  const productId = ctx.callbackQuery.data.split("_")[1];
  ctx.session.priceProductId = productId;
  ctx.session.state = "ASK_NEW_PRICE";
  await ctx.editMessageText("✏️ Nouveau prix en euros ? (ex: 7.99)");
}

async function adminProdPriceReceived(ctx) {
  const price = parseFloat(ctx.message.text.trim().replace(",", "."));
  if (isNaN(price) || price < 0) {
    await ctx.reply("❌ Prix invalide.");
    return;
  }
  const productId = ctx.session.priceProductId;
  ctx.session.state = null;
  await db.setProductPrice(productId, price);
  await ctx.reply(`✅ Nouveau prix : ${price.toFixed(2)} €`, kb.adminMenuKb());
}

async function adminProdClear(ctx) {
  await ctx.answerCbQuery();
  const productId = ctx.callbackQuery.data.split("_")[1];
  await db.clearStock(productId);
  await ctx.editMessageText("🧹 Stock vidé.", kb.adminMenuKb());
}

async function adminProdReloadStart(ctx) {
  await ctx.answerCbQuery();
  const productId = ctx.callbackQuery.data.split("_")[1];
  ctx.session.reloadProductId = productId;
  ctx.session.state = "RELOAD_STOCK_FILE";
  await ctx.editMessageText(
    "📤 Envoie un fichier *.txt* contenant le nouveau stock (remplace l'ancien en entier).\n\n" +
      "Format : un item par bloc, séparé par une ligne contenant uniquement `()` si plusieurs lignes par item.",
    { parse_mode: "Markdown" }
  );
}

async function adminProdReloadFileReceived(ctx) {
  const productId = ctx.session.reloadProductId;
  ctx.session.state = null;
  ctx.session.reloadProductId = null;

  if (!ctx.message.document) {
    await ctx.reply("❌ Envoie un fichier .txt valide.");
    return;
  }

  try {
    const fileLink = await ctx.telegram.getFileLink(ctx.message.document.file_id);
    const axios = require("axios");
    const resp = await axios.get(fileLink.href, { responseType: "text" });
    const items = db.parseStockText(resp.data);
    if (items.length === 0) {
      await ctx.reply("❌ Aucun item détecté dans ce fichier.");
      return;
    }
    await db.replaceStock(productId, items);
    await ctx.reply(`✅ Stock remplacé : ${items.length} item(s).`, kb.adminMenuKb());
  } catch (e) {
    console.error("Erreur lecture fichier stock:", e.message);
    await ctx.reply("❌ Erreur lors de la lecture du fichier.");
  }
}


async function handleTextByState(ctx) {
  switch (ctx.session.state) {
    case "ASK_ADMIN_SECRET":
      return adminSecretCheck(ctx);
    case "ADD_CAT_NAME":
      return adminAddCatName(ctx);
    case "ADD_PROD_NAME":
      return adminAddProdName(ctx);
    case "ADD_PROD_PRICE":
      return adminAddProdPrice(ctx);
    case "ADD_STOCK_CONTENT":
      return adminAddStockContent(ctx);
    case "VALIDATE_DEPOSIT":
      return adminValidateContent(ctx);
    case "ASK_API_USER_ID":
      return adminApiUserId(ctx);
    case "ASK_USER_ID_MANAGE":
      return adminUsersIdReceived(ctx);
    case "ASK_CREDIT_AMOUNT":
      return adminUserCreditAmount(ctx);
    case "ASK_DEBIT_AMOUNT":
      return adminUserDebitAmount(ctx);
    case "ASK_NEW_PRICE":
      return adminProdPriceReceived(ctx);
    default:
      return null; // pas d'état admin en cours, laisser passer à d'autres handlers
  }
}

module.exports = {
  adminEntry,
  adminStats,
  backAdminMenu,
  adminAddCatStart,
  adminAddProdStart,
  adminAddProdCat,
  adminAddStockStart,
  adminAddStockChoose,
  adminValidateStart,
  adminApiStart,
  adminApiGrant,
  adminApiRevoke,
  adminUsersStart,
  adminUserCreditStart,
  adminUserDebitStart,
  adminUserBan,
  adminUserUnban,
  adminManageCatsStart,
  adminManageCatChoose,
  adminCatDelete,
  adminCatRestore,
  adminManageProdsStart,
  adminManageProdChoose,
  adminProdDelete,
  adminProdRestore,
  adminProdPriceStart,
  adminProdClear,
  adminProdReloadStart,
  adminProdReloadFileReceived,
  handleTextByState,
};
