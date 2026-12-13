const { Pool } = require('pg');

const pool = new Pool(
    process.env.DATABASE_URL
        ? {
              connectionString: process.env.DATABASE_URL,
              ssl: { rejectUnauthorized: false }
          }
        : {
              user: 'postgres',
              host: 'localhost',
              database: 'db_traditionalist',
              password: 'password_postgres_anda',
              port: 5432
          }
);

module.exports = pool;