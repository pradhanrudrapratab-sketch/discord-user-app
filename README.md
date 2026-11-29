# Discord User-Installed Messenger (Termux)

A starter Discord application using the official Discord Interactions API. It supports user installation and posts **one user-composed message** as a public interaction response in the server channel where the command is invoked.

## Important Discord platform limits

This project deliberately does **not**:
- use a user token, self-bot, or automate a normal user account;
- enumerate all of a user's servers/channels from a DM;
- send arbitrary messages to a selected channel just because a user authorized the app;
- repeat messages in bulk or provide a quantity/repeater feature;
- send unsolicited DMs.

A user-installed app can be invoked in supported contexts, but user installation does not grant general access to every server channel. The public message here is the response to the user's command in that same channel. Discord controls where the command is available and what permissions apply.

The `/start` command opens an ephemeral session button and a modal. `/msg` posts one message in the current server channel. Mentions are disabled to prevent accidental pings.

## 1. Create the Discord application

1. Open https://discord.com/developers/applications and create an application.
2. In **General Information**, copy the **Application ID** and **Public Key**.
3. In **Bot**, create/reset a bot token and copy it. Keep it secret.
4. In **Installation**:
   - Enable **User Install**.
   - For User Install Contexts, enable the contexts you need (Guilds is required for `/msg`).
   - Add the `applications.commands` scope to the User Install section.
   - You may also enable Guild Install if you want to test both installation types.
5. In **Interactions Endpoint URL**, enter your public HTTPS URL followed by `/interactions`. Save after the endpoint is running and publicly reachable.

The bot token is only used to register application commands. Runtime interactions are verified with the application's public key.

## 2. Install in Termux

Install Node.js from Termux, then:

```bash
pkg update && pkg upgrade
pkg install nodejs-lts nano
mkdir discord-user-app
cd discord-user-app
```

Extract this ZIP into the folder, then:

```bash
npm install
cp .env.example .env
nano .env
```

Fill in:
- `DISCORD_APPLICATION_ID`
- `DISCORD_PUBLIC_KEY`
- `DISCORD_BOT_TOKEN`
- `PUBLIC_ENDPOINT_URL` (documentation value; your actual HTTPS endpoint)

## 3. Run locally

```bash
npm run register
npm start
```

The endpoint listens on port `3000` by default.

Discord requires a publicly reachable HTTPS endpoint. For local testing, expose port 3000 using a secure HTTPS tunnel you control, then set the Interactions Endpoint URL to:

`https://YOUR_PUBLIC_HOST/interactions`

Keep the server running while Discord validates and sends interactions.

## 4. Use it

- Install the app using its Discord User Install link.
- In a server where user-installed apps are available, run `/start`.
- Press **Start Messaging**, enter a message, and submit.
- Or run `/msg message:Hello everyone`.

`/msg` sends exactly one message as the public response to that interaction. `/start` and its compose flow also post one message when submitted.

## 5. Troubleshooting

- **401 Invalid request signature**: check that `DISCORD_PUBLIC_KEY` is the application's Public Key and that the endpoint preserves the raw request body.
- **Discord cannot validate endpoint**: make sure the HTTPS URL is reachable and the server is running.
- **Commands missing**: rerun `npm run register`, confirm the bot token and application ID, and verify User Install is enabled.
- **Command unavailable in a channel**: check Discord's app installation settings, interaction contexts, and channel/server permissions.

## Security

Never share `.env`, your bot token, or private keys. Do not commit `.env` to GitHub. Rotate any token that is accidentally exposed.
