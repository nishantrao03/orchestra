import "dotenv/config";
import assert from "node:assert/strict";

import {
    encryptInstallation,
    decryptInstallation
} from "../../slack/security/encryption.js";

function testInstallationEncryption() {
    console.log("Running Slack installation encryption tests...");

    try {
        const originalData = JSON.stringify({
            team: {
                id: "TTESTORCHESTRA001",
                name: "Orchestra Test Workspace"
            },
            bot: {
                userId: "UTESTBOT001",
                token: "xoxb-test-token"
            }
        });

        // 1. Test encryption
        const encryptedData = encryptInstallation(originalData);

        assert.ok(encryptedData);
        assert.notEqual(encryptedData, originalData);

        console.log("PASS: Installation data encrypted successfully.");

        // 2. Test decryption
        const decryptedData = decryptInstallation(encryptedData);

        assert.equal(decryptedData, originalData);

        console.log("PASS: Decrypted data matches original data.");

        // 3. Test tampering detection
        const lastCharacter = encryptedData.at(-1);

        const tamperedData =
            encryptedData.slice(0, -1) +
            (lastCharacter === "0" ? "1" : "0");

        assert.throws(() => {
            decryptInstallation(tamperedData);
        });

        console.log("PASS: Tampered installation data rejected.");

        console.log("\nAll encryption tests passed.");
    } catch (error) {
        console.error("Installation encryption test failed:", error);
        process.exitCode = 1;
    }
}

testInstallationEncryption();

// To run: node tests/security/test-installation-encryption.js