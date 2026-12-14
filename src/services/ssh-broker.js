import { readFile } from 'node:fs/promises';
import { timingSafeEqual } from 'node:crypto';
import { Client } from 'ssh2';
import { validateHostFingerprint } from './ssh-utils.js';

function fingerprintMatches(presentedHash, expectedFingerprint) {
  const raw = Buffer.isBuffer(presentedHash)
    ? presentedHash.toString('base64').replace(/=+$/, '')
    : String(presentedHash).replace(/^SHA256:/, '').replace(/=+$/, '');
  const actual = Buffer.from('SHA256:' + raw);
  const expected = Buffer.from(expectedFingerprint);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export class SshBroker {
  constructor(env) {
    this.env = env;
    this.privateKeyPromise = null;
  }

  async getPrivateKey() {
    if (!this.env.SSH_BROKER_PRIVATE_KEY_PATH) {
      throw new Error('SSH broker is not configured. Set SSH_BROKER_PRIVATE_KEY_PATH on the bot host.');
    }
    this.privateKeyPromise ??= readFile(this.env.SSH_BROKER_PRIVATE_KEY_PATH);
    return this.privateKeyPromise;
  }

  async connect(instance) {
    if (!instance.sshHost || !instance.sshUsername || !instance.sshHostKeySha256) {
      throw new Error('SSH endpoint is incomplete. An administrator must configure host, username, port, and host-key fingerprint.');
    }
    const expected = validateHostFingerprint(instance.sshHostKeySha256);
    const privateKey = await this.getPrivateKey();
    return new Promise((resolve, reject) => {
      const client = new Client();
      let settled = false;
      const timeout = setTimeout(() => {
        if (settled) return;
        settled = true;
        client.end();
        reject(new Error('SSH connection timed out.'));
      }, this.env.SSH_CONNECT_TIMEOUT_MS);
      client.once('ready', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        resolve(client);
      });
      client.once('error', (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        client.end();
        reject(new Error('SSH connection failed or host-key verification failed: ' + error.message));
      });
      client.connect({
        host: instance.sshHost,
        port: instance.sshPort || 22,
        username: instance.sshUsername,
        privateKey,
        passphrase: this.env.SSH_BROKER_PASSPHRASE,
        hostHash: 'sha256',
        hostVerifier: (hash) => fingerprintMatches(hash, expected),
        readyTimeout: this.env.SSH_CONNECT_TIMEOUT_MS,
        keepaliveInterval: 10000,
        keepaliveCountMax: 2
      });
    });
  }

  async run(instance, command) {
    const client = await this.connect(instance);
    try {
      return await new Promise((resolve, reject) => {
        let output = '';
        const timer = setTimeout(() => reject(new Error('Remote SSH operation timed out.')), 15000);
        client.exec(command, (error, stream) => {
          if (error) {
            clearTimeout(timer);
            reject(new Error('Could not start the remote SSH operation.'));
            return;
          }
          stream.on('data', (chunk) => {
            output += chunk.toString('utf8');
            if (output.length > 8192) stream.close();
          });
          stream.stderr.on('data', () => {});
          stream.on('close', (code) => {
            clearTimeout(timer);
            if (code === 0) resolve(output.trim());
            else reject(new Error('Remote SSH operation failed. Check VPS SSH permissions and server configuration.'));
          });
        });
      });
    } finally {
      client.end();
    }
  }

  async test(instance) {
    await this.run(instance, 'printf AUREON_SSH_OK');
    return true;
  }

  async addPublicKey(instance, publicKey) {
    const encoded = Buffer.from(publicKey, 'utf8').toString('base64');
    const command = [
      'set -eu',
      'umask 077',
      'mkdir -p "$HOME/.ssh"',
      'chmod 700 "$HOME/.ssh"',
      'touch "$HOME/.ssh/authorized_keys"',
      'chmod 600 "$HOME/.ssh/authorized_keys"',
      'key="$(printf %s ' + "'" + encoded + "'" + ' | base64 -d)"',
      'grep -Fqx -- "$key" "$HOME/.ssh/authorized_keys" || printf "%s\\n" "$key" >> "$HOME/.ssh/authorized_keys"'
    ].join('; ');
    await this.run(instance, command);
  }

  async removePublicKey(instance, publicKey) {
    const encoded = Buffer.from(publicKey, 'utf8').toString('base64');
    const command = [
      'set -eu',
      'key="$(printf %s ' + "'" + encoded + "'" + ' | base64 -d)"',
      'file="$HOME/.ssh/authorized_keys"',
      'test -f "$file"',
      'tmp="$(mktemp)"',
      'awk -v key="$key" \'$0 != key\' "$file" > "$tmp"',
      'cat "$tmp" > "$file"',
      'rm -f "$tmp"',
      'chmod 600 "$file"'
    ].join('; ');
    await this.run(instance, command);
  }

  async openSshx(instance) {
    const client = await this.connect(instance);
    const command = this.env.SSHX_COMMAND;
    return new Promise((resolve, reject) => {
      let settled = false;
      let output = '';
      let streamRef;
      const fail = (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        client.end();
        reject(error);
      };
      const timer = setTimeout(
        () => fail(new Error('SSHX did not return a session link in time. Check that SSHX is installed on the VPS.')),
        this.env.SSHX_LINK_TIMEOUT_MS
      );
      client.once('error', fail);
      client.shell({ term: 'xterm-256color', cols: 120, rows: 36 }, (error, stream) => {
        if (error) {
          fail(new Error('Could not open an interactive SSH terminal.'));
          return;
        }
        streamRef = stream;
        stream.on('data', (chunk) => {
          output = (output + chunk.toString('utf8')).slice(-12000);
          const link = output.match(/https:\/\/sshx\.io\/s\/[A-Za-z0-9_-]+(?:#[A-Za-z0-9,_-]+)?/)?.[0];
          if (link && !settled) {
            settled = true;
            clearTimeout(timer);
            resolve({
              url: link,
              close: () => {
                if (streamRef) {
                  streamRef.write('\u0003');
                  streamRef.end();
                }
                client.end();
              }
            });
            return;
          }
          if (/command not found|not found: sshx|No such file or directory/i.test(output)) {
            fail(new Error('SSHX is not installed or is not in the remote account PATH.'));
          }
        });
        stream.on('close', () => {
          if (!settled) fail(new Error('SSHX terminal closed before a link was created.'));
        });
        stream.write(command + '\n');
      });
    });
  }
}
