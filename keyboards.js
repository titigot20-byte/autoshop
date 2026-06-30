const { Markup } = require("telegraf");

function mainMenuKb() {
  return Markup.inlineKeyboard([
    [Markup.button.callback("🛒 Boutique", "shop")],
    [Markup.button.callback("💰 Ajouter du solde", "deposit")],
    [Markup.button.callback("🔑 API revendeur", "api_info")],
  ]);
}

function categoriesKb(categories, prefix = "cat") {
  const buttons = categories.map((c) => [Markup.button.callback(c.name, `${prefix}_${c._id}`)]);
  buttons.push([Markup.button.callback("⬅️ Retour", "back_main")]);
  return Markup.inlineKeyboard(buttons);
}

function productsKb(products) {
  const buttons = products.map((p) => [
    Markup.button.callback(`${p.name} — ${p.price.toFixed(2)}€ (${p.stock.length} en stock)`, `prod_${p._id}`),
  ]);
  buttons.push([Markup.button.callback("⬅️ Retour", "shop")]);
  return Markup.inlineKeyboard(buttons);
}

function productDetailKb(productId) {
  return Markup.inlineKeyboard([
    [Markup.button.callback("✅ Acheter", `buy_${productId}`)],
    [Markup.button.callback("⬅️ Retour", "shop")],
  ]);
}

function cryptoChoiceKb() {
  return Markup.inlineKeyboard([
    [Markup.button.callback("Solana (SOL)", "crypto_SOL")],
    [Markup.button.callback("Bitcoin (BTC)", "crypto_BTC")],
    [Markup.button.callback("Litecoin (LTC)", "crypto_LTC")],
    [Markup.button.callback("USDT (ERC20)", "crypto_USDT_ERC20")],
    [Markup.button.callback("USDT (TRC20)", "crypto_USDT_TRC20")],
  ]);
}

function adminMenuKb() {
  return Markup.inlineKeyboard([
    [Markup.button.callback("📊 Statistiques", "admin_stats")],
    [Markup.button.callback("👥 Gérer utilisateurs", "admin_users")],
    [Markup.button.callback("➕ Ajouter catégorie", "admin_add_cat")],
    [Markup.button.callback("🗂️ Gérer catégories", "admin_manage_cats")],
    [Markup.button.callback("➕ Ajouter produit", "admin_add_prod")],
    [Markup.button.callback("🛍️ Gérer produits", "admin_manage_prods")],
    [Markup.button.callback("📦 Ajouter du stock", "admin_add_stock")],
    [Markup.button.callback("✅ Valider un paiement", "admin_validate")],
    [Markup.button.callback("🔑 Gérer API revendeur", "admin_api")],
  ]);
}

function userManageKb(userId, banned) {
  const banBtn = banned
    ? Markup.button.callback("✅ Débannir", `unban_${userId}`)
    : Markup.button.callback("🚫 Bannir", `ban_${userId}`);
  return Markup.inlineKeyboard([
    [Markup.button.callback("➕ Créditer", `usercredit_${userId}`), Markup.button.callback("➖ Débiter", `userdebit_${userId}`)],
    [banBtn],
    [Markup.button.callback("⬅️ Retour", "back_admin_menu")],
  ]);
}

function categoriesManageKb(categories) {
  const buttons = categories.map((c) => [
    Markup.button.callback(`${c.active === false ? "🔴" : "🟢"} ${c.name}`, `managecat_${c._id}`),
  ]);
  buttons.push([Markup.button.callback("⬅️ Retour", "back_admin_menu")]);
  return Markup.inlineKeyboard(buttons);
}

function categoryActionsKb(catId, active) {
  const toggleBtn =
    active === false
      ? Markup.button.callback("♻️ Restaurer", `catrestore_${catId}`)
      : Markup.button.callback("🗑️ Supprimer", `catdelete_${catId}`);
  return Markup.inlineKeyboard([[toggleBtn], [Markup.button.callback("⬅️ Retour", "admin_manage_cats")]]);
}

function productsManageKb(products) {
  const buttons = products.map((p) => [
    Markup.button.callback(`${p.active === false ? "🔴" : "🟢"} ${p.name}`, `manageprod_${p._id}`),
  ]);
  buttons.push([Markup.button.callback("⬅️ Retour", "back_admin_menu")]);
  return Markup.inlineKeyboard(buttons);
}

function productActionsKb(productId, active) {
  const toggleBtn =
    active === false
      ? Markup.button.callback("♻️ Restaurer", `prodrestore_${productId}`)
      : Markup.button.callback("🗑️ Supprimer", `proddelete_${productId}`);
  return Markup.inlineKeyboard([
    [Markup.button.callback("✏️ Modifier le prix", `prodprice_${productId}`)],
    [Markup.button.callback("🧹 Vider le stock", `prodclear_${productId}`)],
    [Markup.button.callback("📤 Recharger le stock (fichier)", `prodreload_${productId}`)],
    [toggleBtn],
    [Markup.button.callback("⬅️ Retour", "admin_manage_prods")],
  ]);
}

function categoriesAdminKb(categories) {
  return categoriesKb(categories, "admincat");
}

function productsAdminKb(products) {
  const buttons = products.map((p) => [Markup.button.callback(p.name, `adminprod_${p._id}`)]);
  return Markup.inlineKeyboard(buttons);
}

function apiManageKb(userId) {
  return Markup.inlineKeyboard([
    [Markup.button.callback("🔓 Débloquer / régénérer", `apigrant_${userId}`)],
    [Markup.button.callback("🔒 Révoquer", `apirevoke_${userId}`)],
  ]);
}

module.exports = {
  mainMenuKb,
  categoriesKb,
  productsKb,
  productDetailKb,
  cryptoChoiceKb,
  adminMenuKb,
  categoriesAdminKb,
  productsAdminKb,
  apiManageKb,
  userManageKb,
  categoriesManageKb,
  categoryActionsKb,
  productsManageKb,
  productActionsKb,
};
