
import { pathToFileURL } from "node:url";

import {
    enqueueSlackEvent,
    closePublisherChannel,
    waitForPublisherIdle,
} from "../producer.js";

import {
    createRabbitMQChannel,
    closeRabbitMQConnection,
} from "../rabbitmq-connection.js";

/**
 * Verifies that invalid payloads are rejected.
 *
 * @returns {Promise<void>}
 */
async function verifyPayloadValidation() {
    const invalidInputs = [
        null,
        undefined,
        "not-an-object",
        123,
        ["array"],
    ];

    for (const input of invalidInputs) {
        let rejected = false;

        try {
            await enqueueSlackEvent(input);
        } catch {
            rejected = true;
        }

        if (!rejected) {
            throw new Error(
                `Validation failed: expected rejection for input ${String(input)}.`
            );
        }
    }

    console.log("PASS: Invalid payload validation verified.");
}

/**
 * Ensures expected test events have unique, valid IDs.
 *
 * @param {Array<Object>} events
 * @returns {void}
 */
function validateUniqueEventIds(events) {
    const eventIds = events.map((event) => event.eventId);

    if (
        eventIds.some(
            (id) => typeof id !== "string" || !id.trim()
        )
    ) {
        throw new Error(
            "Every test event must have a non-empty string eventId."
        );
    }

    if (new Set(eventIds).size !== eventIds.length) {
        throw new Error("Test events contain duplicate eventIds.");
    }
}

/**
 * Consumes and validates all expected messages.
 *
 * @param {import("amqplib").Channel} channel
 * @param {string} queueName
 * @param {Array<Object>} expectedEvents
 * @param {number} [timeoutMs=5000]
 * @returns {Promise<void>}
 */
async function consumeAndVerifyEvents(
    channel,
    queueName,
    expectedEvents,
    timeoutMs = 5000
) {
    validateUniqueEventIds(expectedEvents);

    const expectedById = new Map(
        expectedEvents.map((event) => [event.eventId, event])
    );

    // Avoid delivering more unacknowledged messages than necessary.
    await channel.prefetch(expectedEvents.length);

    return new Promise((resolve, reject) => {
        let consumerTag = null;
        let settled = false;
        let timer = null;

        /**
         * Completes the test and cancels the consumer.
         *
         * @param {Error|null} error
         */
        async function finish(error = null) {
            if (settled) {
                return;
            }

            settled = true;

            if (timer) {
                clearTimeout(timer);
            }

            if (consumerTag) {
                await channel.cancel(consumerTag).catch(() => {});
            }

            if (error) {
                reject(error);
            } else {
                resolve();
            }
        }

        timer = setTimeout(() => {
            finish(
                new Error(
                    `Timed out after ${timeoutMs}ms waiting for messages. ` +
                    `${expectedById.size} expected message(s) were not received.`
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
                        // 1. Verify content type.
                        if (
                            msg.properties.contentType !==
                            "application/json"
                        ) {
                            throw new Error(
                                `Unexpected contentType: ${msg.properties.contentType}`
                            );
                        }

                        // 2. Verify persistent delivery mode.
                        if (msg.properties.deliveryMode !== 2) {
                            throw new Error(
                                "Message was not published as persistent."
                            );
                        }

                        // 3. Parse message payload.
                        const received = JSON.parse(
                            msg.content.toString()
                        );

                        // 4. Match the received event with the expected event.
                        const expected = expectedById.get(
                            received.eventId
                        );

                        if (!expected) {
                            throw new Error(
                                `Unexpected or duplicate eventId: ${received.eventId}`
                            );
                        }

                        // 5. Verify original event fields.
                        if (
                            received.channel !== expected.channel ||
                            received.user !== expected.user ||
                            received.text !== expected.text
                        ) {
                            throw new Error(
                                `Payload mismatch for eventId: ${received.eventId}`
                            );
                        }

                        // 6. Verify producer-added timestamp.
                        if (
                            typeof received.enqueuedAt !== "string" ||
                            Number.isNaN(
                                Date.parse(received.enqueuedAt)
                            )
                        ) {
                            throw new Error(
                                `Invalid enqueuedAt for eventId: ${received.eventId}`
                            );
                        }

                        // 7. Acknowledge only after all validations pass.
                        channel.ack(msg);

                        expectedById.delete(received.eventId);

                        if (expectedById.size === 0) {
                            finish();
                        }
                    } catch (error) {
                        // Discard invalid messages from this temporary test queue.
                        try {
                            channel.nack(msg, false, false);
                        } catch (nackError) {
                            error.cause = nackError;
                        }

                        finish(error);
                    }
                },
                { noAck: false }
            )
            .then((result) => {
                consumerTag = result.consumerTag;

                // Handle the case where the test completed before
                // the consumer registration promise resolved.
                if (settled) {
                    channel.cancel(consumerTag).catch(() => {});
                }
            })
            .catch(finish);
    });
}

/**
 * Runs the complete producer integration test.
 *
 * @returns {Promise<boolean>}
 */
export async function testProducer() {
    const testQueueName =
        `slack_events_producer_test_${Date.now()}`;

    let consumerChannel = null;

    console.log(
        `Starting producer test on queue: "${testQueueName}"`
    );

    try {
        // 1. Verify invalid payload validation.
        await verifyPayloadValidation();

        // 2. Create the isolated test queue.
        // The producer will use the same queue name.
        consumerChannel = await createRabbitMQChannel(
            testQueueName
        );

        console.log("PASS: Temporary test queue created.");

        // 3. Prepare mock Slack events.
        const mockEvents = [
            {
                eventId: "evt_1",
                channel: "C12345",
                user: "U11111",
                text: "First test mention",
            },
            {
                eventId: "evt_2",
                channel: "C12345",
                user: "U22222",
                text: "Second test mention",
            },
            {
                eventId: "evt_3",
                channel: "C67890",
                user: "U33333",
                text: "Third test mention",
            },
        ];

        // 4. Publish all events concurrently through the producer.
        const results = await Promise.all(
            mockEvents.map((event) =>
                enqueueSlackEvent(event, testQueueName)
            )
        );

        if (!results.every((result) => result === true)) {
            throw new Error(
                "One or more enqueueSlackEvent() calls failed."
            );
        }

        console.log(
            `PASS: Published and confirmed ${mockEvents.length} events.`
        );

        // 5. Consume and validate all published messages.
        await consumeAndVerifyEvents(
            consumerChannel,
            testQueueName,
            mockEvents,
            5000
        );

        console.log(
            "PASS: All messages consumed, validated and acknowledged."
        );

        console.log(
            "ALL CHECKS PASSED: Producer integration verified."
        );

        return true;
    } catch (error) {
        console.error(
            "Producer test failed:",
            error.message
        );

        if (error.cause) {
            console.error("Root cause:", error.cause);
        }

        throw error;
    } finally {
        // 6. Wait for outstanding publishing operations.
        await waitForPublisherIdle();

        // 7. Close all cached publisher channels.
        await closePublisherChannel();

        // 8. Delete the temporary queue.
        if (consumerChannel) {
            try {
                await consumerChannel.deleteQueue(testQueueName);

                console.log(
                    "PASS: Temporary producer test queue deleted."
                );
            } catch (error) {
                console.error(
                    "Failed to delete temporary producer test queue:",
                    error.message
                );
            }

            // 9. Close the consumer channel.
            try {
                await consumerChannel.close();
            } catch {
                // Channel may already be closed.
            }
        }

        // 10. Close the shared RabbitMQ connection.
        await closeRabbitMQConnection();
    }
}

// Execute only when this file is run directly.
if (
    process.argv[1] &&
    import.meta.url === pathToFileURL(process.argv[1]).href
) {
    testProducer()
        .then(() => {
            process.exit(0);
        })
        .catch(() => {
            process.exit(1);
        });
}
