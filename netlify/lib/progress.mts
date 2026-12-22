import { getStore } from "@netlify/blobs";
import data from "../../site/data/weeks.json" with { type: "json" };

export const LEVELS = ["mild", "spicy", "hot"];
const lessonIds = new Set(data.weeks.flatMap((w) => w.lessons.map((l) => l.id)));

export function isChallenge(lesson: unknown, level: unknown): boolean {
  return lessonIds.has(String(lesson)) && LEVELS.includes(String(level));
}

export function lessonsInWeek(weekId: string): string[] {
  return data.weeks.find((w) => w.id === weekId)?.lessons.map((l) => l.id) ?? [];
}

// "  mia  T " and "Mia T" are the same pupil. Returns "" if it isn't usable as a name.
export function cleanName(raw: unknown): string {
  const name = String(raw ?? "").normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
  return /^[\p{L}\p{M}][\p{L}\p{M}' .-]{0,29}$/u.test(name) ? name : "";
}

// One entry per pupil, lesson and level, so two children saving at once never overwrite each other.
export function entryKey(lesson: string, level: string, name: string): string {
  return `${lesson}/${level}/${encodeURIComponent(name)}`;
}

export function parseKey(key: string) {
  const [lesson, level, name] = key.split("/");
  return { lesson, level, name: decodeURIComponent(name) };
}

// Site-wide stores are shared by every deploy, so previews get their own store.
export function progressStore(deployContext: string | undefined) {
  const name = deployContext === "production" ? "progress" : "progress-preview";
  return getStore({ name, consistency: "strong" });
}
