import pino from 'pino';

export function createLogger(level = 'info') {
  return pino({
    level,
    redact: ['*.token', '*.password', '*.privateKey', '*.secret']
  });
}
