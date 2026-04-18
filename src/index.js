import 'dotenv/config';

import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  PermissionFlagsBits,
} from 'discord.js';

import {
  addWarning,
  clearWarnings,
  createTicket,
  ensureDataFiles,
  getGuildConfig,
  getLeaderboard,
  getLevelProfile,
  getOpenTicketByOwner,
  getTicketByChannel,
  getWarnings,
  setGuildConfig,
  updateLevelProfile,
  updateTicket,
} from './utils/storage.js';
import {
  createProgressBar,
  formatDuration,
  hasSupportAccess,
  parseDuration,
  sanitizeChannelName,
  xpForNextLevel,
} from './utils/helpers.js';

const MAX_TIMEOUT_MS = 28 * 24 * 60 * 60 * 1_000;
const XP_COOLDOWN_MS = 60_000;
const OPEN_TICKET_ID = 'ticket:open';
const CLOSE_TICKET_ID = 'ticket:close';

if (!process.env.DISCORD_TOKEN) {
  throw new Error('Missing DISCORD_TOKEN in your environment.');
}

ensureDataFiles();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
  ],
});

function ticketButtonRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(OPEN_TICKET_ID)
      .setLabel('Open Ticket')
      .setStyle(ButtonStyle.Primary),
  );
}

function closeTicketButtonRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(CLOSE_TICKET_ID)
      .setLabel('Close Ticket')
      .setStyle(ButtonStyle.Danger),
  );
}

function createTicketPanelEmbed() {
  return new EmbedBuilder()
    .setColor(0x3b82f6)
    .setTitle('Support Tickets')
    .setDescription(
      'Need help from staff? Press the button below and I will create a private support ticket for you.',
    );
}

function createTicketEmbed(user) {
  return new EmbedBuilder()
    .setColor(0x22c55e)
    .setTitle('Ticket Opened')
    .setDescription(
      `Thanks for opening a ticket, ${user}. Explain your issue here and a staff member will help you soon.`,
    );
}

async function safeReply(interaction, payload) {
  if (interaction.deferred || interaction.replied) {
    return interaction.followUp(payload);
  }

  return interaction.reply(payload);
}

async function fetchGuildChannel(guild, channelId) {
  if (!channelId) {
    return null;
  }

  return guild.channels.fetch(channelId).catch(() => null);
}

async function fetchLogChannel(guild, channelId) {
  const channel = await fetchGuildChannel(guild, channelId);

  if (!channel || !channel.isTextBased() || typeof channel.send !== 'function') {
    return null;
  }

  return channel;
}

function formatConfigValue(value, formatter = (current) => current) {
  return value ? formatter(value) : '`not set`';
}

async function sendConfigSummary(interaction) {
  const config = getGuildConfig(interaction.guildId);

  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle('Server Bot Configuration')
    .addFields(
      {
        name: 'Ticket Category',
        value: formatConfigValue(config.ticketCategoryId, (value) => `<#${value}>`),
        inline: true,
      },
      {
        name: 'Support Role',
        value: formatConfigValue(config.supportRoleId, (value) => `<@&${value}>`),
        inline: true,
      },
      {
        name: 'Ticket Log',
        value: formatConfigValue(config.ticketLogChannelId, (value) => `<#${value}>`),
        inline: true,
      },
      {
        name: 'Moderation Log',
        value: formatConfigValue(config.modLogChannelId, (value) => `<#${value}>`),
        inline: true,
      },
      {
        name: 'Level-up Channel',
        value: formatConfigValue(config.levelUpChannelId, (value) => `<#${value}>`),
        inline: true,
      },
    );

  await safeReply(interaction, { embeds: [embed], ephemeral: true });
}

async function handleConfigure(interaction) {
  const subcommand = interaction.options.getSubcommand();

  if (subcommand === 'show') {
    await sendConfigSummary(interaction);
    return;
  }

  const channel = interaction.options.getChannel('channel');
  const role = interaction.options.getRole('role');

  const fieldBySubcommand = {
    'ticket-category': 'ticketCategoryId',
    'support-role': 'supportRoleId',
    'ticket-log': 'ticketLogChannelId',
    'mod-log': 'modLogChannelId',
    'level-up-channel': 'levelUpChannelId',
  };

  const field = fieldBySubcommand[subcommand];

  if (subcommand === 'ticket-category' && channel?.type !== ChannelType.GuildCategory) {
    await safeReply(interaction, {
      content: 'Please choose a category channel for ticket creation.',
      ephemeral: true,
    });
    return;
  }

  if (
    channel &&
    subcommand !== 'ticket-category' &&
    (!channel.isTextBased() || typeof channel.send !== 'function')
  ) {
    await safeReply(interaction, {
      content: 'Please choose a text channel for that setting.',
      ephemeral: true,
    });
    return;
  }

  const value = channel?.id ?? role?.id;
  const updatedConfig = setGuildConfig(interaction.guildId, { [field]: value });
  const prettyValue = channel ? `<#${channel.id}>` : `<@&${role.id}>`;

  await safeReply(interaction, {
    content: `Updated **${subcommand}** to ${prettyValue}.`,
    ephemeral: true,
  });

  if (updatedConfig && subcommand !== 'show') {
    await sendConfigSummary(interaction);
  }
}

async function handleTicketPanel(interaction) {
  await interaction.deferReply({ ephemeral: true });

  const channel = interaction.options.getChannel('channel') ?? interaction.channel;

  if (!channel?.isTextBased() || typeof channel.send !== 'function') {
    await interaction.editReply({
      content: 'Pick a text channel where I can post the ticket panel.',
    });
    return;
  }

  await channel.send({
    embeds: [createTicketPanelEmbed()],
    components: [ticketButtonRow()],
  });

  await interaction.editReply({
    content: `Posted the ticket panel in ${channel}.`,
  });
}

async function handleOpenTicket(interaction) {
  const config = getGuildConfig(interaction.guildId);
  const existingTicket = getOpenTicketByOwner(interaction.guildId, interaction.user.id);

  if (existingTicket) {
    await safeReply(interaction, {
      content: `You already have an open ticket: <#${existingTicket.channelId}>`,
      ephemeral: true,
    });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  const category = await fetchGuildChannel(interaction.guild, config.ticketCategoryId);
  const ticketName = `ticket-${sanitizeChannelName(interaction.user.username)}`;

  const permissionOverwrites = [
    {
      id: interaction.guild.roles.everyone.id,
      deny: [PermissionFlagsBits.ViewChannel],
    },
    {
      id: interaction.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
        PermissionFlagsBits.ReadMessageHistory,
      ],
    },
    {
      id: client.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ManageMessages,
        PermissionFlagsBits.ReadMessageHistory,
      ],
    },
  ];

  if (config.supportRoleId) {
    permissionOverwrites.push({
      id: config.supportRoleId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.ReadMessageHistory,
      ],
    });
  }

  const ticketChannel = await interaction.guild.channels.create({
    name: ticketName,
    type: ChannelType.GuildText,
    parent: category?.type === ChannelType.GuildCategory ? category.id : null,
    permissionOverwrites,
    reason: `Support ticket opened by ${interaction.user.tag}`,
  });

  createTicket({
    guildId: interaction.guildId,
    channelId: ticketChannel.id,
    ownerId: interaction.user.id,
    status: 'open',
    createdAt: new Date().toISOString(),
  });

  await ticketChannel.send({
    content: config.supportRoleId ? `<@&${config.supportRoleId}> ${interaction.user}` : `${interaction.user}`,
    embeds: [createTicketEmbed(interaction.user)],
    components: [closeTicketButtonRow()],
  });

  const logChannel = await fetchLogChannel(interaction.guild, config.ticketLogChannelId);
  if (logChannel) {
    await logChannel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(0x3b82f6)
          .setTitle('Ticket Opened')
          .setDescription(`${interaction.user} opened ${ticketChannel}.`),
      ],
    });
  }

  await interaction.editReply({
    content: `Your ticket is ready: ${ticketChannel}`,
  });
}

async function closeTicketChannel(interaction) {
  const ticket = getTicketByChannel(interaction.guildId, interaction.channelId);
  if (!ticket || ticket.status !== 'open') {
    await safeReply(interaction, {
      content: 'This channel is not an open ticket.',
      ephemeral: true,
    });
    return;
  }

  const config = getGuildConfig(interaction.guildId);
  const allowedToClose =
    interaction.user.id === ticket.ownerId ||
    hasSupportAccess(interaction.member, config.supportRoleId);

  if (!allowedToClose) {
    await safeReply(interaction, {
      content: 'Only the ticket creator or support staff can close this ticket.',
      ephemeral: true,
    });
    return;
  }

  updateTicket(interaction.guildId, interaction.channelId, (current) => ({
    ...current,
    status: 'closed',
    closedAt: new Date().toISOString(),
    closedBy: interaction.user.id,
  }));

  const logChannel = await fetchLogChannel(interaction.guild, config.ticketLogChannelId);
  if (logChannel) {
    await logChannel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(0xef4444)
          .setTitle('Ticket Closed')
          .setDescription(`${interaction.user} closed <#${interaction.channelId}>.`),
      ],
    });
  }

  if (config.supportRoleId) {
    await interaction.channel.permissionOverwrites.edit(ticket.ownerId, {
      ViewChannel: false,
      SendMessages: false,
    });

    const archivedName = `closed-${interaction.channel.name.replace(/^ticket-/, '')}`
      .slice(0, 95);

    await interaction.channel.setName(archivedName);

    await safeReply(interaction, {
      content: 'Ticket closed and archived for staff.',
      ephemeral: true,
    });
    return;
  }

  await safeReply(interaction, {
    content: 'Ticket closed. This channel will now be deleted.',
    ephemeral: true,
  });

  await interaction.channel.delete(`Ticket closed by ${interaction.user.tag}`);
}

async function handleAddTicketMember(interaction) {
  const ticket = getTicketByChannel(interaction.guildId, interaction.channelId);
  const config = getGuildConfig(interaction.guildId);

  if (!ticket || ticket.status !== 'open') {
    await safeReply(interaction, {
      content: 'Use this command in an open ticket channel.',
      ephemeral: true,
    });
    return;
  }

  if (!hasSupportAccess(interaction.member, config.supportRoleId)) {
    await safeReply(interaction, {
      content: 'Only support staff can add members to a ticket.',
      ephemeral: true,
    });
    return;
  }

  const user = interaction.options.getUser('user', true);

  await interaction.channel.permissionOverwrites.edit(user.id, {
    ViewChannel: true,
    SendMessages: true,
    ReadMessageHistory: true,
    AttachFiles: true,
  });

  await safeReply(interaction, {
    content: `Added ${user} to this ticket.`,
    ephemeral: true,
  });
}

async function handleRemoveTicketMember(interaction) {
  const ticket = getTicketByChannel(interaction.guildId, interaction.channelId);
  const config = getGuildConfig(interaction.guildId);

  if (!ticket || ticket.status !== 'open') {
    await safeReply(interaction, {
      content: 'Use this command in an open ticket channel.',
      ephemeral: true,
    });
    return;
  }

  if (!hasSupportAccess(interaction.member, config.supportRoleId)) {
    await safeReply(interaction, {
      content: 'Only support staff can remove members from a ticket.',
      ephemeral: true,
    });
    return;
  }

  const user = interaction.options.getUser('user', true);
  if (user.id === ticket.ownerId) {
    await safeReply(interaction, {
      content: 'You cannot remove the original ticket owner with this command.',
      ephemeral: true,
    });
    return;
  }

  await interaction.channel.permissionOverwrites.edit(user.id, {
    ViewChannel: false,
    SendMessages: false,
    ReadMessageHistory: false,
  });

  await safeReply(interaction, {
    content: `Removed ${user} from this ticket.`,
    ephemeral: true,
  });
}

async function sendModerationLog(guild, embed) {
  const config = getGuildConfig(guild.id);
  const logChannel = await fetchLogChannel(guild, config.modLogChannelId);

  if (logChannel) {
    await logChannel.send({ embeds: [embed] });
  }
}

async function handleWarn(interaction) {
  const user = interaction.options.getUser('user', true);
  const reason = interaction.options.getString('reason', true);
  const warningList = addWarning(interaction.guildId, user.id, {
    reason,
    moderatorId: interaction.user.id,
    createdAt: new Date().toISOString(),
  });

  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle('Member Warned')
    .setDescription(`${user} was warned.`)
    .addFields(
      { name: 'Reason', value: reason },
      { name: 'Warnings', value: `${warningList.length}`, inline: true },
      { name: 'Moderator', value: `${interaction.user}`, inline: true },
    );

  await safeReply(interaction, { embeds: [embed], ephemeral: true });
  await sendModerationLog(interaction.guild, embed);
}

async function handleWarnings(interaction) {
  const user = interaction.options.getUser('user') ?? interaction.user;
  const canViewOthers = interaction.memberPermissions.has(PermissionFlagsBits.ModerateMembers);

  if (user.id !== interaction.user.id && !canViewOthers) {
    await safeReply(interaction, {
      content: 'You can only view your own warnings unless you are a moderator.',
      ephemeral: true,
    });
    return;
  }

  const warnings = getWarnings(interaction.guildId, user.id);

  if (warnings.length === 0) {
    await safeReply(interaction, {
      content: `${user} has no stored warnings.`,
      ephemeral: true,
    });
    return;
  }

  const description = warnings
    .slice(-10)
    .map((warning, index) => {
      const number = warnings.length - Math.min(10, warnings.length) + index + 1;
      const date = new Date(warning.createdAt).toLocaleString();
      return `**#${number}** - ${warning.reason}\nBy <@${warning.moderatorId}> on ${date}`;
    })
    .join('\n\n');

  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle(`Warnings for ${user.tag}`)
    .setDescription(description);

  await safeReply(interaction, { embeds: [embed], ephemeral: true });
}

async function handleClearWarnings(interaction) {
  const user = interaction.options.getUser('user', true);
  const cleared = clearWarnings(interaction.guildId, user.id);

  await safeReply(interaction, {
    content: `Cleared ${cleared} warning(s) for ${user}.`,
    ephemeral: true,
  });

  if (cleared > 0) {
    await sendModerationLog(
      interaction.guild,
      new EmbedBuilder()
        .setColor(0x10b981)
        .setTitle('Warnings Cleared')
        .setDescription(`${interaction.user} cleared ${cleared} warning(s) for ${user}.`),
    );
  }
}

async function handleTimeout(interaction) {
  const member = interaction.options.getMember('user');
  const durationText = interaction.options.getString('duration', true);
  const reason = interaction.options.getString('reason', true);

  if (!member) {
    await safeReply(interaction, {
      content: 'That member could not be found in this server.',
      ephemeral: true,
    });
    return;
  }

  const durationMs = parseDuration(durationText);
  if (!durationMs || durationMs > MAX_TIMEOUT_MS) {
    await safeReply(interaction, {
      content: 'Use a valid duration like `10m`, `2h`, `1d`, or `1w` up to 28 days.',
      ephemeral: true,
    });
    return;
  }

  if (!member.moderatable) {
    await safeReply(interaction, {
      content: 'I cannot timeout that member. Check role order and permissions.',
      ephemeral: true,
    });
    return;
  }

  await member.timeout(durationMs, reason);

  const embed = new EmbedBuilder()
    .setColor(0xf97316)
    .setTitle('Member Timed Out')
    .setDescription(`${member} was timed out for ${formatDuration(durationMs)}.`)
    .addFields(
      { name: 'Reason', value: reason },
      { name: 'Moderator', value: `${interaction.user}`, inline: true },
    );

  await safeReply(interaction, { embeds: [embed], ephemeral: true });
  await sendModerationLog(interaction.guild, embed);
}

async function handleUntimeout(interaction) {
  const member = interaction.options.getMember('user');
  const reason = interaction.options.getString('reason') ?? 'Timeout removed by moderator.';

  if (!member) {
    await safeReply(interaction, {
      content: 'That member could not be found in this server.',
      ephemeral: true,
    });
    return;
  }

  if (!member.moderatable) {
    await safeReply(interaction, {
      content: 'I cannot update that member. Check role order and permissions.',
      ephemeral: true,
    });
    return;
  }

  await member.timeout(null, reason);

  const embed = new EmbedBuilder()
    .setColor(0x10b981)
    .setTitle('Timeout Removed')
    .setDescription(`${interaction.user} removed the timeout from ${member}.`)
    .addFields({ name: 'Reason', value: reason });

  await safeReply(interaction, { embeds: [embed], ephemeral: true });
  await sendModerationLog(interaction.guild, embed);
}

async function handleKick(interaction) {
  const member = interaction.options.getMember('user');
  const reason = interaction.options.getString('reason', true);

  if (!member) {
    await safeReply(interaction, {
      content: 'That member could not be found in this server.',
      ephemeral: true,
    });
    return;
  }

  if (!member.kickable) {
    await safeReply(interaction, {
      content: 'I cannot kick that member. Check role order and permissions.',
      ephemeral: true,
    });
    return;
  }

  await member.kick(reason);

  const embed = new EmbedBuilder()
    .setColor(0xef4444)
    .setTitle('Member Kicked')
    .setDescription(`${interaction.user} kicked ${member.user.tag}.`)
    .addFields({ name: 'Reason', value: reason });

  await safeReply(interaction, { embeds: [embed], ephemeral: true });
  await sendModerationLog(interaction.guild, embed);
}

async function handleBan(interaction) {
  const user = interaction.options.getUser('user', true);
  const reason = interaction.options.getString('reason', true);
  const member = await interaction.guild.members.fetch(user.id).catch(() => null);

  if (member && !member.bannable) {
    await safeReply(interaction, {
      content: 'I cannot ban that member. Check role order and permissions.',
      ephemeral: true,
    });
    return;
  }

  await interaction.guild.members.ban(user.id, { reason });

  const embed = new EmbedBuilder()
    .setColor(0xdc2626)
    .setTitle('User Banned')
    .setDescription(`${interaction.user} banned ${user.tag}.`)
    .addFields({ name: 'Reason', value: reason });

  await safeReply(interaction, { embeds: [embed], ephemeral: true });
  await sendModerationLog(interaction.guild, embed);
}

async function handlePurge(interaction) {
  if (!interaction.channel?.isTextBased() || typeof interaction.channel.bulkDelete !== 'function') {
    await safeReply(interaction, {
      content: 'This command only works in a standard text channel.',
      ephemeral: true,
    });
    return;
  }

  const amount = interaction.options.getInteger('amount', true);
  const deleted = await interaction.channel.bulkDelete(amount, true);

  await safeReply(interaction, {
    content: `Deleted ${deleted.size} message(s). Older messages may be skipped by Discord.`,
    ephemeral: true,
  });
}

async function handleRank(interaction) {
  const user = interaction.options.getUser('user') ?? interaction.user;
  const profile = getLevelProfile(interaction.guildId, user.id);
  const nextLevelXp = xpForNextLevel(profile.level);

  const embed = new EmbedBuilder()
    .setColor(0x8b5cf6)
    .setTitle(`${user.tag}'s Rank`)
    .setDescription(
      `${createProgressBar(profile.xp, nextLevelXp)}\n${profile.xp}/${nextLevelXp} XP to next level`,
    )
    .addFields(
      { name: 'Level', value: `${profile.level}`, inline: true },
      { name: 'Total XP', value: `${profile.totalXp}`, inline: true },
      { name: 'Tracked Messages', value: `${profile.messages}`, inline: true },
    );

  await safeReply(interaction, { embeds: [embed], ephemeral: true });
}

async function handleLeaderboard(interaction) {
  const entries = getLeaderboard(interaction.guildId, 10);

  if (entries.length === 0) {
    await safeReply(interaction, {
      content: 'No one has earned XP yet. Start chatting to build the leaderboard.',
      ephemeral: true,
    });
    return;
  }

  const description = entries
    .map(
      (entry, index) =>
        `**${index + 1}.** <@${entry.userId}> - Level ${entry.level} - ${entry.totalXp} XP`,
    )
    .join('\n');

  const embed = new EmbedBuilder()
    .setColor(0x06b6d4)
    .setTitle('Server Leaderboard')
    .setDescription(description);

  await safeReply(interaction, { embeds: [embed] });
}

async function handleSlashCommand(interaction) {
  switch (interaction.commandName) {
    case 'configure':
      await handleConfigure(interaction);
      break;
    case 'ticketpanel':
      await handleTicketPanel(interaction);
      break;
    case 'closeticket':
      await closeTicketChannel(interaction);
      break;
    case 'addticketmember':
      await handleAddTicketMember(interaction);
      break;
    case 'removeticketmember':
      await handleRemoveTicketMember(interaction);
      break;
    case 'warn':
      await handleWarn(interaction);
      break;
    case 'warnings':
      await handleWarnings(interaction);
      break;
    case 'clearwarnings':
      await handleClearWarnings(interaction);
      break;
    case 'timeout':
      await handleTimeout(interaction);
      break;
    case 'untimeout':
      await handleUntimeout(interaction);
      break;
    case 'kick':
      await handleKick(interaction);
      break;
    case 'ban':
      await handleBan(interaction);
      break;
    case 'purge':
      await handlePurge(interaction);
      break;
    case 'rank':
      await handleRank(interaction);
      break;
    case 'leaderboard':
      await handleLeaderboard(interaction);
      break;
    default:
      await safeReply(interaction, {
        content: 'That command is not implemented yet.',
        ephemeral: true,
      });
  }
}

async function handleButton(interaction) {
  if (interaction.customId === OPEN_TICKET_ID) {
    await handleOpenTicket(interaction);
    return;
  }

  if (interaction.customId === CLOSE_TICKET_ID) {
    await closeTicketChannel(interaction);
  }
}

async function handleLeveling(message) {
  if (!message.guild || message.author.bot) {
    return;
  }

  const previousProfile = getLevelProfile(message.guild.id, message.author.id);
  const now = Date.now();

  if (now - previousProfile.lastEarnedAt < XP_COOLDOWN_MS) {
    return;
  }

  const gainedXp = Math.floor(Math.random() * 11) + 15;
  let leveledUp = false;

  const updatedProfile = updateLevelProfile(message.guild.id, message.author.id, (profile) => {
    profile.messages += 1;
    profile.lastEarnedAt = now;
    profile.totalXp += gainedXp;
    profile.xp += gainedXp;

    while (profile.xp >= xpForNextLevel(profile.level)) {
      profile.xp -= xpForNextLevel(profile.level);
      profile.level += 1;
      leveledUp = true;
    }

    return profile;
  });

  if (!leveledUp) {
    return;
  }

  const config = getGuildConfig(message.guild.id);
  const announcementChannel =
    (await fetchLogChannel(message.guild, config.levelUpChannelId)) ?? message.channel;

  if (announcementChannel && typeof announcementChannel.send === 'function') {
    await announcementChannel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(0x8b5cf6)
          .setTitle('Level Up')
          .setDescription(
            `${message.author} reached **level ${updatedProfile.level}**. Keep it going.`,
          ),
      ],
    });
  }
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      await handleSlashCommand(interaction);
      return;
    }

    if (interaction.isButton()) {
      await handleButton(interaction);
    }
  } catch (error) {
    console.error('Interaction error:', error);
    await safeReply(interaction, {
      content: 'Something went wrong while handling that action.',
      ephemeral: true,
    }).catch(() => null);
  }
});

client.on(Events.MessageCreate, async (message) => {
  try {
    await handleLeveling(message);
  } catch (error) {
    console.error('Leveling error:', error);
  }
});

client.login(process.env.DISCORD_TOKEN);
