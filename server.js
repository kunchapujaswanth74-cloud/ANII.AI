const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "20mb" }));

app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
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
      return res.status(500).json({ error: "GEMINI_API_KEY is not set in Render." });
    }

    const message = (req.body && req.body.message ? String(req.body.message) : "").trim();
    const language = (req.body && req.body.language ? String(req.body.language) : "auto").trim();
    if (!message) {
      return res.status(400).json({ error: "Message is empty." });
    }

    const prompt = language !== "auto" ? `Reply in ${language}: ${message}` : message;
    const models = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-3.5-flash-lite"];
    let reply = "";
    let lastErr = "No reply from Gemini.";

    for (const model of models) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: "You are ANII AI, a helpful multilingual assistant. Answer clearly in the user's language." }]
            },
            contents: [{ role: "user", parts: [{ text: prompt }] }]
          })
        }
      );
      const data = await response.json();
      if (response.ok && data?.candidates?.[0]?.content?.parts?.[0]?.text) {
        reply = data.candidates[0].content.parts[0].text;
        break;
      }
      lastErr = data?.error?.message || `HTTP ${response.status}`;
    }

    if (!reply) return res.status(500).json({ error: lastErr });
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
  console.log("ANII AI listening on " + PORT);
});
