import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const KEY_LENGTH = 32;

/**
 * Retrieve and validate the installation encryption key.
 *
 * @returns {Buffer}
 */
function getEncryptionKey() {
    const encryptionKey = process.env.SLACK_TOKEN_ENCRYPTION_KEY;

    if (!encryptionKey || typeof encryptionKey !== "string") {
        throw new Error(
            "SLACK_TOKEN_ENCRYPTION_KEY is missing or invalid."
        );
    }

    if (!/^[0-9a-fA-F]{64}$/.test(encryptionKey)) {
        throw new Error(
            "SLACK_TOKEN_ENCRYPTION_KEY must be a 64-character hexadecimal string."
        );
    }

    const key = Buffer.from(encryptionKey, "hex");

    if (key.length !== KEY_LENGTH) {
        throw new Error(
            "SLACK_TOKEN_ENCRYPTION_KEY must represent exactly 32 bytes."
        );
    }

    return key;
}

/**
 * Encrypt Slack installation data using AES-256-GCM.
 *
 * @param {string} data
 * @returns {string}
 */
export function encryptInstallation(data) {
    try {
        if (!data || typeof data !== "string") {
            throw new Error("Installation data must be a valid string.");
        }

        const key = getEncryptionKey();
        const iv = crypto.randomBytes(IV_LENGTH);

        const cipher = crypto.createCipheriv(
            ALGORITHM,
            key,
            iv
        );

        const encrypted = Buffer.concat([
            cipher.update(data, "utf8"),
            cipher.final()
        ]);

        const authTag = cipher.getAuthTag();

        return [
            "v1",
            iv.toString("hex"),
            authTag.toString("hex"),
            encrypted.toString("hex")
        ].join(":");
    } catch (error) {
        const err = new Error(
            `encryptInstallation failed: ${error && error.message ? error.message : String(error)}`
        );
        err.originalError = error;
        throw err;
    }
}

/**
 * Decrypt Slack installation data using AES-256-GCM.
 *
 * @param {string} encryptedData
 * @returns {string}
 */
export function decryptInstallation(encryptedData) {
    try {
        if (!encryptedData || typeof encryptedData !== "string") {
            throw new Error(
                "Encrypted installation data must be a valid string."
            );
        }

        const parts = encryptedData.split(":");

        if (parts.length !== 4 || parts[0] !== "v1") {
            throw new Error(
                "Invalid or unsupported encrypted installation format."
            );
        }

        const [, ivHex, authTagHex, encryptedHex] = parts;

        if (
            !/^[0-9a-fA-F]{24}$/.test(ivHex) ||
            !/^[0-9a-fA-F]{32}$/.test(authTagHex) ||
            !/^(?:[0-9a-fA-F]{2})+$/.test(encryptedHex)
        ) {
            throw new Error(
                "Encrypted installation data contains invalid components."
            );
        }

        const key = getEncryptionKey();
        const iv = Buffer.from(ivHex, "hex");
        const authTag = Buffer.from(authTagHex, "hex");
        const encrypted = Buffer.from(encryptedHex, "hex");

        const decipher = crypto.createDecipheriv(
            ALGORITHM,
            key,
            iv
        );

        decipher.setAuthTag(authTag);

        const decrypted = Buffer.concat([
            decipher.update(encrypted),
            decipher.final()
        ]);

        return decrypted.toString("utf8");
    } catch (error) {
        const err = new Error(
            `decryptInstallation failed: ${error && error.message ? error.message : String(error)}`
        );
        err.originalError = error;
        throw err;
    }
}