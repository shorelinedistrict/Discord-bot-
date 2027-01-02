# Shoreline District Discord Bot

A Discord.js v14 bot for Shoreline District's ERLC roleplay community. The current repository includes moderation, staff personnel records, announcements, channel controls, anti-ping protection, and welcome automation.

## Requirements

- Node.js 20 or newer
- A Discord application and bot created in the Discord Developer Portal
- A persistent writable host directory for `data.json`

Grant only the permissions needed for the features you use: View Channels, Send Messages, Embed Links, Read Message History, Manage Messages, Manage Channels, Manage Roles, Kick Members, Ban Members, and Moderate Members. The bot's highest role must be above every role it needs to manage.

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env`.
3. Set `DISCORD_TOKEN` and `CLIENT_ID`. Set `GUILD_ID` to register commands to one test server.
4. Register slash commands with `npm run register`.
5. Start the bot with `npm start`.

For BotHosting providers that launch the repository-root `index.js`, the root file starts `src/index.js`. Run `npm run register` separately after adding or changing slash commands; registration is not performed on every restart.

If `GUILD_ID` is set, commands are registered to that server. If it is omitted, commands are registered globally, and Discord may take time to propagate the changes.

## Current Slash Commands

| Command | Purpose |
|---|---|
| `/announce` | Publish an announcement embed to a selected channel. |
| `/antiping` | Configure the protected role for anti-ping enforcement. |
| `/ban` | Ban a member. |
| `/clear` | Bulk-delete up to 100 recent messages. |
| `/embed` | Publish a custom embed. |
| `/infraction` | Issue a staff infraction, save it, and attempt to DM the member. |
| `/infractions issue` | Issue and record a staff infraction. |
| `/infractions view` | Review a member's recorded infractions. |
| `/kick` | Kick a member. |
| `/lock` | Lock the current channel for @everyone. |
| `/modlogs` | View recent moderation records, when records exist. |
| `/promotion` | Promote or demote a member by changing one role for another. |
| `/serverpanel` | Post the Shoreline District server directory. |
| `/timeout` | Timeout a member for up to 28 days. |
| `/unlock` | Restore @everyone's channel permission defaults. |
| `/warn` | Record a warning and attempt to DM the member. |
| `/warnings` | View a member's recorded warnings. |
| `/welcome` | Assign the configured member role and post a welcome message. |

The obsolete `/gang` and `/rp` commands are excluded from loading and registration. The unused AI ticket responder has been removed.

## Configuration

The automatic welcome handler in `src/index.js` uses the configured welcome channel and member role IDs. The `/welcome` command uses the same IDs in `src/commands/welcome.js`. Update those constants if the server's channel or role changes.

The `/serverpanel` command contains the server directory channel IDs and dashboard URL in `src/commands/serverpanel.js`.

Anti-ping requires the Message Content privileged intent to be enabled in the Discord Developer Portal. The bot also needs Manage Messages in channels where anti-ping should operate. The automatic welcome role requires the Server Members intent and Manage Roles.

## Data and backups

Personnel records, warnings, and anti-ping settings are stored in `data.json` in the repository's host directory. The file is written atomically to reduce the risk of corruption. Use persistent storage and keep secure backups. Do not commit `data.json`, `.env`, or bot credentials.

Personnel case numbers are sequential within each server and category. Existing records are retained when the new counter is initialized.

## Validation

Run `npm run check` to load and validate all active slash-command modules. GitHub Actions also runs JavaScript syntax checks and command validation on pushes and pull requests to `main`.

## Security

- Never publish or share the bot token.
- Keep `.env` out of Git.
- Test moderation and role-management commands in a private server first.
- Keep staff records and sensitive channels restricted to authorized staff.
- Confirm role hierarchy and permissions before enabling moderation commands.
