import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  LOG_LEVEL: z.string().default('info'),
  DISCORD_TOKEN: z.string().min(1),
  DISCORD_CLIENT_ID: z.string().min(1),
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url().optional(),
  ADMIN_ROLE_IDS: z.string().default(''),
  STAFF_ROLE_IDS: z.string().default('')
});

export function validateEnv(source) {
  return schema.parse(source);
}
