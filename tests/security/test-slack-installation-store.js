import "dotenv/config";
import assert from "node:assert/strict";

import {
    storeInstallation,
    fetchInstallation,
    deleteInstallation
} from "../../slack/oauth/installation-store.js";

async function testSlackInstallationStore() {
    console.log("Running Slack installation store tests...");

    const testInstallation = {
        team: {
            id: "TTESTORCHESTRA005",
            name: "Orchestra Installation Store Test"
        },
        enterprise: null,
        user: {
            id: "UTESTUSER005",
            token: "xoxp-test-token",
            scopes: ["users:read"]
        },
        bot: {
            token: "xoxb-test-token",
            userId: "UTESTBOT005",
            id: "BTESTBOT005",
            scopes: ["chat:write"]
        },
        tokenType: "bot",
        isEnterpriseInstall: false,
        appId: "ATESTORCHESTRA001",
        authVersion: "v2"
    };

    try {
        // 1. Store installation
        await storeInstallation(testInstallation);

        console.log("PASS: Installation stored successfully.");

        // 2. Fetch installation
        const fetchedInstallation = await fetchInstallation({
            teamId: testInstallation.team.id
        });

        assert.deepStrictEqual(
            fetchedInstallation,
            testInstallation
        );

        console.log("PASS: Installation fetched and decrypted successfully.");

        // 3. Delete installation
        await deleteInstallation({
            teamId: testInstallation.team.id
        });

        console.log("PASS: Installation deleted successfully.");

        // 4. Verify deletion
        await assert.rejects(
            fetchInstallation({
                teamId: testInstallation.team.id
            }),
            /No Slack installation found/
        );

        console.log("PASS: Deleted installation cannot be fetched.");

        console.log("\nAll installation store tests passed.");
    } catch (error) {
        console.error("\nInstallation store test failed:", error);
        process.exitCode = 1;
    } finally {
        try {
            await deleteInstallation({
                teamId: testInstallation.team.id
            });
        } catch (cleanupError) {
            console.error("Test cleanup failed:", cleanupError);
            process.exitCode = 1;
        }
    }
}

testSlackInstallationStore();

// To run: node tests/database/test-slack-installation-store.js