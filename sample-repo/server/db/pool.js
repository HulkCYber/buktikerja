const { Pool } = require("pg");

// Connection details come from environment variables, never from code.
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

module.exports = pool;
