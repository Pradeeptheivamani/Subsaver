import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { ReminderLog } from '../models/ReminderLog.js';

// Configure reliable DNS servers for Node.js on Windows/local networks
// Windows local DNS often fails to resolve SRV records (_mongodb._tcp) for MongoDB Atlas
try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
} catch {
  // If custom DNS servers cannot be set in certain environments, continue with system defaults
}

/**
 * Safely drop legacy index (userId, date) on startup.
 */
export async function dropLegacyIndexes(): Promise<void> {
  try {
    const indexes = await ReminderLog.collection.indexes();
    const hasOldIndex = indexes.some(idx => idx.name === 'userId_1_date_1');
    if (hasOldIndex) {
      await ReminderLog.collection.dropIndex('userId_1_date_1');
      console.log('[Database] Safely dropped legacy index userId_1_date_1 from ReminderLog');
    }
  } catch {
    // If collection does not exist or index is already absent, safely ignore
  }
}

export async function connectDB(customUri?: string): Promise<typeof mongoose> {
  const uri = customUri || env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI environment variable is required to connect to MongoDB. Please set it in server/.env');
  }

  // Detect common placeholder URIs from documentation/tutorials
  if (
    uri.includes('cluster0.abcde.mongodb.net') ||
    uri.includes('<username>') ||
    uri.includes('<password>') ||
    uri.includes('<db_password>') ||
    uri.includes('YOUR_')
  ) {
    console.error('\n[Database Config Warning] Detected placeholder values in server/.env:');
    console.error('  Your MONGODB_URI appears to contain dummy or placeholder text:');
    console.error('  - "cluster0.abcde.mongodb.net" is a placeholder host and does not exist.');
    console.error('  - Please replace it with your actual MongoDB Atlas cluster URI from cloud.mongodb.com,');
    console.error('    or use a local MongoDB instance: mongodb://127.0.0.1:27017/subsaver\n');
  }

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
    });
    await dropLegacyIndexes();
    return conn;
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);

    if (errMsg.includes('querySrv ENOTFOUND') || errMsg.includes('ENOTFOUND')) {
      console.error('\n==================== MONGODB CONNECTION ERROR ====================');
      console.error('[Reason] DNS lookup failed for the MongoDB Atlas SRV record:');
      console.error(`  ${errMsg}`);
      console.error('\n[Solutions]');
      console.error('1. CHECK YOUR HOSTNAME in server/.env:');
      console.error('   If your URI contains "cluster0.abcde.mongodb.net", that is a placeholder.');
      console.error('   Go to cloud.mongodb.com -> Database -> Connect -> Drivers -> Node.js,');
      console.error('   and copy your actual cluster connection string (e.g. cluster0.x7y9z.mongodb.net).');
      console.error('2. CHECK NETWORK / FIREWALL:');
      console.error('   Some corporate, school, or ISP routers block DNS SRV (port 27017) queries.');
      console.error('   In MongoDB Atlas -> Network Access, ensure your current IP or 0.0.0.0/0 is whitelisted.');
      console.error('3. OR USE LOCAL MONGODB:');
      console.error('   MONGODB_URI=mongodb://127.0.0.1:27017/subsaver');
      console.error('==================================================================\n');
    }

    throw err;
  }
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
}
