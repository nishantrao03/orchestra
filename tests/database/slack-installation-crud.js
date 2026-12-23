import createInstallation from "../../tools/database/slack-installation/create-installation.js";
import fetchInstallation from "../../tools/database/slack-installation/fetch-installation.js";
import deleteInstallation from "../../tools/database/slack-installation/delete-installation.js";

async function testSlackInstallationCRUD() {
    console.log("Running combined Slack installation CRUD test...");

    const testInstallation = {
        teamId: "TTESTORCHESTRA004",
        teamName: "Orchestra CRUD Test",
        botUserId: "UTESTBOT004",
        installation: "dummy-encrypted-installation-data"
    };

    try {
        // 1. Create
        const created = await createInstallation(testInstallation);
        console.log("CREATE successful:", created);

        // 2. Fetch
        const fetched = await fetchInstallation({
            teamId: testInstallation.teamId
        });
        console.log("FETCH successful:", fetched);

        // 3. Delete
        const deleted = await deleteInstallation({
            teamId: testInstallation.teamId
        });
        console.log("DELETE successful:", deleted);

        console.log("Combined CRUD test completed successfully.");
    } catch (error) {
        console.error("Combined CRUD test failed:", error);
    } finally {
        process.exit();
    }
}

testSlackInstallationCRUD();

// To run: node tests/database/slack-installation-crud.js
