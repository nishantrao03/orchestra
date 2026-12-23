import {
    encryptInstallation,
    decryptInstallation
} from "../security/encryption.js";

import {
    createInstallation as createInstallationRecord,
    fetchInstallation as fetchInstallationRecord,
    deleteInstallation as deleteInstallationRecord
} from "../../tools/database/slack-installation/index.js";

/**
 * Store a Slack workspace installation.
 *
 * @param {Object} installation
 * @returns {Promise<void>}
 */
async function storeInstallation(installation) {
    try {
        if (!installation || typeof installation !== "object") {
            throw new Error("A valid Slack installation object is required.");
        }

        const teamId = installation.team?.id;

        if (!teamId) {
            throw new Error(
                "Workspace team ID is missing from the installation."
            );
        }

        const serializedInstallation = JSON.stringify(installation);

        const encryptedInstallation = encryptInstallation(
            serializedInstallation
        );

        await createInstallationRecord({
            teamId,
            teamName: installation.team?.name ?? null,
            botUserId: installation.bot?.userId ?? null,
            installation: encryptedInstallation
        });
    } catch (error) {
        const err = new Error(
            `storeInstallation failed: ${error && error.message ? error.message : String(error)}`
        );
        err.originalError = error;
        throw err;
    }
}

/**
 * Fetch and decrypt a Slack workspace installation.
 *
 * @param {Object} installQuery
 * @param {string} installQuery.teamId
 * @returns {Promise<Object>}
 */
async function fetchInstallation(installQuery) {
    try {
        const teamId = installQuery?.teamId;

        if (!teamId || typeof teamId !== "string") {
            throw new Error("A valid workspace team ID is required.");
        }

        const installationRecord = await fetchInstallationRecord({
            teamId
        });

        if (!installationRecord) {
            throw new Error(
                `No Slack installation found for workspace ${teamId}.`
            );
        }

        const serializedInstallation = decryptInstallation(
            installationRecord.installation
        );

        return JSON.parse(serializedInstallation);
    } catch (error) {
        const err = new Error(
            `fetchInstallation failed: ${error && error.message ? error.message : String(error)}`
        );
        err.originalError = error;
        throw err;
    }
}

/**
 * Delete a Slack workspace installation.
 *
 * @param {Object} installQuery
 * @param {string} installQuery.teamId
 * @returns {Promise<void>}
 */
async function deleteInstallation(installQuery) {
    try {
        const teamId = installQuery?.teamId;

        if (!teamId || typeof teamId !== "string") {
            throw new Error("A valid workspace team ID is required.");
        }

        await deleteInstallationRecord({
            teamId
        });
    } catch (error) {
        const err = new Error(
            `deleteInstallation failed: ${error && error.message ? error.message : String(error)}`
        );
        err.originalError = error;
        throw err;
    }
}

export {
    storeInstallation,
    fetchInstallation,
    deleteInstallation
};