/**
 * Slack Bolt global middleware that drops automatic Slack retry deliveries
 * before they reach event listeners or the RabbitMQ producer.
 *
 * @param {import("@slack/bolt").AllMiddlewareArgs} args
 * @returns {Promise<void>}
 */
export async function ignoreSlackRetries({ context, next }) {
    if (context.retryNum) {
        console.warn(
            `Ignoring Slack retry #${context.retryNum} (reason: ${context.retryReason || "unknown"}).`
        );
        return;
    }

    await next();
}
