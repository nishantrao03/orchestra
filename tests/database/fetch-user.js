// This function is a test for tools/database/user/fetch-user.js.
import fetchUser from "../../tools/database/user/fetch-user.js";

async function testFetchUser() {
  console.log("Running fetchUser test...");
  const testSlackMemberId = "U0AC0M1S90W"; // Replace with an actual Slack member ID for testing  
  try {
    const user = await fetchUser({ slackMemberId: testSlackMemberId });
    console.log("User fetched successfully:", user);
  } catch (error) {
    console.error("Error fetching user:", error);
    console.log(error.message);  
  } 
  finally {
    process.exit();
  }
}

testFetchUser();