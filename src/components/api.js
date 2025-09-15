// src/api.js
import { simulateSentiment } from "./sentimentSim";

export async function analyzeSentimentSmart(text) {
  const apiKey = process.env.REACT_APP_GOOGLE_CLOUD_API_KEY;
  const endpoint = apiKey
    ? `https://language.googleapis.com/v1/documents:analyzeSentiment?key=${apiKey}`
    : null;

  if (endpoint) {
    try {
      const body = {
        document: { type: "PLAIN_TEXT", content: text },
        encodingType: "UTF8",
      };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        const json = await res.json();
        return {
          sentiment: json.documentSentiment || { score: 0, magnitude: 0 },
          sentences: json.sentences || [],
        };
      }
      console.warn("Google NLP non-OK, using simulation:", res.status, await res.text());
      return simulateSentiment(text);
    } catch (e) {
      console.warn("Google NLP failed, using simulation:", e);
      return simulateSentiment(text);
    }
  }
  return simulateSentiment(text);
}