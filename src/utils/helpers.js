import { PermissionFlagsBits } from 'discord.js';

const DURATION_UNITS = {
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
  w: 604_800_000,
};

export function parseDuration(input) {
  const match = /^(\d+)([smhdw])$/i.exec(input.trim());
  if (!match) {
    return null;
  }

  const value = Number(match[1]);
  const unit = match[2].toLowerCase();

  if (!Number.isFinite(value) || value <= 0) {
    return null;
  }

  return value * DURATION_UNITS[unit];
}

export function formatDuration(milliseconds) {
  const units = [
    ['day', 86_400_000],
    ['hour', 3_600_000],
    ['minute', 60_000],
    ['second', 1_000],
  ];

  let remaining = milliseconds;
  const parts = [];

  for (const [label, amount] of units) {
    const value = Math.floor(remaining / amount);
    if (value > 0) {
      parts.push(`${value} ${label}${value === 1 ? '' : 's'}`);
      remaining -= value * amount;
    }

    if (parts.length === 2) {
      break;
    }
  }

  return parts.join(', ') || '0 seconds';
}

export function sanitizeChannelName(value) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 80) || 'member'
  );
}

export function xpForNextLevel(level) {
  return 100 + (level * 50) + (level * level * 20);
}

export function hasSupportAccess(member, supportRoleId) {
  return (
    member.permissions.has(PermissionFlagsBits.ManageChannels) ||
    Boolean(supportRoleId && member.roles.cache.has(supportRoleId))
  );
}

export function createProgressBar(current, total, size = 12) {
  const safeTotal = Math.max(total, 1);
  const ratio = Math.max(0, Math.min(1, current / safeTotal));
  const filled = Math.round(ratio * size);

  return `${'#'.repeat(filled)}${'-'.repeat(size - filled)}`;
}
