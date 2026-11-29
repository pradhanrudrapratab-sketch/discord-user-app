require("dotenv").config();

const {
  REST,
  Routes,
  SlashCommandBuilder,
  ApplicationIntegrationType,
  InteractionContextType
} = require("discord.js");

const { DISCORD_APPLICATION_ID, DISCORD_BOT_TOKEN } = process.env;

if (!DISCORD_APPLICATION_ID || !DISCORD_BOT_TOKEN) {
  console.error("Missing DISCORD_APPLICATION_ID or DISCORD_BOT_TOKEN.");
  process.exit(1);
}

const commands = [
  new SlashCommandBuilder()
    .setName("start")
    .setDescription("Open your private message control panel")
    .setIntegrationTypes(ApplicationIntegrationType.UserInstall)
    .setContexts(
      InteractionContextType.Guild,
      InteractionContextType.PrivateChannel
    )
    .toJSON()
];

const rest = new REST({ version: "10" }).setToken(DISCORD_BOT_TOKEN);

(async () => {
  try {
    await rest.put(
      Routes.applicationCommands(DISCORD_APPLICATION_ID),
      { body: commands }
    );
    console.log("Successfully registered /start.");
  } catch (error) {
    console.error("Command registration failed:", error);
    process.exit(1);
  }
})();
