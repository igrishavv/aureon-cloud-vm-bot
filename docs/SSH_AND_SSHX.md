# SSH and SSHX setup

## SSH broker prerequisites

The bot connects to guest VPS instances using a dedicated broker identity. The private key stays on the bot host and must never be committed, pasted into Discord, or exposed to customers. Install the broker key's public half on each guest account that the bot is authorized to manage. The same Linux account must be configured on the instance record.

Set these on the bot host:

- SSH_BROKER_PRIVATE_KEY_PATH
- SSH_BROKER_PASSPHRASE (only for an encrypted private key)
- SSH_CONNECT_TIMEOUT_MS

The broker refuses SSH connections unless the VPS has an administrator-configured host, username, port, and pinned SHA256 host-key fingerprint.

## Configure a VPS endpoint

An administrator runs /ssh endpoint-set with the instance ID, host, port, SSH account username, and verified host-key fingerprint.

On the guest VPS, inspect the ED25519 SSH host-key fingerprint with:

    ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256

Compare the fingerprint through a trusted channel before saving it. Do not trust an unverified first connection.

## Customer SSH commands

- /ssh connect — show the SSH command
- /ssh test — verify broker access and host-key pinning
- /ssh key-add — install a customer public key
- /ssh key-list — list active public keys
- /ssh key-remove — remove a key by fingerprint

Only public keys are accepted. Private key material is never requested or stored. The broker account needs write access to its own ~/.ssh/authorized_keys file on each guest.

## SSHX

SSHX opens an interactive PTY on the guest VPS and runs the configured SSHX CLI. Install the official SSHX client on each target guest account first and ensure it is available in that account's PATH. The bot does not automatically run remote installers.

SSHX is disabled by default. An administrator must explicitly set SSHX_ENABLED=true after reviewing the security implications. The generated URL grants interactive terminal access to anyone possessing it. It is delivered only in an ephemeral Discord response, is not stored in the database or logs, and is limited to 5–30 minutes.

SSHX uses the hosted sshx.io relay by default. Review the upstream project's privacy and deployment notes before enabling it for customer systems. The upstream project currently says self-hosted deployment is not supported.

## Operational limitations

- SSHX terminal connections are held in bot process memory. A bot restart closes its SSH connection; sessions are marked interrupted at startup.
- VPS provisioning must populate Instance.ownerDiscordId with the owning Discord user ID. Legacy ownerId equality is also accepted.
- The broker public key must already be authorized on each guest. The future provisioning agent must automate this.
- These modules do not yet provision VPS instances, assign public IPs, configure firewalls, or manage SSH host keys automatically.
- Do not expose arbitrary shell execution as a Discord command.

## Test rollout

1. Apply the Prisma migration in a disposable test database.
2. Protect the broker private key on the bot host.
3. Configure one test VPS endpoint and verify its host fingerprint.
4. Run /ssh test.
5. Test adding and removing a disposable public key.
6. Install SSHX manually on a non-production test guest.
7. Enable SSHX only for a test and verify expiry and revocation before customer rollout.
