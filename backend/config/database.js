const mysql = require('mysql2');
require('dotenv').config();

// Creates a MySQL connection pool using credentials from environment variables.
// Using a pool instead of a single connection allows multiple concurrent queries
// without blocking, which is essential for a multi-user API.
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

const promisePool = pool.promise();

// Attempts to establish a connection to the database on startup.
// If the connection fails (e.g. DB container not ready yet), it retries every
// 5 seconds until it succeeds. This handles Docker startup race conditions.
const connectUntilSuccess = () => {
  console.log('Attempting connection to MySQL...\n');
  return promisePool
    .getConnection()
    .then((connection) => {
      console.log('Database is Connecteda Succsessafully!\n');
      connection.release();
    })
    .catch((error) => {
      console.error(
        'Database didnt connect successafully. Retrying in 5 seconds... ',
        error.code,
      );
      setTimeout(connectUntilSuccess, 5000);
    });
};

connectUntilSuccess();

module.exports = promisePool;
