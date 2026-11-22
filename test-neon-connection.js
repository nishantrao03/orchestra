
import "dotenv/config";

import { Pool } from "pg";
import { createPgStream } from "./services/db/pg-stream.js";

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    stream: createPgStream,
    max: 1,
    connectionTimeoutMillis: 15000
});

try {
    console.log("Attempting Neon connection...");

    const result = await pool.query("SELECT 1 AS result");

    console.log("Database connection successful!");
    console.log("Query result:", result.rows);
} catch (error) {
    console.error("Database connection failed:");
    console.error(error);
} finally {
    await pool.end();
}
