import mongoose from "mongoose";

export type DatabaseStatus = "connected" | "disconnected" | "error";

let status: DatabaseStatus = "disconnected";

export function databaseStatus(): DatabaseStatus {
  if (mongoose.connection.readyState === 1) return "connected";
  return status;
}

export async function connectDatabase(uri: string | undefined) {
  if (!uri) {
    status = "disconnected";
    console.warn("MONGODB_URI is not set. The API will serve configuration only.");
    return;
  }

  mongoose.set("strictQuery", true);
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
    status = "connected";
  } catch (error) {
    status = "error";
    console.error("MongoDB connection failed. Configuration routes stay available.");
    console.error(error instanceof Error ? error.message : error);
  }
}
