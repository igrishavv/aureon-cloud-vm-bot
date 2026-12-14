# Aureon Cloud VM Bot

A Discord control plane for VPS customers, virtualization nodes, network allocations, secure remote access, billing, and hosting operations.

> **Status:** Development scaffold with SSH key-management and SSHX session modules. VPS provisioning, Incus integration, IPv4/port allocation, billing, backups, and customer lifecycle automation are not yet production-ready.

## Included in this branch

- Discord slash commands for SSH connection details, connection testing, public-key add/list/remove, and administrator endpoint configuration
- SSH broker using a server-side private key and pinned SHA256 host-key verification
- SSHX interactive PTY sessions, ephemeral link delivery, 5–30 minute expiry, and revocation
- Prisma models for SSH keys and SSHX session metadata
- Tests for SSH public-key parsing, fingerprints, host validation, and SSHX URL extraction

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
2. Run npm install.
3. Copy .env.example to .env and configure values.
4. Apply Prisma migrations with npm run db:generate and npm run db:migrate.
5. Configure the SSH broker private key and VPS SSH endpoints.
6. Start the bot with npm run dev.

Set DISCORD_GUILD_ID while developing to register commands in one test server quickly. Remove it to register global commands.

## Security

- Deny access by default and authorize every Discord interaction.
- Enforce VPS ownership and explicit sharing permissions.
- SSH endpoints are administrator-configured and host keys are pinned.
- The SSH broker private key stays on the bot host and must never enter Git.
- Only SSH public keys are accepted from customers.
- SSHX is disabled by default; its interactive link is a bearer credential.
- SSHX links are delivered ephemerally, not stored in the database, and sessions are time-limited.
- Never expose arbitrary shell commands through Discord.
- Never commit .env, tokens, private keys, or payment secrets.

See docs/SSH_AND_SSHX.md for setup and operational limitations.

## Virtualization terminology

Incus containers, Docker containers, and KVM virtual machines are different products. Record product type and expose only capabilities supported by the selected provider. Do not advertise a container as a full hardware-virtualized VM.
