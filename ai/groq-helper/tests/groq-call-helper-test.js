import { callGroq } from "../groq-call-helper.js";
import dotenv from "dotenv";

dotenv.config();

/**
 * Tests the Groq helper function by sending a prompt and enforcing a JSON schema response.
 */
async function testCallGroq() {
    console.log("Running Groq helper test...");

    const messages = [
        { 
            role: "system", 
            content: "You are a helpful assistant. You must respond strictly in JSON format." 
        },
        {
            role: "user",
            content: "Which team won the T20 World Cup 2024?"
        }
    ];

    // const responseFormat = {
    //     type: "json_schema",
    //     json_schema: {
    //         name: "player_statistics",
    //         schema: {
    //             type: "object",
    //             properties: {
    //                 player: { type: "string" },
    //                 format: { type: "string" },
    //                 playerOfTheSeriesAwards: { type: "number" }
    //             },
    //             required: ["player", "format", "playerOfTheSeriesAwards"]
    //         }
    //     }
    // };

    const responseFormat = {
        type: "json_schema",
        json_schema: {
            name: "team_info",
            schema: {
                type: "object",
                properties: {
                    teamName: { type: "string" },
                    worldCupWins: { type: "number" }
                },
                required: ["teamName", "worldCupWins"]
            }
        }
    };

    const response = await callGroq(messages, null, false, responseFormat);

    if (!response) {
        console.error("callGroq returned null");
        return;
    }

    if (!response.choices || response.choices.length === 0) {
        console.error("Response has no choices");
        return;
    }

    console.log("Groq responded successfully\n");
    console.log("Response content:");
    console.log(response.choices[0].message.content);
}

testCallGroq();