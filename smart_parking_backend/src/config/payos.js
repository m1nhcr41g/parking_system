const payosModule = require('@payos/node');
const PayOS = payosModule.PayOS || payosModule.default || payosModule;

const isV2 = Boolean(payosModule.PayOS);

const payOS = isV2
  ? new PayOS({
      clientId: process.env.PAYOS_CLIENT_ID,
      apiKey: process.env.PAYOS_API_KEY,
      checksumKey: process.env.PAYOS_CHECKSUM_KEY,
    })
  : new PayOS(
      process.env.PAYOS_CLIENT_ID,
      process.env.PAYOS_API_KEY,
      process.env.PAYOS_CHECKSUM_KEY
    );

module.exports = payOS;
