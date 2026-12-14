# Aureon Cloud VM Bot

A Discord control plane for VPS customers, virtualization nodes, network allocations, secure remote access, billing, and hosting operations.

> **Status:** Development scaffold with SSH key management and SSHX session modules. VPS provisioning, Incus integration, IPv4/port allocation, billing, backups, and customer lifecycle automation are not yet production-ready.

## Command prefix

The default message-command prefix is `!`.

Examples:
- `!help`
- `!ssh connect <vps-id>`
- `!ssh key-add <vps-id> <label> <one-line-public-key>`
- `!sshx create <vps-id> 10`

Configure another prefix with the `PREFIX` environment variable. Prefix commands require **Message Content Intent** enabled in the Discord Developer Portal. See docs/PREFIX_COMMANDS.md.

Slash commands are still available for compatibility.

## Included features

- SSH connection details and broker connectivity test
- SSH public-key add/list/revoke
- Administrator-configured SSH endpoints with pinned SHA256 host-key verification
- SSHX interactive PTY sessions, private link delivery, 5–30 minute expiry, and revocation
- Prisma models for SSH keys and SSHX session metadata
- Unit tests for SSH utilities and prefix parsing

## Planned next

- Incus provider adapter and VPS lifecycle commands
- IPv4 inventory, pools, reservations, and allocation
- TCP/UDP port allocation and NAT integration
- Plans, credits, payment records, expiry, and renewals
- Backups, snapshots, monitoring, and audit logs

## Technology

- Node.js 22+
- Discord.js 14
- PostgreSQL and Prisma
- SSH2 for verified SSH connections
- Incus provider adapter planned

## Quick start

1. Install Node.js 22+ and PostgreSQL.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and configure values.
4. Apply Prisma migrations with `npm run db:generate` and `npm run db:deploy`.
5. Configure the SSH broker private key and VPS SSH endpoints.
6. Enable Message Content Intent in the Discord Developer Portal.
7. Start the bot with `npm start`.

## Security

- Deny access by default and authorize every Discord interaction.
- Enforce VPS ownership and explicit sharing permissions.
- SSH endpoints are administrator-configured and host keys are pinned.
- The SSH broker private key stays on the bot host and must never enter Git.
- Only SSH public keys are accepted from customers.
- SSHX is disabled by default; its interactive link is a bearer credential.
- SSHX links are delivered by DM, not stored in the database, and sessions are time-limited.
- Never expose arbitrary shell commands through Discord.
- Never commit .env, tokens, private keys, or payment secrets.

See docs/SSH_AND_SSHX.md and docs/PREFIX_COMMANDS.md.

## Virtualization terminology

Incus containers, Docker containers, and KVM virtual machines are different products. Record product type and expose only capabilities supported by the selected provider. Do not advertise a container as a full hardware-virtualized VM.
