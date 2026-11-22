import dotenv from "dotenv";
dotenv.config();
import express from "express";

// Import the configured Slack events application
import slackEventsApp from "./slack/slack-events.js";
//import redisClient from "./redis/redis-client.js";
import prisma from "./services/db/prisma-client.js";

import { connectRedis } from "./redis/redis-client.js";

// await connectRedis();

const SLACK_CHANNEL = process.env.SLACK_CHANNEL;
const PORT = 3000;

/**
 * Initialize Express application
 */
const app = express();

/**
 * Health check endpoint to verify server availability
 */
app.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

/**
 * Mount Slack Events API endpoint
 */
app.use("/", slackEventsApp);


/**
 * Start Express server on port 3000
 */
app.listen(PORT, () => {
  console.log(`Express server running on port ${PORT}`);
});

/**
 * Execute Slack tool functions to verify functionality
 */
(async () => {
  try {

    // await connectRedis();

        console.log("PING:", await (await import("./redis/redis-client.js")).default.ping());
    // const channelHistory = await getChannelHistory({ channel: SLACK_CHANNEL });
    // console.log("Channel History:", channelHistory);

    // const postResult = await postMessage({
    //   channel: SLACK_CHANNEL,
    //   text: "[Q] - Assistant Query",
    // });
    // console.log("Post Message Result:", postResult);

    // const threadResult = await postMessageInThread({
    //   channel: SLACK_CHANNEL,
    //   threadTs: postResult.ts,
    //   text: "How can I help you today?",
    // });
    // console.log("Post Message in Thread Result:", threadResult);

    //await connectRedis();

    //console.log("Redis connected successfully.");

    console.log("All Slack tool functions executed successfully.");
  } catch (error) {
    console.error("Error:", error);
  }
})();