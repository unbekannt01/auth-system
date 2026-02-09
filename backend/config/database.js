/**
 * MongoDB Connection & Database Configuration
 * 
 * Handles:
 * - Connection to MongoDB Atlas
 * - Database initialization
 * - Index creation for performance
 * - Connection pooling
 */

const { MongoClient, ServerApiVersion } = require('mongodb');
require('dotenv').config();

let client = null;
let db = null;

const MONGO_URI =
  process.env.MONGO_URI ||
  'mongodb://localhost:27017/auth-identity-system';

/**
 * Connect to MongoDB
 */
async function connectDB() {
  try {
    if (client && client.topology && client.topology.isConnected()) {
      console.log('✓ Using existing MongoDB connection');
      return db;
    }

    console.log('Connecting to MongoDB...');

    client = new MongoClient(MONGO_URI, {
      serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
      },
      maxPoolSize: 10,
      minPoolSize: 2,
    });

    await client.connect();
    db = client.db('auth-identity-system');

    // Create indexes
    await createIndexes();

    console.log('✓ MongoDB connected successfully');
    return db;
  } catch (error) {
    console.error('✗ MongoDB connection error:', error.message);
    process.exit(1);
  }
}

/**
 * Create database indexes for performance & uniqueness
 */
async function createIndexes() {
  try {
    const collections = {
      users: [
        { key: { email: 1 }, unique: true },
        { key: { username: 1 }, unique: true },
        { key: { userId: 1 }, unique: true },
        { key: { createdAt: 1 } },
      ],
      profiles: [
        { key: { userId: 1 }, unique: true },
        { key: { createdAt: 1 } },
      ],
      sessions: [
        { key: { userId: 1 } },
        { key: { token: 1 } },
        { key: { expiresAt: 1 }, expireAfterSeconds: 0 }, // TTL index
      ],
      refreshTokens: [
        { key: { userId: 1 } },
        { key: { token: 1 }, unique: true },
        { key: { expiresAt: 1 }, expireAfterSeconds: 0 }, // TTL index
      ],
      qrConfigs: [
        { key: { userId: 1 } },
        { key: { createdAt: 1 } },
      ],
      auditLogs: [
        { key: { userId: 1 } },
        { key: { action: 1 } },
        { key: { createdAt: 1 }, expireAfterSeconds: 7776000 }, // 90 days TTL
      ],
    };

    for (const [collectionName, indexes] of Object.entries(collections)) {
      const collection = db.collection(collectionName);

      for (const indexSpec of indexes) {
        const { key, ...options } = indexSpec;
        try {
          await collection.createIndex(key, options);
        } catch (error) {
          if (!error.message.includes('already exists')) {
            console.warn(`Index creation warning for ${collectionName}:`, error.message);
          }
        }
      }
    }

    console.log('✓ Database indexes created');
  } catch (error) {
    console.error('✗ Index creation error:', error.message);
  }
}

/**
 * Get database instance
 */
function getDB() {
  if (!db) {
    throw new Error(
      'Database not connected. Call connectDB() first.'
    );
  }
  return db;
}

/**
 * Close database connection
 */
async function closeDB() {
  try {
    if (client) {
      await client.close();
      client = null;
      db = null;
      console.log('✓ MongoDB connection closed');
    }
  } catch (error) {
    console.error('✗ Error closing MongoDB connection:', error.message);
  }
}

module.exports = {
  connectDB,
  getDB,
  closeDB,
};
