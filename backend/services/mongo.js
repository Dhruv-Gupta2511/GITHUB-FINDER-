import { MongoClient } from 'mongodb';
import { MONGODB_URI, MONGODB_DB } from '../config.js';

let mongoClient = null;
let historyCollection = null;
let mongoConnected = false;

export async function connectMongo() {
  if (!MONGODB_URI) {
    console.log('[mongodb] Not configured (set MONGODB_URI to enable search history).');
    return;
  }

  try {
    mongoClient = new MongoClient(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    await mongoClient.connect();
    const db = mongoClient.db(MONGODB_DB);
    historyCollection = db.collection('search_history');
    await historyCollection.createIndex({ searchedAt: -1 });
    await historyCollection.createIndex({ username: 1 }, { unique: true });
    mongoConnected = true;
    console.log(`[mongodb] Connected to database "${MONGODB_DB}".`);
  } catch (err) {
    mongoConnected = false;
    historyCollection = null;
    console.warn('[mongodb] Unavailable; continuing without search history:', err.message);
  }
}

export async function recordSearchHistory(username) {
  if (!mongoConnected || !historyCollection) return;
  try {
    const normalized = username.toLowerCase();
    await historyCollection.updateOne(
      { username: normalized },
      {
        $set: {
          username: normalized,
          searchedAt: new Date(),
        },
      },
      { upsert: true }
    );
  } catch (err) {
    console.warn('[mongodb] Failed to save search history:', err.message);
  }
}

export async function getSearchHistory(limit = 20) {
  if (!mongoConnected || !historyCollection) {
    return { available: false, items: [] };
  }

  const items = await historyCollection
    .find({}, { projection: { _id: 0, username: 1, searchedAt: 1 } })
    .sort({ searchedAt: -1 })
    .limit(limit)
    .toArray();

  return { available: true, items };
}

export async function clearSearchHistory() {
  if (!mongoConnected || !historyCollection) {
    return {
      available: false,
      deletedCount: 0,
      message: 'Search history database is not configured.',
    };
  }

  const result = await historyCollection.deleteMany({});
  return {
    available: true,
    deletedCount: result.deletedCount || 0,
    message: 'Search history cleared.',
  };
}

export function getMongoStatus() {
  return {
    configured: Boolean(MONGODB_URI),
    connected: mongoConnected,
  };
}

export async function closeMongo() {
  if (mongoClient) {
    await mongoClient.close().catch(() => {});
  }
}
