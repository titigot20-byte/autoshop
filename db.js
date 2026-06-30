const { MongoClient, ObjectId } = require("mongodb");
const { v4: uuidv4 } = require("uuid");
const config = require("./config");

const client = new MongoClient(config.MONGO_URI);
let db;

async function connect() {
  if (!db) {
    await client.connect();
    db = client.db(config.MONGO_DB_NAME);
    console.log("Connecté à MongoDB.");
  }
  return db;
}

function col(name) {
  return db.collection(name);
}

// ---------- USERS ----------
async function getOrCreateUser(telegramId, username) {
  const users = col("users");
  let user = await users.findOne({ _id: telegramId });
  if (!user) {
    user = { _id: telegramId, username, balance: 0.0, banned: false, created_at: new Date() };
    await users.insertOne(user);
  }
  return user;
}

async function isBanned(telegramId) {
  const user = await col("users").findOne({ _id: telegramId });
  return user ? user.banned === true : false;
}

async function banUser(telegramId) {
  await col("users").updateOne({ _id: telegramId }, { $set: { banned: true } }, { upsert: true });
}

async function unbanUser(telegramId) {
  await col("users").updateOne({ _id: telegramId }, { $set: { banned: false } }, { upsert: true });
}

async function getUserInfo(telegramId) {
  return col("users").findOne({ _id: telegramId });
}

async function getBalance(telegramId) {
  const user = await col("users").findOne({ _id: telegramId });
  return user ? user.balance : 0.0;
}

async function addBalance(telegramId, amount) {
  await col("users").updateOne({ _id: telegramId }, { $inc: { balance: amount } }, { upsert: true });
}

async function deductBalance(telegramId, amount) {
  const res = await col("users").updateOne(
    { _id: telegramId, balance: { $gte: amount } },
    { $inc: { balance: -amount } }
  );
  return res.modifiedCount === 1;
}

// ---------- CATEGORIES ----------
async function createCategory(name) {
  return col("categories").insertOne({ name, active: true });
}

async function listCategories(onlyActive = true) {
  const query = onlyActive ? { active: { $ne: false } } : {};
  return col("categories").find(query).toArray();
}

async function getCategory(catId) {
  return col("categories").findOne({ _id: new ObjectId(catId) });
}

async function deleteCategory(catId) {
  await col("categories").updateOne({ _id: new ObjectId(catId) }, { $set: { active: false } });
}

async function restoreCategory(catId) {
  await col("categories").updateOne({ _id: new ObjectId(catId) }, { $set: { active: true } });
}

// ---------- PRODUCTS ----------
async function createProduct(name, categoryId, price) {
  return col("products").insertOne({
    name,
    category_id: new ObjectId(categoryId),
    price,
    stock: [],
    active: true,
  });
}

async function listProductsByCategory(categoryId, onlyActive = true) {
  const query = { category_id: new ObjectId(categoryId) };
  if (onlyActive) query.active = { $ne: false };
  return col("products").find(query).toArray();
}

async function getProduct(productId) {
  return col("products").findOne({ _id: new ObjectId(productId) });
}

async function listAllProducts(onlyActive = true) {
  const query = onlyActive ? { active: { $ne: false } } : {};
  return col("products").find(query).toArray();
}

async function deleteProduct(productId) {
  await col("products").updateOne({ _id: new ObjectId(productId) }, { $set: { active: false } });
}

async function restoreProduct(productId) {
  await col("products").updateOne({ _id: new ObjectId(productId) }, { $set: { active: true } });
}

async function setProductPrice(productId, price) {
  await col("products").updateOne({ _id: new ObjectId(productId) }, { $set: { price } });
}

async function clearStock(productId) {
  await col("products").updateOne({ _id: new ObjectId(productId) }, { $set: { stock: [] } });
}

async function replaceStock(productId, items) {
  await col("products").updateOne({ _id: new ObjectId(productId) }, { $set: { stock: items } });
}

function parseStockText(text) {
  const lines = text.split("\n");
  const blocks = [];
  let current = [];
  for (const line of lines) {
    if (line.trim() === "()") {
      const block = current.join("\n").trim();
      if (block) blocks.push(block);
      current = [];
    } else {
      current.push(line);
    }
  }
  const last = current.join("\n").trim();
  if (last) blocks.push(last);
  return blocks;
}

async function addStock(productId, items) {
  await col("products").updateOne({ _id: new ObjectId(productId) }, { $push: { stock: { $each: items } } });
}

async function popStockItem(productId) {
  const product = await col("products").findOne({ _id: new ObjectId(productId) });
  if (!product || !product.stock || product.stock.length === 0) return null;
  const item = product.stock[0];
  await col("products").updateOne({ _id: new ObjectId(productId) }, { $pop: { stock: -1 } });
  return item;
}

// ---------- DEPOSITS ----------
function makeUniqueAmount(baseAmount, decimals) {
  const smallestUnit = Math.pow(10, -decimals);
  const offsetUnits = 1 + Math.floor(Math.random() * 500);
  const offset = offsetUnits * smallestUnit;
  return parseFloat((baseAmount + offset).toFixed(decimals));
}

async function createDeposit(userId, crypto, address, amountCrypto, amountEur) {
  const now = new Date();
  const doc = {
    user_id: userId,
    crypto,
    address,
    amount_crypto: amountCrypto,
    amount_eur: amountEur,
    status: "pending",
    created_at: now,
    expires_at: new Date(now.getTime() + config.DEPOSIT_EXPIRE_MINUTES * 60000),
    tx_hash: null,
  };
  const res = await col("deposits").insertOne(doc);
  doc._id = res.insertedId;
  return doc;
}

async function getPendingDeposits(crypto = null) {
  const query = { status: "pending" };
  if (crypto) query.crypto = crypto;
  return col("deposits").find(query).toArray();
}

async function getDeposit(depositId) {
  try {
    return col("deposits").findOne({ _id: new ObjectId(depositId) });
  } catch {
    return null;
  }
}

async function markDepositCompleted(depositId, txHash = null) {
  const id = typeof depositId === "string" ? new ObjectId(depositId) : depositId;
  await col("deposits").updateOne({ _id: id }, { $set: { status: "completed", tx_hash: txHash } });
}

async function expireOldDeposits() {
  await col("deposits").updateMany(
    { status: "pending", expires_at: { $lt: new Date() } },
    { $set: { status: "expired" } }
  );
}

// ---------- ORDERS ----------
async function createOrder(userId, productId, productName, price, content) {
  await col("orders").insertOne({
    user_id: userId,
    product_id: productId,
    product_name: productName,
    price,
    content,
    created_at: new Date(),
  });
}

async function getStats() {
  const nbUsers = await col("users").countDocuments();
  const nbOrders = await col("orders").countDocuments();
  const nbCategories = await col("categories").countDocuments();
  const nbProducts = await col("products").countDocuments();

  const balanceAgg = await col("users")
    .aggregate([{ $group: { _id: null, total: { $sum: "$balance" } } }])
    .toArray();
  const totalBalance = balanceAgg[0]?.total || 0;

  const salesAgg = await col("orders")
    .aggregate([{ $group: { _id: null, total: { $sum: "$price" } } }])
    .toArray();
  const totalSales = salesAgg[0]?.total || 0;

  return { nbUsers, nbOrders, nbCategories, nbProducts, totalBalance, totalSales };
}

// ---------- API REVENDEUR ----------
async function getApiKeyDoc(userId) {
  return col("api_keys").findOne({ user_id: userId });
}

async function getApiKeyByToken(token) {
  return col("api_keys").findOne({ api_key: token, status: "active" });
}

async function grantApiKey(userId) {
  const existing = await col("api_keys").findOne({ user_id: userId });
  const token = existing ? existing.api_key : uuidv4();
  await col("api_keys").updateOne(
    { user_id: userId },
    { $set: { api_key: token, status: "active", updated_at: new Date() } },
    { upsert: true }
  );
  return token;
}

async function revokeApiKey(userId) {
  await col("api_keys").updateOne({ user_id: userId }, { $set: { status: "revoked" } });
}

module.exports = {
  connect,
  ObjectId,
  getOrCreateUser,
  getBalance,
  addBalance,
  deductBalance,
  isBanned,
  banUser,
  unbanUser,
  getUserInfo,
  createCategory,
  listCategories,
  getCategory,
  deleteCategory,
  restoreCategory,
  createProduct,
  listProductsByCategory,
  getProduct,
  listAllProducts,
  deleteProduct,
  restoreProduct,
  setProductPrice,
  clearStock,
  replaceStock,
  parseStockText,
  addStock,
  popStockItem,
  makeUniqueAmount,
  createDeposit,
  getPendingDeposits,
  getDeposit,
  markDepositCompleted,
  expireOldDeposits,
  createOrder,
  getStats,
  getApiKeyDoc,
  getApiKeyByToken,
  grantApiKey,
  revokeApiKey,
};
