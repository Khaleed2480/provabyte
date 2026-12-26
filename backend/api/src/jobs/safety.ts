import { badRequest } from "../errors.ts";

const APPS = "telegram|whats\\s?app|signal|wechat|viber|discord|snapchat|line";

// The moves almost every job scam needs. Naming an app is fine, moving someone there is not.
const RULES: [RegExp, string][] = [
  [/[\w.+-]+@[\w-]+\.[a-z]{2,}/, "Leave out email addresses. You can talk in the Provabyte chat."],
  [/\b(?:t\.me|telegram\.me|wa\.me|chat\.whatsapp\.com|discord\.gg|signal\.me)\b/, "Leave out links to other chat apps. You can talk in the Provabyte chat."],
  [new RegExp(`\\b(?:contact|message|text|reach|dm|add|call|ping|write|write to|talk to)\\s+(?:me|us)\\b[^.!?\\n]{0,40}\\b(?:${APPS})\\b`), "Do not ask people to move to another app. You can talk in the Provabyte chat."],
  [new RegExp(`\\b(?:my|our)\\s+(?:${APPS})\\s*(?:is\\b|number|handle|id\\b|username|:)`), "Do not ask people to move to another app. You can talk in the Provabyte chat."],
  [/\+\s?\d[\d\s().-]{7,}\d/, "Leave out phone numbers. You can talk in the Provabyte chat."],
  [/\b(?:registration|training|activation|onboarding|starter|equipment)\s+(?:fee|deposit)\b|\brefundable\s+deposit\b/, "Nobody pays a fee to get work here. Take that part out."],
  [/\b(?:buy|purchase|send|pay)\b[^.!?\n]{0,30}\bgift\s?cards?\b/, "Payment by gift card is not allowed. The pay goes through escrow."],
  [/\b(?:send|share|give|provide|enter|submit|import|confirm)\b[^.!?\n]{0,30}\b(?:seed phrase|recovery phrase|secret phrase|private key)\b/, "Never ask for a seed phrase or a private key."],
];

/** Refuses text that uses a known scam move, and says which part to change. */
export function assertSafe(...texts: string[]) {
  // Folds look-alike letters and drops invisible ones, the usual way around a filter.
  const text = texts.join("\n").normalize("NFKC").replace(/\p{Cf}/gu, "").toLowerCase();
  const hit = RULES.find(([pattern]) => pattern.test(text));
  if (hit) throw badRequest(hit[1], "UnsafeText");
}
