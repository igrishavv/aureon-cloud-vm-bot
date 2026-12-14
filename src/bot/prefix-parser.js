/**
 * Parse a text-prefix command without evaluating or executing any shell input.
 * Returns null when the message does not begin with the configured prefix.
 */
export function parsePrefixCommand(content, prefix = '!') {
  if (typeof content !== 'string' || !content.startsWith(prefix)) return null;

  const body = content.slice(prefix.length).trim();
  if (!body) return null;

  const match = body.match(/^([a-z0-9_-]+)(?:\\s+([\\s\\S]*))?$/i);
  if (!match) return null;

  return {
    command: match[1].toLowerCase(),
    args: (match[2] ?? '').trim()
  };
}

export function splitArgs(args) {
  if (!args) return [];
  return args.match(/"[^"]*"|'[^']*'|\\S+/g)?.map((value) =>
    value.replace(/^["']|["']$/g, '')
  ) ?? [];
}
