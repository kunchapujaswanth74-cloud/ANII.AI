require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: "25mb" }));
app.use(express.static(path.join(__dirname, "public")));

let cachedWorkingModel = null;

async function getMultimodalModels(apiKey) {
  const listUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(listUrl);
  const data = await res.json();

  if (!res.ok) {
    throw new Error(data?.error?.message || `Failed to list models (HTTP ${res.status})`);
  }

  return (data.models || [])
    .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
    .map((m) => m.name.replace(/^models\//, ""))
    .filter((name) => !/(tts|audio|image|vision|embedding|aqa|robotics|computer-use|learnlm)/i.test(name));
}

async function askGemini(parts) {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing in your .env file.");
  }

  const candidates = cachedWorkingModel ? [cachedWorkingModel] : await getMultimodalModels(apiKey);
  if (candidates.length === 0) {
    throw new Error("No Gemini text/multimodal models found for this API key.");
  }

  const ordered = [
    ...candidates.filter((m) => m.includes("flash") && !m.includes("lite")),
    ...candidates.filter((m) => m.includes("flash") && m.includes("lite")),
    ...candidates.filter((m) => m.includes("pro")),
    ...candidates
  ];
  const uniqueModels = [...new Set(ordered)];

  let lastError = null;
  for (const model of uniqueModels) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }]
      })
    });

    const data = await response.json();
    if (response.ok && data?.candidates?.[0]?.content?.parts?.[0]?.text) {
      if (cachedWorkingModel !== model) {
        cachedWorkingModel = model;
        console.log("Using Gemini model:", model);
      }
      return data.candidates[0].content.parts[0].text;
    }

    lastError = data?.error?.message || `HTTP ${response.status} on ${model}`;
  }

  cachedWorkingModel = null;
  throw new Error(lastError);
}

app.post("/api/chat", async (req, res) => {
  try {
    const { message = "", language = "en-US", file = null } = req.body;
    if (!message && !file) {
      return res.status(400).json({ error: "Message or file is required" });
    }

    const instruction = `You are ANII, a helpful multilingual AI assistant. Reply clearly and concisely in the language matching locale "${language}".`;
    const parts = [
      {
        text: message
          ? `${instruction}\n\nUser says: ${message}`
          : `${instruction}\n\nAnalyze and explain the attached file/image clearly.`
      }
    ];

    if (file && file.base64 && file.mimeType) {
      parts.push({
        inline_data: {
          mime_type: file.mimeType,
          data: file.base64
        }
      });
    }

    const reply = await askGemini(parts);
    res.json({ reply });
  } catch (error) {
    console.error("Gemini API Error:", error.message);
    res.status(500).json({
      reply: `Gemini Error: ${error.message}`
    });
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`ANII-AI server running on http://localhost:${PORT}`);
});
