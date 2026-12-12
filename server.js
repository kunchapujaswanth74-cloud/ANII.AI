const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "25mb" }));
app.use(express.urlencoded({ extended: true, limit: "25mb" }));

// Prevent stale browser caching
app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
});

const publicDir = path.join(__dirname, "public");
app.use(express.static(publicDir));
app.use(express.static(__dirname));

const apiKey = process.env.GEMINI_API_KEY;

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    hasApiKey: Boolean(apiKey),
    timestamp: new Date().toISOString()
  });
});

async function callGemini(modelName, parts) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [
          {
            text: "You are ANII AI, a helpful multilingual personal assistant. Reply concisely and clearly in the exact language used or requested by the user."
          }
        ]
      },
      contents: [{ role: "user", parts }]
    })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error?.message || `HTTP ${response.status}`);
  }
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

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
      parts.push({
        inlineData: { mimeType: file.mimeType, data: file.base64 }
      });
    }

    const promptText = message
      ? language && !language.startsWith("auto")
        ? `Reply in ${language}: ${message}`
        : message
      : "Summarize or explain this attached file.";

    parts.push({ text: promptText });

    const models = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-3.5-flash-lite"];
    let reply = "";
    let lastErr = null;

    for (const model of models) {
      try {
        reply = await callGemini(model, parts);
        if (reply) break;
      } catch (err) {
        lastErr = err;
        console.warn(`Model ${model} failed:`, err.message);
      }
    }

    if (!reply && lastErr) {
      throw lastErr;
    }

    return res.json({ reply: reply || "No response generated." });
  } catch (err) {
    console.error("ANII /api/chat error:", err);
    return res.status(500).json({ error: err.message || "Server error contacting Gemini." });
  }
});

app.use((req, res) => {
  res.sendFile(path.join(publicDir, "index.html"), (err) => {
    if (err) res.sendFile(path.join(__dirname, "index.html"));
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`ANII AI server running on port ${PORT}`);
});
