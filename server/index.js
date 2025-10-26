// Simple Express server to proxy OpenAI requests.
// Usage: copy .env.example -> .env, set OPENAI_API_KEY, then `npm install` and `npm start` in /server
const express = require("express");
const fetch = require("node-fetch");
const cors = require("cors");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

const OPENAI_KEY = process.env.OPENAI_API_KEY;
if (!OPENAI_KEY) {
  console.warn("Warning: OPENAI_API_KEY is not set. /api/generate-tips will return 500.");
}

app.post("/api/generate-tips", async (req, res) => {
  try {
    if (!OPENAI_KEY) return res.status(500).json({ error: "Server not configured with OpenAI API key." });

    const { entry, mood, energy } = req.body || {};
    if (!entry) return res.status(400).json({ error: "Missing 'entry' in request body." });

    // Compose a system + user prompt to generate short tips
    // Strong instruction to the model to return strict JSON only.
    const messages = [
      {
        role: "system",
        content:
          "You are a concise, supportive wellness coach. ALWAYS return valid JSON and NOTHING else. The JSON must have two keys: `tips` (an array of up to 5 short strings) and `action` (a single short string with one immediate action). Do NOT include any explanatory text outside the JSON. Use empathetic, actionable language.",
      },
      {
        role: "user",
        content: `User journal entry: ${entry}\n\nMood (1-10): ${mood}\nEnergy (1-10): ${energy}\n\nProvide 3 brief, specific tips (1-2 sentences each) tailored to the entry and the user's mood & energy, and one single immediate action (one sentence). Return ONLY valid JSON as described.`,
      },
    ];

    const payload = {
      model: "gpt-3.5-turbo",
      messages,
      max_tokens: 300,
      temperature: 0.8,
    };

    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${OPENAI_KEY}`,
      },
      body: JSON.stringify(payload),
    });

    if (!r.ok) {
      const text = await r.text();
      console.error("OpenAI error", r.status, text);
      return res.status(502).json({ error: "OpenAI API error", details: text });
    }

    const data = await r.json();
    const assistant = data.choices?.[0]?.message?.content || "";

    // Attempt to extract JSON substring from assistant output (handles cases where model
    // wraps JSON in markdown). Find first '{' and last '}' and parse between them.
    let parsed = null;
    const first = assistant.indexOf("{");
    const last = assistant.lastIndexOf("}");
    if (first !== -1 && last !== -1 && last > first) {
      const jsonStr = assistant.slice(first, last + 1);
      try {
        parsed = JSON.parse(jsonStr);
      } catch (e) {
        // JSON parse failed
        parsed = null;
      }
    }

    // If parsing failed, return raw assistant content so client can decide.
    if (!parsed) {
      return res.json({ ok: true, result: { raw: assistant } });
    }

    return res.json({ ok: true, result: parsed });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`OpenAI proxy server listening on ${port}`));
