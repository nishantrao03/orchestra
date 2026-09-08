import removeMembersFromChannels from "../workflows/remove-members-from-channels.js";

function evaluateRemoveMembersFromChannels(
    result,
    inputChannels,
    projectId
) {
    const failures = [];

    if (!result.success) {
        failures.push(
            "Workflow returned success=false"
        );
    }

    if (
        !Array.isArray(
            result.channelsUpdated
        )
    ) {
        failures.push(
            "channelsUpdated missing or invalid"
        );
    }

    if (
        !Array.isArray(
            result.skippedChannels
        )
    ) {
        failures.push(
            "skippedChannels missing or invalid"
        );
    }

    if (
        Array.isArray(
            result.channelsUpdated
        ) &&
        Array.isArray(
            result.skippedChannels
        )
    ) {
        if (
            result.channelsUpdated.length +
                result.skippedChannels.length !==
            inputChannels.length
        ) {
            failures.push(
                "Channel accounting mismatch"
            );
        }
    }

    if (
        result.projectId !==
        projectId
    ) {
        failures.push(
            "projectId mismatch"
        );
    }

    const channelMap =
        new Map(
            inputChannels.map(
                (channel) => [
                    channel.channelId,
                    channel,
                ]
            )
        );

    for (
        const updatedChannel of
        result.channelsUpdated || []
    ) {
        const originalChannel =
            channelMap.get(
                updatedChannel.channelId
            );

        if (
            !originalChannel
        ) {
            continue;
        }

        if (
            updatedChannel
                .usersRemoved
                .length >
            originalChannel
                .userIds
                .length
        ) {
            failures.push(
                `Invalid removal count for channel ${updatedChannel.channelId}`
            );
        }
    }

    return {
        passed:
            failures.length === 0,

        failures,
    };
}

async function testRemoveMembersFromChannels({
    projectId =
        "d8bc342b-ec88-463a-ba8a-1603a6a855b4",

    channels = [
        {
            channelId:
                "C0B8CFL31V4",
            userIds: [
                "U0AC0M1S90W",
            ],
        },
        {
            channelId:
                "C0B8W2KCU4A",
            userIds: [
                "U0B8CFXRCJ2",
            ],
        },
    ],
} = {}) {
    try {
        const result =
            await removeMembersFromChannels({
                projectId,
                channels,
            });

        const evaluation =
            evaluateRemoveMembersFromChannels(
                result,
                channels,
                projectId
            );

        return {
            workflow:
                "removeMembersFromChannels",

            ...evaluation,

            result,
        };
    } catch (error) {
        return {
            workflow:
                "removeMembersFromChannels",

            passed: false,

            failures: [
                error.message,
            ],
        };
    }
}

// const testResult =
//     await testRemoveMembersFromChannels();

// console.log(
//     JSON.stringify(
//         testResult,
//         null,
//         2
//     )
// );

export default testRemoveMembersFromChannels;