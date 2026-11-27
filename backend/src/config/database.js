const { Pool } = require('pg');

const pool = new Pool({
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME,
});

// Test database connection
pool.on('connect', (client) => {
    console.log('✅ Connected to PostgreSQL database');
    // A connection that drops while checked out must not crash the server;
    // the query using it fails on its own.
    client.on('error', (err) => {
        console.error('❌ Database connection error:', err.message);
    });
});

// An idle connection can be closed by the database (a restore terminates all
// connections, or Postgres restarts). The pool discards it and opens a new one
// on the next query, so the server keeps running. Exiting here used to kill the
// server in the middle of a restore, before any data was restored.
pool.on('error', (err) => {
    console.error('❌ Unexpected error on idle client:', err.message);
});

// Helper function to execute queries
const query = async (text, params) => {
    const start = Date.now();
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    console.log('Executed query', { text, duration, rows: res.rowCount });
    return res;
};

// Helper function to get a client from the pool
const getClient = async () => {
    const client = await pool.connect();
    return client;
};

module.exports = {
    pool,
    query,
    getClient,
};
