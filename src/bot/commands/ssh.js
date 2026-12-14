import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import { getAccessibleInstance, getAdminInstance, isAdmin } from '../../domain/instance-access.js';
import { parseSshPublicKey, validateHostFingerprint, validateSshHost, validateSshUsername } from '../../services/ssh-utils.js';

const instanceOption = (option) => option
  .setName('instance_id')
  .setDescription('VPS instance ID')
  .setRequired(true);

export const sshCommand = {
  data: new SlashCommandBuilder()
    .setName('ssh')
    .setDescription('Manage secure SSH access for your VPS')
    .addSubcommand((sub) => sub.setName('connect').setDescription('Show SSH connection details').addStringOption(instanceOption))
    .addSubcommand((sub) => sub.setName('test').setDescription('Test the SSH management connection').addStringOption(instanceOption))
    .addSubcommand((sub) => sub.setName('key-add').setDescription('Add your SSH public key').addStringOption(instanceOption).addStringOption((o) => o.setName('label').setDescription('Key label').setMaxLength(40).setRequired(true)).addStringOption((o) => o.setName('public_key').setDescription('One-line SSH public key').setMaxLength(1000).setRequired(true)))
    .addSubcommand((sub) => sub.setName('key-list').setDescription('List active SSH public keys').addStringOption(instanceOption))
    .addSubcommand((sub) => sub.setName('key-remove').setDescription('Revoke an SSH public key').addStringOption(instanceOption).addStringOption((o) => o.setName('fingerprint').setDescription('OpenSSH SHA256 fingerprint').setMaxLength(60).setRequired(true)))
    .addSubcommand((sub) => sub.setName('endpoint-set').setDescription('Configure a VPS SSH endpoint (administrators only)').addStringOption(instanceOption).addStringOption((o) => o.setName('host').setDescription('VPS IP address or hostname').setMaxLength(253).setRequired(true)).addIntegerOption((o) => o.setName('port').setDescription('SSH port').setMinValue(1).setMaxValue(65535).setRequired(true)).addStringOption((o) => o.setName('username').setDescription('Linux SSH account').setMaxLength(32).setRequired(true)).addStringOption((o) => o.setName('host_key_sha256').setDescription('Pinned SHA256 host fingerprint').setMaxLength(60).setRequired(true))),

  async execute(interaction, services) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const sub = interaction.options.getSubcommand();
    const externalId = interaction.options.getString('instance_id');
    try {
      if (sub === 'endpoint-set') {
        if (!isAdmin(interaction, services.env)) throw new Error('Only administrators can configure SSH endpoints.');
        const instance = await getAdminInstance(services.prisma, interaction, externalId, services.env);
        const sshHost = validateSshHost(interaction.options.getString('host'));
        const sshPort = interaction.options.getInteger('port');
        const sshUsername = validateSshUsername(interaction.options.getString('username'));
        const sshHostKeySha256 = validateHostFingerprint(interaction.options.getString('host_key_sha256'));
        await services.prisma.instance.update({
          where: { id: instance.id },
          data: { sshHost, sshPort, sshUsername, sshHostKeySha256 }
        });
        await interaction.editReply('SSH endpoint saved. The host key is pinned; run /ssh test before sharing connection details.');
        return;
      }

      const instance = await getAccessibleInstance(services.prisma, interaction, externalId, services.env);
      if (sub === 'connect') {
        if (!instance.sshHost || !instance.sshUsername) throw new Error('SSH endpoint has not been configured by an administrator.');
        const host = instance.sshHost.includes(':') ? '[' + instance.sshHost + ']' : instance.sshHost;
        await interaction.editReply(
          'SSH connection command:\nssh -p ' + (instance.sshPort || 22) + ' ' + instance.sshUsername + '@' + host +
          '\n\nYour own public key must be installed first with /ssh key-add.'
        );
      } else if (sub === 'test') {
        await services.sshBroker.test(instance);
        await interaction.editReply('SSH management connection verified. Host-key fingerprint matched.');
      } else if (sub === 'key-add') {
        const label = interaction.options.getString('label').trim();
        if (!label) throw new Error('Key label cannot be empty.');
        const key = parseSshPublicKey(interaction.options.getString('public_key'));
        const saved = await services.sshKeys.add(instance, interaction.user.id, label, key.publicKey);
        await interaction.editReply('SSH public key installed successfully.\nLabel: ' + saved.label + '\nFingerprint: ' + saved.fingerprint);
      } else if (sub === 'key-list') {
        const keys = await services.sshKeys.list(instance.id);
        const lines = keys.map((key) => '• ' + key.label + ' — ' + key.fingerprint);
        await interaction.editReply(keys.length ? 'Active SSH keys:\n' + lines.join('\n') : 'No active SSH keys are registered for this VPS.');
      } else if (sub === 'key-remove') {
        const fingerprint = interaction.options.getString('fingerprint').trim();
        const removed = await services.sshKeys.remove(instance, fingerprint);
        await interaction.editReply('SSH key revoked: ' + removed.fingerprint);
      }
    } catch (error) {
      await interaction.editReply('SSH operation failed: ' + error.message);
    }
  }
};
