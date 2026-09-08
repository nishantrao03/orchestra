import testAddMembersToChannels from "../workflow-tests/add-members-to-channels.js";
import testRemoveMembersFromChannels from "../workflow-tests/remove-members-from-channels.js";

async function runChannelMembershipSuite() {
    console.log(
        "\n========== CHANNEL MEMBERSHIP SUITE ==========\n"
    );

    /* -------------------------------------------------- */
    /* Step 1: Add members                               */
    /* -------------------------------------------------- */

    const addResult =
        await testAddMembersToChannels();

    if (!addResult.passed) {
        return {
            suite:
                "channelMembership",

            passed: false,

            failures: [
                "Add members test failed",
            ],

            addResult,
        };
    }

    /* -------------------------------------------------- */
    /* Step 2: Build removal payload from actual results  */
    /* -------------------------------------------------- */

    const channelsToRemove =
        (
            addResult.result
                ?.channelsUpdated || []
        ).map(
            (channel) => ({
                channelId:
                    channel.channelId,

                userIds:
                    channel.usersAdded,
            })
        );

    if (
        channelsToRemove.length ===
        0
    ) {
        return {
            suite:
                "channelMembership",

            passed: false,

            failures: [
                "No channels were successfully updated during add-members workflow",
            ],

            addResult,
        };
    }

    /* -------------------------------------------------- */
    /* Step 3: Remove members                            */
    /* -------------------------------------------------- */

    const removeResult =
        await testRemoveMembersFromChannels({
            projectId:
                addResult.result
                    .projectId,

            channels:
                channelsToRemove,
        });

    /* -------------------------------------------------- */
    /* Final Result                                      */
    /* -------------------------------------------------- */

    return {
        suite:
            "channelMembership",

        passed:
            addResult.passed &&
            removeResult.passed,

        addResult,

        removeResult,
    };
}

export default runChannelMembershipSuite;