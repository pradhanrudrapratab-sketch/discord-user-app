require("dotenv").config();
const { REST, Routes, SlashCommandBuilder, ApplicationIntegrationType, InteractionContextType } = require("discord.js");

const { DISCORD_APPLICATION_ID, DISCORD_BOT_TOKEN } = process.env;
if (!DISCORD_APPLICATION_ID || !DISCORD_BOT_TOKEN) {
  console.error("Missing DISCORD_APPLICATION_ID or DISCORD_BOT_TOKEN in .env");
  process.exit(1);
}

const commands = [
  new SlashCommandBuilder()
    .setName("start")
    .setDescription("Open a private message-composition session")
    .setIntegrationTypes(
      ApplicationIntegrationType.GuildInstall,
      ApplicationIntegrationType.UserInstall
    )
    .setContexts(
      InteractionContextType.Guild,
      InteractionContextType.BotDM,
      InteractionContextType.PrivateChannel
    ),
  new SlashCommandBuilder()
    .setName("msg")
    .setDescription("Post one message in the channel where this command is used")
    .addStringOption(option =>
      option.setName("message")
        .setDescription("Message to post")
        .setRequired(true)
        .setMaxLength(1800)
    )
    .setIntegrationTypes(
      ApplicationIntegrationType.GuildInstall,
      ApplicationIntegrationType.UserInstall
    )
    .setContexts(InteractionContextType.Guild)
].map(command => command.toJSON());

const rest = new REST({ version: "10" }).setToken(DISCORD_BOT_TOKEN);
(async () => {
  try {
    await rest.put(Routes.applicationCommands(DISCORD_APPLICATION_ID), { body: commands });
    console.log("Successfully registered global application commands.");
  } catch (error) {
    console.error("Command registration failed:", error);
    process.exit(1);
  }
})();
