
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import runAgenticAI from "../agentic-ai/index.js";
import postMessageInThread from "../tools/slack/post-message-in-thread.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
    path: path.resolve(__dirname, "../../.env"),
});

/**
 * Intercepts Slack mentions or direct messages, extracts relevant event parameters,
 * passes them to the central agentic AI graph, and posts the resulting response back to Slack.
 *
 * @param {Object} args - The event arguments provided by the Slack Bolt framework.
 * @param {Object} args.event - The underlying Slack event payload.
 */
export default async function handleAppMention({ event }) {
    if (!event.user || event.user === process.env.SLACK_BOT_USER_ID) {
        return;
    }

    const threadTs = event.thread_ts ?? event.ts;
    const channelId = event.channel;
    const userId = event.user;
    const userMessage = event.text;

    let finalResponse;

    try {
        finalResponse = await runAgenticAI({
            userMessage: userMessage,
            channelId: channelId,
            threadId: threadTs,
            userId: userId,
        });
    } catch (error) {
        console.error("Agentic workflow failed:", error);

        finalResponse = "Sorry, I encountered an error while processing your request. Please try again later.";
    }

    await postMessageInThread({
        channel: channelId,
        threadTs: threadTs,
        text: finalResponse,
    });
}
