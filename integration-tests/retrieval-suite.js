import testPublicRetrieval
    from "../workflow-tests/public-retrieval.js";

import testPrivateRetrieval
    from "../workflow-tests/private-retrieval.js";

function getAllChunks(
    retrievalResult
) {
    const baseChunks =
        retrievalResult?.chunks
            ?.base_chunks || [];

    const updateChunks =
        retrievalResult?.chunks
            ?.update_chunks || [];

    return [
        ...baseChunks,
        ...updateChunks,
    ];
}

function getAverageScore(
    chunks
) {
    if (
        !chunks ||
        chunks.length === 0
    ) {
        return 0;
    }

    const totalScore =
        chunks.reduce(
            (
                sum,
                chunk
            ) =>
                sum +
                (
                    chunk.score || 0
                ),
            0
        );

    return (
        totalScore /
        chunks.length
    );
}

async function runRetrievalSuite() {
    console.log(
        "\n========== RETRIEVAL SUITE ==========\n"
    );

    const publicResult =
        await testPublicRetrieval();

    const privateResult =
        await testPrivateRetrieval();

    const failures = [];

    /* -------------------------------------------------- */
    /* Workflow Validation                               */
    /* -------------------------------------------------- */

    if (
        !publicResult.passed
    ) {
        failures.push(
            "Public retrieval test failed"
        );
    }

    if (
        !privateResult.passed
    ) {
        failures.push(
            "Private retrieval test failed"
        );
    }

    /* -------------------------------------------------- */
    /* Chunk Extraction                                  */
    /* -------------------------------------------------- */

    const publicChunks =
        getAllChunks(
            publicResult.result
        );

    const privateChunks =
        getAllChunks(
            privateResult.result
        );

    if (
        publicChunks.length ===
        0
    ) {
        failures.push(
            "Public retrieval returned no chunks"
        );
    }

    if (
        privateChunks.length ===
        0
    ) {
        failures.push(
            "Private retrieval returned no chunks"
        );
    }

    /* -------------------------------------------------- */
    /* Similarity Checks                                 */
    /* -------------------------------------------------- */

    const averagePublicScore =
        getAverageScore(
            publicChunks
        );

    const averagePrivateScore =
        getAverageScore(
            privateChunks
        );

    if (
        privateChunks.length <
        publicChunks.length
    ) {
        failures.push(
            `Private retrieval returned fewer chunks (${privateChunks.length}) than public retrieval (${publicChunks.length})`
        );
    }

    if (
        averagePrivateScore <=
        averagePublicScore
    ) {
        failures.push(
            `Average private score (${averagePrivateScore.toFixed(
                4
            )}) is not greater than average public score (${averagePublicScore.toFixed(
                4
            )})`
        );
    }

    return {
        suite:
            "retrieval",

        passed:
            failures.length === 0,

        failures,

        metrics: {
            publicChunkCount:
                publicChunks.length,

            privateChunkCount:
                privateChunks.length,

            averagePublicScore,

            averagePrivateScore,
        },

        publicResult,

        privateResult,
    };
}

export default runRetrievalSuite;