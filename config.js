require("dotenv").config();

module.exports = {
  BOT_TOKEN: process.env.BOT_TOKEN,
  ADMIN_SECRET: process.env.ADMIN_SECRET || "changeme",
  ADMIN_USERNAMES: (process.env.ADMIN_USERNAMES || "")
    .split(",")
    .map((u) => u.trim().replace(/^@/, "").toLowerCase())
    .filter(Boolean),
  SUPPORT_USERNAMES: (process.env.SUPPORT_USERNAMES || "@ZZZZZZAAAAPPPPP,@azertyllm")
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean),

  MONGO_URI: process.env.MONGO_URI || "mongodb://localhost:27017",
  MONGO_DB_NAME: process.env.MONGO_DB_NAME || "autoshop",

  SOL_ADDRESS: process.env.SOL_ADDRESS || "",
  BTC_ADDRESS: process.env.BTC_ADDRESS || "",
  LTC_ADDRESS: process.env.LTC_ADDRESS || "",
  USDT_ERC20_ADDRESS: process.env.USDT_ERC20_ADDRESS || "",
  USDT_TRC20_ADDRESS: process.env.USDT_TRC20_ADDRESS || "",

  ETHERSCAN_API_KEY: process.env.ETHERSCAN_API_KEY || "",
  TRONGRID_API_KEY: process.env.TRONGRID_API_KEY || "",

  SOLANA_RPC_URL: process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com",

  DEPOSIT_EXPIRE_MINUTES: parseInt(process.env.DEPOSIT_EXPIRE_MINUTES || "60", 10),
  PAYMENT_CHECK_INTERVAL: parseInt(process.env.PAYMENT_CHECK_INTERVAL || "60", 10),

  USDT_ERC20_CONTRACT: "0xdAC17F958D2ee523a2206206994597C13D831ec7",

  API_BASE_URL: process.env.API_BASE_URL || "",
  API_PORT: parseInt(process.env.API_PORT || "8000", 10),
};
