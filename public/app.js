if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((r) => r.unregister());
  });
}

const chatBox = document.getElementById("chat-box");
const userInput = document.getElementById("user-input");
const sendBtn = document.getElementById("send-btn");
const micBtn = document.getElementById("mic-btn");
const micOrbBtn = document.getElementById("mic-orb-btn");
const orbRing = document.getElementById("orb-ring");
const statusText = document.getElementById("status-text");
const langSelect = document.getElementById("language-select");
const speakerSelect = document.getElementById("speaker-select");
const privateBtn = document.getElementById("private-btn");
const uploadBtn = document.getElementById("upload-btn");
const fileInput = document.getElementById("file-input");
const attachmentPreview = document.getElementById("attachment-preview");
const attachmentName = document.getElementById("attachment-name");
const removeAttachmentBtn = document.getElementById("remove-attachment-btn");
const newChatBtn = document.getElementById("new-chat-btn");
const pinnedList = document.getElementById("pinned-list");
const historyList = document.getElementById("history-list");
const themeColorInput = document.getElementById("theme-color");
const hexCodeText = document.getElementById("hex-code-text");
const swatches = document.querySelectorAll(".swatch");

let isListening = false;
let isPrivateSilent = false;
let selectedFile = null;
let sessions = JSON.parse(localStorage.getItem("anii_chat_sessions") || "[]");
let activeSessionId = null;
let availableVoices = [];

const WELCOME_HTML = "";

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition = null;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    isListening = true;
    micBtn.classList.add("listening");
    micOrbBtn.classList.add("listening");
    orbRing.classList.add("listening");
    statusText.textContent = "Listening... Speak in any of 125+ world languages!";
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript.trim();
    if (transcript) {
      userInput.value = transcript;
      sendMessage(transcript);
    }
  };

  recognition.onerror = (event) => {
    if (event.error !== "no-speech") {
      statusText.textContent = "Mic error: " + event.error;
    }
  };

  recognition.onend = () => {
    isListening = false;
    micBtn.classList.remove("listening");
    micOrbBtn.classList.remove("listening");
    orbRing.classList.remove("listening");
    statusText.textContent =
      "Tap the orb or speak in any of 125+ world languages — ANII auto-detects & replies!";
  };
}

function loadVoices() {
  if ("speechSynthesis" in window) {
    availableVoices = window.speechSynthesis.getVoices();
  }
}
if ("speechSynthesis" in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = loadVoices;
}

function detectSpeechLocale(text) {
  if (langSelect.value !== "auto") return langSelect.value;
  if (/[\u0C00-\u0C7F]/.test(text)) return "te-IN";
  if (/[\u0900-\u097F]/.test(text)) return "hi-IN";
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta-IN";
  if (/[\u0C80-\u0CFF]/.test(text)) return "kn-IN";
  if (/[\u0D00-\u0D7F]/.test(text)) return "ml-IN";
  if (/[\u0600-\u06FF]/.test(text)) return "ar-SA";
  return "en-IN";
}

function pickVoiceForSpeaker(locale, speaker) {
  const voices = availableVoices.length ? availableVoices : window.speechSynthesis.getVoices();
  const langPrefix = locale.split("-")[0].toLowerCase();
  const matching = voices.filter(
    (v) => v.lang.toLowerCase() === locale.toLowerCase() || v.lang.toLowerCase().startsWith(langPrefix)
  );
  const pool = matching.length ? matching : voices;

  const isMale = speaker === "arjun" || speaker === "vikram";
  const femaleHints = /(female|zira|heera|neerja|swara|shruti|kalpana|priya|aditi|raveena|samantha|aria|jenny)/i;
  const maleHints = /(male|david|mark|ravi|hemant|prabhat|madhur|daniel|alex|guy|ryan)/i;

  if (isMale) {
    return pool.find((v) => maleHints.test(v.name)) || pool[pool.length - 1] || pool[0];
  }
  return pool.find((v) => femaleHints.test(v.name) && !/\bmale\b/i.test(v.name)) || pool[0];
}

function speakText(text) {
  if (isPrivateSilent || !("speechSynthesis" in window)) return;

  const synth = window.speechSynthesis;
  synth.cancel();
  if (synth.paused) synth.resume();

  const clean = text.replace(/[*#_`]/g, "");
  const utterance = new SpeechSynthesisUtterance(clean);
  const locale = detectSpeechLocale(clean);
  const speaker = speakerSelect.value || "priya";

  utterance.lang = locale;
  utterance.voice = pickVoiceForSpeaker(locale, speaker);

  if (speaker === "priya") {
    utterance.pitch = 1.22;
    utterance.rate = 1.04;
  } else if (speaker === "ananya") {
    utterance.pitch = 1.12;
    utterance.rate = 0.98;
  } else if (speaker === "nova") {
    utterance.pitch = 1.18;
    utterance.rate = 1.0;
  } else if (speaker === "arjun") {
    utterance.pitch = 0.82;
    utterance.rate = 0.95;
  } else if (speaker === "vikram") {
    utterance.pitch = 0.95;
    utterance.rate = 1.1;
  }

  setTimeout(() => {
    synth.resume();
    synth.speak(utterance);
  }, 40);
}

function clearAttachment() {
  selectedFile = null;
  fileInput.value = "";
  attachmentPreview.style.display = "none";
  attachmentName.textContent = "";
}

uploadBtn.addEventListener("click", () => fileInput.click());
removeAttachmentBtn.addEventListener("click", clearAttachment);

fileInput.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  if (file.size > 15 * 1024 * 1024) {
    statusText.textContent = "Please choose a file smaller than 15 MB.";
    fileInput.value = "";
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = reader.result;
    const base64 = dataUrl.split(",")[1];
    selectedFile = {
      name: file.name,
      mimeType: file.type || "application/octet-stream",
      base64,
      dataUrl
    };
    attachmentName.textContent = `${file.type.startsWith("image/") ? "🖼️" : "📄"} ${file.name}`;
    attachmentPreview.style.display = "flex";
  };
  reader.readAsDataURL(file);
});

function saveSessions() {
  try {
    localStorage.setItem("anii_chat_sessions", JSON.stringify(sessions));
  } catch (_) {}
}

function getActiveSession() {
  return sessions.find((s) => s.id === activeSessionId);
}

function createNewSession() {
  const id = "chat_" + Date.now();
  const session = { id, title: "New Conversation", pinned: false, messages: [] };
  sessions.unshift(session);
  activeSessionId = id;
  saveSessions();
  renderSidebar();
  renderActiveChat();
}

function renderSidebar() {
  pinnedList.innerHTML = "";
  historyList.innerHTML = "";

  const pinned = sessions.filter((s) => s.pinned);
  const unpinned = sessions.filter((s) => !s.pinned);

  document.getElementById("pinned-section").style.display = pinned.length ? "block" : "none";
  document.getElementById("pinned-divider").style.display = pinned.length ? "block" : "none";

  const buildItem = (session) => {
    const li = document.createElement("li");
    li.className = `chat-item ${session.id === activeSessionId ? "active" : ""}`;

    const span = document.createElement("span");
    span.className = "chat-item-title";
    span.textContent = session.pinned ? `📌 ${session.title}` : session.title;
    span.onclick = () => {
      activeSessionId = session.id;
      renderSidebar();
      renderActiveChat();
      document.getElementById("sidebar")?.classList.remove("open");
    };

    const actions = document.createElement("div");
    actions.className = "chat-actions";

    const pinBtn = document.createElement("button");
    pinBtn.className = "mini-action";
    pinBtn.title = session.pinned ? "Unpin" : "Pin chat";
    pinBtn.textContent = session.pinned ? "📍" : "📌";
    pinBtn.onclick = (e) => {
      e.stopPropagation();
      session.pinned = !session.pinned;
      saveSessions();
      renderSidebar();
    };

    const delBtn = document.createElement("button");
    delBtn.className = "mini-action";
    delBtn.title = "Delete chat";
    delBtn.textContent = "✕";
    delBtn.onclick = (e) => {
      e.stopPropagation();
      sessions = sessions.filter((s) => s.id !== session.id);
      if (activeSessionId === session.id) activeSessionId = sessions[0]?.id || null;
      if (!activeSessionId) createNewSession();
      else {
        saveSessions();
        renderSidebar();
        renderActiveChat();
      }
    };

    actions.append(pinBtn, delBtn);
    li.append(span, actions);
    return li;
  };

  pinned.forEach((s) => pinnedList.appendChild(buildItem(s)));
  unpinned.forEach((s) => historyList.appendChild(buildItem(s)));
}

function renderActiveChat() {
  const session = getActiveSession();
  chatBox.innerHTML = WELCOME_HTML;
  if (!session) return;

  session.messages.forEach((m) => {
    appendBubble(m.role, m.text, false, m.attachment || null);
  });
}

function appendBubble(role, text, saveToSession = true, attachment = null) {
  const div = document.createElement("div");
  div.className = `message ${role === "user" ? "user-message" : "ai-message"}`;

  if (attachment) {
    if (attachment.mimeType && attachment.mimeType.startsWith("image/") && attachment.dataUrl) {
      const img = document.createElement("img");
      img.src = attachment.dataUrl;
      img.alt = attachment.name;
      img.className = "chat-thumb";
      div.appendChild(img);
    } else {
      const tag = document.createElement("div");
      tag.className = "chat-file-tag";
      tag.textContent = `📄 ${attachment.name}`;
      div.appendChild(tag);
    }
  }

  if (text) {
    const p = document.createElement("div");
    p.textContent = text;
    div.appendChild(p);
  }

  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;

  if (saveToSession) {
    let session = getActiveSession();
    if (!session) {
      createNewSession();
      session = getActiveSession();
    }
    if (role === "user" && session.messages.length === 0) {
      const baseTitle = text || attachment?.name || "New Conversation";
      session.title = baseTitle.slice(0, 26) + (baseTitle.length > 26 ? "..." : "");
    }
    session.messages.push({
      role,
      text,
      attachment: attachment ? { name: attachment.name, mimeType: attachment.mimeType } : null
    });
    saveSessions();
    renderSidebar();
  }
}

function handleAppAction(rawText) {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  // 1. Open WhatsApp (or pre-fill a message)
  if (lower.includes("whatsapp")) {
    const msgMatch = text.match(/(?:send|message|say|tell)\s+(.+?)(?:\s+on\s+whatsapp|$)/i);
    const prefill = msgMatch ? encodeURIComponent(msgMatch[1].trim()) : "";
    const url = prefill ? `https://wa.me/?text=${prefill}` : "https://wa.me/";
    appendBubble("ai", "Opening WhatsApp...", true);
    speakText("Opening WhatsApp");
    window.open(url, "_blank");
    return true;
  }

  // 2. Open YouTube (or search/play a video)
  if (lower.includes("youtube")) {
    const query = text
      .replace(/open\s+youtube/gi, "")
      .replace(/(?:search|play|watch|on\s+youtube|in\s+youtube)/gi, "")
      .trim();
    const url = query
      ? `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`
      : "https://www.youtube.com";
    appendBubble("ai", query ? `Opening YouTube for "${query}"...` : "Opening YouTube...", true);
    speakText(query ? `Opening YouTube for ${query}` : "Opening YouTube");
    window.open(url, "_blank");
    return true;
  }

  // 3. Order / Buy items (opens item search & hands checkout/payment to user)
  if (/^(?:order|buy|shop)\b/i.test(lower)) {
    const item = text.replace(/^(?:order|buy|shop)\s+/i, "").trim();
    if (item) {
      const url = `https://www.amazon.in/s?k=${encodeURIComponent(item)}`;
      appendBubble(
        "ai",
        `Opening "${item}" so you can review and complete the payment safely.`,
        true
      );
      speakText(`Opening ${item}. Please complete your payment on the checkout screen.`);
      window.open(url, "_blank");
      return true;
    }
  }

  return false;
}

async function sendMessage(customText = null) {
  const rawMessage = (customText !== null ? customText : userInput.value).trim();
  const filePayload = selectedFile ? { ...selectedFile } : null;

  if (!rawMessage && !filePayload) return;

  userInput.value = "";
  clearAttachment();
  appendBubble("user", rawMessage, true, filePayload);

  if (rawMessage && handleAppAction(rawMessage)) {
    return;
  }

  statusText.textContent = "ANII is thinking...";

  const selectedLang = langSelect.value;

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: rawMessage,
        language: selectedLang === "auto" ? "auto-detect matching the user's language" : selectedLang,
        file: filePayload
          ? { name: filePayload.name, mimeType: filePayload.mimeType, base64: filePayload.base64 }
          : null
      })
    });

    const data = await res.json();
    const reply = data.reply || "Sorry, no reply received.";
    appendBubble("ai", reply, true);
    speakText(reply);
  } catch (err) {
    appendBubble("ai", "Unable to reach ANII server. Make sure node server.js is running.", false);
  } finally {
    statusText.textContent =
      "Tap the orb or speak in any of 125+ world languages — ANII auto-detects & replies!";
  }
}

function applyThemeColor(hex, save = true) {
  if (!hex || !hex.startsWith("#") || hex.length !== 7) return;
  const clean = hex.replace("#", "");
  const num = parseInt(clean, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;

  const root = document.documentElement;
  root.style.setProperty("--accent", hex);
  root.style.setProperty("--accent-r", r);
  root.style.setProperty("--accent-g", g);
  root.style.setProperty("--accent-b", b);

  if (themeColorInput) themeColorInput.value = hex.toLowerCase();
  if (hexCodeText) hexCodeText.textContent = hex.toUpperCase();

  swatches.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.color.toLowerCase() === hex.toLowerCase());
  });

  if (save) localStorage.setItem("anii_custom_theme", hex);
}

function toggleMic() {
  if (!recognition) {
    statusText.textContent = "Speech recognition requires Chrome, Edge, or Safari.";
    return;
  }
  if (isListening) {
    recognition.stop();
  } else {
    recognition.lang = langSelect.value === "auto" ? "en-IN" : langSelect.value;
    recognition.start();
  }
}

micBtn.addEventListener("click", toggleMic);
micOrbBtn.addEventListener("click", toggleMic);

privateBtn.addEventListener("click", () => {
  isPrivateSilent = !isPrivateSilent;
  privateBtn.classList.toggle("active", isPrivateSilent);
  privateBtn.textContent = isPrivateSilent ? "🔇" : "🔊";
  if (isPrivateSilent && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
});

speakerSelect.addEventListener("change", () => {
  localStorage.setItem("anii_speaker_voice", speakerSelect.value);
  speakText(`Voice switched to ${speakerSelect.options[speakerSelect.selectedIndex].text.replace(/^[^a-zA-Z]+/, "")}`);
});

langSelect.addEventListener("change", () => {
  localStorage.setItem("anii_selected_lang", langSelect.value);
});

newChatBtn.addEventListener("click", createNewSession);

swatches.forEach((btn) => {
  btn.addEventListener("click", () => applyThemeColor(btn.dataset.color, true));
});

themeColorInput.addEventListener("input", (e) => {
  applyThemeColor(e.target.value, true);
});

sendBtn.addEventListener("click", () => sendMessage());
userInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    sendMessage();
  }
});

window.addEventListener("DOMContentLoaded", () => {
  loadVoices();
  const savedColor = localStorage.getItem("anii_custom_theme") || "#10B981";
  applyThemeColor(savedColor, false);

  const savedLang = localStorage.getItem("anii_selected_lang") || "auto";
  langSelect.value = savedLang;

  const savedSpeaker = localStorage.getItem("anii_speaker_voice") || "priya";
  speakerSelect.value = savedSpeaker;

  if (sessions.length === 0) {
    createNewSession();
  } else {
    activeSessionId = sessions[0].id;
    renderSidebar();
    renderActiveChat();
  }
});
