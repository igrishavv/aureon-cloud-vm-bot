import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePrefixCommand, splitArgs } from '../../src/bot/prefix-parser.js';

test('parses bang-prefixed commands and preserves their arguments', () => {
  assert.deepEqual(parsePrefixCommand('!ssh connect vm-123'), {
    command: 'ssh',
    args: 'connect vm-123'
  });
});

test('ignores messages without the configured prefix', () => {
  assert.equal(parsePrefixCommand('ssh connect vm-123'), null);
  assert.equal(parsePrefixCommand('!ssh connect vm-123', '?'), null);
});

test('handles empty and malformed prefix messages', () => {
  assert.equal(parsePrefixCommand('!'), null);
  assert.equal(parsePrefixCommand('!   '), null);
});

test('splits quoted arguments and preserves unquoted key material', () => {
  assert.deepEqual(splitArgs('key-add vm-1 "my laptop" ssh-ed25519 AAAA comment'), [
    'key-add',
    'vm-1',
    'my laptop',
    'ssh-ed25519',
    'AAAA',
    'comment'
  ]);
});
