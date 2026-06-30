/**
 * API Revendeur — permet à un revendeur (avec sa clé API débloquée via le panel admin
 * Telegram) de gérer ses produits, son stock, et les soldes de ses clients, depuis
 * son propre bot ou une IA.
 *
 * Lancement : node apiServer.js   (ou: npm run api)
 */
const express = require("express");
const config = require("./config");
const db = require("./db");

const app = express();
app.use(express.json());

async function requireApiKey(req, res, next) {
  const key = req.header("X-API-Key");
  if (!key) return res.status(401).json({ detail: "Header X-API-Key manquant." });
  const doc = await db.getApiKeyByToken(key);
  if (!doc) return res.status(401).json({ detail: "Clé API invalide ou révoquée." });
  req.reseller = doc;
  next();
}

app.get("/me", requireApiKey, (req, res) => {
  res.json({ user_id: req.reseller.user_id, status: req.reseller.status });
});

app.get("/categories", requireApiKey, async (req, res) => {
  const cats = await db.listCategories();
  res.json(cats.map((c) => ({ id: c._id.toString(), name: c.name })));
});

app.post("/categories", requireApiKey, async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ detail: "Le champ 'name' est requis." });
  const result = await db.createCategory(name);
  res.json({ id: result.insertedId.toString(), name });
});

app.get("/products", requireApiKey, async (req, res) => {
  const { category_id } = req.query;
  const products = category_id ? await db.listProductsByCategory(category_id) : await db.listAllProducts();
  res.json(
    products.map((p) => ({
      id: p._id.toString(),
      name: p.name,
      category_id: p.category_id.toString(),
      price: p.price,
      stock_count: (p.stock || []).length,
    }))
  );
});

app.post("/products", requireApiKey, async (req, res) => {
  const { name, category_id, price } = req.body;
  if (!name || !category_id || price === undefined) {
    return res.status(400).json({ detail: "Champs requis : name, category_id, price." });
  }
  const result = await db.createProduct(name, category_id, price);
  res.json({ id: result.insertedId.toString() });
});

app.get("/products/:productId", requireApiKey, async (req, res) => {
  const product = await db.getProduct(req.params.productId);
  if (!product) return res.status(404).json({ detail: "Produit introuvable." });
  res.json({
    id: product._id.toString(),
    name: product.name,
    price: product.price,
    stock_count: (product.stock || []).length,
  });
});

app.post("/products/:productId/stock", requireApiKey, async (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ detail: "Le champ 'text' est requis." });
  const items = db.parseStockText(text);
  if (items.length === 0) return res.status(400).json({ detail: "Aucun item détecté dans le texte fourni." });
  await db.addStock(req.params.productId, items);
  res.json({ added: items.length });
});

app.get("/users/:telegramId/balance", requireApiKey, async (req, res) => {
  const telegramId = parseInt(req.params.telegramId, 10);
  const balance = await db.getBalance(telegramId);
  res.json({ telegram_id: telegramId, balance });
});

app.post("/users/:telegramId/balance", requireApiKey, async (req, res) => {
  const telegramId = parseInt(req.params.telegramId, 10);
  const { amount } = req.body;
  if (amount === undefined) return res.status(400).json({ detail: "Le champ 'amount' est requis." });

  if (amount >= 0) {
    await db.addBalance(telegramId, amount);
  } else {
    const ok = await db.deductBalance(telegramId, -amount);
    if (!ok) return res.status(400).json({ detail: "Solde insuffisant pour ce débit." });
  }
  const newBalance = await db.getBalance(telegramId);
  res.json({ telegram_id: telegramId, balance: newBalance });
});

app.post("/sell", requireApiKey, async (req, res) => {
  const { telegram_id, product_id } = req.body;
  if (!telegram_id || !product_id) {
    return res.status(400).json({ detail: "Champs requis : telegram_id, product_id." });
  }

  const product = await db.getProduct(product_id);
  if (!product) return res.status(404).json({ detail: "Produit introuvable." });
  if (!product.stock || product.stock.length === 0) {
    return res.status(400).json({ detail: "Rupture de stock." });
  }

  const balance = await db.getBalance(telegram_id);
  if (balance < product.price) return res.status(400).json({ detail: "Solde client insuffisant." });

  const deducted = await db.deductBalance(telegram_id, product.price);
  if (!deducted) return res.status(400).json({ detail: "Solde client insuffisant." });

  const content = await db.popStockItem(product_id);
  if (content === null) {
    await db.addBalance(telegram_id, product.price);
    return res.status(400).json({ detail: "Rupture de stock entre-temps, client remboursé." });
  }

  await db.createOrder(telegram_id, product._id, product.name, product.price, content);
  res.json({ product_name: product.name, price: product.price, content });
});

async function main() {
  await db.connect();
  app.listen(config.API_PORT, () => {
    console.log(`API Revendeur démarrée sur le port ${config.API_PORT}`);
  });
}

main();
