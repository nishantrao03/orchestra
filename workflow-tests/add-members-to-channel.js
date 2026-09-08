import addMembersToChannels from "../workflows/add-members-to-channel.js";

function evaluateAddMembersToChannels(
    result,
    channels
) {
    const failures = [];

    if (!result.success) {
        failures.push(
            "Workflow returned success=false"
        );
    }

    if (
        result.channelsUpdated
            ?.length !==
        channels.length
    ) {
        failures.push(
            `Expected ${channels.length} updated channels but got ${
                result.channelsUpdated
                    ?.length ?? 0
            }`
        );
    }

    if (
        result.skippedChannels
            ?.length > 0
    ) {
        failures.push(
            `${result.skippedChannels.length} channels were skipped`
        );
    }

    return {
        passed:
            failures.length === 0,

        failures,
    };
}

async function testAddMembersToChannels() {
    try {
        const channels = [
            {
                channelId:
                    "C0B8PLY82LB",

                userIds: [
                    "U0AC0M1S90W",
                ],
            },

            // {
            //     channelId:
            //         "C0B8ZNVC9NY",
            //
            //     userIds: [
            //         "U0AC0M1S90W",
            //         "U0B64BSJ4N5",
            //     ],
            // },
        ];

        const result =
            await addMembersToChannels({
                projectId:
                    "d8bc342b-ec88-463a-ba8a-1603a6a855b4",

                channels,
            });

        const evaluation =
            evaluateAddMembersToChannels(
                result,
                channels
            );

        return {
            workflow:
                "addMembersToChannels",

            ...evaluation,

            result,
        };
    } catch (error) {
        return {
            workflow:
                "addMembersToChannels",

            passed: false,

            failures: [
                error.message,
            ],
        };
    }
}

// const testResult =
//     await testAddMembersToChannels();

// console.log(
//     JSON.stringify(
//         testResult,
//         null,
//         2
//     )
// );

export default testAddMembersToChannels;