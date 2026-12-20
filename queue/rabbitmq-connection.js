import amqp from "amqplib";
import dotenv from "dotenv";

// Load environment variables from the .env file into process.env.
dotenv.config();

// Singleton reference to the active RabbitMQ TCP/TLS connection.
let connectionInstance = null;

// Tracks an in-flight connection attempt to prevent concurrent duplicate connections.
let connectionPromise = null;

/**
 * Returns the target RabbitMQ queue name from environment configuration,
 * falling back to "slack_events" if unset.
 *
 * @returns {string} The RabbitMQ queue name.
 */
export function getQueueName() {
    return process.env.SLACK_EVENTS_QUEUE || "slack_events";
}

/**
 * Establishes and returns a shared RabbitMQ connection.
 * Reuses an existing active connection or an in-flight connection promise
 * to ensure only one TCP/TLS connection is opened per process.
 *
 * @returns {Promise<import("amqplib").ChannelModel>} Active AMQP connection.
 * @throws {Error} If CLOUDAMQP_URL is missing or the broker connection fails.
 */
export async function getRabbitMQConnection() {
    // Return the active connection immediately if it is already established.
    if (connectionInstance) {
        return connectionInstance;
    }

    // Reuse an ongoing connection attempt instead of opening another one.
    if (connectionPromise) {
        return connectionPromise;
    }

    const amqpUrl = process.env.CLOUDAMQP_URL;

    if (!amqpUrl) {
        throw new Error("Missing CLOUDAMQP_URL environment variable.");
    }

    connectionPromise = (async () => {
        try {
            // Parse the AMQP URL into discrete connection options so credentials
            // are properly decoded and the heartbeat interval can be configured.
            const parsedUrl = new URL(amqpUrl);

            const connection = await amqp.connect({
                protocol: parsedUrl.protocol.replace(":", ""),
                hostname: parsedUrl.hostname,
                port: parsedUrl.port
                    ? Number(parsedUrl.port)
                    : undefined,
                username: decodeURIComponent(parsedUrl.username),
                password: decodeURIComponent(parsedUrl.password),
                // Strip the leading "/" from pathname to extract the virtual host.
                vhost: decodeURIComponent(parsedUrl.pathname.slice(1)) || "/",
                // Send AMQP heartbeats every 60 seconds to keep the socket alive.
                heartbeat: 60,
            });

            // Log connection-level errors to prevent unhandled EventEmitter exceptions.
            connection.on("error", (error) => {
                console.error("RabbitMQ connection error:", error.message);
            });

            // Clear the singleton reference only if it still points to this connection.
            connection.on("close", () => {
                console.warn("RabbitMQ connection closed.");

                if (connectionInstance === connection) {
                    connectionInstance = null;
                }
            });

            connectionInstance = connection;

            console.log("RabbitMQ connection established.");

            return connection;
        } catch (error) {
            throw new Error(
                `Failed to connect to RabbitMQ: ${error?.message || String(error)}`,
                { cause: error }
            );
        } finally {
            // Clear the in-flight promise once the connection attempt settles.
            connectionPromise = null;
        }
    })();

    return connectionPromise;
}

/**
 * Creates a ConfirmChannel on the shared RabbitMQ connection
 * and asserts that the target durable queue exists.
 *
 * @param {string} [queueName=getQueueName()]
 * @returns {Promise<import("amqplib").ConfirmChannel>}
 */
export async function createRabbitMQConfirmChannel(
    queueName = getQueueName()
) {
    let channel;

    try {
        const connection = await getRabbitMQConnection();

        channel = await connection.createConfirmChannel();

        channel.on("error", (error) => {
            console.error(
                `RabbitMQ confirm channel error (${queueName}):`,
                error.message
            );
        });

        channel.on("close", () => {
            console.warn(
                `RabbitMQ confirm channel closed (${queueName}).`
            );
        });

        await channel.assertQueue(queueName, {
            durable: true,
        });

        return channel;
    } catch (error) {
        if (channel) {
            await channel.close().catch(() => {});
        }

        throw new Error(
            `Failed to create RabbitMQ ConfirmChannel for queue "${queueName}": ${error?.message || String(error)}`,
            { cause: error }
        );
    }
}

/**
 * Creates a dedicated AMQP channel on the shared connection and ensures
 * the specified durable queue exists on the broker.
 *
 * @param {string} [queueName=getQueueName()] - Name of the queue to assert.
 * @returns {Promise<import("amqplib").Channel>} Configured AMQP channel.
 * @throws {Error} If channel creation or queue assertion fails.
 */
export async function createRabbitMQChannel(
    queueName = getQueueName()
) {
    let channel;

    try {
        const connection = await getRabbitMQConnection();

        channel = await connection.createChannel();

        // Attach channel lifecycle listeners to log errors and closures safely.
        channel.on("error", (error) => {
            console.error(
                `RabbitMQ channel error (${queueName}):`,
                error.message
            );
        });

        channel.on("close", () => {
            console.warn(`RabbitMQ channel closed (${queueName}).`);
        });

        // Declare the queue as durable so it persists across broker restarts.
        await channel.assertQueue(queueName, {
            durable: true,
        });

        return channel;
    } catch (error) {
        // Close the channel if it was opened before a subsequent step failed.
        if (channel) {
            await channel.close().catch(() => {});
        }

        throw new Error(
            `Failed to create RabbitMQ channel for queue "${queueName}": ${error?.message || String(error)}`,
            { cause: error }
        );
    }
}

/**
 * Gracefully closes the active RabbitMQ connection and resets the singleton state.
 *
 * @returns {Promise<void>}
 */
export async function closeRabbitMQConnection() {
    const connection = connectionInstance;

    if (!connection) {
        return;
    }

    try {
        await connection.close();
        console.log("RabbitMQ connection closed gracefully.");
    } catch (error) {
        console.error(
            "Error while closing RabbitMQ connection:",
            error.message
        );
    } finally {
        // Ensure the singleton reference is cleared only if it still matches.
        if (connectionInstance === connection) {
            connectionInstance = null;
        }
    }
}
