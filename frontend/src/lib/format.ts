import type { Difficulty, SafetyLevel, Verification } from "./types";

export const difficultyLabel: Record<Difficulty, string> = {
  beginner: "Beginner", moderate: "Moderate", advanced: "Advanced", expert: "Expert",
};
export const safetyLabel: Record<SafetyLevel, string> = {
  low: "Low risk", moderate: "Moderate risk", high: "High risk", restricted: "Qualified only",
};
export const verificationLabel: Record<Verification, string> = {
  verified: "Technically verified", community: "Community contributed", unreviewed: "Not yet reviewed",
};
export const verificationHelp: Record<Verification, string> = {
  verified: "An administrator checked this manual against its sources.",
  community: "Written by a community member and accepted by a moderator. Not yet technically verified.",
  unreviewed: "Published with cited sources but not yet checked by a reviewer.",
};
export const kindLabel: Record<string, string> = {
  repair: "Repair", maintenance: "Maintenance", disassembly: "Disassembly", reassembly: "Reassembly", inspection: "Inspection",
};
export const groupLabel: Record<string, string> = {
  products: "Products", manuals: "Repair manuals", troubleshooting: "Troubleshooting", components: "Components",
  maintenance: "Maintenance", problems: "Common problems",
};

export function minutes(min: number, max: number): string {
  const f = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`);
  return min === max ? f(min) : `${f(min)} – ${f(max)}`;
}

export function date(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function plural(n: number, word: string, many = `${word}s`) {
  return `${n} ${n === 1 ? word : many}`;
}
