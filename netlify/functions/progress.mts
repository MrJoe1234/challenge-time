import type { Config, Context } from "@netlify/functions";
import { cleanName, entryKey, isChallenge, progressStore } from "../lib/progress.mts";

// Pupils use this to save (or undo) a finished challenge. It never returns anybody's results.
export default async (req: Request, context: Context) => {
  const body = await req.json().catch(() => null);
  const name = cleanName(body?.name);
  if (!name || !isChallenge(body?.lesson, body?.level) || typeof body?.done !== "boolean") {
    return Response.json({ error: "Not a valid challenge or name" }, { status: 400 });
  }
  const store = progressStore(context.deploy?.context);
  const key = entryKey(body.lesson, body.level, name);
  if (body.done) await store.setJSON(key, { at: new Date().toISOString() });
  else await store.delete(key);
  return Response.json({ ok: true });
};

export const config: Config = {
  path: "/api/progress",
  method: "POST",
  // A whole class often shares one school IP address, so this is generous.
  rateLimit: { windowSize: 60, windowLimit: 200, aggregateBy: ["ip", "domain"] },
};
