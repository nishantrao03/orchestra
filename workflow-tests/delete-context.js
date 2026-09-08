import deleteContextWorkflow from "../workflows/delete-context.js";

function evaluateDeleteContext(
    result
) {
    const failures = [];

    if (!result.success) {
        failures.push(
            "Workflow returned success=false"
        );
    }

    if (!result.summary) {
        failures.push(
            "summary missing"
        );
    }

    if (result.summary) {
        const {
            requestedDocuments,
            validDocuments,
            deletedDocuments,
            ignoredDocuments,
        } = result.summary;

        if (
            validDocuments +
                ignoredDocuments !==
            requestedDocuments
        ) {
            failures.push(
                "Document accounting mismatch"
            );
        }

        if (
            deletedDocuments !==
            validDocuments
        ) {
            failures.push(
                `Expected ${validDocuments} deleted documents but got ${deletedDocuments}`
            );
        }

        if (
            result.deletedDocumentIds
                ?.length !==
            deletedDocuments
        ) {
            failures.push(
                "deletedDocumentIds length mismatch"
            );
        }

        if (
            result.ignoredDocumentIds
                ?.length !==
            ignoredDocuments
        ) {
            failures.push(
                "ignoredDocumentIds length mismatch"
            );
        }
    }

    return {
        passed:
            failures.length === 0,

        failures,
    };
}

async function testDeleteContext({
    projectId =
        "08cafc23-9bab-4b0e-98c4-9c95ca1dd9e3",

    documentIds = [
        "21a15c21-828c-4d72-80ae-26a7f8d9e4a5",
        "e7641e24-9972-4dba-b9e2-abbe9c222a81",
        "cb39a9a6-210b-41a7-9804-96d39ad56f67",
    ],
} = {}) {
    try {
        const result =
            await deleteContextWorkflow({
                projectId,
                documentIds,
            });

        const evaluation =
            evaluateDeleteContext(
                result
            );

        return {
            workflow:
                "deleteContext",

            ...evaluation,

            result,
        };
    } catch (error) {
        return {
            workflow:
                "deleteContext",

            passed: false,

            failures: [
                error.message,
            ],
        };
    }
}

export default testDeleteContext;