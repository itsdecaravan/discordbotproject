import {
  PermissionFlagsBits,
  SlashCommandBuilder,
} from 'discord.js';

export const commands = [
  new SlashCommandBuilder()
    .setName('configure')
    .setDescription('Configure ticket, moderation, and level settings.')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((subcommand) =>
      subcommand
        .setName('show')
        .setDescription('Show the current bot configuration for this server.'),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('ticket-category')
        .setDescription('Set the category where new tickets will be created.')
        .addChannelOption((option) =>
          option
            .setName('channel')
            .setDescription('The category to use for tickets.')
            .setRequired(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('support-role')
        .setDescription('Set the support role that can see and manage tickets.')
        .addRoleOption((option) =>
          option
            .setName('role')
            .setDescription('The support role to use for tickets.')
            .setRequired(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('ticket-log')
        .setDescription('Set the text channel used for ticket logs.')
        .addChannelOption((option) =>
          option
            .setName('channel')
            .setDescription('The channel to use for ticket logs.')
            .setRequired(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('mod-log')
        .setDescription('Set the text channel used for moderation logs.')
        .addChannelOption((option) =>
          option
            .setName('channel')
            .setDescription('The channel to use for moderation logs.')
            .setRequired(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('level-up-channel')
        .setDescription('Set the channel used for level-up announcements.')
        .addChannelOption((option) =>
          option
            .setName('channel')
            .setDescription('The channel to use for level-up messages.')
            .setRequired(true),
        ),
    ),
  new SlashCommandBuilder()
    .setName('ticketpanel')
    .setDescription('Post the ticket creation panel in a channel.')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addChannelOption((option) =>
      option
        .setName('channel')
        .setDescription('The channel where the ticket panel should be sent.')
        .setRequired(false),
    ),
  new SlashCommandBuilder()
    .setName('closeticket')
    .setDescription('Close the current ticket channel.')
    .setDMPermission(false),
  new SlashCommandBuilder()
    .setName('addticketmember')
    .setDescription('Add a member to the current ticket.')
    .setDMPermission(false)
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription('The member to add to the ticket.')
        .setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('removeticketmember')
    .setDescription('Remove a member from the current ticket.')
    .setDMPermission(false)
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription('The member to remove from the ticket.')
        .setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Warn a member and store the warning.')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription('The user to warn.')
        .setRequired(true),
    )
    .addStringOption((option) =>
      option
        .setName('reason')
        .setDescription('Why are you warning this user?')
        .setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('warnings')
    .setDescription('Show stored warnings for a user or yourself.')
    .setDMPermission(false)
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription('The user to inspect.')
        .setRequired(false),
    ),
  new SlashCommandBuilder()
    .setName('clearwarnings')
    .setDescription('Clear all warnings for a user.')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription('The user whose warnings should be cleared.')
        .setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('timeout')
    .setDescription('Timeout a member for a duration like 10m, 2h, or 1d.')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription('The user to timeout.')
        .setRequired(true),
    )
    .addStringOption((option) =>
      option
        .setName('duration')
        .setDescription('How long the timeout should last, for example 15m.')
        .setRequired(true),
    )
    .addStringOption((option) =>
      option
        .setName('reason')
        .setDescription('Why are you timing out this user?')
        .setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('untimeout')
    .setDescription('Remove an active timeout from a member.')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription('The user whose timeout should be removed.')
        .setRequired(true),
    )
    .addStringOption((option) =>
      option
        .setName('reason')
        .setDescription('Why are you removing this timeout?')
        .setRequired(false),
    ),
  new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Kick a member from the server.')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription('The user to kick.')
        .setRequired(true),
    )
    .addStringOption((option) =>
      option
        .setName('reason')
        .setDescription('Why are you kicking this user?')
        .setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Ban a user from the server.')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription('The user to ban.')
        .setRequired(true),
    )
    .addStringOption((option) =>
      option
        .setName('reason')
        .setDescription('Why are you banning this user?')
        .setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('purge')
    .setDescription('Bulk delete a number of recent messages.')
    .setDMPermission(false)
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption((option) =>
      option
        .setName('amount')
        .setDescription('How many messages to delete (1-100).')
        .setMinValue(1)
        .setMaxValue(100)
        .setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('rank')
    .setDescription('Show your current level card.')
    .setDMPermission(false)
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription('The user whose rank should be shown.')
        .setRequired(false),
    ),
  new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('Show the top members by XP in this server.')
    .setDMPermission(false),
];

export const commandData = commands.map((command) => command.toJSON());
