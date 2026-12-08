import mongoose from 'mongoose';

let usingMongo = false;

export async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/bda_followup';
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 2500 });
    usingMongo = true;
    console.log(`Connected to MongoDB: ${uri}`);
  } catch (err) {
    usingMongo = false;
    console.warn(
      `MongoDB not reachable (${err.message}). Running with local JSON store fallback (server/data/leads.json).`
    );
  }
  return usingMongo;
}

export function isMongoConnected() {
  return usingMongo && mongoose.connection.readyState === 1;
}
