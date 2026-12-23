import prisma from "../../../services/db/prisma-client.js";

async function fetchInstallation({ teamId }) {
    try {
        if (!teamId || typeof teamId !== "string") {
            throw new Error("teamId must be a valid string.");
        }

        const installation = await prisma.slackInstallation.findUnique({
            where: { team_id: teamId }
        });

        return installation;
    } catch (error) {
        const err = new Error(
            `fetchInstallation failed: ${error && error.message ? error.message : String(error)}`
        );
        err.originalError = error;
        throw err;
    }
}

export default fetchInstallation;
