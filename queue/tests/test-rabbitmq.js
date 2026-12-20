
import { pathToFileURL } from "url";

import {
    getQueueName,
    getRabbitMQConnection,
    closeRabbitMQConnection,
} from "../rabbitmq-connection.js";

/**
 * Verifies that concurrent calls to getRabbitMQConnection()
 * reuse a single shared AMQP connection.
 *
 * @returns {Promise<void>}
 */
async function verifySingletonConnection() {
    const [conn1, conn2] = await Promise.all([
        getRabbitMQConnection(),
        getRabbitMQConnection(),
    ]);

    if (conn1 !== conn2) {
        throw new Error(
            "Singleton check failed: concurrent calls created separate connections."
        );
    }

    console.log("PASS: Shared singleton connection verified.");
}

/**
 * Publishes a persistent message and waits for RabbitMQ's confirmation.
 *
 * @param {import("amqplib").ConfirmChannel} channel
 * @param {string} queueName
 * @param {Object} payload
 * @returns {Promise<void>}
 */
async function verifyMessagePublishing(channel, queueName, payload) {
    const payloadBuffer = Buffer.from(JSON.stringify(payload));

    channel.sendToQueue(queueName, payloadBuffer, {
        persistent: true,
        contentType: "application/json",
    });

    // Wait until RabbitMQ confirms receipt of the published message.
    await channel.waitForConfirms();

    console.log("PASS: RabbitMQ confirmed message publication.");
}

/**
 * Consumes one message, verifies its contents, and acknowledges it.
 *
 * @param {import("amqplib").ConfirmChannel} channel
 * @param {string} queueName
 * @param {Object} expectedPayload
 * @param {number} timeoutMs
 * @returns {Promise<void>}
 */
async function verifyMessageConsumption(
    channel,
    queueName,
    expectedPayload,
    timeoutMs = 5000
) {
    return new Promise((resolve, reject) => {
        let consumerTag = null;
        let settled = false;
        let timer = null;

        /**
         * Completes the test and cancels the consumer.
         *
         * @param {Error|null} error
         */
        function finish(error = null) {
            if (settled) {
                return;
            }

            settled = true;

            if (timer) {
                clearTimeout(timer);
            }

            const cancelPromise = consumerTag
                ? channel.cancel(consumerTag).catch(() => {})
                : Promise.resolve();

            cancelPromise.then(() => {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            });
        }

        timer = setTimeout(() => {
            finish(
                new Error(
                    `Timed out after ${timeoutMs}ms waiting for test message.`
                )
            );
        }, timeoutMs);

        channel
            .consume(
                queueName,
                (msg) => {
                    if (!msg || settled) {
                        return;
                    }

                    try {
                        const receivedPayload = JSON.parse(
                            msg.content.toString()
                        );

                        const matches =
                            receivedPayload.type === expectedPayload.type &&
                            receivedPayload.timestamp === expectedPayload.timestamp &&
                            receivedPayload.message === expectedPayload.message;

                        if (!matches) {
                            throw new Error(
                                "Payload mismatch between sent and received messages."
                            );
                        }

                        // Acknowledge only after successful validation.
                        channel.ack(msg);

                        console.log(
                            "PASS: Message received and payload verified."
                        );

                        finish();
                    } catch (error) {
                        // Discard the invalid test message.
                        channel.nack(msg, false, false);
                        finish(error);
                    }
                },
                {
                    noAck: false,
                }
            )
            .then((result) => {
                consumerTag = result.consumerTag;

                // If the timeout fired before consumer registration completed,
                // cancel the newly registered consumer.
                if (settled) {
                    channel.cancel(consumerTag).catch(() => {});
                }
            })
            .catch(finish);
    });
}

/**
 * Publishes and consumes a test message to verify
 * the complete message round-trip.
 *
 * @param {import("amqplib").ConfirmChannel} channel
 * @param {string} queueName
 * @param {number} timeoutMs
 * @returns {Promise<void>}
 */
async function verifyMessageRoundTrip(
    channel,
    queueName,
    timeoutMs = 5000
) {
    const testPayload = {
        type: "healthcheck",
        timestamp: Date.now(),
        message: "RabbitMQ round-trip verification",
    };

    await verifyMessagePublishing(
        channel,
        queueName,
        testPayload
    );

    await verifyMessageConsumption(
        channel,
        queueName,
        testPayload,
        timeoutMs
    );

    console.log(
        "PASS: Message publish, consume, and acknowledgement verified."
    );
}

/**
 * Runs the complete RabbitMQ integration health check.
 *
 * @returns {Promise<boolean>}
 */
export async function testRabbitMQ() {
    const testQueueName =
        `${getQueueName()}_healthcheck_${Date.now()}`;

    let channel = null;

    console.log(
        `Starting RabbitMQ health check on queue: "${testQueueName}"`
    );

    try {
        // 1. Verify singleton connection behavior.
        await verifySingletonConnection();

        // 2. Create a dedicated ConfirmChannel.
        const connection = await getRabbitMQConnection();

        channel = await connection.createConfirmChannel();

        channel.on("error", (error) => {
            console.error(
                "RabbitMQ health-check channel error:",
                error.message
            );
        });

        channel.on("close", () => {
            console.log("RabbitMQ health-check channel closed.");
        });

        // 3. Assert a temporary durable queue.
        await channel.assertQueue(testQueueName, {
            durable: true,
        });

        console.log(
            "PASS: Channel creation and durable queue assertion verified."
        );

        // 4. Verify message round-trip.
        await verifyMessageRoundTrip(
            channel,
            testQueueName,
            5000
        );

        console.log(
            "ALL CHECKS PASSED: RabbitMQ is configured and working."
        );

        return true;
    } catch (error) {
        console.error(
            "RabbitMQ health check failed:",
            error.message
        );

        if (error.cause) {
            console.error("Root cause:", error.cause);
        }

        throw error;
    } finally {
        // 5. Delete the temporary queue.
        if (channel) {
            try {
                await channel.deleteQueue(testQueueName);
                console.log("PASS: Temporary queue deleted.");
            } catch (error) {
                console.error(
                    "Failed to delete temporary queue:",
                    error.message
                );
            }

            // 6. Close the test channel.
            try {
                await channel.close();
            } catch {
                // Channel may already be closed.
            }
        }

        // 7. Close the shared connection.
        await closeRabbitMQConnection();
    }
}

// Execute only when this file is run directly.
if (
    process.argv[1] &&
    import.meta.url === pathToFileURL(process.argv[1]).href
) {
    testRabbitMQ()
        .then(() => {
            process.exit(0);
        })
        .catch(() => {
            process.exit(1);
        });
}
