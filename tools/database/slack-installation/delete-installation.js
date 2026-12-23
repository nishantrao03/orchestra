import prisma from "../../../services/db/prisma-client.js";

async function deleteInstallation({ teamId }) {
    try {
        if (!teamId || typeof teamId !== "string") {
            throw new Error("teamId must be a valid string.");
        }

        return await prisma.slackInstallation.deleteMany({
            where: { team_id: teamId }
        });
    } catch (error) {
        const err = new Error(
            `deleteInstallation failed: ${error && error.message ? error.message : String(error)}`
        );
        err.originalError = error;
        throw err;
    }
}

export default deleteInstallation;
