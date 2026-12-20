import { pathToFileURL } from "node:url";
import { callGemini } from "./gemini-helpers/gemini-call-helper.js";
import { callGroq } from "./groq-helper/groq-call-helper.js";

const LLM_PROVIDERS = {
    gemini: callGemini,
    groq: callGroq,
};

/**
 * Routes an LLM completion request to the specified provider helper
 * with input validation and centralized error handling.
 *
 * @param {string} provider - Target LLM provider ("gemini" or "groq").
 * @param {Array<{ role: string, content: string }>} messages - Conversational messages to send to the model.
 * @param {Array<Object> | null} [tools=null] - Optional tools available for the model to invoke.
 * @param {boolean} [stream=false] - Determines whether the response is streamed back.
 * @param {Object | null} [responseFormat=null] - Enforces a specific output format from the model.
 * @returns {Promise<Object | null>} The provider response, or null if the provider call fails.
 * @throws {Error} If any input argument or provider name is invalid.
 */
export async function callLLM(
    provider,
    messages,
    tools = null,
    stream = false,
    responseFormat = null
) {
    const selectedProvider = provider || process.env.LLM_PROVIDER || "groq";

    if (typeof selectedProvider !== "string" || !selectedProvider.trim()) {
        throw new Error(
            "Invalid LLM provider: expected a non-empty string."
        );
    }

    const normalizedProvider = selectedProvider.trim().toLowerCase();
    const handler = LLM_PROVIDERS[normalizedProvider];

    if (!handler) {
        const supported = Object.keys(LLM_PROVIDERS).join(", ");
        throw new Error(
            `Unsupported LLM provider "${selectedProvider}". Supported providers: ${supported}.`
        );
    }

    if (!Array.isArray(messages) || messages.length === 0) {
        throw new Error(
            "Invalid messages: expected a non-empty array of message objects."
        );
    }

    if (tools !== null && !Array.isArray(tools)) {
        throw new Error(
            "Invalid tools: expected an array of tool definitions or null."
        );
    }

    if (typeof stream !== "boolean") {
        throw new Error(
            "Invalid stream flag: expected a boolean."
        );
    }

    if (
        responseFormat !== null &&
        (typeof responseFormat !== "object" || Array.isArray(responseFormat))
    ) {
        throw new Error(
            "Invalid responseFormat: expected a plain object or null."
        );
    }

    try {
        const response = await handler(
            messages,
            tools,
            stream,
            responseFormat
        );

        if (!response) {
            console.error(
                `[callLLM] Provider "${normalizedProvider}" returned an empty or null response.`
            );
            return null;
        }

        return response;
    } catch (error) {
        console.error(
            `[callLLM] Unexpected error executing provider "${normalizedProvider}":`,
            error?.message || String(error)
        );
        return null;
    }
}

export default callLLM;

/**
 * Executes a basic verification test against configured LLM providers
 * and checks invalid provider error handling.
 *
 * @returns {Promise<void>}
 */
// async function testCallLLM() {
//     const testMessages = [
//         { role: "user", content: "Reply with a single word: OK" },
//     ];

//     for (const provider of ["groq", "gemini"]) {
//         console.log(`\nTesting provider: ${provider}`);
//         const response = await callLLM(provider, testMessages);
//         const content = response?.choices?.[0]?.message?.content ?? null;
//         console.log(`[${provider}] Response:`, content);
//     }

//     try {
//         await callLLM("invalid-provider", testMessages);
//     } catch (error) {
//         console.log("\nInvalid provider validation passed:", error.message);
//     }
// }

// if (
//     process.argv[1] &&
//     import.meta.url === pathToFileURL(process.argv[1]).href
// ) {
//     testCallLLM().catch((error) => {
//         console.error("Test execution failed:", error.message);
//         process.exit(1);
//     });
// }

// testCallLLM().catch((error) => {
//     console.error("Test execution failed:", error.message);
//     process.exit(1);
// });