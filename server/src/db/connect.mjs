/*
MongoDB connection helpers.
connectDb connects to MongoDB using MONGODB_URI and gives up after 8 seconds
if the database can't be reached, instead of hanging. disconnectDb closes the connection.
The DNS servers are set to Cloudflare (1.1.1.1) and Google (8.8.8.8) because some
networks can't resolve the mongodb+srv:// address that MongoDB Atlas uses.
*/

import dns from 'node:dns';
dns.setServers(['1.1.1.1', '8.8.8.8']);
import 'dotenv/config';
import mongoose from 'mongoose';

export async function connectDb(uri = process.env.MONGODB_URI) {
  if (!uri) throw new Error('MONGODB_URI is not set');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 }); // fail fast, don't hang
  return mongoose.connection;
}

export const disconnectDb = () => mongoose.disconnect();