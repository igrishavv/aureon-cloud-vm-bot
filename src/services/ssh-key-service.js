import { parseSshPublicKey } from './ssh-utils.js';

export class SshKeyService {
  constructor(prisma, broker) {
    this.prisma = prisma;
    this.broker = broker;
  }

  async add(instance, discordUserId, label, rawPublicKey) {
    const parsed = parseSshPublicKey(rawPublicKey);
    const existing = await this.prisma.sshKey.findUnique({
      where: { instanceId_fingerprint: { instanceId: instance.id, fingerprint: parsed.fingerprint } }
    });
    if (existing?.status === 'active') throw new Error('This SSH key is already active on the VPS.');

    const record = existing
      ? await this.prisma.sshKey.update({
          where: { id: existing.id },
          data: { status: 'pending', revokedAt: null, label, publicKey: parsed.publicKey, addedByDiscordId: discordUserId }
        })
      : await this.prisma.sshKey.create({
          data: {
            instanceId: instance.id,
            fingerprint: parsed.fingerprint,
            publicKey: parsed.publicKey,
            label,
            addedByDiscordId: discordUserId,
            status: 'pending'
          }
        });

    try {
      await this.broker.addPublicKey(instance, parsed.publicKey);
      return await this.prisma.sshKey.update({
        where: { id: record.id },
        data: { status: 'active', revokedAt: null }
      });
    } catch (error) {
      await this.prisma.sshKey.update({ where: { id: record.id }, data: { status: 'failed' } });
      throw error;
    }
  }

  async list(instanceId) {
    return this.prisma.sshKey.findMany({
      where: { instanceId, status: 'active', revokedAt: null },
      orderBy: { createdAt: 'desc' },
      select: { id: true, label: true, fingerprint: true, createdAt: true, addedByDiscordId: true }
    });
  }

  async remove(instance, fingerprint) {
    const record = await this.prisma.sshKey.findUnique({
      where: { instanceId_fingerprint: { instanceId: instance.id, fingerprint } }
    });
    if (!record || record.status !== 'active' || record.revokedAt) {
      throw new Error('Active SSH key was not found.');
    }
    await this.broker.removePublicKey(instance, record.publicKey);
    return this.prisma.sshKey.update({
      where: { id: record.id },
      data: { status: 'revoked', revokedAt: new Date() }
    });
  }
}
