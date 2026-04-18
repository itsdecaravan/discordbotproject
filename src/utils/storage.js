import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');

const STORE_DEFAULTS = {
  'config.json': {},
  'warnings.json': {},
  'tickets.json': {},
  'levels.json': {},
};

function getFilePath(filename) {
  return path.join(DATA_DIR, filename);
}

function clone(value) {
  return structuredClone(value);
}

export function ensureDataFiles() {
  mkdirSync(DATA_DIR, { recursive: true });

  for (const [filename, fallback] of Object.entries(STORE_DEFAULTS)) {
    const filePath = getFilePath(filename);
    if (!existsSync(filePath)) {
      writeFileSync(filePath, JSON.stringify(fallback, null, 2));
    }
  }
}

function readStore(filename, fallback) {
  ensureDataFiles();

  try {
    const raw = readFileSync(getFilePath(filename), 'utf8');
    if (!raw.trim()) {
      return clone(fallback);
    }

    return JSON.parse(raw);
  } catch (error) {
    return clone(fallback);
  }
}

function writeStore(filename, data) {
  ensureDataFiles();
  writeFileSync(getFilePath(filename), JSON.stringify(data, null, 2));
}

export function getGuildConfig(guildId) {
  const config = readStore('config.json', {});
  return config[guildId] ?? {};
}

export function setGuildConfig(guildId, patch) {
  const config = readStore('config.json', {});
  config[guildId] = {
    ...(config[guildId] ?? {}),
    ...patch,
  };
  writeStore('config.json', config);
  return config[guildId];
}

export function getWarnings(guildId, userId) {
  const warnings = readStore('warnings.json', {});
  return warnings[guildId]?.[userId] ?? [];
}

export function addWarning(guildId, userId, warning) {
  const warnings = readStore('warnings.json', {});
  warnings[guildId] ??= {};
  warnings[guildId][userId] ??= [];
  warnings[guildId][userId].push(warning);
  writeStore('warnings.json', warnings);
  return warnings[guildId][userId];
}

export function clearWarnings(guildId, userId) {
  const warnings = readStore('warnings.json', {});
  const count = warnings[guildId]?.[userId]?.length ?? 0;

  if (warnings[guildId]?.[userId]) {
    warnings[guildId][userId] = [];
    writeStore('warnings.json', warnings);
  }

  return count;
}

export function getTicketByChannel(guildId, channelId) {
  const tickets = readStore('tickets.json', {});
  return (tickets[guildId] ?? []).find((ticket) => ticket.channelId === channelId) ?? null;
}

export function getOpenTicketByOwner(guildId, ownerId) {
  const tickets = readStore('tickets.json', {});
  return (
    (tickets[guildId] ?? []).find(
      (ticket) => ticket.ownerId === ownerId && ticket.status === 'open',
    ) ?? null
  );
}

export function createTicket(ticket) {
  const tickets = readStore('tickets.json', {});
  tickets[ticket.guildId] ??= [];
  tickets[ticket.guildId].push(ticket);
  writeStore('tickets.json', tickets);
  return ticket;
}

export function updateTicket(guildId, channelId, updater) {
  const tickets = readStore('tickets.json', {});
  const guildTickets = tickets[guildId] ?? [];
  const index = guildTickets.findIndex((ticket) => ticket.channelId === channelId);

  if (index === -1) {
    return null;
  }

  const updated = updater(clone(guildTickets[index]));
  guildTickets[index] = updated;
  tickets[guildId] = guildTickets;
  writeStore('tickets.json', tickets);
  return updated;
}

function defaultLevelProfile() {
  return {
    xp: 0,
    level: 0,
    totalXp: 0,
    lastEarnedAt: 0,
    messages: 0,
  };
}

export function getLevelProfile(guildId, userId) {
  const levels = readStore('levels.json', {});
  return levels[guildId]?.users?.[userId] ?? defaultLevelProfile();
}

export function updateLevelProfile(guildId, userId, updater) {
  const levels = readStore('levels.json', {});
  levels[guildId] ??= { users: {} };

  const current = levels[guildId].users[userId] ?? defaultLevelProfile();
  const updated = updater(clone(current));

  levels[guildId].users[userId] = updated;
  writeStore('levels.json', levels);
  return updated;
}

export function getLeaderboard(guildId, limit = 10) {
  const levels = readStore('levels.json', {});
  const entries = Object.entries(levels[guildId]?.users ?? {});

  return entries
    .map(([userId, profile]) => ({
      userId,
      ...profile,
    }))
    .sort((left, right) => right.totalXp - left.totalXp)
    .slice(0, limit);
}
