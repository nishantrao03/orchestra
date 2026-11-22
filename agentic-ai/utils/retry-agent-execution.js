import executeLlm from "./llm-execution.js";

/**
 * Executes an LLM call with a built-in retry mechanism to handle transient errors and format enforcement.
 *
 * @param {Object} params The execution parameters.
 * @param {string} params.originalSystemPrompt The primary system prompt for the first attempt.
 * @param {string} params.retrySystemPrompt The fallback system prompt used during retries.
 * @param {string} params.userPrompt The user's input or execution request.
 * @param {Array<Object>|null} [params.tools=null] The array of tools available to the LLM.
 * @param {Object|null} [params.responseFormat=null] The strict JSON schema for the final response.
 * @param {Array<Object>} [params.messages=[]] The conversation history.
 * @returns {Promise<Object>} The standard LLM result object containing finalResponse and messages.
 */
export default async function retryAgentExecution({
    originalSystemPrompt,
    retrySystemPrompt,
    userPrompt,
    tools = null,
    responseFormat = null,
    messages = []
}) {
    let attempts = 0;
    const maxAttempts = 3;
    let result = null;

    while (attempts < maxAttempts) {
        try {
            const isRetry = attempts > 0;
            const currentSystemPrompt = isRetry ? retrySystemPrompt : originalSystemPrompt;
            
            // Tools are omitted on retries to prevent duplicate side effects.
            const currentTools = isRetry ? null : tools;
            
            // Response format is strictly passed only when tools are null in the current iteration.
            const currentResponseFormat = currentTools === null ? responseFormat : null;

            result = await executeLlm(
                currentSystemPrompt,
                userPrompt,
                currentTools,
                currentResponseFormat,
                messages
            );

            if (!result || !result.success) {
                throw new Error(result?.error || "LLM execution failed inside the helper.");
            }

            // Dynamically validates the response format requirements if one was provided.
            if (responseFormat) {
                const parsedContent = JSON.parse(result.finalResponse);
                
                if (!parsedContent || typeof parsedContent !== "object") {
                    throw new Error("Failed to parse LLM response into a valid JSON object.");
                }

                const requiredKeys = responseFormat.json_schema?.schema?.required || [];
                for (const key of requiredKeys) {
                    if (!(key in parsedContent)) {
                        throw new Error(`Failed to extract required key: ${key}`);
                    }
                }
            } else {
                // Validates string output for tool-less agents without a JSON format (e.g., Response Agent).
                if (typeof result.finalResponse !== "string" || result.finalResponse.trim() === "") {
                    throw new Error("Received an empty or invalid response string from the LLM.");
                }
            }

            return result;
        } catch (error) {
            attempts++;
            if (attempts >= maxAttempts) {
                throw error;
            }
        }
    }
}