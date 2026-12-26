import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { constants, generateKeyPairSync, verify } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// Why: chalkbadger/stay-safe#1187.
const signer = fileURLToPath(new URL('../scripts/sign-stay-safe-data.mjs', import.meta.url));
const payloadPath = 'dist/data/stay-safe-v1.json';
const fixture = Buffer.from('{ "warning": "café" }\r\n');
const keys = generateKeyPairSync('rsa', { modulusLength: 3072 });
const privatePem = key => key.export({ type: 'pkcs8', format: 'pem' });

function signFixture(t, pem) {
  const cwd = mkdtempSync(join(tmpdir(), 'stay-safe-signing-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, 'dist/data'), { recursive: true });
  const payload = join(cwd, payloadPath);
  writeFileSync(payload, fixture);
  const result = spawnSync(process.execPath, [signer], {
    cwd,
    env: pem === undefined ? {} : { STAY_SAFE_DATA_SIGNING_KEY: pem },
    encoding: 'utf8',
    timeout: 5000,
  });
  assert.ifError(result.error);
  const output = result.stdout + result.stderr;
  assert.ok(!pem || !output.includes(pem.trim()), 'diagnostics omit the input key');
  assert.doesNotMatch(output, /-----BEGIN [A-Z ]*PRIVATE KEY-----/);
  assert.deepEqual(readFileSync(payload), fixture, 'signing preserves the original JSON');
  return { result, output, signed: payload + '.signed' };
}

test('publishes the exact payload behind a fixed header and a verifiable RSA signature', t => {
  const { result, signed } = signFixture(t, privatePem(keys.privateKey));
  assert.equal(result.status, 0, 'the publication signer succeeds');
  assert.ok(existsSync(signed), 'the site has a signed sibling to upload');
  const artifact = readFileSync(signed);
  const lf = artifact.indexOf(0x0a);
  const header = artifact.subarray(0, lf).toString('latin1');
  assert.match(header, /^stay-safe-rsa-v1 [A-Za-z0-9+/]{512}$/);
  const signature = Buffer.from(header.slice('stay-safe-rsa-v1 '.length), 'base64');
  assert.equal(signature.length, 384);
  const signedPayload = artifact.subarray(lf + 1);
  assert.deepEqual(signedPayload, fixture);
  const key = { key: keys.publicKey, padding: constants.RSA_PKCS1_PADDING };
  assert.ok(verify('sha256', signedPayload, key, signature));
  assert.ok(!verify('sha256', Buffer.concat([signedPayload, Buffer.from(' ')]), key, signature));
});

test('rejects absent or incompatible signing keys without leaving a signed file', async t => {
  const wrongSize = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const wrongExponent = generateKeyPairSync('rsa', { modulusLength: 3072, publicExponent: 3 });
  const cases = [
    ['missing', undefined, /STAY_SAFE_DATA_SIGNING_KEY is required/],
    ['malformed', 'invalid-key-fixture', /must be an RSA-3072 private key with public exponent 65537/],
    ['public key only', keys.publicKey.export({ type: 'spki', format: 'pem' }), /must be an RSA-3072 private key with public exponent 65537/],
    ['wrong modulus length', privatePem(wrongSize.privateKey), /must be an RSA-3072 private key with public exponent 65537/],
    ['wrong exponent', privatePem(wrongExponent.privateKey), /must be an RSA-3072 private key with public exponent 65537/],
  ];
  for (const [label, pem, diagnostic] of cases) {
    await t.test(label, t => {
      const { result, output, signed } = signFixture(t, pem);
      assert.equal(result.status, 1);
      assert.match(output, diagnostic);
      assert.ok(!existsSync(signed));
    });
  }
});
