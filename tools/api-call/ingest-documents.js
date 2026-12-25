
import dotenv from "dotenv";

dotenv.config();

const CONTEXT_RETRIEVAL_SERVICE_URL = process.env.CONTEXT_RETRIEVAL_SERVICE_URL;
const SLACK_TEAM_ID = process.env.SLACK_TEAM_ID;

async function ingestDocuments(filesMetadata) {
  try {
    if (!Array.isArray(filesMetadata)) {
      throw new Error(
        "filesMetadata must be an array."
      );
    }

    const payload = {
      team_id: SLACK_TEAM_ID,
      documents: filesMetadata,
    };

    const response = await fetch(
      `${CONTEXT_RETRIEVAL_SERVICE_URL}/api/ingest`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      }
    );

    if (!response.ok) {
      const errorResponse = await response.text();

      throw new Error(
        `Document ingestion failed: ${errorResponse}`
      );
    }

    return await response.json();
  } catch (error) {
    const err = new Error(
      `ingestDocuments failed: ${error && error.message ? error.message : String(error)}`
    );
    err.originalError = error;
    throw err;
  }
}

export default ingestDocuments;
