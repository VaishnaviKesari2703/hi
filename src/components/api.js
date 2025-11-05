// src/api.js
import { simulateSentiment } from "./sentimentSim";
import { GOOGLE_API_KEY, YOUTUBE_API_KEY } from "../config/google";

export async function analyzeSentimentSmart(text) {
  // Use configured Google NLP API key; fall back to simulation if missing.
  const apiKey = GOOGLE_API_KEY;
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

export async function generateTipsFromEntry(entry, mood = null, energy = null) {
  try {
    // Allow overriding backend URL via env var for flexibility. Fall back to relative path.
    const base = process.env.REACT_APP_API_URL || ""; // e.g. http://localhost:4000
    const url = `${base}/api/generate-tips`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entry, mood, energy }),
    });

    const text = await res.text();
    // If response is not OK, return error with body text
    if (!res.ok) {
      console.warn("Tips API non-OK:", res.status, text);
      return { error: true, status: res.status, raw: text };
    }

    // Try to parse JSON body
    try {
      const json = JSON.parse(text);
      return json;
    } catch (e) {
      // Response wasn't valid JSON — return raw so caller can handle
      console.warn("Tips API returned non-JSON response", text);
      return { ok: true, result: { raw: text } };
    }
  } catch (e) {
    console.warn("Failed to call tips API", e);
    return { error: true, message: e.message };
  }
}

export async function searchYoutubeVideos(query, maxResults = 3) {
  const apiKey = YOUTUBE_API_KEY;
  if (!apiKey || !query) {
    return [];
  }

  const params = new URLSearchParams({
    key: apiKey,
    part: "snippet",
    q: query,
    maxResults: String(maxResults),
    type: "video",
    safeSearch: "moderate",
    videoEmbeddable: "true",
  });

  const endpoint = `https://www.googleapis.com/youtube/v3/search?${params.toString()}`;

  const res = await fetch(endpoint);
  if (!res.ok) {
    const message = await res.text();
    throw new Error(`YouTube API error: ${res.status} ${message}`);
  }
  const data = await res.json();
  const items = Array.isArray(data.items) ? data.items : [];

  return items
    .map((item) => {
      const videoId = item.id?.videoId;
      const snippet = item.snippet || {};
      if (!videoId) return null;
      return {
        videoId,
        title: snippet.title || "Suggested video",
        channelTitle: snippet.channelTitle || "YouTube",
        description: snippet.description || "",
        thumbnail: snippet.thumbnails?.medium?.url || snippet.thumbnails?.default?.url || null,
      };
    })
    .filter(Boolean);
}
