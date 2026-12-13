(function () {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(function () {});
  }

  var muted = false;
  var listening = false;
  var wakeMode = false;
  var currentFile = null;
  var chats = [];
  var currentId = null;

  var messagesEl = document.getElementById("messages");
  var queryInput = document.getElementById("query-input");
  var statusEl = document.getElementById("status");
  var langSelect = document.getElementById("lang-select");
  var voiceSelect = document.getElementById("voice-select");
  var muteBtn = document.getElementById("mute-btn");
  var wakeBtn = document.getElementById("wake-btn");
  var orbBtn = document.getElementById("orb-btn");
  var sidebar = document.getElementById("sidebar");

  function setStatus(text) {
    if (statusEl) statusEl.textContent = text;
  }

  // 1. Theme Colors (Live Preview + Save)
  function applyTheme(hex) {
    if (!hex || hex.charAt(0) !== "#" || hex.length !== 7) return;
    var num = parseInt(hex.slice(1), 16);
    var r = (num >> 16) & 255;
    var g = (num >> 8) & 255;
    var b = num & 255;

    document.documentElement.style.setProperty("--accent", hex);
    document.documentElement.style.setProperty("--accent-soft", "rgba(" + r + "," + g + "," + b + ",0.18)");

    var picker = document.getElementById("color-picker");
    var label = document.getElementById("hex-label");
    if (picker) picker.value = hex.toLowerCase();
    if (label) label.textContent = hex.toUpperCase();

    try { localStorage.setItem("anii_theme_hex", hex); } catch (e) {}
  }

  // 2. Download Chat (.txt file)
  function downloadChat() {
    var active = chats.find(function (x) { return x.id === currentId; });
    var lines = ["ANII AI Chat Export - " + new Date().toLocaleString(), "----------------------------------------"];

    if (active && active.items.length > 0) {
      active.items.forEach(function (m) {
        lines.push((m.role === "user" ? "You: " : "ANII AI: ") + m.text);
        lines.push("");
      });
    } else if (messagesEl && messagesEl.innerText.trim()) {
      lines.push(messagesEl.innerText.trim());
    } else {
      setStatus("Nothing to download yet — send a message first!");
      return;
    }

    var blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "ANII-AI-Chat-" + Date.now() + ".txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatus("Chat downloaded!");
  }

  // 3. Speaker Voice Output
  function speak(text) {
    if (muted || !("speechSynthesis" in window)) return;
    try {
      var synth = window.speechSynthesis;
      synth.cancel();
      if (synth.paused) synth.resume();

      var clean = String(text).replace(/[*#_`]/g, "").trim();
      if (!clean) return;

      var utter = new SpeechSynthesisUtterance(clean);
      utter.lang = clean.charCodeAt(0) > 255 ? "te-IN" : "en-IN";
      var v = voiceSelect ? voiceSelect.value : "priya";
      utter.pitch = v === "arjun" ? 0.85 : v === "vikram" ? 0.95 : 1.15;
      utter.rate = 1.02;
      synth.speak(utter);
    } catch (e) {}
  }

  // 4. Chat History & Message Bubbles
  function saveChats() {
    try { localStorage.setItem("anii_chat_history", JSON.stringify(chats)); } catch (e) {}
  }

  function renderHistory() {
    var list = document.getElementById("history-list");
    if (!list) return;
    list.innerHTML = "";
    chats.forEach(function (c) {
      var li = document.createElement("li");
      li.className = "history-item" + (c.id === currentId ? " active" : "");
      li.textContent = c.title;
      li.onclick = function () {
        currentId = c.id;
        renderHistory();
        messagesEl.innerHTML = "";
        c.items.forEach(function (m) { addBubble(m.role, m.text, false); });
        if (sidebar) sidebar.classList.remove("open");
      };
      list.appendChild(li);
    });
  }

  function newChat() {
    var id = "chat_" + Date.now();
    chats.unshift({ id: id, title: "New Chat", items: [] });
    currentId = id;
    saveChats();
    renderHistory();
    if (messagesEl) {
      messagesEl.innerHTML = '<div class="bubble ai">Hello! Ask ANII anything below.</div>';
    }
    if (sidebar) sidebar.classList.remove("open");
  }

  function addBubble(role, text, save, url, label) {
    if (!messagesEl) return;
    var div = document.createElement("div");
    div.className = "bubble " + role;
    div.textContent = text;

    if (url) {
      var br = document.createElement("br");
      var a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = label || "Open Link ↗";
      div.appendChild(br);
      div.appendChild(a);
    }

    messagesEl.appendChild(div);
    div.scrollIntoView({ behavior: "smooth", block: "end" });

    if (save) {
      var active = chats.find(function (x) { return x.id === currentId; });
      if (!active) {
        var id = "chat_" + Date.now();
        active = { id: id, title: text.slice(0, 24), items: [] };
        chats.unshift(active);
        currentId = id;
      } else if (role === "user" && active.items.length === 0) {
        active.title = text.slice(0, 24);
      }
      active.items.push({ role: role, text: text });
      saveChats();
      renderHistory();
    }
  }

  // 5. Quick App Commands
  function runAction(raw) {
    var low = raw.toLowerCase().trim();
    if (low === "hey anii" || low === "hey annie" || low === "hi anii") {
      setStatus("What do you want to do now?");
      speak("What do you want to do now?");
      return true;
    }
    if (low.indexOf("call ") === 0) {
      var num = raw.replace(/[^0-9+]/g, "");
      addBubble("ai", "Calling " + num + "...", true);
      speak("Calling " + num);
      window.location.href = "tel:" + num;
      return true;
    }
    if (low.indexOf("whatsapp") !== -1) {
      addBubble("ai", "Opening WhatsApp...", true, "https://wa.me/", "Open WhatsApp ↗");
      speak("Opening WhatsApp");
      window.open("https://wa.me/", "_blank");
      return true;
    }
    if (low.indexOf("google") !== -1 || low.indexOf("search ") === 0) {
      var q = raw.replace(/open google/i, "").replace(/search/i, "").trim();
      var gUrl = q ? "https://www.google.com/search?q=" + encodeURIComponent(q) : "https://www.google.com";
      addBubble("ai", q ? "Searching Google for " + q : "Opening Google...", true, gUrl, "Open Google ↗");
      speak(q ? "Searching Google for " + q : "Opening Google");
      window.open(gUrl, "_blank");
      return true;
    }
    if (low.indexOf("youtube") !== -1) {
      var yq = raw.replace(/open youtube/i, "").replace(/search|play/i, "").trim();
      var yUrl = yq ? "https://www.youtube.com/results?search_query=" + encodeURIComponent(yq) : "https://www.youtube.com";
      addBubble("ai", yq ? "Opening YouTube for " + yq : "Opening YouTube...", true, yUrl, "Open YouTube ↗");
      speak(yq ? "Opening YouTube for " + yq : "Opening YouTube");
      window.open(yUrl, "_blank");
      return true;
    }
    if (low.indexOf("order food") === 0) {
      addBubble("ai", "Opening Swiggy food order page. Please complete your payment.", true, "https://www.swiggy.com", "Open Swiggy ↗");
      speak("Opening Swiggy food order page.");
      window.open("https://www.swiggy.com", "_blank");
      return true;
    }
    if (low.indexOf("order") === 0) {
      var item = raw.slice(5).trim();
      var aUrl = item ? "https://www.amazon.in/s?k=" + encodeURIComponent(item) : "https://www.amazon.in";
      addBubble("ai", "Opening order page. Please complete your payment.", true, aUrl, "Open Amazon ↗");
      speak("Opening order page");
      window.open(aUrl, "_blank");
      return true;
    }
    return false;
  }

  // 6. Send Message Handler (Chat Bar + Send Button + Voice)
  function sendMessage(spokenText) {
    var text = (typeof spokenText === "string" ? spokenText : (queryInput ? queryInput.value : "")).trim();
    var file = currentFile;

    if (!text && !file) {
      setStatus("Please type a message first!");
      return;
    }

    if (queryInput) queryInput.value = "";
    currentFile = null;
    var fileBar = document.getElementById("file-bar");
    var fileInput = document.getElementById("file-input");
    if (fileBar) fileBar.style.display = "none";
    if (fileInput) fileInput.value = "";

    addBubble("user", text || file.name, true);

    if (text && runAction(text)) return;

    setStatus("ANII is thinking...");
    fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: text,
        language: langSelect ? langSelect.value : "auto",
        file: file
      })
    })
      .then(function (res) {
        return res.text().then(function (raw) {
          try {
            return JSON.parse(raw);
          } catch (e) {
            return { error: "Server response (" + res.status + "): " + raw.slice(0, 120) };
          }
        });
      })
      .then(function (data) {
        var reply = data.reply || data.error || "No reply received.";
        addBubble("ai", reply, true);
        speak(reply);
        setStatus("Tap the chat bar below to ask ANII, or tap the logo to speak!");
      })
      .catch(function (err) {
        addBubble("ai", "Connection error: " + err.message, false);
        setStatus("Error sending message.");
      });
  }

  // Bind All UI Controls
  var chatForm = document.getElementById("chat-form");
  if (chatForm) {
    chatForm.addEventListener("submit", function (e) {
      e.preventDefault();
      sendMessage();
    });
  }

  var sendBtn = document.getElementById("send-btn");
  if (sendBtn) {
    sendBtn.addEventListener("click", function (e) {
      e.preventDefault();
      sendMessage();
    });
  }

  var colorPicker = document.getElementById("color-picker");
  if (colorPicker) {
    colorPicker.addEventListener("input", function (e) { applyTheme(e.target.value); });
    colorPicker.addEventListener("change", function (e) { applyTheme(e.target.value); });
  }

  document.querySelectorAll(".dot").forEach(function (dot) {
    dot.addEventListener("click", function () {
      applyTheme(dot.getAttribute("data-color"));
    });
  });

  var dlBtn = document.getElementById("download-chat-btn");
  var headerDlBtn = document.getElementById("header-download-btn");
  if (dlBtn) dlBtn.addEventListener("click", downloadChat);
  if (headerDlBtn) headerDlBtn.addEventListener("click", downloadChat);

  var newChatBtn = document.getElementById("new-chat-btn");
  if (newChatBtn) newChatBtn.addEventListener("click", newChat);

  var openSideBtn = document.getElementById("open-sidebar-btn");
  var closeSideBtn = document.getElementById("close-sidebar-btn");
  if (openSideBtn && sidebar) openSideBtn.addEventListener("click", function () { sidebar.classList.add("open"); });
  if (closeSideBtn && sidebar) closeSideBtn.addEventListener("click", function () { sidebar.classList.remove("open"); });

  if (muteBtn) {
    muteBtn.addEventListener("click", function () {
      muted = !muted;
      muteBtn.textContent = muted ? "🔇" : "🔊";
      if (muted && "speechSynthesis" in window) window.speechSynthesis.cancel();
    });
  }

  var testBtn = document.getElementById("test-btn");
  if (testBtn) {
    testBtn.addEventListener("click", function () {
      muted = false;
      if (muteBtn) muteBtn.textContent = "🔊";
      addBubble("ai", "Speaker test: ANII AI voice is active.", false);
      speak("Speaker test: ANII AI voice is active.");
    });
  }

  var attachBtn = document.getElementById("attach-btn");
  var fileInputEl = document.getElementById("file-input");
  var removeFileBtn = document.getElementById("remove-file-btn");
  if (attachBtn && fileInputEl) attachBtn.addEventListener("click", function () { fileInputEl.click(); });
  if (removeFileBtn) {
    removeFileBtn.addEventListener("click", function () {
      currentFile = null;
      if (fileInputEl) fileInputEl.value = "";
      document.getElementById("file-bar").style.display = "none";
    });
  }
  if (fileInputEl) {
    fileInputEl.addEventListener("change", function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        currentFile = { name: f.name, mimeType: f.type || "application/octet-stream", base64: reader.result.split(",")[1] };
        document.getElementById("file-name").textContent = "📎 " + f.name;
        document.getElementById("file-bar").style.display = "flex";
      };
      reader.readAsDataURL(f);
    });
  }

  // Speech Recognition
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var rec = null;
  if (SR) {
    rec = new SR();
    rec.continuous = false;
    rec.interimResults = false;
    rec.onstart = function () {
      listening = true;
      if (orbBtn) orbBtn.classList.add("listening");
      setStatus("Listening...");
    };
    rec.onresult = function (e) {
      var spoken = e.results[0][0].transcript.trim();
      if (spoken) sendMessage(spoken);
    };
    rec.onend = function () {
      listening = false;
      if (orbBtn) orbBtn.classList.remove("listening");
      if (wakeMode) {
        setTimeout(function () { if (wakeMode && !listening) { try { rec.start(); } catch (e) {} } }, 400);
      } else {
        setStatus("Tap the chat bar below to ask ANII, or tap the logo to speak!");
      }
    };
  }

  function toggleVoice() {
    if (!rec) { setStatus("Voice mic requires Chrome."); return; }
    if (listening) rec.stop();
    else {
      rec.lang = langSelect && langSelect.value === "Telugu" ? "te-IN" : "en-IN";
      try { rec.start(); } catch (e) {}
    }
  }

  if (orbBtn) orbBtn.addEventListener("click", toggleVoice);
  var micBtn = document.getElementById("mic-btn");
  if (micBtn) micBtn.addEventListener("click", toggleVoice);

  if (wakeBtn) {
    wakeBtn.addEventListener("click", function () {
      if (!rec) { setStatus("Voice mic requires Chrome."); return; }
      wakeMode = !wakeMode;
      wakeBtn.textContent = wakeMode ? "🎤 Hey ANII: ON" : "🎤 Hey ANII: OFF";
      wakeBtn.classList.toggle("active", wakeMode);
      if (wakeMode && !listening) { try { rec.start(); } catch (e) {} }
      else if (!wakeMode && listening) rec.stop();
    });
  }

  // Initialize Theme & History
  try {
    var savedChats = JSON.parse(localStorage.getItem("anii_chat_history") || "[]");
    if (Array.isArray(savedChats)) chats = savedChats;
  } catch (e) {}

  applyTheme(localStorage.getItem("anii_theme_hex") || "#10B981");

  if (chats.length === 0) {
    newChat();
  } else {
    currentId = chats[0].id;
    renderHistory();
    chats[0].items.forEach(function (m) { addBubble(m.role, m.text, false); });
  }
})();
