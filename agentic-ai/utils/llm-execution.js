import callGemini from '../../ai/gemini-helpers/gemini-call-helper.js';
import callGroq from '../../ai/groq-helper/groq-call-helper.js';
import callLLM from '../../ai/call-llm.js';
import addAssistantResponseToMessages from './add-assistant-response-to-messages.js';
import addToolResultsToMessages from './add-tool-results-to-messages.js';
import addUserPromptToMessages from './add-user-prompt-to-messages.js';
import buildMessagePayload from './prompt-builder.js';
import executeTools from '../../tools-implementation/execution/execute-tools.js';
import workflowTools from '../../tools-implementation/documentation/workflow-tools-documentation.js';

const LLM_PROVIDER = process.env.LLM_PROVIDER || 'groq';

/**
 * Orchestrates LLM execution, managing state updates and iterative tool execution up to a maximum limit.
 * 
 * @param {string} systemPrompt 
 * @param {string} userPrompt 
 * @param {Array<Object>|null} tools 
 * @param {Object|null} responseFormat 
 * @param {Array<Object>} messages 
 * @returns {Promise<Object>} 
 */
export default async function executeLlm(systemPrompt, userPrompt, tools = null, responseFormat = null, messages = []) {
    try {
        console.log("[LLM EXECUTION] Initializing execution step.");

        let stateMessages = addUserPromptToMessages(messages, userPrompt);
        let finalResponse = null;

        const MAX_ITERATIONS = 3;
        let iteration = 0;

        while (iteration < MAX_ITERATIONS) {
            console.log(`[LLM EXECUTION] Requesting completion from Groq API. Iteration: ${iteration + 1}`);
            
            const llmPayload = [
                { role: "system", content: systemPrompt },
                ...stateMessages
            ];

            let llmResponse = null;
            let apiAttempts = 0;
            const maxApiAttempts = 3;
            let stepSuccessful = false;

            let assistantMessage = null;
            let toolResults = null;
            let isStop = false;

            // Manages localized API retries strictly for rate limit recovery before any state is mutated.
            while (apiAttempts < maxApiAttempts && !stepSuccessful) {
                try {
                    llmResponse = await callLLM(LLM_PROVIDER, llmPayload, tools, false, responseFormat);
                    
                    // Throws manually if the API wrapper returns an error payload instead of throwing an exception natively.
                    if (llmResponse && llmResponse.error) {
                        throw llmResponse.error;
                    }

                    if (!llmResponse || !llmResponse.choices || llmResponse.choices.length === 0) {
                        throw new Error("Invalid or empty response received from Groq API.");
                    }

                    const choice = llmResponse.choices[0];
                    assistantMessage = choice.message;
                    const finishReason = choice.finish_reason;

                    if (finishReason === "tool_calls") {
                        console.log("[LLM EXECUTION] Finish reason 'tool_calls' detected. Executing requested tools.");
                        
                        const toolCalls = assistantMessage.tool_calls;

                        if (!Array.isArray(toolCalls) || toolCalls.length === 0) {
                            throw new Error("Groq requested tool execution but no tool calls were returned.");
                        }

                        toolResults = await executeTools(toolCalls);
                    } else if (finishReason === "stop") {
                        console.log("[LLM EXECUTION] Finish reason 'stop' detected. Formatting final response.");
                        
                        finalResponse = assistantMessage.content;
                        isStop = true;
                    } else {
                        throw new Error(`Unsupported finish reason: ${finishReason}`);
                    }

                    stepSuccessful = true;
                } catch (apiError) {
                    const status = apiError.status || apiError.code;
                    const message = apiError.message || JSON.stringify(apiError);
                    
                    const isRateLimit = status === 429 || status === 413 || 
                                        (message && (message.includes("429") || message.includes("413")));
                    
                    apiAttempts++;
                    
                    // Executes a retry for any API failure, applying a 60-second delay exclusively for rate limits.
                    if (apiAttempts < maxApiAttempts) {
                        if (isRateLimit) {
                            console.warn(`[LLM EXECUTION] Rate limit (429/413) encountered. Waiting 60 seconds before attempt ${apiAttempts + 1} of ${maxApiAttempts}.`);
                            await new Promise(resolve => setTimeout(resolve, 60000));
                        } else {
                            console.warn(`[LLM EXECUTION] API Error encountered. Retrying attempt ${apiAttempts + 1} of ${maxApiAttempts}.`);
                        }
                    } else {
                        throw apiError;
                    }
                }
            }

            // Appends tool results or final text responses to the conversation state after successful execution.
            if (assistantMessage && toolResults) {
                stateMessages = addToolResultsToMessages(stateMessages, assistantMessage, toolResults);
                console.log("[LLM EXECUTION] Tool execution complete. Results appended to state.");
            } else if (assistantMessage && isStop) {
                stateMessages = addAssistantResponseToMessages(stateMessages, finalResponse);
            }

            if (finalResponse) {
                break;
            }

            iteration++;
        }

        if (iteration === MAX_ITERATIONS && !finalResponse) {
            throw new Error(`Maximum tool iterations exceeded (${MAX_ITERATIONS}).`);
        }

        console.log("[LLM EXECUTION] Execution step completed successfully.");
        
        return {
            success: true,
            messages: stateMessages,
            finalResponse: finalResponse
        };

    } catch (error) {
        console.error("[LLM EXECUTION] Execution encountered a critical failure:");
        console.error("[LLM EXECUTION] Type:", error.constructor.name);
        console.error("[LLM EXECUTION] Message:", error.message);

        return {
            success: false,
            messages: messages,
            finalResponse: null,
            error: error.message
        };
    }
}

/**
 * Executes an independent test for the executeLlm function to validate tool execution flow.
 */
async function testExecuteLlm() {
    console.log("Running executeLlm independent test...");

    const mockSystemPrompt = "You are an intelligent file management and workflow assistant responsible for executing user requests accurately. Your primary objective is to evaluate the user's intent, identify the necessary project and user identifiers, and invoke the appropriate tools to complete the task. You must handle all provided URLs and metadata with strict precision, ensuring that access levels are properly configured according to the user's instructions. Do not make assumptions about missing data; rely solely on the provided tool schemas. Upon successful execution, summarize the actions taken clearly for the user.";
    
    // const mockUserPrompt = "For the project with id '5e11abfa-ba68-4ea7-8add-242011c9497b', the user with id 'U0AC0M1S90W' wants to store the following file 'https://docs.google.com/document/d/1L-PqLk4sNhPYzs7qXXWcxEiq7IMK8QXm/edit?usp=sharing&ouid=116006106231977998356&rtpof=true&sd=true'. This is a private file, it must have restricted access. Please execute this for the user.";

    // const mockMessages = [
    //     {
    //         role: "user",
    //         content: "Hi, can you help me manage some project files today?"
    //     },
    //     {
    //         role: "assistant",
    //         content: "Hello! I certainly can. Please provide the details of the project and the specific files you need to manage or store."
    //     }
    // ];

    const mockUserPrompt = "Where are my files?";
    const mockMessages = [
        {
            role: "user",
            content: "Hi, can you help me manage some project files today?"
        },
        {
            role: "assistant",
            content: "Hello! I certainly can. Please provide the details of the project and the specific files you need to manage or store."
        }
    ];

    try {
        const result = await executeLlm(
            mockSystemPrompt, 
            mockUserPrompt, 
            workflowTools, 
            null, 
            mockMessages
        );
        
        console.log("\nTest execution finished. Resulting Payload:");
        console.dir(result, { depth: null });
    } catch (error) {
        console.error("\nTest encountered an error:", error);
    }
}

// testExecuteLlm();