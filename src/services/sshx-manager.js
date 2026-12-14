export class SshxManager {
  constructor(prisma, broker, env, logger) {
    this.prisma = prisma;
    this.broker = broker;
    this.env = env;
    this.logger = logger;
    this.active = new Map();
  }

  async markInterruptedOnStartup() {
    await this.prisma.sshxSession.updateMany({
      where: { status: { in: ['starting', 'active'] } },
      data: { status: 'interrupted', revokedAt: new Date() }
    });
  }

  async create(instance, discordUserId, durationMinutes) {
    if (!this.env.SSHX_ENABLED) {
      throw new Error('SSHX is disabled. An administrator must set SSHX_ENABLED=true after reviewing the security implications.');
    }
    if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 30) {
      throw new Error('SSHX session duration must be between 5 and 30 minutes.');
    }
    const activeCount = await this.prisma.sshxSession.count({
      where: {
        instanceId: instance.id,
        requestedByDiscordId: discordUserId,
        status: 'active',
        expiresAt: { gt: new Date() }
      }
    });
    if (activeCount >= 1) throw new Error('You already have an active SSHX session for this VPS.');

    const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000);
    const record = await this.prisma.sshxSession.create({
      data: { instanceId: instance.id, requestedByDiscordId: discordUserId, status: 'starting', expiresAt }
    });

    let session;
    try {
      session = await this.broker.openSshx(instance);
      await this.prisma.sshxSession.update({ where: { id: record.id }, data: { status: 'active' } });
    } catch (error) {
      await this.prisma.sshxSession.update({
        where: { id: record.id },
        data: { status: 'failed', revokedAt: new Date() }
      });
      throw error;
    }

    const timer = setTimeout(() => {
      this.revoke(record.id, 'expired').catch((error) => {
        this.logger.error({ error, sessionId: record.id }, 'Failed to expire SSHX session');
      });
    }, Math.max(1000, expiresAt.getTime() - Date.now()));
    timer.unref?.();
    this.active.set(record.id, { close: session.close, timer });
    return { id: record.id, url: session.url, expiresAt };
  }

  async list(instanceId, discordUserId, includeAll = false) {
    return this.prisma.sshxSession.findMany({
      where: {
        instanceId,
        ...(includeAll ? {} : { requestedByDiscordId: discordUserId })
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        requestedByDiscordId: true,
        status: true,
        createdAt: true,
        expiresAt: true,
        revokedAt: true
      }
    });
  }

  async revoke(sessionId, status = 'revoked') {
    const active = this.active.get(sessionId);
    if (active) {
      clearTimeout(active.timer);
      try { active.close(); } catch (error) {
        this.logger.warn({ error, sessionId }, 'SSHX stream close reported an error');
      }
      this.active.delete(sessionId);
    }
    return this.prisma.sshxSession.update({
      where: { id: sessionId },
      data: { status, revokedAt: new Date() }
    });
  }

  async closeAll() {
    for (const [sessionId, active] of this.active.entries()) {
      clearTimeout(active.timer);
      try { active.close(); } catch {}
      this.active.delete(sessionId);
    }
    await this.prisma.sshxSession.updateMany({
      where: { status: 'active' },
      data: { status: 'interrupted', revokedAt: new Date() }
    });
  }
}
