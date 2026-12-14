import 'dotenv/config';
import { validateEnv } from './config/env.js';
import { createLogger } from './shared/logger.js';

const env = validateEnv(process.env);
const logger = createLogger(env.LOG_LEVEL);

logger.info(
  { environment: env.NODE_ENV },
  'Aureon Cloud VM Bot starter initialized'
);
logger.warn(
  'Discord command handlers and virtualization adapters are not connected yet.'
);
