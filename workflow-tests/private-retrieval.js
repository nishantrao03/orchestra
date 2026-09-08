import privateRetrievalWorkflow from "../workflows/private-retrieval.js";

function evaluatePrivateRetrieval(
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

async function testPrivateRetrieval({
    query =
        "What is the last date to finish the project?",

    projectId =
        "08cafc23-9bab-4b0e-98c4-9c95ca1dd9e3",
} = {}) {
    try {
        const result =
            await privateRetrievalWorkflow({
                query,
                projectId,
            });

        const evaluation =
            evaluatePrivateRetrieval(
                result
            );

        return {
            workflow:
                "privateRetrieval",

            ...evaluation,

            result,
        };
    } catch (error) {
        return {
            workflow:
                "privateRetrieval",

            passed: false,

            failures: [
                error.message,
            ],
        };
    }
}

// const testResult =
//     await testPrivateRetrieval();

// console.log(
//     JSON.stringify(
//         testResult,
//         null,
//         2
//     )
// );

export default testPrivateRetrieval;