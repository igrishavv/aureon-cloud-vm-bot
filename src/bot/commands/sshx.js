import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { getAccessibleInstance, isStaff } from '../../domain/instance-access.js';

export const sshxCommand = {
  data: new SlashCommandBuilder()
    .setName('sshx')
    .setDescription('Create and manage temporary SSHX terminal-sharing sessions')
    .addSubcommand((sub) => sub.setName('create').setDescription('Create a temporary interactive terminal').addStringOption((o) => o.setName('instance_id').setDescription('VPS instance ID').setRequired(true)).addIntegerOption((o) => o.setName('duration_minutes').setDescription('Session lifetime (5–30 minutes)').setMinValue(5).setMaxValue(30).setRequired(true)))
    .addSubcommand((sub) => sub.setName('sessions').setDescription('List recent SSHX sessions').addStringOption((o) => o.setName('instance_id').setDescription('VPS instance ID').setRequired(true)))
    .addSubcommand((sub) => sub.setName('revoke').setDescription('Revoke an SSHX session').addStringOption((o) => o.setName('session_id').setDescription('SSHX session ID').setRequired(true))),

  async execute(interaction, services) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const sub = interaction.options.getSubcommand();
    try {
      if (sub === 'create') {
        const externalId = interaction.options.getString('instance_id');
        const instance = await getAccessibleInstance(services.prisma, interaction, externalId, services.env);
        const duration = interaction.options.getInteger('duration_minutes');
        const session = await services.sshx.create(instance, interaction.user.id, duration);
        await interaction.editReply(
          'Temporary SSHX terminal created. Expires: ' + session.expiresAt.toISOString() +
          '\nSession ID: ' + session.id +
          '\n\n' + session.url +
          '\n\nThis link grants interactive terminal access. Do not post or forward it. It is not stored by the bot and will be closed at expiry or revocation.'
        );
      } else if (sub === 'sessions') {
        const externalId = interaction.options.getString('instance_id');
        const instance = await getAccessibleInstance(services.prisma, interaction, externalId, services.env);
        const sessions = await services.sshx.list(instance.id, interaction.user.id, isStaff(interaction, services.env));
        const lines = sessions.map((s) => '• ' + s.id + ' — ' + s.status + ' — expires ' + s.expiresAt.toISOString());
        await interaction.editReply(sessions.length ? lines.join('\n') : 'No SSHX sessions found.');
      } else if (sub === 'revoke') {
        const sessionId = interaction.options.getString('session_id');
        const record = await services.prisma.sshxSession.findUnique({
          where: { id: sessionId },
          include: { instance: true }
        });
        if (!record) throw new Error('SSHX session was not found.');
        const instance = await getAccessibleInstance(services.prisma, interaction, record.instance.externalId, services.env);
        const isOwner = instance.ownerDiscordId === interaction.user.id || instance.ownerId === interaction.user.id;
        if (record.requestedByDiscordId !== interaction.user.id && !isOwner && !isStaff(interaction, services.env)) {
          throw new Error('You cannot revoke another user’s SSHX session.');
        }
        await services.sshx.revoke(record.id);
        await interaction.editReply('SSHX session revoked. The bot closed its terminal connection if it is still active.');
      }
    } catch (error) {
      await interaction.editReply('SSHX operation failed: ' + error.message);
    }
  }
};
