/**
 * Extracts a clean, JSON-serializable payload from a Slack Bolt event
 * so it can be safely published to RabbitMQ and processed by a worker.
 *
 * @param {Object} args - Slack Bolt event listener arguments.
 * @param {Object} args.event - The raw Slack event object.
 * @param {Object} [args.body] - The outer Slack event envelope.
 * @returns {Object} Serializable Slack event payload.
 * @throws {Error} If the event object is missing.
 */
export function serializeSlackEvent({ event, body } = {}) {
    if (!event || typeof event !== "object") {
        throw new Error(
            "Invalid Slack event: expected an event object to serialize."
        );
    }

    return {
        eventId: body?.event_id || null,
        teamId: body?.team_id || event.team || null,
        eventType: event.type || null,
        channel: event.channel || null,
        channelType: event.channel_type || null,
        user: event.user || null,
        text: event.text || "",
        ts: event.ts || null,
        threadTs: event.thread_ts || null,
        files: Array.isArray(event.files) ? event.files : [],
    };
}
