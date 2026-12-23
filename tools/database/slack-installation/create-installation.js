import prisma from "../../../services/db/prisma-client.js";

/**
 * Create or update a Slack workspace installation.
 *
 * @param {Object} params
 * @param {string} params.teamId
 * @param {string|null} params.teamName
 * @param {string|null} params.botUserId
 * @param {string} params.installation
 * @returns {Object}
 */
async function createInstallation({
    teamId,
    teamName = null,
    botUserId = null,
    installation
}) {
    try {
        if (!teamId || typeof teamId !== "string") {
            throw new Error("teamId must be a valid string.");
        }

        if (
            !installation ||
            typeof installation !== "string"
        ) {
            throw new Error(
                "installation must be a valid encrypted string."
            );
        }

        return await prisma.slackInstallation.upsert({
            where: {
                team_id: teamId
            },
            update: {
                team_name: teamName,
                bot_user_id: botUserId,
                installation
            },
            create: {
                team_id: teamId,
                team_name: teamName,
                bot_user_id: botUserId,
                installation
            }
        });
    } catch (error) {
        const err = new Error(
            `createInstallation failed: ${error && error.message ? error.message : String(error)}`
        );
        err.originalError = error;
        throw err;
    }
}

export default createInstallation;
