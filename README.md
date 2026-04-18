# Community Helper Bot

A fresh Discord bot starter built with `discord.js` that includes:

- tickets with a button-based panel
- moderation commands with stored warnings
- leveling with XP, rank, and leaderboard commands

This implementation is original project code, but the structure and feature mix were informed by GitHub references from the Discord.js ecosystem and open-source bot examples.

## Features

### Tickets

- `/ticketpanel` posts a button panel for users to open tickets
- each ticket becomes a private text channel
- `/closeticket` or the close button closes the ticket
- `/addticketmember` and `/removeticketmember` help staff manage access
- optional ticket category, support role, and ticket log channel

### Moderation

- `/warn`
- `/warnings`
- `/clearwarnings`
- `/timeout`
- `/untimeout`
- `/kick`
- `/ban`
- `/purge`

### Levels

- automatic XP from chatting with cooldown protection
- level-up announcements
- `/rank`
- `/leaderboard`

## Setup

1. Install Node.js 18 or newer.
2. Install packages:

```bash
npm install
```

3. Copy `.env.example` to `.env` and fill in:

```env
DISCORD_TOKEN=your-bot-token
CLIENT_ID=your-application-client-id
GUILD_ID=optional-dev-server-id
```

4. Register slash commands:

```bash
npm run register
```

5. Start the bot:

```bash
npm start
```

## Discord Developer Portal Notes

- enable the **Server Members Intent**
- invite the bot with the `bot` and `applications.commands` scopes
- make sure the bot role can manage channels, timeout members, kick, ban, and delete messages if you want every command to work

## First-Time Server Setup

Run these after inviting the bot:

```text
/configure ticket-category
/configure support-role
/configure ticket-log
/configure mod-log
/configure level-up-channel
/ticketpanel
```

You can also run `/configure show` any time to inspect the current server configuration.

## GitHub References

These were useful reference points while designing the project, but the bot code in this folder was written fresh:

- [discordjs/discord.js](https://github.com/discordjs/discord.js)
- [discordjs/guide](https://github.com/discordjs/guide)
- [Luhdo/Discordjs-v13-ticket-bot](https://github.com/Luhdo/Discordjs-v13-ticket-bot)
- [roefinoavrililo/Discord.JS-Leveling-Bot](https://github.com/roefinoavrililo/Discord.JS-Leveling-Bot)

## File Layout

```text
.
|-- data
|-- scripts
|   `-- register-commands.js
|-- src
|   |-- commandData.js
|   |-- index.js
|   `-- utils
|       |-- helpers.js
|       `-- storage.js
|-- .env.example
|-- .gitignore
|-- package.json
`-- README.md
```
