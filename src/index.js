import 'dotenv/config';
import {
  Client,
  Events,
  GatewayIntentBits,
  REST,
  Routes
} from 'discord.js';
import { PrismaClient } from '@prisma/client';
import { validateEnv } from './config/env.js';
import { createLogger } from './shared/logger.js';
import { SshBroker } from './services/ssh-broker.js';
import { SshKeyService } from './services/ssh-key-service.js';
import { SshxManager } from './services/sshx-manager.js';
import { sshCommand } from './bot/commands/ssh.js';
import { sshxCommand } from './bot/commands/sshx.js';
import { createPrefixRouter } from './bot/prefix-router.js';

const env = validateEnv(process.env);
const logger = createLogger(env.LOG_LEVEL);
const prisma = new PrismaClient();
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});
const sshBroker = new SshBroker(env);
const services = {
  env,
  prisma,
  logger,
  sshBroker,
  sshKeys: new SshKeyService(prisma, sshBroker),
  sshx: null
};
services.sshx = new SshxManager(prisma, sshBroker, env, logger);

const commands = [sshCommand, sshxCommand];
const handlers = new Map(commands.map((command) => [command.data.name, command]));
const handlePrefixMessage = createPrefixRouter(services);

async function registerCommands() {
  const rest = new REST({ version: '10' }).setToken(env.DISCORD_TOKEN);
  const route = env.DISCORD_GUILD_ID
    ? Routes.applicationGuildCommands(env.DISCORD_CLIENT_ID, env.DISCORD_GUILD_ID)
    : Routes.applicationCommands(env.DISCORD_CLIENT_ID);
  await rest.put(route, { body: commands.map((command) => command.data.toJSON()) });
  logger.info({ commandCount: commands.length }, 'Discord slash commands registered');
}

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  const handler = handlers.get(interaction.commandName);
  if (!handler) return;
  try {
    await handler.execute(interaction, services);
  } catch (error) {
    logger.error({ error, command: interaction.commandName }, 'Discord slash command failed');
    const message = 'The command could not be completed. Check bot logs or contact an administrator.';
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(message).catch(() => {});
    } else {
      await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
    }
  }
});

client.on(Events.MessageCreate, async (message) => {
  await handlePrefixMessage(message);
});

client.once(Events.ClientReady, (readyClient) => {
  logger.info(
    { bot: readyClient.user.tag, prefix: env.PREFIX },
    'Aureon Cloud Discord bot is online'
  );
});

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'Shutting down Aureon Cloud bot');
  await services.sshx.closeAll().catch((error) => logger.error({ error }, 'SSHX shutdown cleanup failed'));
  client.destroy();
  await prisma.$disconnect();
  process.exit(0);
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

try {
  await services.sshx.markInterruptedOnStartup();
  await registerCommands();
  await client.login(env.DISCORD_TOKEN);
} catch (error) {
  logger.fatal({ error }, 'Aureon Cloud bot failed to start');
  await prisma.$disconnect().catch(() => {});
  process.exitCode = 1;
}
