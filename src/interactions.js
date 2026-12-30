const {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  PermissionFlagsBits,
  StringSelectMenuBuilder,
} = require("discord.js");
const { randomInt } = require("node:crypto");
const config = require("./config");
const { state, save } = require("./store");
const { canManageStaff, getUserId, parseDuration, truncate } = require("./utils");

const ticketTypes = [
  { value: "report", label: "Report", description: "Report a player or staff concern", emoji: "🚩" },
  { value: "support", label: "Support", description: "Get help from the SilverWood team", emoji: "🛟" },
  { value: "rank-transfer", label: "Rank Transfer", description: "Ask about a rank transfer", emoji: "🔄" },
  { value: "retirement", label: "Retirement", description: "Submit a retirement request", emoji: "🌲" },
];

const ticketPanelId = "ticket:create";
const ticketCloseId = "ticket:close";
const giveawayId = messageId => `giveaway:enter:${messageId}`;

function ticketPanel() {
  const embed = new EmbedBuilder()
    .setColor(0x2e8b57)
    .setTitle("SilverWood County | Support Center")
    .setDescription([
      "Welcome to the SilverWood support center. Choose the option that best describes what you need and our team will help you.",
      "",
      "**Before opening a ticket**",
      "• Choose the correct category and include clear details.",
      "• Be respectful and patient while staff review your request.",
      "• Do not open duplicate tickets or share private information unnecessarily.",
      "",
      "Your ticket will be visible only to you and the support team.",
    ].join("\n"))
    .setFooter({ text: "SilverWood County Roleplay • Support" });
  const menu = new StringSelectMenuBuilder()
    .setCustomId(ticketPanelId)
    .setPlaceholder("Choose a ticket category…")
    .addOptions(ticketTypes);
  return { embeds: [embed], components: [new ActionRowBuilder().addComponents(menu)] };
}

function ticketWelcome(owner, kind) {
  const label = ticketTypes.find(type => type.value === kind)?.label || kind;
  return new EmbedBuilder()
    .setColor(0x2e8b57)
    .setTitle(`${label} Ticket`)
    .setDescription([
      `Hello ${owner}, thanks for contacting SilverWood County staff.`,
      "",
      "Please describe your request with any relevant details. For a report, include what happened and when; share evidence only when appropriate.",
      "A support team member will respond as soon as possible. Use the button below when your request is resolved.",
    ].join("\n"))
    .setFooter({ text: "Please keep all ticket discussion in this channel." });
}

function staffActionAllowed(member) {
  return canManageStaff(member, config.staffRoleId)
    || member.permissions.has(PermissionFlagsBits.ManageChannels);
}

async function createTicket(interaction) {
  const kind = interaction.values[0];
  const type = ticketTypes.find(item => item.value === kind);
  if (!type) {
    await interaction.reply({ content: "That ticket category is no longer available. Please try again.", ephemeral: true });
    return;
  }
  const activeTicket = Object.values(state.tickets).find(ticket =>
    ticket.guildId === interaction.guildId
    && ticket.ownerId === interaction.user.id
    && ticket.status === "open");
  if (activeTicket) {
    const existingChannel = await interaction.guild.channels.fetch(activeTicket.channelId).catch(error => {
      if (error.code === 10003) return null;
      throw error;
    });
    if (existingChannel) {
      await interaction.reply({ content: `You already have an open ticket: ${existingChannel}`, ephemeral: true });
      return;
    }
    activeTicket.status = "closed";
    save();
  }

  await interaction.deferReply({ ephemeral: true });
  const supportRole = await interaction.guild.roles.fetch(config.supportRoleId);
  if (!supportRole) {
    await interaction.editReply("The configured support role is not in this server. Please contact an administrator.");
    return;
  }
  const overwrites = [
    { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    {
      id: interaction.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
      ],
    },
    {
      id: supportRole.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageMessages,
      ],
    },
    {
      id: interaction.client.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ManageMessages,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
      ],
    },
  ];
  const channelOptions = {
    name: `ticket-${type.value}-${interaction.user.username}`.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 95),
    type: ChannelType.GuildText,
    topic: `SilverWood ${type.label} ticket | Owner ${interaction.user.tag} (${interaction.user.id})`,
    permissionOverwrites: overwrites,
    reason: `Ticket opened by ${interaction.user.tag} (${type.label})`,
  };
  if (config.ticketCategoryId) channelOptions.parent = config.ticketCategoryId;
  const channel = await interaction.guild.channels.create(channelOptions);
  state.tickets[channel.id] = {
    channelId: channel.id,
    guildId: interaction.guildId,
    ownerId: interaction.user.id,
    type: type.value,
    status: "open",
    createdAt: new Date().toISOString(),
  };
  save();
  const closeButton = new ButtonBuilder()
    .setCustomId(ticketCloseId)
    .setLabel("Close ticket")
    .setEmoji("🔒")
    .setStyle(ButtonStyle.Danger);
  await channel.send({
    content: `<@&${supportRole.id}>`,
    embeds: [ticketWelcome(interaction.user, kind)],
    components: [new ActionRowBuilder().addComponents(closeButton)],
    allowedMentions: { roles: [supportRole.id], users: [] },
  });
  await interaction.editReply(`Your private ${type.label.toLowerCase()} ticket is ready: ${channel}`);
}

async function closeTicket(interaction) {
  const ticket = state.tickets[interaction.channelId];
  if (!ticket || ticket.status !== "open") {
    await interaction.reply({ content: "This ticket is already closed or is not recognized.", ephemeral: true });
    return;
  }
  const isOwner = ticket.ownerId === interaction.user.id;
  if (!isOwner && !staffActionAllowed(interaction.member)) {
    await interaction.reply({ content: "Only the ticket owner or SilverWood staff can close this ticket.", ephemeral: true });
    return;
  }
  await interaction.deferReply({ ephemeral: true });

  let transcriptError = null;
  if (config.ticketLogChannelId) {
    const logChannel = await interaction.guild.channels.fetch(config.ticketLogChannelId);
    if (!logChannel?.isTextBased()) {
      throw new Error("TICKET_LOG_CHANNEL_ID does not point to a text channel.");
    }
    const messages = await interaction.channel.messages.fetch({ limit: 100 });
    const transcript = [...messages.values()]
      .sort((left, right) => left.createdTimestamp - right.createdTimestamp)
      .map(message => {
        const attachments = [...message.attachments.values()].map(file => file.url).join(" ");
        return `[${message.createdAt.toISOString()}] ${message.author.tag}: ${message.content}${attachments ? ` [Attachments: ${attachments}]` : ""}`;
      })
      .join("\n")
      .slice(-90_000);
    try {
      await logChannel.send({
        content: `Closed ticket **${interaction.channel.name}** • owner <@${ticket.ownerId}> • closed by ${interaction.user.tag}`,
        files: [new AttachmentBuilder(Buffer.from(transcript || "No messages were found.", "utf8"), { name: `${interaction.channel.name}-transcript.txt` })],
        allowedMentions: { users: [] },
      });
    } catch (error) {
      transcriptError = error;
    }
  }

  ticket.status = "closed";
  ticket.closedAt = new Date().toISOString();
  ticket.closedBy = interaction.user.id;
  save();
  await interaction.channel.permissionOverwrites.edit(ticket.ownerId, {
    ViewChannel: false,
    SendMessages: false,
  });
  await interaction.channel.setName(`closed-${interaction.channel.name}`.slice(0, 100));
  await interaction.message.edit({ components: [] });
  if (transcriptError) {
    console.error("Could not save ticket transcript:", transcriptError);
    await interaction.editReply("The ticket was closed, but the transcript could not be sent. Please notify an administrator.");
  } else {
    await interaction.editReply(config.ticketLogChannelId
      ? "Ticket closed and transcript saved."
      : "Ticket closed. Staff can continue to view this channel.");
  }
  await interaction.channel.send({
    embeds: [new EmbedBuilder()
      .setColor(0x747f8d)
      .setDescription(`Ticket closed by ${interaction.user}.${config.ticketLogChannelId && !transcriptError ? " A transcript was saved to the staff log." : ""}`)],
  });
}

function promotionEmbed(user, rank, reason, note, author) {
  return new EmbedBuilder()
    .setColor(0xf1c40f)
    .setTitle("🌟 SilverWood Staff Promotion")
    .setDescription(`${user} has been promoted to **${rank}**!`)
    .addFields(
      { name: "Reason", value: truncate(reason, 1024) },
      { name: "Note", value: truncate(note, 1024) },
      { name: "Approved by", value: `${author}` },
    )
    .setThumbnail(user.displayAvatarURL())
    .setTimestamp()
    .setFooter({ text: "SilverWood County Roleplay • Staff Announcement" });
}

async function handleGiveaway(interaction) {
  if (!canManageStaff(interaction.member, config.staffRoleId)) {
    await interaction.reply({ content: "You need the staff role or Manage Server permission to manage giveaways.", ephemeral: true });
    return;
  }
  const subcommand = interaction.options.getSubcommand();
  if (subcommand === "create") {
    const durationText = interaction.options.getString("duration", true);
    const duration = parseDuration(durationText);
    if (!duration || duration > 30 * 86_400_000) {
      await interaction.reply({ content: "Use a duration from `1m` to `30d` (for example `2h` or `1d`).", ephemeral: true });
      return;
    }
    const prize = interaction.options.getString("prize", true);
    const winnerCount = interaction.options.getInteger("winners", true);
    const endsAt = Date.now() + duration;
    const embed = new EmbedBuilder()
      .setColor(0xe91e63)
      .setTitle("🎉 SilverWood Giveaway")
      .setDescription(`**Prize:** ${prize}\n**Winners:** ${winnerCount}\n**Ends:** <t:${Math.floor(endsAt / 1000)}:R>\n\nPress the button below to enter!`)
      .setFooter({ text: `Hosted by ${interaction.user.tag}` })
      .setTimestamp();
    const message = await interaction.channel.send({
      embeds: [embed],
      components: [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("giveaway:pending").setLabel("Enter Giveaway (0)").setStyle(ButtonStyle.Success),
      )],
    });
    const entryButton = new ButtonBuilder().setCustomId(giveawayId(message.id)).setLabel("Enter Giveaway (0)").setStyle(ButtonStyle.Success);
    await message.edit({ components: [new ActionRowBuilder().addComponents(entryButton)] });
    state.giveaways[message.id] = {
      messageId: message.id,
      channelId: interaction.channelId,
      guildId: interaction.guildId,
      prize,
      winnerCount,
      hostId: interaction.user.id,
      endsAt,
      entries: [],
      status: "active",
    };
    save();
    await interaction.reply({ content: `Giveaway started: ${message.url}`, ephemeral: true });
    return;
  }
  if (subcommand === "list") {
    const active = Object.values(state.giveaways)
      .filter(giveaway => giveaway.guildId === interaction.guildId && giveaway.status === "active");
    await interaction.reply({
      content: active.length
        ? active.map(giveaway => `• [${truncate(giveaway.prize, 80)}](https://discord.com/channels/${giveaway.guildId}/${giveaway.channelId}/${giveaway.messageId}) — <t:${Math.floor(giveaway.endsAt / 1000)}:R>`).join("\n")
        : "There are no active giveaways in this server.",
      ephemeral: true,
    });
    return;
  }

  const messageId = interaction.options.getString("message_id", true);
  const giveaway = state.giveaways[messageId];
  if (!giveaway || giveaway.guildId !== interaction.guildId || giveaway.status !== "active") {
    await interaction.reply({ content: "I couldn't find an active giveaway with that message ID in this server.", ephemeral: true });
    return;
  }
  await interaction.deferReply({ ephemeral: true });
  await finishGiveaway(interaction.client, giveaway);
  await interaction.editReply("Giveaway ended.");
}

async function finishGiveaway(client, giveaway) {
  if (giveaway.status !== "active") return;
  const channel = await client.channels.fetch(giveaway.channelId);
  const message = await channel.messages.fetch(giveaway.messageId);
  const winners = [];
  const candidates = [...giveaway.entries];
  while (candidates.length && winners.length < giveaway.winnerCount) {
    winners.push(candidates.splice(randomInt(candidates.length), 1)[0]);
  }
  const endingEmbed = new EmbedBuilder()
    .setColor(0x747f8d)
    .setTitle("🎉 Giveaway Ended")
    .setDescription(`**Prize:** ${giveaway.prize}\n**Winner${winners.length === 1 ? "" : "s"}:** ${winners.length ? winners.map(id => `<@${id}>`).join(", ") : "No valid entries"}\n**Hosted by:** <@${giveaway.hostId}>`)
    .setTimestamp();
  await message.edit({ embeds: [endingEmbed], components: [] });
  giveaway.status = "ended";
  giveaway.endedAt = new Date().toISOString();
  save();
  await channel.send({
    content: winners.length ? `Congratulations ${winners.map(id => `<@${id}>`).join(", ")}! You won **${giveaway.prize}**!` : `The giveaway for **${giveaway.prize}** ended with no entries.`,
    allowedMentions: { users: winners },
  });
}

async function handleStaffRecord(interaction) {
  if (!canManageStaff(interaction.member, config.staffRoleId)) {
    await interaction.reply({ content: "You need the configured staff role or Manage Server permission to use this command.", ephemeral: true });
    return;
  }
  const user = interaction.options.getUser("user", true);
  const type = interaction.commandName === "staffnote" ? "Note" : "Warning";
  if (interaction.commandName === "staffhistory") {
    const records = state.staffRecords
      .filter(record => record.guildId === interaction.guildId && record.userId === user.id)
      .slice(-10)
      .reverse();
    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle(`Staff History • ${user.tag}`)
      .setDescription(records.length
        ? records.map(record => `**${record.type}** • <t:${Math.floor(new Date(record.createdAt).getTime() / 1000)}:R> • by <@${record.authorId}>\n${truncate(record.text, 500)}`).join("\n\n").slice(0, 4000)
        : "No staff notes or warnings are on record.")
      .setFooter({ text: "Only authorized staff can view this record." });
    await interaction.reply({ embeds: [embed], ephemeral: true });
    return;
  }
  const text = interaction.options.getString(type === "Note" ? "note" : "reason", true);
  state.staffRecords.push({
    guildId: interaction.guildId,
    userId: user.id,
    authorId: interaction.user.id,
    type,
    text,
    createdAt: new Date().toISOString(),
  });
  save();
  await interaction.reply({ content: `${type} recorded for ${user.tag}.`, ephemeral: true });
}

async function handleSlashCommand(interaction) {
  switch (interaction.commandName) {
    case "ticketpanel":
      await interaction.channel.send(ticketPanel());
      await interaction.reply({ content: "Ticket panel posted in this channel.", ephemeral: true });
      return;
    case "promote": {
      if (!interaction.member.roles.cache.has(config.promotionRoleId)) {
        await interaction.reply({ content: "You do not have the promotion-authorized role.", ephemeral: true });
        return;
      }
      const channel = await interaction.guild.channels.fetch(config.promotionChannelId);
      if (!channel?.isTextBased()) {
        throw new Error("PROMOTION_CHANNEL_ID does not point to a text channel.");
      }
      const user = interaction.options.getUser("user", true);
      const rank = interaction.options.getString("rank", true);
      const reason = interaction.options.getString("reason", true);
      const note = interaction.options.getString("note", true);
      await channel.send({
        embeds: [promotionEmbed(user, rank, reason, note, interaction.user)],
        allowedMentions: { users: [user.id] },
      });
      await interaction.reply({ content: `Promotion for ${user.tag} posted in <#${channel.id}>.`, ephemeral: true });
      return;
    }
    case "giveaway":
      await handleGiveaway(interaction);
      return;
    case "staffnote":
    case "staffwarn":
    case "staffhistory":
      await handleStaffRecord(interaction);
      return;
    case "purge": {
      const amount = interaction.options.getInteger("amount", true);
      const deleted = await interaction.channel.bulkDelete(amount, true);
      await interaction.reply({ content: `Deleted ${deleted.size} recent message${deleted.size === 1 ? "" : "s"}. Messages older than 14 days cannot be bulk-deleted.`, ephemeral: true });
      return;
    }
    case "slowmode": {
      const seconds = interaction.options.getInteger("seconds", true);
      await interaction.channel.setRateLimitPerUser(seconds, `Slowmode set by ${interaction.user.tag}`);
      await interaction.reply({ content: seconds ? `Slowmode set to ${seconds} seconds.` : "Slowmode disabled.", ephemeral: true });
      return;
    }
    case "lock":
    case "unlock": {
      const locked = interaction.commandName === "lock";
      await interaction.channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
        SendMessages: locked ? false : null,
      }, { reason: `${locked ? "Locked" : "Unlocked"} by ${interaction.user.tag}` });
      await interaction.reply({ content: `🔒 This channel has been ${locked ? "locked" : "unlocked"} by ${interaction.user}.` });
      return;
    }
    case "announce": {
      const message = interaction.options.getString("message", true);
      const embed = new EmbedBuilder()
        .setColor(0x2e8b57)
        .setTitle("📢 SilverWood Announcement")
        .setDescription(message)
        .setFooter({ text: `Posted by ${interaction.user.tag}` })
        .setTimestamp();
      await interaction.channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
      await interaction.reply({ content: "Announcement posted.", ephemeral: true });
      return;
    }
    case "poll": {
      const question = interaction.options.getString("question", true);
      const option1 = interaction.options.getString("option1", true);
      const option2 = interaction.options.getString("option2", true);
      const poll = await interaction.channel.send({
        embeds: [new EmbedBuilder().setColor(0x3498db).setTitle(`📊 ${question}`).addFields(
          { name: "🇦", value: option1, inline: true },
          { name: "🇧", value: option2, inline: true },
        ).setFooter({ text: `Poll by ${interaction.user.tag}` })],
      });
      await poll.react("🇦");
      await poll.react("🇧");
      await interaction.reply({ content: "Poll posted.", ephemeral: true });
      return;
    }
    case "userinfo": {
      const user = interaction.options.getUser("user") || interaction.user;
      const member = await interaction.guild.members.fetch(user.id).catch(error => {
        if (error.code === 10007) return null;
        throw error;
      });
      const embed = new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle(`User Info • ${user.tag}`)
        .setThumbnail(user.displayAvatarURL())
        .addFields(
          { name: "User ID", value: user.id, inline: true },
          { name: "Account created", value: `<t:${Math.floor(user.createdTimestamp / 1000)}:F>`, inline: true },
          { name: "Joined server", value: member ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:F>` : "Not a current member", inline: true },
          { name: "Roles", value: member?.roles.cache.filter(role => role.id !== interaction.guild.id).map(role => role.name).join(", ").slice(0, 1000) || "None" },
        );
      await interaction.reply({ embeds: [embed], ephemeral: true });
      return;
    }
    case "serverinfo": {
      const guild = interaction.guild;
      const embed = new EmbedBuilder()
        .setColor(0x2e8b57)
        .setTitle(guild.name)
        .addFields(
          { name: "Members", value: `${guild.memberCount}`, inline: true },
          { name: "Channels", value: `${guild.channels.cache.size}`, inline: true },
          { name: "Created", value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D>`, inline: true },
          { name: "Owner", value: `<@${guild.ownerId}>`, inline: true },
          { name: "Verification", value: guild.verificationLevel.toString(), inline: true },
        )
        .setFooter({ text: "SilverWood County Roleplay" });
      if (guild.iconURL()) embed.setThumbnail(guild.iconURL());
      await interaction.reply({ embeds: [embed], ephemeral: true });
      return;
    }
    case "help":
      await interaction.reply({
        embeds: [new EmbedBuilder()
          .setColor(0x2e8b57)
          .setTitle("SilverWood Bot Commands")
          .setDescription([
            "**Tickets** — `/ticketpanel`",
            "**Sessions** — `!ssu`",
            "**Promotions** — `/promote user rank reason note` (authorized role only)",
            "**Staff records** — `/staffnote`, `/staffwarn`, `/staffhistory`",
            "**Giveaways** — `/giveaway create`, `/giveaway end`, `/giveaway list`",
            "**Moderation** — `.ban`, `.kick`, `/purge`, `/slowmode`, `/lock`, `/unlock`",
            "**Community** — `/announce`, `/poll`, `/userinfo`, `/serverinfo`",
            "",
            "Staff tools require the appropriate role or Discord permission.",
          ].join("\n"))],
        ephemeral: true,
      });
      return;
    default:
      await interaction.reply({ content: "That command is not recognized.", ephemeral: true });
  }
}

async function handleComponent(interaction) {
  if (interaction.isStringSelectMenu() && interaction.customId === ticketPanelId) {
    await createTicket(interaction);
    return true;
  }
  if (!interaction.isButton()) return false;
  if (interaction.customId === ticketCloseId) {
    await closeTicket(interaction);
    return true;
  }
  if (interaction.customId.startsWith("giveaway:enter:")) {
    const messageId = interaction.customId.slice("giveaway:enter:".length);
    const giveaway = state.giveaways[messageId];
    if (!giveaway || giveaway.status !== "active" || giveaway.endsAt <= Date.now()) {
      await interaction.reply({ content: "This giveaway has ended.", ephemeral: true });
      return true;
    }
    const alreadyEntered = giveaway.entries.includes(interaction.user.id);
    giveaway.entries = alreadyEntered
      ? giveaway.entries.filter(id => id !== interaction.user.id)
      : [...giveaway.entries, interaction.user.id];
    save();
    const button = new ButtonBuilder()
      .setCustomId(giveawayId(messageId))
      .setLabel(`Enter Giveaway (${giveaway.entries.length})`)
      .setStyle(ButtonStyle.Success);
    await interaction.message.edit({ components: [new ActionRowBuilder().addComponents(button)] });
    await interaction.reply({ content: alreadyEntered ? "Your giveaway entry was removed." : "You're entered! Good luck!", ephemeral: true });
    return true;
  }
  return false;
}

async function handleSsu(message) {
  const embed = new EmbedBuilder()
    .setColor(0x2e8b57)
    .setTitle("🌲 SilverWood County Roleplay | Session Started")
    .setDescription([
      "**A session has started — join up!**",
      "",
      "Please follow all server and roleplay rules.",
      "🚫 No RDM (random deathmatching)",
      "🚗 No FRP (fail roleplay)",
      "🤝 Respect staff and other players",
      "📋 Stay in character and follow scene instructions",
      "",
      "Drive safely, use common sense, and help make the session great for everyone.",
    ].join("\n"))
    .setFooter({ text: `Session announced by ${message.author.tag}` })
    .setTimestamp();
  const joinButton = new ButtonBuilder()
    .setStyle(ButtonStyle.Link)
    .setLabel("Join SilverWood on Roblox")
    .setEmoji("🎮")
    .setURL(config.gameUrl);
  await message.channel.send({
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(joinButton)],
    allowedMentions: { parse: [] },
  });
}

async function handlePrefixModeration(message) {
  const commandText = message.content.slice(config.prefix.length).trim();
  const [command, idOrMention, ...reasonParts] = commandText.split(/\s+/);
  if (!["ban", "kick"].includes(command)) return false;
  if (!idOrMention) {
    await message.reply(`Usage: \`${config.prefix}${command} <user ID or mention> [reason]\``);
    return true;
  }
  const userId = getUserId(idOrMention);
  if (!userId) {
    await message.reply(`Usage: \`${config.prefix}${command} <user ID or mention> [reason]\``);
    return true;
  }
  const permission = command === "ban" ? PermissionFlagsBits.BanMembers : PermissionFlagsBits.KickMembers;
  if (!message.member.permissions.has(permission)) {
    await message.reply(`You need the **${command === "ban" ? "Ban Members" : "Kick Members"}** permission to use this command.`);
    return true;
  }
  if (userId === message.author.id || userId === message.client.user.id) {
    await message.reply("You cannot use this command on yourself or the bot.");
    return true;
  }
  const reason = truncate(reasonParts.join(" ").trim() || `Action by ${message.author.tag}`, 400);
  const target = await message.guild.members.fetch(userId).catch(error => {
    if (error.code === 10007) return null;
    throw error;
  });
  if (target && target.id === message.guild.ownerId) {
    await message.reply("The server owner cannot be targeted by this command.");
    return true;
  }
  if (target && message.member.id !== message.guild.ownerId && message.member.roles.highest.comparePositionTo(target.roles.highest) <= 0) {
    await message.reply("Your highest role must be above the target's highest role.");
    return true;
  }
  if (command === "kick") {
    if (!target) {
      await message.reply("That user is not a member of this server.");
      return true;
    }
    await target.kick(`${reason} | Moderator: ${message.author.tag}`);
    await message.reply(`Kicked **${target.user.tag}**. Reason: ${truncate(reason, 500)}`);
  } else {
    await message.guild.members.ban(userId, { reason: `${reason} | Moderator: ${message.author.tag}` });
    await message.reply(`Banned <@${userId}>. Reason: ${truncate(reason, 500)}`);
  }
  return true;
}

async function handlePrefixMessage(message) {
  if (message.author.bot || !message.guild) return;
  if (message.content.trim().toLowerCase() === "!ssu") {
    await handleSsu(message);
    return;
  }
  if (message.content.startsWith(config.prefix)) {
    await handlePrefixModeration(message);
  }
}

module.exports = {
  finishGiveaway,
  handleComponent,
  handlePrefixMessage,
  handleSlashCommand,
  ticketPanel,
};
