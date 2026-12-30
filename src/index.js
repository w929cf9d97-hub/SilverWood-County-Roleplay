const {
  Client,
  Events,
  GatewayIntentBits,
  Partials,
  PermissionFlagsBits,
} = require("discord.js");
const config = require("./config");
const { state } = require("./store");
const {
  finishGiveaway,
  handleComponent,
  handlePrefixMessage,
  handleSlashCommand,
} = require("./interactions");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildModeration,
  ],
  partials: [Partials.Channel],
});

client.once(Events.ClientReady, readyClient => {
  console.log(`SilverWood bot online as ${readyClient.user.tag}.`);
  let checking = false;
  setInterval(async () => {
    if (checking) return;
    checking = true;
    try {
      const expired = Object.values(state.giveaways).filter(giveaway =>
        giveaway.status === "active" && giveaway.endsAt <= Date.now());
      for (const giveaway of expired) {
        try {
          await finishGiveaway(readyClient, giveaway);
        } catch (error) {
          console.error(`Could not finish giveaway ${giveaway.messageId}:`, error);
        }
      }
    } finally {
      checking = false;
    }
  }, 30_000).unref();
});

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (interaction.isChatInputCommand()) {
      await handleSlashCommand(interaction);
    } else {
      const handled = await handleComponent(interaction);
      if (!handled && interaction.isRepliable()) {
        await interaction.reply({ content: "This component is no longer available.", ephemeral: true });
      }
    }
  } catch (error) {
    console.error(`Interaction failed (${interaction.commandName || interaction.customId || "unknown"}):`, error);
    const content = "Something went wrong while processing that request. Please try again or contact a server administrator.";
    if (interaction.deferred) {
      await interaction.editReply({ content }).catch(replyError => console.error("Could not report interaction error:", replyError));
    } else if (interaction.replied) {
      await interaction.followUp({ content, ephemeral: true }).catch(replyError => console.error("Could not report interaction error:", replyError));
    } else {
      await interaction.reply({ content, ephemeral: true }).catch(replyError => console.error("Could not report interaction error:", replyError));
    }
  }
});

client.on(Events.MessageCreate, async message => {
  try {
    if (message.guild
      && message.content.trim().toLowerCase() === "!ssu"
      && (!message.member
        || (
          !message.member.permissions.has(PermissionFlagsBits.ManageGuild)
          && !(config.staffRoleId && message.member.roles.cache.has(config.staffRoleId))
        ))) {
      await message.reply("Only server staff can announce a session.");
      return;
    }
    await handlePrefixMessage(message);
  } catch (error) {
    console.error(`Message command failed (${message.content.slice(0, 80)}):`, error);
    await message.reply("That command failed. Please check the bot's permissions or contact an administrator.")
      .catch(replyError => console.error("Could not report message command error:", replyError));
  }
});

client.on(Events.Error, error => console.error("Discord client error:", error));

client.login(config.token()).catch(error => {
  console.error("Could not connect to Discord. Check DISCORD_TOKEN and network access:", error);
  process.exitCode = 1;
});
