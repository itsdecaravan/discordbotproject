import 'dotenv/config';

import { REST, Routes } from 'discord.js';

import { commandData } from '../src/commandData.js';

if (!process.env.DISCORD_TOKEN) {
  throw new Error('Missing DISCORD_TOKEN in your environment.');
}

if (!process.env.CLIENT_ID) {
  throw new Error('Missing CLIENT_ID in your environment.');
}

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

const route = process.env.GUILD_ID
  ? Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID)
  : Routes.applicationCommands(process.env.CLIENT_ID);

const scope = process.env.GUILD_ID
  ? `guild ${process.env.GUILD_ID}`
  : 'global application scope';

await rest.put(route, { body: commandData });

console.log(`Registered ${commandData.length} commands for ${scope}.`);
