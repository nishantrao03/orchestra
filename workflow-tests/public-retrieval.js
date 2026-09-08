import publicRetrievalWorkflow from "../workflows/public-retrieval.js";

function evaluatePublicRetrieval(
    result
) {
    const failures = [];

    if (!result) {
        failures.push(
            "No response returned"
        );
    }

    if (
        typeof result !== "object"
        || result === null
    ) {
        failures.push(
            "Response is not a valid object"
        );
    }

    if (
        result?.success === false
    ) {
        failures.push(
            "Workflow returned success=false"
        );
    }

    if (
        result &&
        typeof result === "object" &&
        Object.keys(result).length === 0
    ) {
        failures.push(
            "Empty retrieval response"
        );
    }

    return {
        passed:
            failures.length === 0,

        failures,
    };
}

async function testPublicRetrieval({
    query =
        "What is the last date to finish the project?",

    projectId =
        "08cafc23-9bab-4b0e-98c4-9c95ca1dd9e3",
} = {}) {
    try {
        const result =
            await publicRetrievalWorkflow({
                query,
                projectId,
            });

        const evaluation =
            evaluatePublicRetrieval(
                result
            );

        return {
            workflow:
                "publicRetrieval",

            ...evaluation,

            result,
        };
    } catch (error) {
        return {
            workflow:
                "publicRetrieval",

            passed: false,

            failures: [
                error.message,
            ],
        };
    }
}

// const testResult =
//     await testPublicRetrieval();

// console.log(
//     JSON.stringify(
//         testResult,
//         null,
//         2
//     )
// );

export default testPublicRetrieval;