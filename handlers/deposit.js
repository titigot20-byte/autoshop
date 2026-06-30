const config = require("../config");
const db = require("../db");
const kb = require("../keyboards");
const prices = require("../services/prices");

const ADDRESSES = {
  SOL: config.SOL_ADDRESS,
  BTC: config.BTC_ADDRESS,
  LTC: config.LTC_ADDRESS,
  USDT_ERC20: config.USDT_ERC20_ADDRESS,
  USDT_TRC20: config.USDT_TRC20_ADDRESS,
};

const LABELS = {
  SOL: "Solana (SOL)",
  BTC: "Bitcoin (BTC)",
  LTC: "Litecoin (LTC)",
  USDT_ERC20: "USDT (réseau ERC20 / Ethereum)",
  USDT_TRC20: "USDT (réseau TRC20 / Tron)",
};

async function depositStart(ctx) {
  await ctx.answerCbQuery();
  if (await db.isBanned(ctx.from.id)) {
    await ctx.editMessageText("🚫 Tu es banni de ce bot. Contacte le support si tu penses qu'il y a une erreur.");
    return;
  }
  ctx.session.state = "ASK_DEPOSIT_AMOUNT";
  await ctx.editMessageText("💰 Quel montant veux-tu ajouter (en €) ? Minimum 1€.\n\nEnvoie juste le nombre, ex: `10`", {
    parse_mode: "Markdown",
  });
}

async function depositAmountReceived(ctx) {
  const text = ctx.message.text.trim().replace(",", ".");
  const amount = parseFloat(text);

  if (isNaN(amount)) {
    await ctx.reply("❌ Montant invalide. Envoie un nombre, ex: 10");
    return;
  }
  if (amount < 1) {
    await ctx.reply("❌ Le montant minimum est 1€.");
    return;
  }

  ctx.session.depositAmountEur = amount;
  ctx.session.state = null;
  await ctx.reply(`Tu veux ajouter ${amount.toFixed(2)}€. Choisis la cryptomonnaie :`, kb.cryptoChoiceKb());
}

async function depositCryptoChosen(ctx) {
  await ctx.answerCbQuery();
  const crypto = ctx.callbackQuery.data.split("_").slice(1).join("_"); // SOL / BTC / LTC / USDT_ERC20 / USDT_TRC20
  const amountEur = ctx.session.depositAmountEur;

  if (!amountEur) {
    await ctx.editMessageText("Session expirée, recommence avec /start.");
    return;
  }

  const address = ADDRESSES[crypto];
  if (!address) {
    await ctx.editMessageText("⚠️ Cette crypto n'est pas encore configurée. Contacte le support.");
    return;
  }

  await ctx.editMessageText("⏳ Calcul du montant en cours...");

  let baseAmount;
  try {
    baseAmount = await prices.eurToCrypto(amountEur, crypto);
  } catch (e) {
    await ctx.editMessageText(
      `⚠️ Impossible de récupérer le taux de change en temps réel. Contacte le support ${config.SUPPORT_USERNAMES.join(" ou ")}.`
    );
    return;
  }

  const decimals = prices.DECIMALS[crypto];
  const finalAmount = db.makeUniqueAmount(baseAmount, decimals);

  const userId = ctx.from.id;
  await db.createDeposit(userId, crypto, address, finalAmount, amountEur);

  const label = LABELS[crypto];
  const symbol = crypto.split("_")[0];
  await ctx.editMessageText(
    `💳 Dépôt de ${amountEur.toFixed(2)}€ via *${label}*\n\n` +
      `Envoie *exactement* :\n\`${finalAmount}\` ${symbol}\n\n` +
      `À l'adresse :\n\`${address}\`\n\n` +
      `⚠️ Le montant exact (avec toutes les décimales) est important pour que le crédit soit automatique.\n` +
      `⏱️ Ce dépôt expire dans ${config.DEPOSIT_EXPIRE_MINUTES} minutes.\n\n` +
      `Si ton solde n'est pas crédité automatiquement après le paiement, contacte le support : ${config.SUPPORT_USERNAMES.join(" ou ")}`,
    { parse_mode: "Markdown" }
  );
}

module.exports = { depositStart, depositAmountReceived, depositCryptoChosen };
