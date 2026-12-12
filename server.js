const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();
const { GoogleGenerativeAI } = require("@google/generative-ai");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "25mb" }));
app.use(express.urlencoded({ extended: true, limit: "25mb" }));

const publicDir = path.join(__dirname, "public");
app.use(express.static(publicDir));
app.use(express.static(__dirname));

const apiKey = process.env.GEMINI_API_KEY;
const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;

// Quick health check endpoint
app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    hasApiKey: Boolean(apiKey)
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!genAI) {
      return res.status(500).json({
        error: "GEMINI_API_KEY is missing in Render Environment Variables."
      });
    }

    const { message, language, file } = req.body || {};

    if (!message && !file) {
      return res.status(400).json({ error: "Please enter a message or attach a file." });
    }

    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      systemInstruction:
        "You are ANII AI, a helpful, concise, multilingual personal AI assistant. Always reply in the same language requested or used by the user."
    });

    const parts = [];

    if (file && file.base64 && file.mimeType) {
      parts.push({
        inlineData: {
          data: file.base64,
          mimeType: file.mimeType
        }
      });
    }

    const promptText = message
      ? language && !language.startsWith("auto")
        ? `Respond in language (${language}): ${message}`
        : message
      : "Analyze this attached file and summarize or answer clearly.";

    parts.push({ text: promptText });

    const result = await model.generateContent(parts);
    const reply = result?.response?.text() || "Sorry, I could not generate a response.";

    return res.json({ reply });
  } catch (err) {
    console.error("ANII /api/chat error:", err);
    return res.status(500).json({
      error: err?.message || "Server error while contacting Gemini API."
    });
  }
});

// Express 4 & 5 compatible fallback (avoids Express 5 '*' wildcard crash)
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
