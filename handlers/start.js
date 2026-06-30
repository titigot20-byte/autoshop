const db = require("../db");
const kb = require("../keyboards");

async function sendMainMenu(ctx, edit = false) {
  const userId = ctx.from.id;
  const user = await db.getOrCreateUser(userId, ctx.from.username);
  const text =
    `👤 Identifiant Telegram : \`${userId}\`\n` +
    `💰 Solde : ${user.balance.toFixed(2)} €\n\n` +
    `Bienvenue dans la boutique !`;

  if (edit) {
    await ctx.editMessageText(text, { parse_mode: "Markdown", ...kb.mainMenuKb() });
  } else {
    await ctx.reply(text, { parse_mode: "Markdown", ...kb.mainMenuKb() });
  }
}

async function start(ctx) {
  await sendMainMenu(ctx, false);
}

async function backMain(ctx) {
  await ctx.answerCbQuery();
  await sendMainMenu(ctx, true);
}

module.exports = { start, backMain, sendMainMenu };
