import addMembersToProject from "../workflows/add-members-to-project.js";

function evaluateAddMembersToProject(
    result
) {
    const failures = [];

    if (!result.success) {
        failures.push(
            "Workflow returned success=false"
        );
    }

    if (
        !result.projectMemberResult
    ) {
        failures.push(
            "projectMemberResult missing"
        );
    }

    return {
        passed:
            failures.length === 0,

        failures,
    };
}

async function testAddMembersToProject() {
    try {
        const users = [
            {
                userId:
                    "U0AC0M1S90W",

                role:
                    "manager",
            },

            // {
            //     userId:
            //         "U87654321",
            //
            //     role:
            //         "member",
            // },
        ];

        const result =
            await addMembersToProject({
                projectId:
                    "08cafc23-9bab-4b0e-98c4-9c95ca1dd9e3",

                users,
            });

        const evaluation =
            evaluateAddMembersToProject(
                result
            );

        return {
            workflow:
                "addMembersToProject",

            ...evaluation,

            result,
        };
    } catch (error) {
        return {
            workflow:
                "addMembersToProject",

            passed: false,

            failures: [
                error.message,
            ],
        };
    }
}

// const testResult =
//     await testAddMembersToProject();

// console.log(
//     JSON.stringify(
//         testResult,
//         null,
//         2
//     )
// );

export default testAddMembersToProject;