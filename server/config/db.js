// Mongoose connection with retry logic
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const DEFAULT_URI = 'mongodb://localhost:27017/serviceguard';
const MAX_RETRIES = Number(process.env.DB_CONNECT_RETRIES || 5);
const RETRY_DELAY_MS = Number(process.env.DB_RETRY_DELAY_MS || 3000);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const connectDB = async (retries = MAX_RETRIES) => {
  if (process.env.NODE_ENV === 'production' && !process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI must be configured before starting in production.');
  }

  const mongoUri = process.env.MONGODB_URI || DEFAULT_URI;

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const conn = await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 5000,
      });
      console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
      return conn;
    } catch (err) {
      console.error(
        `MongoDB connection attempt ${attempt}/${retries} failed:`,
        err.message
      );

      if (attempt === retries) {
        console.error('Exhausted MongoDB connection retries. Exiting.');
        process.exit(1);
      }

      const backoff = RETRY_DELAY_MS * attempt;
      console.log(`Retrying MongoDB connection in ${backoff / 1000}s...`);
      await sleep(backoff);
    }
  }
  return null;
};

module.exports = connectDB;
