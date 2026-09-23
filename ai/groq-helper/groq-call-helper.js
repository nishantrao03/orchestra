import dotenv from "dotenv";
import OpenAI from "openai";

import path from "path";
import { fileURLToPath } from "url";

// Resolves the path to the .env file in the project root
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

/**
 * Calls the Groq API utilizing the provided messages, tools, and response format.
 * 
 * @param {Array<{ role: string, content: string }>} messages - The conversational messages to send to the model.
 * @param {Array<Object> | null} tools - Optional tools available for the model to invoke.
 * @param {boolean} stream - Determines whether the response is streamed back.
 * @param {Object | null} responseFormat - Enforces a specific output format from the model.
 * @returns {Promise<Object|null>} The response from the Groq API or null if an error occurs.
 */
export async function callGroq(messages, tools = null, stream = false, responseFormat = null) {
  try {
    const client = new OpenAI({
      apiKey: process.env.GROQ_API_KEY,
      baseURL: "https://api.groq.com/openai/v1"
    });

    // ---------- STREAMING ----------
    if (stream) {
      return await client.chat.completions.create({
        model: "openai/gpt-oss-120b",
        messages,
        tools: tools ?? undefined,
        response_format: responseFormat ?? undefined,
        stream: true
      });
    }

    // ---------- NORMAL ----------
    const response = await client.chat.completions.create({
      model: "openai/gpt-oss-120b",
      messages,
      tools: tools ?? undefined,
      response_format: responseFormat ?? undefined
    });

    return response;

  } catch (error) {
    console.error("Error while calling Groq API");
    console.error("Type:", error.constructor.name);
    console.error("Message:", error.message);
    return null;
  }
}

export default callGroq;