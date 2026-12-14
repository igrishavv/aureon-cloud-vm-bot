# Aureon Cloud VM Bot

A Discord control plane for VPS customers, virtualization nodes, IP address management, port allocations, secure remote access, and hosting operations.

> **Project status:** Starter scaffold. This repository does not yet provision or control real VPS instances. Real infrastructure features must be implemented and tested against a configured provider before production use.

## Planned modules

- Discord customer, staff, and administrator interfaces
- VPS lifecycle management through provider adapters
- Incus as the initial virtualization integration target
- IPv4 inventory, pools, reservations, and allocations
- TCP/UDP port allocation and NAT integration
- SSH public-key management
- Time-limited, revocable SSHX sessions
- Plans, credits, payment records, renewals, and expiry
- Backups, snapshots, monitoring, and audit logs

## Technology

- Node.js 22+
- Discord.js 14
- PostgreSQL + Prisma
- Redis (planned for queues and caching)
- Incus provider adapter (planned)
- Future provider adapters for KVM/Proxmox

## Quick start

1. Install Node.js 22+ and PostgreSQL.
2. Clone this repository.
3. Install dependencies with `npm install`.
4. Copy `.env.example` to `.env` and configure it.
5. Create a PostgreSQL database and run `npm run db:generate` followed by `npm run db:migrate`.
6. Start the project with `npm run dev`.

The current entry point validates configuration and starts structured logging. Discord command registration, database-backed services, and infrastructure adapters are planned next.

## Structure

```text
src/
  bot/              Discord client, events, interaction router
  commands/         Customer, staff, and admin commands
  config/           Environment validation
  db/               Database client
  domain/           Authorization and business rules
  infrastructure/   Virtualization provider interfaces/adapters
  services/         VPS, IPAM, ports, SSH, billing, backups
  jobs/             Expiry, backup, and health-check jobs
  shared/           Logging and common utilities
  index.js          Application entry point
prisma/
  schema.prisma
tests/
  unit/
  integration/
.github/
  workflows/
```

## Security requirements

- Deny access by default; authorize every Discord interaction.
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

- `npm run dev` — development start with Node watch mode
- `npm start` — production start
- `npm test` — Node test runner
- `npm run lint` — ESLint
- `npm run db:generate` — generate Prisma client
- `npm run db:migrate` — apply development migrations

## License

No license has been selected. Choose a license after deciding the intended reuse and distribution terms.
