import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Redis from 'ioredis';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/mindpool';

async function reset() {
  await mongoose.connect(MONGODB_URI);
  console.log('Connected to MongoDB');

  const db = mongoose.connection.db;
  if (!db) throw new Error('No database connection');
  const collections = await db.listCollections().toArray();
  for (const col of collections) {
    await db.dropCollection(col.name);
  }
  console.log('All collections dropped.');

  // Clean up Redis auth keys
  const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
  const redisClient = new Redis(redisUrl);
  const sessionKeys = await redisClient.keys('session:*');
  const deletingKeys = await redisClient.keys('user:deleting:*');
  const userSessionKeys = await redisClient.keys('user:sessions:*');
  const oauthKeys = await redisClient.keys('oauth:state:*');
  const allKeys = [...sessionKeys, ...deletingKeys, ...userSessionKeys, ...oauthKeys];
  if (allKeys.length > 0) await redisClient.del(...allKeys);
  await redisClient.quit();
  console.log(`Cleared ${allKeys.length} Redis auth keys.`);

  console.log('Run `pnpm seed` to re-seed.');
  await mongoose.disconnect();
}

reset().catch(console.error);
