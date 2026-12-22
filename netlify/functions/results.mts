import { createHash, timingSafeEqual } from "node:crypto";
import type { Config, Context } from "@netlify/functions";
import { cleanName, entryKey, lessonsInWeek, LEVELS, parseKey, progressStore } from "../lib/progress.mts";

function codeMatches(given: string, expected: string): boolean {
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(given), hash(expected));
}

// Teacher only: GET lists a week's finished challenges, DELETE removes one name from a week.
export default async (req: Request, context: Context) => {
  const expected = Netlify.env.get("TEACHER_CODE");
  if (!expected) return Response.json({ error: "TEACHER_CODE is not set in Netlify" }, { status: 503 });
  // The page URI-encodes the code, because headers can't carry every character.
  if (!codeMatches(req.headers.get("x-teacher-code") ?? "", encodeURIComponent(expected))) {
    return Response.json({ error: "Wrong code" }, { status: 401 });
  }

  const params = new URL(req.url).searchParams;
  const lessons = lessonsInWeek(params.get("week") ?? "");
  if (!lessons.length) return Response.json({ error: "Unknown week" }, { status: 404 });
  const store = progressStore(context.deploy?.context);

  if (req.method === "DELETE") {
    const name = cleanName(params.get("name"));
    if (!name) return Response.json({ error: "Missing name" }, { status: 400 });
    await Promise.all(lessons.flatMap((l) => LEVELS.map((lv) => store.delete(entryKey(l, lv, name)))));
    return Response.json({ ok: true });
  }

  const lists = await Promise.all(lessons.map((l) => store.list({ prefix: `${l}/` })));
  const done = lists.flatMap((list) => list.blobs.map((b) => parseKey(b.key)));
  return Response.json({ done }, { headers: { "cache-control": "no-store" } });
};

export const config: Config = {
  path: "/api/results",
  method: ["GET", "DELETE"],
  // Slows down anyone trying to guess the teacher code.
  rateLimit: { windowSize: 60, windowLimit: 20, aggregateBy: ["ip", "domain"] },
};
