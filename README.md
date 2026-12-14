# Aureon Cloud VM Bot

A Discord control plane for VPS customers, virtualization nodes, network allocations, secure remote access, billing, and hosting operations.

> **Status: Starter scaffold.** This repository is not yet a production VPS manager. Real infrastructure actions must be implemented and tested against a configured provider before use.

## Planned modules

- Customer, staff, and administrator Discord interfaces
- VPS lifecycle management through provider adapters
- Incus as the initial virtualization integration target
- IPv4 inventory, pools, reservations, and allocations
- TCP/UDP port allocation and NAT integration
- SSH public-key management and revocation
- Time-limited, revocable SSHX sessions
- Plans, credits, payment records, expiry, and renewals
- Backups, snapshots, monitoring, and audit logs

## Technology

- Node.js 22+
- Discord.js 14
- PostgreSQL and Prisma
- Redis (planned for queues and caching)
- Incus provider adapter (planned)
- Future KVM/Proxmox provider adapters

## Quick start

1. Install Node.js 22+ and PostgreSQL.
2. Clone this repository.
3. Run `npm install`.
4. Copy `.env.example` to `.env` and configure your local values.
5. Create a PostgreSQL database.
6. Run `npm run db:generate` and `npm run db:migrate`.
7. Start the scaffold with `npm run dev`.

The current entry point validates configuration and initializes structured logging. Discord command handling, database-backed services, and real provider actions are not implemented yet.

## Project structure

```text
src/
  bot/
  commands/
  config/
  db/
  domain/
  infrastructure/
  jobs/
  services/
  shared/
  index.js
prisma/
  schema.prisma
tests/
  unit/
  integration/
.github/
  workflows/
```

## Security requirements

- Deny access by default and authorize every Discord interaction.
- Enforce VPS ownership and explicit sharing permissions.
- Keep provider credentials in environment variables or a secret manager.
- Never send SSH private keys, passwords, or API secrets through Discord.
- Use short-lived SSHX sessions and revoke them when expired.
- Require confirmation and audit logging for destructive operations.
- Verify provider state before reporting success.
- Never expose unrestricted host-root command execution through Discord.
- Never commit `.env`, tokens, private keys, or payment secrets.

## Virtualization terminology

Incus containers, Docker containers, and KVM virtual machines are different products. The application must record the product type and expose only capabilities supported by the selected provider. Do not advertise a container as a full hardware-virtualized VM.

## Scripts

- `npm run dev` — development start
- `npm start` — production start
- `npm test` — Node test runner
- `npm run lint` — ESLint
- `npm run db:generate` — generate Prisma client
- `npm run db:migrate` — apply development migrations

## License

No license has been selected. Choose one after deciding the intended reuse and distribution terms.
