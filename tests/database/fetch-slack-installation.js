import fetchInstallation from "../../tools/database/slack-installation/fetch-installation.js";

async function testFetchInstallation() {
    console.log("Running fetchInstallation test...");

    const testTeamId = "TTESTORCHESTRA001";

    try {
        const result = await fetchInstallation({
            teamId: testTeamId
        });

        console.log("Installation fetched successfully:", result);
    } catch (error) {
        console.error("Error fetching installation:", error);
    } finally {
        process.exit();
    }
}

testFetchInstallation();

// To run: node tests/database/fetch-slack-installation.js
