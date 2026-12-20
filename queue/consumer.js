import {
    getQueueName,
    createRabbitMQChannel,
} from "./rabbitmq-connection.js";

/**
 * Starts consuming JSON messages from a RabbitMQ queue with manual
 * acknowledgement and configurable prefetch concurrency.
 *
 * @param {Object} options
 * @param {(payload: Object, rawMsg: import("amqplib").ConsumeMessage) => Promise<void>} options.onMessage
 * @param {string} [options.queueName=getQueueName()]
 * @param {number} [options.prefetch] - Max unacknowledged messages processed concurrently.
 * @returns {Promise<{ stop: () => Promise<void> }>} Controller for graceful shutdown.
 */
export async function startConsumer({
    onMessage,
    queueName = getQueueName(),
    prefetch = Number(process.env.RABBITMQ_PREFETCH) || 1,
}) {
    if (typeof onMessage !== "function") {
        throw new Error(
            "Invalid consumer configuration: onMessage must be a function."
        );
    }

    if (!Number.isInteger(prefetch) || prefetch < 1) {
        throw new Error(
            "Invalid consumer configuration: prefetch must be a positive integer."
        );
    }

    const channel = await createRabbitMQChannel(queueName);

    // Limit how many unacknowledged messages RabbitMQ delivers at once.
    await channel.prefetch(prefetch);

    const { consumerTag } = await channel.consume(
        queueName,
        async (msg) => {
            if (!msg) {
                return;
            }

            let payload;

            try {
                payload = JSON.parse(msg.content.toString());
            } catch (parseError) {
                console.error(
                    `Discarding malformed JSON message from "${queueName}":`,
                    parseError.message
                );
                // Do not requeue unparseable messages (prevents poison-message loops).
                channel.nack(msg, false, false);
                return;
            }

            try {
                await onMessage(payload, msg);
                channel.ack(msg);
            } catch (error) {
                console.error(
                    `Message handler failed on queue "${queueName}":`,
                    error?.message || String(error)
                );
                // Discard failed message to avoid infinite requeue loops.
                channel.nack(msg, false, false);
            }
        },
        { noAck: false }
    );

    console.log(
        `RabbitMQ consumer listening on "${queueName}" (prefetch=${prefetch}, tag=${consumerTag}).`
    );

    return {
        /**
         * Cancels the active consumer and closes the channel gracefully.
         *
         * @returns {Promise<void>}
         */
        async stop() {
            try {
                await channel.cancel(consumerTag);
            } catch {
                // Consumer or channel may already be closed.
            }

            try {
                await channel.close();
            } catch {
                // Channel may already be closed.
            }
        },
    };
}
