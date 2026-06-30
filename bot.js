const { Telegraf, session } = require("telegraf");
const config = require("./config");
const db = require("./db");
const start = require("./handlers/start");
const shop = require("./handlers/shop");
const deposit = require("./handlers/deposit");
const admin = require("./handlers/admin");
const apiReseller = require("./handlers/apiReseller");
const paymentChecker = require("./services/paymentChecker");

async function main() {
  if (!config.BOT_TOKEN) throw new Error("BOT_TOKEN manquant dans le .env");

  await db.connect();

  const bot = new Telegraf(config.BOT_TOKEN);

  // Session en mémoire (simple Map), suffisant pour une seule instance du bot.
  bot.use(session({ defaultSession: () => ({}) }));

  // /start et menu principal
  bot.command("start", start.start);
  bot.action("back_main", start.backMain);

  // Boutique
  bot.action("shop", shop.showCategories);
  bot.action(/^cat_.+/, shop.showProducts);
  bot.action(/^prod_.+/, shop.showProductDetail);
  bot.action(/^buy_.+/, shop.buyProduct);

  // Dépôt de solde
  bot.action("deposit", deposit.depositStart);
  bot.action(/^crypto_.+/, deposit.depositCryptoChosen);

  // API revendeur (côté utilisateur)
  bot.action("api_info", apiReseller.apiInfo);

  // Admin
  bot.command("admin", admin.adminEntry);
  bot.action("admin_stats", admin.adminStats);
  bot.action("back_admin_menu", admin.backAdminMenu);
  bot.action("admin_add_cat", admin.adminAddCatStart);
  bot.action("admin_add_prod", admin.adminAddProdStart);
  bot.action(/^admincat_.+/, admin.adminAddProdCat);
  bot.action("admin_add_stock", admin.adminAddStockStart);
  bot.action(/^adminprod_.+/, admin.adminAddStockChoose);
  bot.action("admin_validate", admin.adminValidateStart);
  bot.action("admin_api", admin.adminApiStart);
  bot.action(/^apigrant_\d+/, admin.adminApiGrant);
  bot.action(/^apirevoke_\d+/, admin.adminApiRevoke);

  // Admin — gestion utilisateurs (solde, ban)
  bot.action("admin_users", admin.adminUsersStart);
  bot.action(/^usercredit_\d+/, admin.adminUserCreditStart);
  bot.action(/^userdebit_\d+/, admin.adminUserDebitStart);
  bot.action(/^ban_\d+/, admin.adminUserBan);
  bot.action(/^unban_\d+/, admin.adminUserUnban);

  // Admin — gestion catégories (supprimer/restaurer)
  bot.action("admin_manage_cats", admin.adminManageCatsStart);
  bot.action(/^managecat_.+/, admin.adminManageCatChoose);
  bot.action(/^catdelete_.+/, admin.adminCatDelete);
  bot.action(/^catrestore_.+/, admin.adminCatRestore);

  // Admin — gestion produits (prix, stock, supprimer/restaurer)
  bot.action("admin_manage_prods", admin.adminManageProdsStart);
  bot.action(/^manageprod_.+/, admin.adminManageProdChoose);
  bot.action(/^proddelete_.+/, admin.adminProdDelete);
  bot.action(/^prodrestore_.+/, admin.adminProdRestore);
  bot.action(/^prodprice_.+/, admin.adminProdPriceStart);
  bot.action(/^prodclear_.+/, admin.adminProdClear);
  bot.action(/^prodreload_.+/, admin.adminProdReloadStart);

  // Réception d'un fichier (utilisé pour recharger le stock d'un produit)
  bot.on("document", async (ctx, next) => {
    if (ctx.session.state === "RELOAD_STOCK_FILE") {
      return admin.adminProdReloadFileReceived(ctx);
    }
    return next();
  });

  // Routage des messages texte selon l'état de conversation en cours (montant dépôt, étapes admin...)
  bot.on("text", async (ctx, next) => {
    // Étape "montant du dépôt" gérée par le module deposit
    if (ctx.session.state === "ASK_DEPOSIT_AMOUNT") {
      return deposit.depositAmountReceived(ctx);
    }
    // Sinon, on délègue au routeur admin (qui ignore si aucun état admin actif)
    const handled = await admin.handleTextByState(ctx);
    if (handled !== null) return;
    return next();
  });

  bot.catch((err, ctx) => {
    console.error("Erreur non gérée :", err);
  });

  // Vérification périodique des paiements
  setInterval(() => {
    paymentChecker.runPaymentCheck(bot).catch((e) => console.error("Erreur paymentChecker:", e));
  }, config.PAYMENT_CHECK_INTERVAL * 1000);

  await bot.launch();
  console.log("Bot démarré.");

  process.once("SIGINT", () => bot.stop("SIGINT"));
  process.once("SIGTERM", () => bot.stop("SIGTERM"));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
