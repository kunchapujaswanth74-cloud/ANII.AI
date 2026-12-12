const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "25mb" }));
app.use(express.urlencoded({ extended: true, limit: "25mb" }));

const publicDir = path.join(__dirname, "public");
app.use(express.static(publicDir));
app.use(express.static(__dirname));

const apiKey = process.env.GEMINI_API_KEY;

// Health check route
app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    hasApiKey: Boolean(apiKey),
    model: "gemini-3.5-flash-lite"
  });
});

async function callGeminiAPI(modelName, parts) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [
          {
            text: "You are ANII AI, a helpful, concise, multilingual personal AI assistant. Always reply in the same language requested or used by the user."
          }
        ]
      },
      contents: [{ role: "user", parts }]
    })
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data?.error?.message || `Gemini API HTTP ${response.status}`);
  }

  return data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

app.post("/api/chat", async (req, res) => {
  try {
    if (!apiKey) {
      return res.status(500).json({
        error: "GEMINI_API_KEY is missing in Render Environment Variables."
      });
    }

    const { message, language, file } = req.body || {};

    if (!message && !file) {
      return res.status(400).json({ error: "Please enter a message or attach a file." });
    }

    const parts = [];

    if (file && file.base64 && file.mimeType) {
      parts.push({
        inlineData: {
          mimeType: file.mimeType,
          data: file.base64
        }
      });
    }

    const promptText = message
      ? language && !language.startsWith("auto")
        ? `Respond in language (${language}): ${message}`
        : message
      : "Analyze this attached file and summarize or answer clearly.";

    parts.push({ text: promptText });

    let reply = "";
    try {
      reply = await callGeminiAPI("gemini-3.5-flash-lite", parts);
    } catch (primaryErr) {
      console.warn("Primary model failed, retrying with gemini-3.8-flash:", primaryErr.message);
      reply = await callGeminiAPI("gemini-3.8-flash", parts);
    }

    return res.json({ reply: reply || "Sorry, I could not generate a response." });
  } catch (err) {
    console.error("ANII /api/chat error:", err);
    return res.status(500).json({
      error: err?.message || "Server error while contacting Gemini API."
    });
  }
});

// Express 4 & 5 compatible fallback
app.use((req, res) => {
  res.sendFile(path.join(publicDir, "index.html"), (err) => {
    if (err) {
      res.sendFile(path.join(__dirname, "index.html"));
    }
  });
});

app.listen(PORT, () => {
  console.log(`ANII AI server running on port ${PORT}`);
});
