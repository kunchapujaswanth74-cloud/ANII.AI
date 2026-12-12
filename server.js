const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "25mb" }));

app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  next();
});

const publicDir = path.join(__dirname, "public");
app.use(express.static(publicDir));
app.use(express.static(__dirname));

const apiKey = process.env.GEMINI_API_KEY;

app.get("/api/health", (req, res) => {
  res.json({ ok: true, hasApiKey: Boolean(apiKey) });
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!apiKey) {
      return res.status(500).json({ error: "GEMINI_API_KEY is missing in Render Environment." });
    }

    const { message, language, file } = req.body || {};
    if (!message && !file) {
      return res.status(400).json({ error: "Please enter a message or attach a file." });
    }

    const parts = [];
    if (file && file.base64 && file.mimeType) {
      parts.push({ inlineData: { mimeType: file.mimeType, data: file.base64 } });
    }

    const prompt = message
      ? language && !language.startsWith("auto")
        ? `Reply in ${language}: ${message}`
        : message
      : "Summarize or explain this attached file.";
    parts.push({ text: prompt });

    const models = ["gemini-2.5-flash", "gemini-3.5-flash-lite"];
    let reply = "";
    let lastError = "No response from Gemini.";

    for (const model of models) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: "You are ANII AI, a helpful multilingual assistant. Reply clearly in the user's language." }]
            },
            contents: [{ role: "user", parts }]
          })
        }
      );
      const data = await response.json();
      if (response.ok && data?.candidates?.[0]?.content?.parts?.[0]?.text) {
        reply = data.candidates[0].content.parts[0].text;
        break;
      }
      lastError = data?.error?.message || `HTTP ${response.status}`;
    }

    if (!reply) return res.status(500).json({ error: lastError });
    return res.json({ reply });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Server error" });
  }
});

app.use((req, res) => {
  res.sendFile(path.join(publicDir, "index.html"), (err) => {
    if (err) res.sendFile(path.join(__dirname, "index.html"));
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`ANII AI running on port ${PORT}`);
});
