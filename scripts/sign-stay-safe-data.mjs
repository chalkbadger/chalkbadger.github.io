import { constants, createPrivateKey, sign } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dataFile } from './stay-safe-data.mjs';

function readSigningKey() {
  const pem = process.env.STAY_SAFE_DATA_SIGNING_KEY;
  if (!pem) throw new Error('STAY_SAFE_DATA_SIGNING_KEY is required');

  try {
    const key = createPrivateKey(pem);
    const { modulusLength, publicExponent } = key.asymmetricKeyDetails;
    if (key.asymmetricKeyType === 'rsa' && modulusLength === 3072 && publicExponent === 65537n) {
      return key;
    }
  } catch {
    // Avoid logging crypto parser diagnostics for the secret input.
  }
  throw new Error('STAY_SAFE_DATA_SIGNING_KEY must be an RSA-3072 private key with public exponent 65537');
}

try {
  const key = readSigningKey();
  const path = `dist/${dataFile}`;
  const payload = readFileSync(path);
  const signature = sign('sha256', payload, { key, padding: constants.RSA_PKCS1_PADDING });
  const header = Buffer.from(`stay-safe-rsa-v1 ${signature.toString('base64')}\n`, 'ascii');
  writeFileSync(`${path}.signed`, Buffer.concat([header, payload]));
} catch (error) {
  console.error(`Stay Safe data signing failed: ${error.message}`);
  process.exitCode = 1;
}
