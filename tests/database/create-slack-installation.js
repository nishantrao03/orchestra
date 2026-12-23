import createInstallation from "../../tools/database/slack-installation/create-installation.js";

async function testCreateInstallation() {
    console.log("Running createInstallation test...");

    const testInstallation = {
        teamId: "TTESTORCHESTRA001",
        teamName: "Orchestra Create Test",
        botUserId: "UTESTBOT001",
        installation: "dummy-encrypted-installation-data"
    };

    try {
        const result = await createInstallation(testInstallation);

        console.log("Installation created successfully:", result);
    } catch (error) {
        console.error("Error creating installation:", error);
    } finally {
        process.exit();
    }
}

testCreateInstallation();

// To run: node tests/database/create-slack-installation.js
