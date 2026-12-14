function parseRoleIds(raw = '') {
  return String(raw).split(',').map((item) => item.trim()).filter(Boolean);
}

function memberHasAnyRole(interaction, roleIds) {
  if (!roleIds.length) return false;
  const roles = interaction.member?.roles;
  if (roles?.cache?.some) return roleIds.some((id) => roles.cache.has(id));
  if (Array.isArray(roles)) return roleIds.some((id) => roles.includes(id));
  return false;
}

export function isAdmin(interaction, env) {
  return memberHasAnyRole(interaction, parseRoleIds(env.ADMIN_ROLE_IDS));
}

export function isStaff(interaction, env) {
  return isAdmin(interaction, env) ||
    memberHasAnyRole(interaction, parseRoleIds(env.STAFF_ROLE_IDS));
}

export async function isInstanceOwner(prisma, instance, discordId) {
  if (instance.ownerDiscordId === discordId || instance.ownerId === discordId) return true;

  // Older records may store the internal User.id in Instance.ownerId.
  const ownerUser = await prisma.user.findFirst({
    where: {
      OR: [
        { id: instance.ownerId },
        { discordId: instance.ownerId }
      ]
    },
    select: { discordId: true }
  });
  return ownerUser?.discordId === discordId;
}

export async function getAccessibleInstance(prisma, interaction, externalId, env) {
  const instance = await prisma.instance.findUnique({ where: { externalId } });
  if (!instance) throw new Error('VPS instance was not found.');
  const owner = await isInstanceOwner(prisma, instance, interaction.user.id);
  if (!owner && !isStaff(interaction, env)) {
    throw new Error('You do not have permission to access this VPS.');
  }
  return instance;
}

export async function getAdminInstance(prisma, interaction, externalId, env) {
  if (!isAdmin(interaction, env)) throw new Error('This operation requires an administrator role.');
  const instance = await prisma.instance.findUnique({ where: { externalId } });
  if (!instance) throw new Error('VPS instance was not found.');
  return instance;
}
