import retryAgentExecution from "../utils/retry-agent-execution.js";
import executionAgentPrompt from "../../prompts/agents/execution-agent-prompt.js";
import memberAgentTools from "../../tools-implementation/documentation/member-agent-documentation.js";

/**
 * Executes a specific subtask by invoking the LLM with appropriate tools and enforcing a strict JSON response format.
 * Incorporates the project ID context into the execution prompt.
 *
 * @param {Object} params - The execution parameters.
 * @param {string} params.currentSubtaskText - The description of the subtask to be executed.
 * @param {Array<Object>} params.messages - The conversation history.
 * @param {string} params.projectId - The unique identifier of the active project.
 * @returns {Promise<{success: boolean, continueExecution: boolean, message: string, messages: Array<Object>}>} The execution results and updated conversation history.
 */
export default async function executionAgentExecution({ currentSubtaskText, messages = [], projectId }) {
    try {
        const userPrompt = `Please execute the following subtask: "${currentSubtaskText}"`;

        const responseFormat = {
            type: "json_schema",
            json_schema: {
                name: "execution_result",
                schema: {
                    type: "object",
                    properties: {
                        success: {
                            type: "boolean",
                            description: "True if the subtask was successfully completed, false if it failed or cannot be done."
                        },
                        continueExecution: {
                            type: "boolean",
                            description: "True if the orchestrator should move on to the next subtask, false if the workflow should halt."
                        },
                        message: {
                            type: "string",
                            description: "A detailed summary of the actions taken using tools, or a clear explanation of why the task failed or no tools were used."
                        }
                    },
                    required: ["success", "continueExecution", "message"]
                }
            }
        };

        const originalSystemPrompt = executionAgentPrompt(projectId, JSON.stringify(responseFormat), false);
        const retrySystemPrompt = executionAgentPrompt(projectId, JSON.stringify(responseFormat), true);

        // Executes the LLM call through the centralized retry utility to handle formatting and transient errors.
        const result = await retryAgentExecution({
            originalSystemPrompt,
            retrySystemPrompt,
            userPrompt,
            tools: memberAgentTools,
            responseFormat,
            messages
        });

        const parsedContent = JSON.parse(result.finalResponse);

        console.log("[EXECUTION AGENT] Extracted Result:", parsedContent);

        return {
            success: parsedContent.success,
            continueExecution: parsedContent.continueExecution,
            message: parsedContent.message,
            messages: result.messages
        };
    } catch (error) {
        console.error(
            "[EXECUTION AGENT] Execution failed.",
            error
        );

        throw error;
    }
}

/**
 * Executes an independent test for the executionAgent function to validate the tool calling and response formatting logic.
 */
async function testExecutionAgent() {
    console.log("Running executionAgent independent test...");
    
    const mockSubtaskText = "For the active project, please find when is the last date of submission.";
    const mockMessages = [];
    const mockProjectId = "5e11abfa-ba68-4ea7-8add-242011c9497b";

    try {
        const result = await executionAgentExecution({
            currentSubtaskText: mockSubtaskText,
            messages: mockMessages,
            projectId: mockProjectId
        });
        
        console.log("\nTest execution finished. Resulting Payload:");
        console.dir(result, { depth: null });
    } catch (error) {
        console.error("\nTest encountered an error:", error);
    }
}

// testExecutionAgent();