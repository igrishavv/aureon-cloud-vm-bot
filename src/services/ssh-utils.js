import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';

const ALLOWED_KEY_TYPES = new Set([
  'ssh-ed25519',
  'ssh-rsa',
  'ecdsa-sha2-nistp256',
  'ecdsa-sha2-nistp384',
  'ecdsa-sha2-nistp521',
  'sk-ssh-ed25519@openssh.com',
  'sk-ecdsa-sha2-nistp256@openssh.com'
]);

export function parseSshPublicKey(input) {
  if (typeof input !== 'string' || input.length > 16000 || /[\r\n]/.test(input)) {
    throw new Error('Provide one valid SSH public key on a single line.');
  }
  const parts = input.trim().split(/\s+/);
  const [type, encoded, ...comment] = parts;
  if (!ALLOWED_KEY_TYPES.has(type) || !encoded || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw new Error('Unsupported or malformed SSH public key.');
  }
  const blob = Buffer.from(encoded, 'base64');
  const canonical = blob.toString('base64').replace(/=+$/, '');
  if (!blob.length || canonical !== encoded.replace(/=+$/, '') || blob.length < 8) {
    throw new Error('SSH public key contains invalid base64 data.');
  }
  const typeLength = blob.readUInt32BE(0);
  if (typeLength < 1 || typeLength > 128 || 4 + typeLength > blob.length) {
    throw new Error('SSH public key has an invalid key structure.');
  }
  const embeddedType = blob.subarray(4, 4 + typeLength).toString('utf8');
  if (embeddedType !== type) throw new Error('SSH key type does not match its encoded data.');
  const publicKey = [type, encoded, ...comment].join(' ');
  const fingerprint = 'SHA256:' + createHash('sha256').update(blob).digest('base64').replace(/=+$/, '');
  return { type, publicKey, fingerprint };
}

export function validateHostFingerprint(value) {
  if (typeof value !== 'string' || !/^SHA256:[A-Za-z0-9+/]{43}$/.test(value.trim())) {
    throw new Error('Host key fingerprint must use OpenSSH SHA256 format (SHA256:...).');
  }
  return value.trim();
}

/**
 * ssh2 passes a hex digest to hostVerifier when hostHash is set.
 * OpenSSH displays the same SHA-256 digest as unpadded Base64.
 */
export function matchesSshHostFingerprint(presentedHash, expectedFingerprint) {
  const expected = validateHostFingerprint(expectedFingerprint);
  let digest;
  if (Buffer.isBuffer(presentedHash)) {
    digest = presentedHash.length === 32
      ? presentedHash
      : createHash('sha256').update(presentedHash).digest();
  } else {
    const value = String(presentedHash);
    if (/^[A-Fa-f0-9]{64}$/.test(value)) {
      digest = Buffer.from(value, 'hex');
    } else if (value.startsWith('SHA256:')) {
      digest = Buffer.from(value.slice(7), 'base64');
    } else {
      return false;
    }
  }
  const actual = Buffer.from('SHA256:' + digest.toString('base64').replace(/=+$/, ''));
  const expectedBuffer = Buffer.from(expected);
  return actual.length === expectedBuffer.length && timingSafeEqual(actual, expectedBuffer);
}

export function validateSshHost(value) {
  if (typeof value !== 'string') throw new Error('SSH host is required.');
  const host = value.trim();
  if (!host || host.length > 253 || /[\s"'$;|&<>\\]/.test(host) || host.includes('/')) {
    throw new Error('SSH host must be a valid IP address or hostname.');
  }
  if (isIP(host)) return host;
  const valid = host.split('.').every((label) =>
    label.length > 0 &&
    label.length <= 63 &&
    /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(label)
  );
  if (!valid) throw new Error('SSH host must be a valid IP address or hostname.');
  return host.toLowerCase();
}

export function validateSshUsername(value) {
  if (typeof value !== 'string' || !/^[a-z_][a-z0-9_-]{0,31}$/.test(value)) {
    throw new Error('SSH username must be a valid Linux account name.');
  }
  return value;
}

export function extractSshxUrl(output) {
  const match = String(output).match(/https:\/\/sshx\.io\/s\/[A-Za-z0-9_-]+(?:#[A-Za-z0-9,_-]+)?/);
  return match?.[0] ?? null;
}
