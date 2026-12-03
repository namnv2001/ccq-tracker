import { MongoClient } from "mongodb";

// Module scope: Vercel reuses warm instances, so the connection survives across invocations.
let client;

export function col(name) {
  client ??= new MongoClient(process.env.MONGODB_URI);
  return client.db("ccq").collection(name);
}

export const PORTFOLIO_ID = "portfolio";
