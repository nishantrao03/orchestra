import deleteInstallation from "../../tools/database/slack-installation/delete-installation.js";

async function testDeleteInstallation() {
    console.log("Running deleteInstallation test...");

    const testTeamId = "TTESTORCHESTRA001";

    try {
        const result = await deleteInstallation({
            teamId: testTeamId
        });

        console.log("Installation deleted successfully:", result);
    } catch (error) {
        console.error("Error deleting installation:", error);
    } finally {
        process.exit();
    }
}

testDeleteInstallation();

// To run: node tests/database/delete-slack-installation.js
