import dotenv from "dotenv";
import pkg from '@slack/bolt';
const { App, ExpressReceiver } = pkg;

import { ignoreSlackRetries } from "./middleware/ignore-slack-retries.js";
import { serializeSlackEvent } from "./utils/serialize-slack-event.js";
import { enqueueSlackEvent } from "../queue/producer.js";
import getOAuthConfig from "./oauth-config.js";

// Initialize environment variables to ensure access to secrets immediately upon import
dotenv.config();

/**
 * Initialize Slack Express receiver for Events API
 */
const oauthConfig = getOAuthConfig();

const receiver = new ExpressReceiver({
  signingSecret: process.env.SLACK_SIGNING_SECRET,
  ...oauthConfig,
});

receiver.app.use((req, res, next) => {
  console.log("Slack request received");
  next();
});

/**
 * Initialize Slack Bolt app using Express receiver
 */
const boltApp = new App({
  receiver,
});

// Ignore automatic Slack retry deliveries before they reach event listeners
boltApp.use(ignoreSlackRetries);

boltApp.event("app_mention", async (args) => {
  const { event } = args;

  console.log("Bot mention received:", {
    channel: event.channel,
    user: event.user,
    text: event.text,
    threadTs: event.thread_ts,
    files: event.files,
  });

  const payload = serializeSlackEvent(args);
  await enqueueSlackEvent(payload);
});

boltApp.event("message", async (args) => {
  const { event } = args;

  if (
    event.channel_type === "im" &&
    !event.bot_id &&
    !event.subtype
  ) {
    console.log("DM received:", {
      channel: event.channel,
      user: event.user,
      text: event.text,
      threadTs: event.thread_ts,
      files: event.files,
    });

    const payload = serializeSlackEvent(args);
    await enqueueSlackEvent(payload);
  }
});


// Export the Express application instance from the receiver
export default receiver.app;
