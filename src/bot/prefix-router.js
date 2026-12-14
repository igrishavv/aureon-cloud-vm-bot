import {
  getAccessibleInstance,
  getAdminInstance,
  isAdmin,
  isInstanceOwner,
  isStaff
} from '../domain/instance-access.js';
import {
  parseSshPublicKey,
  validateHostFingerprint,
  validateSshHost,
  validateSshUsername
} from '../services/ssh-utils.js';
import { parsePrefixCommand, splitArgs } from './prefix-parser.js';

const HELP_TEXT = [
  'AUREON CLOUD COMMANDS',
  '',
  '!help — show this help',
  '!ssh connect <vps-id> — show SSH connection details',
  '!ssh test <vps-id> — test the SSH broker connection',
  '!ssh key-add <vps-id> <label> <public-key> — add your SSH public key',
  '!ssh key-list <vps-id> — list active SSH keys',
  '!ssh key-remove <vps-id> <fingerprint> — revoke an SSH key',
  '!ssh endpoint-set <vps-id> <host> <port> <username> <SHA256-fingerprint> — configure endpoint (admin)',
  '!sshx create <vps-id> <minutes> — create a temporary SSHX session',
  '!sshx sessions <vps-id> — list recent SSHX sessions',
  '!sshx revoke <session-id> — revoke your session, or an owned VPS session',
  '',
  'SSHX links are sent by DM only. Keep them private.'
].join('\n');

async function sendPrivate(message, content) {
  try {
    await message.author.send({ content, allowedMentions: { parse: [] } });
    await message.reply({
      content: 'I sent the result to your DMs.',
      allowedMentions: { repliedUser: false, parse: [] }
    });
    return true;
  } catch {
    await message.reply({
      content: 'I could not DM you. Enable direct messages from this server, then run the command again.',
      allowedMentions: { repliedUser: false, parse: [] }
    }).catch(() => {});
    return false;
  }
}

async function sendError(message, error) {
  const safeMessage = error instanceof Error ? error.message : 'Unknown command error.';
  await sendPrivate(message, 'Command failed: ' + safeMessage);
}

async function handleSsh(message, args, services, actor) {
  const [subcommand, instanceId, ...rest] = splitArgs(args);
  if (!subcommand) throw new Error('Usage: !ssh <connect|test|key-add|key-list|key-remove|endpoint-set> ...');

  if (subcommand === 'endpoint-set') {
    if (!isAdmin(actor, services.env)) throw new Error('Only administrators can configure SSH endpoints.');
    if (rest.length !== 4 || !instanceId) {
      throw new Error('Usage: !ssh endpoint-set <vps-id> <host> <port> <username> <SHA256-fingerprint>');
    }
    const instance = await getAdminInstance(services.prisma, actor, instanceId, services.env);
    const host = validateSshHost(rest[0]);
    const port = Number(rest[1]);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('SSH port must be between 1 and 65535.');
    }
    const username = validateSshUsername(rest[2]);
    const fingerprint = validateHostFingerprint(rest[3]);
    await services.prisma.instance.update({
      where: { id: instance.id },
      data: { sshHost: host, sshPort: port, sshUsername: username, sshHostKeySha256: fingerprint }
    });
    await sendPrivate(message, 'SSH endpoint saved for VPS ' + instanceId + '. Host key is pinned. Run !ssh test ' + instanceId + ' before use.');
    return;
  }

  if (!instanceId) throw new Error('A VPS ID is required. Example: !ssh connect <vps-id>.');
  const instance = await getAccessibleInstance(services.prisma, actor, instanceId, services.env);

  if (subcommand === 'connect') {
    if (!instance.sshHost || !instance.sshUsername) {
      throw new Error('An administrator has not configured this VPS SSH endpoint.');
    }
    const host = instance.sshHost.includes(':') ? '[' + instance.sshHost + ']' : instance.sshHost;
    await sendPrivate(message, 'SSH connection command:\nssh -p ' + (instance.sshPort || 22) + ' ' + instance.sshUsername + '@' + host + '\n\nAdd your public key with !ssh key-add ' + instanceId + ' <label> <public-key>. The SSH broker private key is never shared.');
  } else if (subcommand === 'test') {
    await services.sshBroker.test(instance);
    await sendPrivate(message, 'SSH connection verified for VPS ' + instanceId + '. The pinned host-key fingerprint matched.');
  } else if (subcommand === 'key-add') {
    const match = args.match(/^key-add\s+(\S+)\s+(\S+)\s+(\S+\s+\S+(?:\s+.*)?)$/i);
    if (!match) {
      throw new Error('Usage: !ssh key-add <vps-id> <label> <one-line-public-key>. Use a single-word label.');
    }
    const key = parseSshPublicKey(match[3]);
    const saved = await services.sshKeys.add(instance, message.author.id, match[2], key.publicKey);
    await sendPrivate(message, 'SSH public key installed.\nLabel: ' + saved.label + '\nFingerprint: ' + saved.fingerprint);
  } else if (subcommand === 'key-list') {
    const keys = await services.sshKeys.list(instance.id);
    const list = keys.map((key) => '• ' + key.label + ' — ' + key.fingerprint);
    await sendPrivate(message, list.length
      ? 'Active SSH keys for ' + instanceId + ':\n' + list.join('\n')
      : 'No active SSH keys are registered for this VPS.');
  } else if (subcommand === 'key-remove') {
    const fingerprint = rest.join(' ');
    if (!fingerprint) throw new Error('Usage: !ssh key-remove <vps-id> <SHA256-fingerprint>.');
    const removed = await services.sshKeys.remove(instance, fingerprint);
    await sendPrivate(message, 'SSH key revoked: ' + removed.fingerprint);
  } else {
    throw new Error('Unknown SSH action. Use !help to see available commands.');
  }
}

async function handleSshx(message, args, services, actor) {
  const [subcommand, first, second] = splitArgs(args);
  if (!subcommand) throw new Error('Usage: !sshx <create|sessions|revoke> ...');

  if (subcommand === 'create') {
    if (!first || !second) throw new Error('Usage: !sshx create <vps-id> <minutes>.');
    const instance = await getAccessibleInstance(services.prisma, actor, first, services.env);
    const session = await services.sshx.create(instance, message.author.id, Number(second));
    const delivered = await sendPrivate(
      message,
      'Temporary SSHX terminal for VPS ' + first +
      '\nSession ID: ' + session.id +
      '\nExpires: ' + session.expiresAt.toISOString() +
      '\n\n' + session.url +
      '\n\nThis link grants interactive terminal access. Do not forward it.'
    );
    if (!delivered) {
      await services.sshx.revoke(session.id);
      await message.channel.send('The SSHX session was revoked because I could not deliver its private link. Enable DMs and try again.');
    }
  } else if (subcommand === 'sessions') {
    if (!first) throw new Error('Usage: !sshx sessions <vps-id>.');
    const instance = await getAccessibleInstance(services.prisma, actor, first, services.env);
    const sessions = await services.sshx.list(instance.id, message.author.id, isStaff(actor, services.env));
    const list = sessions.map((session) =>
      '• ' + session.id + ' — ' + session.status + ' — expires ' + session.expiresAt.toISOString()
    );
    await sendPrivate(message, list.length
      ? 'Recent SSHX sessions:\n' + list.join('\n')
      : 'No SSHX sessions found.');
  } else if (subcommand === 'revoke') {
    if (!first) throw new Error('Usage: !sshx revoke <session-id>.');
    const record = await services.prisma.sshxSession.findUnique({
      where: { id: first },
      include: { instance: true }
    });
    if (!record) throw new Error('SSHX session was not found.');
    await getAccessibleInstance(services.prisma, actor, record.instance.externalId, services.env);
    const owner = await isInstanceOwner(services.prisma, record.instance, message.author.id);
    if (record.requestedByDiscordId !== message.author.id && !owner && !isStaff(actor, services.env)) {
      throw new Error('You cannot revoke another user’s SSHX session.');
    }
    await services.sshx.revoke(record.id);
    await sendPrivate(message, 'SSHX session revoked: ' + record.id);
  } else {
    throw new Error('Unknown SSHX action. Use !help to see available commands.');
  }
}

export function createPrefixRouter(services) {
  return async function handlePrefixMessage(message) {
    if (!message.guild || message.author.bot) return;
    const parsed = parsePrefixCommand(message.content, services.env.PREFIX);
    if (!parsed) return;

    const actor = { user: message.author, member: message.member };
    try {
      if (parsed.command === 'help') {
        await sendPrivate(message, HELP_TEXT);
      } else if (parsed.command === 'ssh') {
        await handleSsh(message, parsed.args, services, actor);
      } else if (parsed.command === 'sshx') {
        await handleSshx(message, parsed.args, services, actor);
      }
    } catch (error) {
      services.logger.warn({ error, command: parsed.command, userId: message.author.id }, 'Prefix command failed');
      await sendError(message, error);
    }
  };
}
