import dotenv from "dotenv";
import { pathToFileURL } from "node:url";

import { startConsumer } from "./consumer.js";
import { closeRabbitMQConnection } from "./rabbitmq-connection.js";
import handleAppMention from "../slack/message-handler.js";

dotenv.config();

/**
 * Adapts a serialized RabbitMQ Slack event payload into the shape
 * expected by handleAppMention({ event }).
 *
 * @param {Object} payload - Deserialized message from RabbitMQ.
 * @returns {Promise<void>}
 */
async function processSlackEventMessage(payload) {
    const event = {
        type: payload.eventType,
        channel: payload.channel,
        channel_type: payload.channelType,
        user: payload.user,
        text: payload.text,
        ts: payload.ts,
        thread_ts: payload.threadTs,
        files: payload.files,
    };

    console.log("Worker processing Slack event:", {
        eventId: payload.eventId,
        channel: event.channel,
        user: event.user,
        threadTs: event.thread_ts ?? event.ts,
    });

    await handleAppMention({ event });
}

/**
 * Starts the Slack background worker and registers graceful shutdown handlers.
 *
 * @returns {Promise<void>}
 */
export async function startWorker() {
    const consumer = await startConsumer({
        onMessage: processSlackEventMessage,
    });

    let shuttingDown = false;

    async function shutdown(signal) {
        if (shuttingDown) {
            return;
        }

        shuttingDown = true;
        console.log(`Received ${signal}. Shutting down worker...`);

        try {
            await consumer.stop();
            await closeRabbitMQConnection();
            process.exit(0);
        } catch (error) {
            console.error("Error during worker shutdown:", error.message);
            process.exit(1);
        }
    }

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
}

// Execute only when this file is run directly via `node queue/worker.js`.
if (
    process.argv[1] &&
    import.meta.url === pathToFileURL(process.argv[1]).href
) {
    startWorker().catch((error) => {
        console.error("Worker failed to start:", error.message);
        process.exit(1);
    });
}
