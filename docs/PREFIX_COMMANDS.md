# Prefix commands

The default prefix is `!`. It can be changed with the `PREFIX` environment variable.

## Discord Developer Portal

Prefix commands read message content. In the Discord Developer Portal, open the bot application, go to **Bot → Privileged Gateway Intents**, enable **Message Content Intent**, and save the change. The bot also needs permission to view channels and read message history.

## Commands

- `!help`
- `!ssh connect <vps-id>`
- `!ssh test <vps-id>`
- `!ssh key-add <vps-id> <label> <one-line-public-key>`
- `!ssh key-list <vps-id>`
- `!ssh key-remove <vps-id> <SHA256-fingerprint>`
- `!ssh endpoint-set <vps-id> <host> <port> <username> <SHA256-fingerprint>` (administrator only)
- `!sshx create <vps-id> <minutes>`
- `!sshx sessions <vps-id>`
- `!sshx revoke <session-id>`

Commands and results are delivered by DM where they may contain connection details or SSHX bearer links. SSHX links must never be posted in a public channel. The bot will close a newly created SSHX session if it cannot privately deliver the link.

Slash commands remain registered for compatibility. Prefix commands require the Message Content privileged intent to be enabled in the Discord Developer Portal.
