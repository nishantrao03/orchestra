import {
    storeInstallation,
    fetchInstallation,
    deleteInstallation
} from "./oauth/installation-store.js";

const installationStore = {
    storeInstallation,
    fetchInstallation,
    deleteInstallation
};

const BOT_SCOPES = [
    "app_mentions:read",
    "canvases:read",
    "canvases:write",
    "channels:history",
    "channels:manage",
    "channels:read",
    "channels:write.invites",
    "channels:write.topic",
    "chat:write",
    "files:read",
    "groups:history",
    "groups:write",
    "groups:write.invites",
    "groups:write.topic",
    "im:history",
    "im:read",
    "im:write",
    "incoming-webhook",
    "usergroups:write",
    "users:read",
    "users:read.email"
];

/**
 * Generate Slack OAuth configuration.
 *
 * @returns {Object}
 */
function getOAuthConfig() {
    try {
        const requiredVariables = [
            "SLACK_CLIENT_ID",
            "SLACK_CLIENT_SECRET",
            "SLACK_STATE_SECRET"
        ];

        for (const variable of requiredVariables) {
            if (!process.env[variable]) {
                throw new Error(`${variable} is missing.`);
            }
        }

        return {
            clientId: process.env.SLACK_CLIENT_ID,
            clientSecret: process.env.SLACK_CLIENT_SECRET,
            stateSecret: process.env.SLACK_STATE_SECRET,
            scopes: BOT_SCOPES,
            installationStore,
            installerOptions: {
                authVersion: "v2",
                directInstall: false,
                installPath: "/slack/install",
                redirectUriPath: "/slack/oauth_redirect"
            }
        };
    } catch (error) {
        const err = new Error(
            `getOAuthConfig failed: ${error && error.message ? error.message : String(error)}`
        );
        err.originalError = error;
        throw err;
    }
}

export default getOAuthConfig;