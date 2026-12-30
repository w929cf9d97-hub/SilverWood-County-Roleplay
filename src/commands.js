const {
  PermissionFlagsBits,
  SlashCommandBuilder,
} = require("discord.js");

const commands = [
  new SlashCommandBuilder()
    .setName("ticketpanel")
    .setDescription("Post the SilverWood support ticket panel.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder()
    .setName("promote")
    .setDescription("Announce a staff promotion.")
    .addUserOption(option => option.setName("user").setDescription("Staff member being promoted").setRequired(true))
    .addStringOption(option => option.setName("rank").setDescription("Their new rank").setRequired(true).setMaxLength(100))
    .addStringOption(option => option.setName("reason").setDescription("Reason for the promotion").setRequired(true).setMaxLength(1000))
    .addStringOption(option => option.setName("note").setDescription("Additional note").setRequired(true).setMaxLength(1000)),
  new SlashCommandBuilder()
    .setName("giveaway")
    .setDescription("Create, end, or list giveaways.")
    .addSubcommand(subcommand => subcommand.setName("create").setDescription("Start a giveaway.")
      .addStringOption(option => option.setName("prize").setDescription("What is being given away").setRequired(true).setMaxLength(200))
      .addStringOption(option => option.setName("duration").setDescription("Length, such as 30m, 2h, or 1d").setRequired(true))
      .addIntegerOption(option => option.setName("winners").setDescription("Number of winners").setMinValue(1).setMaxValue(20).setRequired(true)))
    .addSubcommand(subcommand => subcommand.setName("end").setDescription("End a giveaway early.")
      .addStringOption(option => option.setName("message_id").setDescription("Giveaway message ID").setRequired(true)))
    .addSubcommand(subcommand => subcommand.setName("list").setDescription("List active giveaways.")),
  new SlashCommandBuilder()
    .setName("staffnote")
    .setDescription("Add a private staff note to a member's staff record.")
    .addUserOption(option => option.setName("user").setDescription("Staff member").setRequired(true))
    .addStringOption(option => option.setName("note").setDescription("Note to record").setRequired(true).setMaxLength(1000)),
  new SlashCommandBuilder()
    .setName("staffwarn")
    .setDescription("Record a staff warning.")
    .addUserOption(option => option.setName("user").setDescription("Staff member").setRequired(true))
    .addStringOption(option => option.setName("reason").setDescription("Warning reason").setRequired(true).setMaxLength(1000)),
  new SlashCommandBuilder()
    .setName("staffhistory")
    .setDescription("View a member's staff notes and warnings.")
    .addUserOption(option => option.setName("user").setDescription("Staff member").setRequired(true)),
  new SlashCommandBuilder()
    .setName("purge")
    .setDescription("Delete recent messages in this channel.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption(option => option.setName("amount").setDescription("Number of messages (1–100)").setMinValue(1).setMaxValue(100).setRequired(true)),
  new SlashCommandBuilder()
    .setName("slowmode")
    .setDescription("Set this channel's slowmode.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption(option => option.setName("seconds").setDescription("Delay between messages (0–21600)").setMinValue(0).setMaxValue(21600).setRequired(true)),
  new SlashCommandBuilder().setName("lock").setDescription("Lock this channel for @everyone.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  new SlashCommandBuilder().setName("unlock").setDescription("Unlock this channel for @everyone.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  new SlashCommandBuilder()
    .setName("announce")
    .setDescription("Post an announcement in this channel.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(option => option.setName("message").setDescription("Announcement text").setRequired(true).setMaxLength(2000)),
  new SlashCommandBuilder()
    .setName("poll")
    .setDescription("Create a two-option poll.")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption(option => option.setName("question").setDescription("Poll question").setRequired(true).setMaxLength(200))
    .addStringOption(option => option.setName("option1").setDescription("First choice").setRequired(true).setMaxLength(80))
    .addStringOption(option => option.setName("option2").setDescription("Second choice").setRequired(true).setMaxLength(80)),
  new SlashCommandBuilder()
    .setName("userinfo")
    .setDescription("View information about a server member.")
    .addUserOption(option => option.setName("user").setDescription("Member to look up")),
  new SlashCommandBuilder().setName("serverinfo").setDescription("View information about this server."),
  new SlashCommandBuilder().setName("help").setDescription("Show the SilverWood bot command guide."),
];

module.exports = commands.map(command => command.toJSON());
