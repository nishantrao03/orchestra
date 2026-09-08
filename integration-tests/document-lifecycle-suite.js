import testIngestDocuments
    from "../workflow-tests/ingest-documents.js";

import testDeleteContext
    from "../workflow-tests/delete-context.js";

async function runDocumentLifecycleSuite() {
    console.log(
        "\n========== DOCUMENT LIFECYCLE SUITE ==========\n"
    );

    /* -------------------------------------------------- */
    /* Step 1: Ingest Documents                          */
    /* -------------------------------------------------- */

    const ingestResult =
        await testIngestDocuments();

    if (!ingestResult.passed) {
        return {
            suite:
                "documentLifecycle",

            passed: false,

            failures: [
                "Ingest documents test failed",
            ],

            ingestResult,
        };
    }

    /* -------------------------------------------------- */
    /* Step 2: Extract Successfully Created Documents    */
    /* -------------------------------------------------- */

    const documentIds =
        ingestResult.result
            ?.databaseDocumentIds || [];

    if (
        documentIds.length === 0
    ) {
        return {
            suite:
                "documentLifecycle",

            passed: false,

            failures: [
                "No document IDs returned from ingest workflow",
            ],

            ingestResult,
        };
    }

    /* -------------------------------------------------- */
    /* Step 3: Delete Those Documents                    */
    /* -------------------------------------------------- */

    const deleteResult =
        await testDeleteContext({
            projectId:
                "08cafc23-9bab-4b0e-98c4-9c95ca1dd9e3",

            documentIds,
        });

    /* -------------------------------------------------- */
    /* Final Result                                      */
    /* -------------------------------------------------- */

    return {
        suite:
            "documentLifecycle",

        passed:
            ingestResult.passed &&
            deleteResult.passed,

        ingestResult,

        deleteResult,
    };
}

export default runDocumentLifecycleSuite;