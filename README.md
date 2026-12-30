# SilverWood County Roleplay Discord bot

A Discord.js v14 bot for SilverWood County Roleplay, with private support tickets, session announcements, moderation, promotions, staff records, giveaways, and server utilities.

## Requirements

- Node.js 20.11 or newer
- A Discord application and bot token
- The bot invited with the `bot` and `applications.commands` scopes and the permissions it needs (Manage Channels, Manage Messages, Mention Everyone, Kick Members, and Ban Members as appropriate)

## Setup

1. Run `npm install`.
2. Copy `.env.example` to `.env` and set `DISCORD_TOKEN` and `CLIENT_ID`. Set `GUILD_ID` to register slash commands immediately in one test server; leave it blank to register globally.
3. Invite the bot to your server. Enable the **Message Content Intent** in the Discord Developer Portal if you want `!ssu`, `.ban`, and `.kick` prefix commands.
4. Run `npm run deploy-commands` to register slash commands.
5. Run `npm start`.

The bot creates `data/state.json` for ticket, giveaway, and staff records. Keep that file private and back it up if you need to preserve records. `.env` and runtime data are excluded from Git.

## Configuration

See `.env.example` for all settings. The support role, promotion-authorized role, promotion channel, and game URL are prefilled with the IDs and link provided for SilverWood. Ticket category and transcript-log channel are optional. For support-role pings, make the support role mentionable or grant the bot **Mention Everyone**. `STAFF_ROLE_ID` is optional; when unset, staff-management commands require **Manage Guild**.

## Commands

### Tickets

- `/ticketpanel` — post a ticket panel in the current channel (Manage Server required).
- Choose **Report**, **Support**, **Rank Transfer**, or **Retirement** to create a private ticket. A new ticket pings the configured support role. Staff or the ticket owner can close it; when a log channel is configured, closing saves a text transcript there.

### Sessions, promotions, and staff

- `!ssu` — staff-only session announcement with the Roblox game button and session rules (Manage Server or `STAFF_ROLE_ID`).
- `/promote user rank reason note` — post a promotion announcement. Only members with the configured promotion-authorized role can use it.
- `/staffnote user note`, `/staffwarn user reason`, `/staffhistory user` — add and review persistent staff records. These require the configured staff role or Manage Server.

### Moderation and server tools

- `.ban <user ID or mention> [reason]`, `.kick <user ID or mention> [reason]` — prefix moderation commands; require Ban Members or Kick Members, respectively.
- `/purge amount`, `/slowmode seconds`, `/lock`, `/unlock` — channel moderation (Manage Messages required).
- `/announce message`, `/poll question option1 option2` — post a formatted announcement or poll (Manage Server required).
- `/userinfo [user]`, `/serverinfo`, `/help` — server information and command guide.

### Giveaways

- `/giveaway create prize duration winners` — start a button-entry giveaway (duration examples: `30m`, `2h`, `1d`).
- `/giveaway end message_id` — finish an active giveaway early.
- `/giveaway list` — list active giveaways.

Giveaways survive restarts and are finalized automatically when their duration expires. A winner is selected at random from the entrants when the giveaway ends.
