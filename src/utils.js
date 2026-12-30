const { PermissionFlagsBits } = require("discord.js");

function parseDuration(input) {
  const match = /^(\d+)([mhd])$/i.exec(input.trim());
  if (!match) return null;
  const amount = Number(match[1]);
  const multiplier = { m: 60_000, h: 3_600_000, d: 86_400_000 }[match[2].toLowerCase()];
  const duration = amount * multiplier;
  return Number.isSafeInteger(duration) && duration > 0 ? duration : null;
}

function canManageStaff(member, staffRoleId) {
  return member.permissions.has(PermissionFlagsBits.ManageGuild)
    || Boolean(staffRoleId && member.roles.cache.has(staffRoleId));
}

function getUserId(input) {
  return input.match(/^<@!?(\d+)>$/)?.[1] || (/^\d{17,20}$/.test(input) ? input : null);
}

function truncate(value, maxLength) {
  return value.length > maxLength ? `${value.slice(0, maxLength - 1)}…` : value;
}

module.exports = { canManageStaff, getUserId, parseDuration, truncate };
