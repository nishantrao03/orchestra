
// import { once } from "node:events";

// import {
//     getQueueName,
//     createRabbitMQConfirmChannel,
// } from "./rabbitmq-connection.js";

// // Shared publisher channel for this Node.js process.
// let publisherChannel = null;

// // Prevents concurrent channel creation.
// let channelPromise = null;

// // Serializes publishing so backpressure is handled safely.
// let publishQueue = Promise.resolve();

// /**
//  * Returns the shared publisher ConfirmChannel.
//  *
//  * @returns {Promise<import("amqplib").ConfirmChannel>}
//  */
// async function getPublisherChannel() {
//     if (publisherChannel) {
//         return publisherChannel;
//     }

//     if (channelPromise) {
//         return channelPromise;
//     }

//     const queueName = getQueueName();

//     channelPromise = (async () => {
//         try {
//             const channel = await createRabbitMQConfirmChannel(queueName);

//             channel.on("close", () => {
//                 if (publisherChannel === channel) {
//                     publisherChannel = null;
//                 }
//             });

//             channel.on("error", (error) => {
//                 console.error(
//                     "RabbitMQ publisher channel error:",
//                     error.message
//                 );
//             });

//             publisherChannel = channel;

//             return channel;
//         } finally {
//             channelPromise = null;
//         }
//     })();

//     return channelPromise;
// }

// /**
//  * Publishes a message and waits for RabbitMQ's confirmation.
//  *
//  * @param {import("amqplib").ConfirmChannel} channel
//  * @param {string} queueName
//  * @param {Buffer} payloadBuffer
//  * @returns {Promise<void>}
//  */
// async function publishAndConfirm(channel, queueName, payloadBuffer) {
//     let confirmCallback;
//     let resolveConfirmation;
//     let rejectConfirmation;

//     const confirmation = new Promise((resolve, reject) => {
//         resolveConfirmation = resolve;
//         rejectConfirmation = reject;
//     });

//     confirmCallback = (error) => {
//         if (error) {
//             rejectConfirmation(error);
//         } else {
//             resolveConfirmation();
//         }
//     };

//     const writable = channel.sendToQueue(
//         queueName,
//         payloadBuffer,
//         {
//             persistent: true,
//             contentType: "application/json",
//         },
//         confirmCallback
//     );

//     // If the local write buffer is full, wait until it drains.
//     const drainPromise = writable
//         ? Promise.resolve()
//         : once(channel, "drain");

//     await Promise.all([
//         confirmation,
//         drainPromise,
//     ]);
// }

// /**
//  * Publishes a Slack event to RabbitMQ.
//  *
//  * Resolves only after RabbitMQ confirms the message.
//  *
//  * @param {Object} eventPayload
//  * @returns {Promise<boolean>}
//  */
// export async function enqueueSlackEvent(eventPayload) {
//     if (
//         !eventPayload ||
//         typeof eventPayload !== "object" ||
//         Array.isArray(eventPayload)
//     ) {
//         throw new Error(
//             "Invalid Slack event payload: expected a non-null object."
//         );
//     }

//     const queueName = getQueueName();

//     try {
//         const messageBody = {
//             ...eventPayload,
//             enqueuedAt: new Date().toISOString(),
//         };

//         const payloadBuffer = Buffer.from(
//             JSON.stringify(messageBody)
//         );

//         // Serialize publishing to simplify backpressure handling.
//         const currentPublish = publishQueue.then(async () => {
//             const channel = await getPublisherChannel();

//             await publishAndConfirm(
//                 channel,
//                 queueName,
//                 payloadBuffer
//             );
//         });

//         // Keep the queue usable even if one publish operation fails.
//         publishQueue = currentPublish.catch(() => {});

//         await currentPublish;

//         return true;
//     } catch (error) {
//         throw new Error(
//             `Failed to enqueue Slack event to "${queueName}": ${error?.message || String(error)}`,
//             { cause: error }
//         );
//     }
// }

// /**
//  * Closes the publisher channel gracefully.
//  *
//  * @returns {Promise<void>}
//  */
// export async function closePublisherChannel() {
//     // Wait for already queued publishing operations.
//     await publishQueue;

//     const channel = publisherChannel;

//     if (!channel) {
//         return;
//     }

//     try {
//         await channel.close();
//     } catch (error) {
//         console.error(
//             "Error while closing RabbitMQ publisher channel:",
//             error.message
//         );
//     } finally {
//         if (publisherChannel === channel) {
//             publisherChannel = null;
//         }
//     }
// }


import { once } from "node:events";

import {
    getQueueName,
    createRabbitMQConfirmChannel,
} from "./rabbitmq-connection.js";

// Publisher channels cached by queue name.
const publisherChannels = new Map();

// Tracks ongoing channel creation attempts by queue name.
const channelPromises = new Map();

// Serializes publishing operations.
let publishQueue = Promise.resolve();

/**
 * Returns a cached publisher ConfirmChannel.
 *
 * @param {string} queueName
 * @returns {Promise<import("amqplib").ConfirmChannel>}
 */
async function getPublisherChannel(queueName) {
    if (publisherChannels.has(queueName)) {
        return publisherChannels.get(queueName);
    }

    if (channelPromises.has(queueName)) {
        return channelPromises.get(queueName);
    }

    const attempt = (async () => {
        try {
            const channel =
                await createRabbitMQConfirmChannel(queueName);

            channel.on("close", () => {
                if (publisherChannels.get(queueName) === channel) {
                    publisherChannels.delete(queueName);
                }
            });

            channel.on("error", (error) => {
                console.error(
                    `RabbitMQ publisher channel error (${queueName}):`,
                    error.message
                );
            });

            publisherChannels.set(queueName, channel);

            return channel;
        } finally {
            if (channelPromises.get(queueName) === attempt) {
                channelPromises.delete(queueName);
            }
        }
    })();

    channelPromises.set(queueName, attempt);

    return attempt;
}

/**
 * Publishes one message and waits for:
 * 1. RabbitMQ's publisher confirmation.
 * 2. Local write-buffer drain, if required.
 *
 * @param {import("amqplib").ConfirmChannel} channel
 * @param {string} queueName
 * @param {Buffer} payloadBuffer
 * @returns {Promise<void>}
 */
async function publishAndConfirm(channel, queueName, payloadBuffer) {
    let confirmationResolve;
    let confirmationReject;

    const confirmation = new Promise((resolve, reject) => {
        confirmationResolve = resolve;
        confirmationReject = reject;
    });

    const writable = channel.sendToQueue(
        queueName,
        payloadBuffer,
        {
            persistent: true,
            contentType: "application/json",
        },
        (error) => {
            if (error) {
                confirmationReject(error);
            } else {
                confirmationResolve();
            }
        }
    );

    // sendToQueue() returning false means the local buffer is full.
    // The message has still been accepted into the local write buffer.
    const drainPromise = writable
        ? Promise.resolve()
        : once(channel, "drain");

    await Promise.all([
        confirmation,
        drainPromise,
    ]);
}

/**
 * Publishes a Slack event to RabbitMQ.
 *
 * @param {Object} eventPayload
 * @param {string} [queueName=getQueueName()]
 * @returns {Promise<boolean>}
 */
export async function enqueueSlackEvent(
    eventPayload,
    queueName = getQueueName()
) {
    if (
        !eventPayload ||
        typeof eventPayload !== "object" ||
        Array.isArray(eventPayload)
    ) {
        throw new Error(
            "Invalid Slack event payload: expected a non-null object."
        );
    }

    if (
        typeof queueName !== "string" ||
        !queueName.trim()
    ) {
        throw new Error("Invalid RabbitMQ queue name.");
    }

    try {
        const messageBody = {
            ...eventPayload,
            enqueuedAt: new Date().toISOString(),
        };

        const payloadBuffer = Buffer.from(
            JSON.stringify(messageBody)
        );

        // Queue this publishing operation behind previous operations.
        const currentPublish = publishQueue.then(async () => {
            const channel = await getPublisherChannel(queueName);

            await publishAndConfirm(
                channel,
                queueName,
                payloadBuffer
            );
        });

        // A failed publish must not permanently block subsequent operations.
        publishQueue = currentPublish.catch(() => {});

        await currentPublish;

        return true;
    } catch (error) {
        throw new Error(
            `Failed to enqueue Slack event to "${queueName}": ${error?.message || String(error)}`,
            { cause: error }
        );
    }
}

/**
 * Waits for all outstanding publishing operations.
 *
 * @returns {Promise<void>}
 */
export async function waitForPublisherIdle() {
    await publishQueue;
}

/**
 * Gracefully closes all cached publisher channels.
 *
 * @returns {Promise<void>}
 */
export async function closePublisherChannel() {
    // Finish already queued publishing operations first.
    await waitForPublisherIdle();

    // Wait for any channel creation already in progress.
    const pendingAttempts = [...channelPromises.values()];

    await Promise.all(
        pendingAttempts.map((promise) => promise.catch(() => {}))
    );

    const channels = [...publisherChannels.values()];

    publisherChannels.clear();

    await Promise.all(
        channels.map(async (channel) => {
            try {
                await channel.close();
            } catch (error) {
                console.error(
                    "Error while closing RabbitMQ publisher channel:",
                    error.message
                );
            }
        })
    );
}
