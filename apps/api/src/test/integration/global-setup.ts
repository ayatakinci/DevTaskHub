// Creates the devtaskhub_test database if it does not already exist.
// Runs once before the integration test suite starts.
import { Client } from 'pg';

module.exports = async function () {
  const dbName = process.env.DB_TEST_NAME ?? 'devtaskhub_test';

  // Connect to the default postgres database to issue CREATE DATABASE
  const client = new Client({
    host: process.env.DB_HOST ?? 'localhost',
    port: +(process.env.DB_PORT ?? 5432),
    user: process.env.DB_USERNAME ?? 'devtaskhub',
    password: process.env.DB_PASSWORD ?? 'devtaskhub_secret',
    database: 'postgres',
  });

  await client.connect();

  const { rows } = await client.query(
    'SELECT 1 FROM pg_database WHERE datname = $1',
    [dbName],
  );

  if (rows.length === 0) {
    // Identifiers cannot be parameterised — dbName is controlled by us, not user input
    await client.query(`CREATE DATABASE "${dbName}"`);
  }

  await client.end();
};
