import runChannelMembershipSuite
    from "./test-suites/channel-membership-suite.js";

import runDocumentLifecycleSuite
    from "./test-suites/document-lifecycle-suite.js";

import runRetrievalSuite
    from "./test-suites/retrieval-suite.js";

async function runAllTests() {
    console.log(
        "\n========================================"
    );

    console.log(
        "RUNNING ORCHESTRA INTEGRATION TESTS"
    );

    console.log(
        "========================================\n"
    );

    const results = [];

    /* -------------------------------------------------- */
    /* Channel Membership Suite                          */
    /* -------------------------------------------------- */

    try {
        const result =
            await runChannelMembershipSuite();

        results.push(
            result
        );
    } catch (error) {
        results.push({
            suite:
                "channelMembership",

            passed: false,

            failures: [
                error.message,
            ],
        });
    }

    /* -------------------------------------------------- */
    /* Document Lifecycle Suite                          */
    /* -------------------------------------------------- */

    try {
        const result =
            await runDocumentLifecycleSuite();

        results.push(
            result
        );
    } catch (error) {
        results.push({
            suite:
                "documentLifecycle",

            passed: false,

            failures: [
                error.message,
            ],
        });
    }

    /* -------------------------------------------------- */
    /* Retrieval Suite                                   */
    /* -------------------------------------------------- */

    try {
        const result =
            await runRetrievalSuite();

        results.push(
            result
        );
    } catch (error) {
        results.push({
            suite:
                "retrieval",

            passed: false,

            failures: [
                error.message,
            ],
        });
    }

    /* -------------------------------------------------- */
    /* Summary                                            */
    /* -------------------------------------------------- */

    const passedSuites =
        results.filter(
            (result) =>
                result.passed
        ).length;

    const failedSuites =
        results.length -
        passedSuites;

    console.log(
        "\n========================================"
    );

    console.log(
        "TEST SUMMARY"
    );

    console.log(
        "========================================\n"
    );

    console.log(
        `Suites Passed: ${passedSuites}/${results.length}`
    );

    console.log(
        `Suites Failed: ${failedSuites}/${results.length}\n`
    );

    for (const result of results) {
        const status =
            result.passed
                ? "PASS"
                : "FAIL";

        console.log(
            `[${status}] ${result.suite}`
        );

        if (
            !result.passed &&
            result.failures
                ?.length
        ) {
            for (const failure of result.failures) {
                console.log(
                    `   - ${failure}`
                );
            }
        }
    }

    console.log(
        "\n========================================\n"
    );

    return {
        passedSuites,
        failedSuites,
        totalSuites:
            results.length,

        results,
    };
}

const summary =
    await runAllTests();

console.log(
    JSON.stringify(
        summary,
        null,
        2
    )
);