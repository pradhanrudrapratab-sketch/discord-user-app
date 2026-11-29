require("dotenv").config();

const express = require("express");
const { verifyKey } = require("discord-interactions");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const PUBLIC_KEY = process.env.DISCORD_PUBLIC_KEY;
const OWNER_ID = process.env.OWNER_USER_ID;

if (!PUBLIC_KEY || !OWNER_ID) {
  console.error("Missing DISCORD_PUBLIC_KEY or OWNER_USER_ID.");
  process.exit(1);
}

const MIN_MESSAGES = 1;
const MAX_MESSAGES = 600;
const MIN_INTERVAL = 1;
const MAX_INTERVAL = 12000;

function userId(i) {
  return i.member?.user?.id || i.user?.id;
}

function privateReply(content) {
  return { type: 4, data: { content, flags: 64 } };
}

function getValue(interaction, id) {
  return (interaction.data.components || [])
    .flatMap(row => row.components || [])
    .find(component => component.custom_id === id)?.value || "";
}

function scheduleFollowups(i, message, quantity, interval) {
  for (let n = 1; n < quantity; n++) {
    setTimeout(async () => {
      try {
        const response = await fetch(
          `https://discord.com/api/v10/webhooks/${i.application_id}/${i.token}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              content: message,
              allowed_mentions: { parse: ["users"] }
            })
          }
        );

        if (!response.ok) {
          console.error("Follow-up failed:", response.status,
            await response.text());
        } else {
          console.log(`Follow-up ${n + 1}/${quantity} delivered`);
        }
      } catch (error) {
        console.error("Delivery error:", error.message);
      }
    }, n * interval * 1000);
  }
}

app.post("/interactions",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const signature = req.get("X-Signature-Ed25519");
    const timestamp = req.get("X-Signature-Timestamp");

    if (!Buffer.isBuffer(req.body)) {
      return res.status(400).send("Expected raw JSON");
    }

    const rawBody = req.body.toString("utf8");

    try {
      if (!signature || !timestamp ||
          !(await verifyKey(rawBody, signature, timestamp, PUBLIC_KEY))) {
        return res.status(401).send("Invalid signature");
      }
    } catch (error) {
      console.error(error);
      return res.status(401).send("Invalid signature");
    }

    let i;
    try {
      i = JSON.parse(rawBody);
    } catch {
      return res.status(400).send("Invalid JSON");
    }

    if (i.type === 1) return res.json({ type: 1 });

    if (userId(i) !== OWNER_ID) {
      return res.json(privateReply("You are not authorized."));
    }

    // /start
    if (i.type === 2 && i.data.name === "start") {
      if (!i.guild_id || !i.channel_id) {
        return res.json(privateReply(
          "Run /start inside the server channel where you want to post."
        ));
      }

      return res.json({
        type: 4,
        data: {
          content: "**External App Control Panel**\nConfigure your public message.",
          flags: 64,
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

    // Open composer
    if (i.type === 3 &&
        i.data.custom_id === "compose_message") {
      if (!i.guild_id || !i.channel_id) {
        return res.json(privateReply("Use this inside a server."));
      }

      return res.json({
        type: 9,
        data: {
          custom_id: "submit_message",
          title: "Public Message Setup",
          components: [
            {
              type: 1,
              components: [{
                type: 4,
                custom_id: "message_text",
                label: "Message",
                style: 2,
                min_length: 1,
                max_length: 1800,
                required: true,
                placeholder: "Write your message..."
              }]
            },
            {
              type: 1,
              components: [{
                type: 4,
                custom_id: "quantity",
                label: `Total messages (${MIN_MESSAGES}-${MAX_MESSAGES})`,
                style: 1,
                min_length: 1,
                max_length: 3,
                required: true,
                value: "1"
              }]
            },
            {
              type: 1,
              components: [{
                type: 4,
                custom_id: "interval",
                label: `Delay in seconds (1-12000)`,
                style: 1,
                min_length: 1,
                max_length: 5,
                required: true,
                value: String(MIN_INTERVAL)
              }]
            }
          ]
        }
      });
    }

    // Publish first message publicly, then permitted follow-ups.
    if (i.type === 5 &&
        i.data.custom_id === "submit_message") {
      if (!i.guild_id || !i.channel_id) {
        return res.json(privateReply("Use this inside a server channel."));
      }

      const message = getValue(i, "message_text").trim();
      const quantity = Number(getValue(i, "quantity"));
      const interval = Number(getValue(i, "interval"));

      if (!message) {
        return res.json(privateReply("Message cannot be empty."));
      }

      if (!Number.isInteger(quantity) ||
          quantity < MIN_MESSAGES || quantity > MAX_MESSAGES) {
        return res.json(privateReply("Quantity must be between 1 and 6."));
      }

      if (!Number.isInteger(interval) ||
          interval < MIN_INTERVAL || interval > MAX_INTERVAL) {
        return res.json(privateReply("Delay must be between 5 and 120 seconds."));
      }

      if (!i.application_id || !i.token) {
        return res.json(privateReply("Invalid interaction. Run /start again."));
      }

      if (quantity > 1) {
        scheduleFollowups(i, message, quantity, interval);
      }

      // No ephemeral flag: this is a public response.
      return res.json({
        type: 4,
        data: {
          content: message,
          allowed_mentions: { parse: ["users"] }
        }
      });
    }

    return res.json(privateReply("Unsupported interaction."));
  }
);

app.get("/", (_req, res) =>
  res.status(200).send("Discord External User App is running.")
);

app.listen(PORT, () =>
  console.log(`Interaction endpoint listening on port ${PORT}`)
);
