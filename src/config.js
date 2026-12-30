require("dotenv").config();

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

module.exports = {
  token: () => required("DISCORD_TOKEN"),
  clientId: () => required("CLIENT_ID"),
  guildId: process.env.GUILD_ID?.trim() || null,
  supportRoleId: process.env.SUPPORT_ROLE_ID || "1568815433220620348",
  promotionRoleId: process.env.PROMOTION_ROLE_ID || "1560419344981434399",
  promotionChannelId: process.env.PROMOTION_CHANNEL_ID || "1587947418270433563",
  staffRoleId: process.env.STAFF_ROLE_ID || null,
  ticketCategoryId: process.env.TICKET_CATEGORY_ID || null,
  ticketLogChannelId: process.env.TICKET_LOG_CHANNEL_ID || null,
  gameUrl: process.env.GAME_URL || "https://www.roblox.com/games/78964082743039/Silverwood-County-Roleplay",
  prefix: process.env.PREFIX || ".",
};
