require("dotenv").config();
const express = require("express");
const { verifyKey } = require("discord-interactions");
const crypto = require("node:crypto");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const PUBLIC_KEY = process.env.DISCORD_PUBLIC_KEY;

if (!PUBLIC_KEY) {
  console.error("Missing DISCORD_PUBLIC_KEY in .env");
  process.exit(1);
}

// Discord requires the exact raw request body for signature verification.
app.post("/interactions", express.raw({ type: "application/json" }), async (req, res) => {
  const signature = req.get("X-Signature-Ed25519");
  const timestamp = req.get("X-Signature-Timestamp");

  if (!Buffer.isBuffer(req.body)) {
    return res.status(400).send("Expected application/json request body");
  }

  const rawBody = req.body.toString("utf8");

  let isValid = false;
  try {
    isValid = Boolean(
      signature &&
      timestamp &&
      await verifyKey(rawBody, signature, timestamp, PUBLIC_KEY)
    );
  } catch (error) {
    console.error("Signature verification error:", error.message);
    return res.status(401).send("Invalid request signature");
  }

  if (!isValid) {
    return res.status(401).send("Invalid request signature");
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

  // The app is user-installed/authorized by Discord's installation flow.
  // Commands are only delivered to this endpoint when Discord makes them available.
  if (interaction.type === 2) {
    const command = interaction.data.name;

    if (command === "start") {
      return res.json({
        type: 4,
        data: {
          content: "Ready when you are. Press **Start Messaging** to compose one message for this channel.",
          flags: 64,
          components: [{
            type: 1,
            components: [{
              type: 2,
              style: 1,
              label: "Start Messaging",
              custom_id: "start_message"
            }]
          }]
        }
      });
    }

    if (command === "msg") {
      if (!interaction.guild_id || !interaction.channel_id) {
        return res.json({
          type: 4,
          data: { content: "This command can only post in a server channel.", flags: 64 }
        });
      }

      const message = interaction.data.options?.find(x => x.name === "message")?.value || "";
      if (!message.trim()) {
        return res.json({
          type: 4,
          data: { content: "Please provide a message.", flags: 64 }
        });
      }

      // One public response only. Disable mentions to prevent accidental mass pings.
      return res.json({
        type: 4,
        data: {
          content: message.slice(0, 1800),
          allowed_mentions: { parse: [] }
        }
      });
    }
  }

  if (interaction.type === 3 &&
      interaction.data.custom_id === "start_message") {
    return res.json({
      type: 9,
      data: {
        custom_id: "compose_message",
        title: "Compose message",
        components: [{
          type: 1,
          components: [{
            type: 4,
            custom_id: "message_text",
            label: "Your message",
            style: 2,
            min_length: 1,
            max_length: 1800,
            required: true,
            placeholder: "Write your message..."
          }]
        }]
      }
    });
  }

  if (interaction.type === 5 &&
      interaction.data.custom_id === "compose_message") {
    if (!interaction.guild_id || !interaction.channel_id) {
      return res.json({
        type: 4,
        data: { content: "Please start this session in a server channel.", flags: 64 }
      });
    }

    const message = interaction.data.components?.[0]?.components?.[0]?.value || "";
    if (!message.trim()) {
      return res.json({
        type: 4,
        data: { content: "Message cannot be empty.", flags: 64 }
      });
    }

    return res.json({
      type: 4,
      data: {
        content: message.slice(0, 1800),
        allowed_mentions: { parse: [] }
      }
    });
  }

  return res.json({
    type: 4,
    data: { content: "Unsupported interaction.", flags: 64 }
  });
});

app.get("/", (_req, res) => res.status(200).send("Discord User App is running."));
app.listen(PORT, () => console.log(`Interaction endpoint listening on port ${PORT}`));
