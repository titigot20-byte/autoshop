const axios = require("axios");
const config = require("../config");
const db = require("../db");

const EPSILON = {
  SOL: 0.0000005,
  BTC: 0.00000001,
  LTC: 0.00000001,
  USDT_ERC20: 0.00005,
  USDT_TRC20: 0.00005,
};

async function checkBtc(address) {
  const url = `https://blockstream.info/api/address/${address}/txs`;
  const resp = await axios.get(url, { timeout: 20000 });
  const amounts = [];
  for (const tx of resp.data) {
    for (const vout of tx.vout || []) {
      if (vout.scriptpubkey_address === address) {
        amounts.push(vout.value / 1e8);
      }
    }
  }
  return amounts;
}

async function checkSol(address) {
  const sigsResp = await axios.post(
    config.SOLANA_RPC_URL,
    { jsonrpc: "2.0", id: 1, method: "getSignaturesForAddress", params: [address, { limit: 20 }] },
    { timeout: 20000 }
  );
  const signatures = (sigsResp.data.result || []).map((s) => s.signature);

  const amounts = [];
  for (const sig of signatures) {
    const txResp = await axios.post(
      config.SOLANA_RPC_URL,
      {
        jsonrpc: "2.0",
        id: 1,
        method: "getTransaction",
        params: [sig, { encoding: "json", maxSupportedTransactionVersion: 0 }],
      },
      { timeout: 20000 }
    );
    const result = txResp.data.result;
    if (!result) continue;
    const meta = result.meta || {};
    const accountKeys = result.transaction.message.accountKeys;
    const pre = meta.preBalances || [];
    const post = meta.postBalances || [];
    accountKeys.forEach((key, idx) => {
      if (key === address && idx < pre.length && idx < post.length) {
        const diff = (post[idx] - pre[idx]) / 1e9;
        if (diff > 0) amounts.push(diff);
      }
    });
  }
  return amounts;
}

async function checkUsdtErc20(address) {
  if (!config.ETHERSCAN_API_KEY) {
    console.warn("ETHERSCAN_API_KEY manquante, vérification USDT ERC20 ignorée");
    return [];
  }
  const url = "https://api.etherscan.io/api";
  const params = {
    module: "account",
    action: "tokentx",
    contractaddress: config.USDT_ERC20_CONTRACT,
    address,
    sort: "desc",
    apikey: config.ETHERSCAN_API_KEY,
  };
  const resp = await axios.get(url, { params, timeout: 20000 });
  const amounts = [];
  for (const tx of (resp.data.result || []).slice(0, 30)) {
    if ((tx.to || "").toLowerCase() === address.toLowerCase()) {
      const decimals = parseInt(tx.tokenDecimal || "6", 10);
      amounts.push(parseInt(tx.value, 10) / Math.pow(10, decimals));
    }
  }
  return amounts;
}

async function checkUsdtTrc20(address) {
  const url = `https://api.trongrid.io/v1/accounts/${address}/transactions/trc20`;
  const headers = config.TRONGRID_API_KEY ? { "TRON-PRO-API-KEY": config.TRONGRID_API_KEY } : {};
  const resp = await axios.get(url, {
    params: { limit: 30, only_to: "true" },
    headers,
    timeout: 20000,
  });
  const amounts = [];
  for (const tx of resp.data.data || []) {
    if (tx.token_info?.symbol === "USDT") {
      const decimals = parseInt(tx.token_info.decimals || 6, 10);
      amounts.push(parseInt(tx.value, 10) / Math.pow(10, decimals));
    }
  }
  return amounts;
}

async function checkLtc(address) {
  // Blockcypher (gratuit, limité en débit) car Blockstream ne couvre pas le Litecoin
  const url = `https://api.blockcypher.com/v1/ltc/main/addrs/${address}`;
  const resp = await axios.get(url, { params: { limit: 50 }, timeout: 20000 });
  const amounts = [];
  for (const txref of resp.data.txrefs || []) {
    // tx_output_n >= 0 signifie que c'est un montant reçu (output) sur cette adresse
    if (txref.tx_output_n !== undefined && txref.tx_output_n >= 0) {
      amounts.push(txref.value / 1e8);
    }
  }
  return amounts;
}

const CHECKERS = {
  BTC: checkBtc,
  LTC: checkLtc,
  SOL: checkSol,
  USDT_ERC20: checkUsdtErc20,
  USDT_TRC20: checkUsdtTrc20,
};

async function runPaymentCheck(bot) {
  await db.expireOldDeposits();

  for (const [crypto, checker] of Object.entries(CHECKERS)) {
    const pending = await db.getPendingDeposits(crypto);
    if (pending.length === 0) continue;
    const address = pending[0].address;

    let receivedAmounts;
    try {
      receivedAmounts = await checker(address);
    } catch (e) {
      console.error(`Erreur lors de la vérification ${crypto}:`, e.message);
      continue;
    }

    const eps = EPSILON[crypto];
    for (const deposit of pending) {
      const target = deposit.amount_crypto;
      const match = receivedAmounts.find((r) => Math.abs(r - target) <= eps);
      if (match !== undefined) {
        await db.markDepositCompleted(deposit._id);
        await db.addBalance(deposit.user_id, deposit.amount_eur);
        try {
          await bot.telegram.sendMessage(
            deposit.user_id,
            `✅ Paiement de ${deposit.amount_crypto} ${crypto} reçu !\nTon solde a été crédité de ${deposit.amount_eur.toFixed(2)} €.`
          );
        } catch (e) {
          // ignore les erreurs d'envoi (utilisateur ayant bloqué le bot etc.)
        }
      }
    }
  }
}

module.exports = { runPaymentCheck };
