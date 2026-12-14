import { z } from 'zod';

const optionalString = z.preprocess(
  (value) => value === '' ? undefined : value,
  z.string().min(1).optional()
);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.string().default('info'),
  PREFIX: z.string().min(1).max(5).regex(/^\\S+$/).default('!'),
  DISCORD_TOKEN: z.string().min(1),
  DISCORD_CLIENT_ID: z.string().min(1),
  DISCORD_GUILD_ID: optionalString,
  DATABASE_URL: z.string().url(),
  REDIS_URL: optionalString,
  ADMIN_ROLE_IDS: z.string().default(''),
  STAFF_ROLE_IDS: z.string().default(''),
  SSH_BROKER_PRIVATE_KEY_PATH: optionalString,
  SSH_BROKER_PASSPHRASE: optionalString,
  SSH_CONNECT_TIMEOUT_MS: z.coerce.number().int().min(3000).max(60000).default(12000),
  SSHX_ENABLED: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  SSHX_COMMAND: z.string().regex(/^[A-Za-z0-9_./-]+$/).default('sshx'),
  SSHX_LINK_TIMEOUT_MS: z.coerce.number().int().min(5000).max(60000).default(20000)
});

export function validateEnv(source) {
  return schema.parse(source);
}
