const db = require("../db");
const kb = require("../keyboards");

async function showCategories(ctx) {
  await ctx.answerCbQuery();
  if (await db.isBanned(ctx.from.id)) {
    await ctx.editMessageText("🚫 Tu es banni de ce bot. Contacte le support si tu penses qu'il y a une erreur.");
    return;
  }
  const categories = await db.listCategories();
  if (categories.length === 0) {
    await ctx.editMessageText("Aucune catégorie disponible pour le moment.", kb.mainMenuKb());
    return;
  }
  await ctx.editMessageText("📂 Choisis une catégorie :", kb.categoriesKb(categories));
}

async function showProducts(ctx) {
  await ctx.answerCbQuery();
  const categoryId = ctx.callbackQuery.data.split("_")[1];
  const products = await db.listProductsByCategory(categoryId);
  if (products.length === 0) {
    await ctx.editMessageText("Aucun produit dans cette catégorie.", kb.categoriesKb(await db.listCategories()));
    return;
  }
  await ctx.editMessageText("🛍️ Produits disponibles :", kb.productsKb(products));
}

async function showProductDetail(ctx) {
  await ctx.answerCbQuery();
  const productId = ctx.callbackQuery.data.split("_")[1];
  const product = await db.getProduct(productId);
  if (!product) {
    await ctx.editMessageText("Produit introuvable.");
    return;
  }
  const text =
    `🛍️ *${product.name}*\n` +
    `💶 Prix : ${product.price.toFixed(2)} €\n` +
    `📦 Stock disponible : ${product.stock.length}`;
  await ctx.editMessageText(text, { parse_mode: "Markdown", ...kb.productDetailKb(productId) });
}

async function buyProduct(ctx) {
  const userId = ctx.from.id;
  if (await db.isBanned(userId)) {
    await ctx.answerCbQuery("🚫 Tu es banni de ce bot.", { show_alert: true });
    return;
  }
  const productId = ctx.callbackQuery.data.split("_")[1];
  const product = await db.getProduct(productId);

  if (!product) {
    await ctx.answerCbQuery("Produit introuvable.", { show_alert: true });
    return;
  }
  if (!product.stock || product.stock.length === 0) {
    await ctx.answerCbQuery("❌ Ce produit est en rupture de stock.", { show_alert: true });
    return;
  }

  const balance = await db.getBalance(userId);
  if (balance < product.price) {
    await ctx.answerCbQuery("❌ Solde insuffisant. Ajoute du solde via le menu principal.", { show_alert: true });
    return;
  }

  const deducted = await db.deductBalance(userId, product.price);
  if (!deducted) {
    await ctx.answerCbQuery("❌ Solde insuffisant.", { show_alert: true });
    return;
  }

  const content = await db.popStockItem(productId);
  if (content === null) {
    await db.addBalance(userId, product.price);
    await ctx.answerCbQuery("❌ Ce produit vient d'être épuisé, tu as été remboursé.", { show_alert: true });
    return;
  }

  await db.createOrder(userId, product._id, product.name, product.price, content);

  await ctx.answerCbQuery("✅ Achat réussi !");
  await ctx.reply(`✅ Achat confirmé : *${product.name}*\n\nVoici ton produit :\n\n\`\`\`\n${content}\n\`\`\``, {
    parse_mode: "Markdown",
  });
}

module.exports = { showCategories, showProducts, showProductDetail, buyProduct };
