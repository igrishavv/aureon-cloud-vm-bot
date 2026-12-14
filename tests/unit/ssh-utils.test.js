import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSshPublicKey,
  validateHostFingerprint,
  validateSshHost,
  validateSshUsername,
  extractSshxUrl,
  matchesSshHostFingerprint
} from '../../src/services/ssh-utils.js';

function makeKey(type = 'ssh-ed25519') {
  const typeBytes = Buffer.from(type);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(typeBytes.length);
  const keyBlob = Buffer.concat([len, typeBytes, Buffer.alloc(32, 7)]);
  return type + ' ' + keyBlob.toString('base64') + ' test-key';
}

test('parses supported SSH public keys and fingerprints them', () => {
  const parsed = parseSshPublicKey(makeKey());
  assert.equal(parsed.type, 'ssh-ed25519');
  assert.match(parsed.fingerprint, /^SHA256:[A-Za-z0-9+/]{43}$/);
});

test('rejects malformed SSH public keys', () => {
  assert.throws(() => parseSshPublicKey('not-a-key'));
  assert.throws(() => parseSshPublicKey('ssh-ed25519 not-base64!'));
});

test('validates SSH host, username, and pinned host fingerprint', () => {
  assert.equal(validateSshHost('203.0.113.10'), '203.0.113.10');
  assert.equal(validateSshHost('vps.example.com'), 'vps.example.com');
  assert.equal(validateSshUsername('aureon'), 'aureon');
  assert.throws(() => validateSshUsername('root;id'));
  assert.throws(() => validateHostFingerprint('unknown'));
});

test('matches ssh2 SHA-256 hex verifier output with an OpenSSH Base64 fingerprint', () => {
  const digest = Buffer.alloc(32, 0x5a);
  const expected = 'SHA256:' + digest.toString('base64').replace(/=+$/, '');
  assert.equal(matchesSshHostFingerprint(digest.toString('hex'), expected), true);
  assert.equal(matchesSshHostFingerprint('00'.repeat(32), expected), false);
});

test('extracts SSHX session links', () => {
  assert.equal(
    extractSshxUrl('Share: https://sshx.io/s/abcDEF123#secret-ABC'),
    'https://sshx.io/s/abcDEF123#secret-ABC'
  );
  assert.equal(extractSshxUrl('no link yet'), null);
});
