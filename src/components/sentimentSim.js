// src/utils/sentimentSim.js
const POSITIVE = [
  "happy","great","wonderful","amazing","joy","love","good","excellent","fantastic","awesome",
  "calm","proud","grateful","peaceful","relaxed","uplifted","glad","excited","optimistic"
];

const NEGATIVE = [
  "sad","angry","frustrated","tired","stressed","worried","anxious","bad","terrible","awful",
  "horrible","upset","exhausted","burned","burnt","overwhelmed","lonely","fear","guilty","regret"
];

export function simulateSentiment(text) {
  if (!text || !text.trim()) {
    return { sentiment: { score: 0, magnitude: 0 }, sentences: [] };
  }

  const words = text.toLowerCase().match(/\b[a-z']+\b/g) || [];
  let positive = 0;
  let negative = 0;

  for (const w of words) {
    if (POSITIVE.includes(w)) positive++;
    if (NEGATIVE.includes(w)) negative++;
  }

  const total = Math.max(1, words.length);
  const raw = (positive - negative) / total;             // -1..1-ish
  const score = Math.max(-1, Math.min(1, raw));          // clamp
  const magnitude = Math.min(2, Math.abs(score) * 2);    // 0..2-ish

  return {
    sentiment: { score, magnitude },
    sentences: [] // keep shape similar to Google NLP
  };
}