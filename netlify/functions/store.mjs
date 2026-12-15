import { handleStore } from "../../server/store.mjs";

export default function handler(req) {
  return handleStore(req, {
    SUPABASE_URL: process.env.VITE_SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
}

export const config = {
  path: "/api/store",
  rateLimit: { windowSize: 60, windowLimit: 30, aggregateBy: ["ip"] },
};
