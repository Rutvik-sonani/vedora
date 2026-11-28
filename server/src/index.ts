import "dotenv/config";
import { loadApplicationFromEnv } from "../../shared/application-config";
import { createApp } from "./app";
import { connectDatabase } from "./db";
import { ensureAdminFromEnv } from "./seed";

const config = loadApplicationFromEnv(process.env);

const port = Number(process.env.PORT || 4000);

async function main() {
  await connectDatabase(process.env.MONGODB_URI);
  await ensureAdminFromEnv();
  createApp(config).listen(port, () => {
    console.log(`VEDORA API listening on ${port}.`);
  });
}

void main();
