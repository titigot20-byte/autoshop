const axios = require("axios");

const COINGECKO_URL = "https://api.coingecko.com/api/v3/simple/price";

const IDS = {
  SOL: "solana",
  BTC: "bitcoin",
  LTC: "litecoin",
  USDT_ERC20: "tether",
  USDT_TRC20: "tether",
};

const DECIMALS = {
  SOL: 6,
  BTC: 8,
  LTC: 8,
  USDT_ERC20: 4,
  USDT_TRC20: 4,
};

async function getEurPrice(crypto) {
  const coingeckoId = IDS[crypto];
  const resp = await axios.get(COINGECKO_URL, {
    params: { ids: coingeckoId, vs_currencies: "eur" },
    timeout: 15000,
  });
  return parseFloat(resp.data[coingeckoId].eur);
}

async function eurToCrypto(amountEur, crypto) {
  const price = await getEurPrice(crypto);
  if (price <= 0) throw new Error("Prix invalide reçu de CoinGecko");
  return amountEur / price;
}

module.exports = { getEurPrice, eurToCrypto, IDS, DECIMALS };
