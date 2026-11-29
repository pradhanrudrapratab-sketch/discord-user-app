require("dotenv").config();

const express = require("express");
const { verifyKey } = require("discord-interactions");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const PUBLIC_KEY = process.env.DISCORD_PUBLIC_KEY;
const OWNER_ID = process.env.OWNER_USER_ID;
const ALLOWED_GUILD_ID = process.env.ALLOWED_GUILD_ID || "";

if (!PUBLIC_KEY || !OWNER_ID) {
  console.error("Missing DISCORD_PUBLIC_KEY or OWNER_USER_ID in .env");
  process.exit(1);
}

function getUserId(interaction) {
  return interaction.member?.user?.id || interaction.user?.id;
}

function authorized(interaction) {
  if (getUserId(interaction) !== OWNER_ID) return false;

  if (
    interaction.guild_id &&
    ALLOWED_GUILD_ID &&
    interaction.guild_id !== ALLOWED_GUILD_ID
  ) return false;

  return true;
}

function privateFlags(interaction) {
  return interaction.guild_id ? 64 : 0;
}

app.post(
  "/interactions",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const signature = req.get("X-Signature-Ed25519");
    const timestamp = req.get("X-Signature-Timestamp");

    if (!Buffer.isBuffer(req.body)) {
      return res.status(400).send("Expected raw JSON body");
    }

    const rawBody = req.body.toString("utf8");

    try {
      if (
        !signature ||
        !timestamp ||
        !(await verifyKey(rawBody, signature, timestamp, PUBLIC_KEY))
      ) {
        return res.status(401).send("Invalid request signature");
      }
    } catch (error) {
      console.error("Signature verification error:", error.message);
      return res.status(401).send("Invalid signature");
    }

    let interaction;

    try {
      interaction = JSON.parse(rawBody);
    } catch {
      return res.status(400).send("Invalid JSON");
    }

    if (interaction.type === 1) {
      return res.json({ type: 1 });
    }

    if (!authorized(interaction)) {
      return res.json({
        type: 4,
        data: {
          content: "You are not authorized to use this application.",
          flags: 64
        }
      });
    }

    // Slash command: /start
    if (interaction.type === 2 && interaction.data.name === "start") {
      return res.json({
        type: 4,
        data: {
          content: "**Private Message Control Panel**\n\nCompose a message and review it before submitting.",
          flags: privateFlags(interaction),
          components: [{
            type: 1,
            components: [{
              type: 2,
              style: 1,
              label: "Compose Message",
              custom_id: "compose_message"
            }]
          }]
        }
      });
    }

    // Open message composer
    if (
      interaction.type === 3 &&
      interaction.data.custom_id === "compose_message"
    ) {
      return res.json({
        type: 9,
        data: {
          custom_id: "submit_message",
          title: "Compose message",
          components: [{
            type: 1,
            components: [{
              type: 4,
              custom_id: "message_text",
              label: "Message",
              style: 2,
              min_length: 1,
              max_length: 1800,
              required: true,
              placeholder: "Write your test message..."
            }]
          }]
        }
      });
    }

    // Submit one manually composed message
    if (
      interaction.type === 5 &&
      interaction.data.custom_id === "submit_message"
    ) {
      const message =
        interaction.data.components?.[0]?.components?.[0]?.value || "";

      if (!message.trim()) {
        return res.json({
          type: 4,
          data: {
            content: "Message cannot be empty.",
            flags: 64
          }
        });
      }

      return res.json({
        type: 4,
        data: {
          content: message.trim().slice(0, 1800),
          allowed_mentions: { parse: [] },
          flags: privateFlags(interaction)
        }
      });
    }

    return res.json({
      type: 4,
      data: {
        content: "Unsupported interaction.",
        flags: 64
      }
    });
  }
);

app.get("/", (_req, res) => {
  res.status(200).send("Discord User App is running.");
});

app.listen(PORT, () => {
  console.log(`Interaction endpoint listening on port ${PORT}`);
});
