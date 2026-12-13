(function () {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations().then(function (regs) {
      regs.forEach(function (r) { r.unregister(); });
    });
  }

  var isMuted = false;
  var isListening = false;
  var wakeEnabled = false;
  var selectedFile = null;

  function byIds(ids) {
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el) return el;
    }
    return null;
  }

  function getInputBox() {
    return byIds(["msg", "query-input", "user-input"]) || document.querySelector("input[type='text'], input[type='search']");
  }

  function getChatBox() {
    return byIds(["chat", "chat-box", "messages"]);
  }

  function getStatusBox() {
    return byIds(["status", "status-text"]);
  }

  function getLangSelect() {
    return byIds(["lang", "language-select", "lang-select"]);
  }

  function setStatus(text) {
    var st = getStatusBox();
    if (st) st.textContent = text;
  }

  function addBubble(role, text, linkUrl, linkLabel) {
    var chat = getChatBox();
    if (!chat) return;

    var div = document.createElement("div");
    div.className = role === "user" ? "msg user user-message" : "msg ai ai-message";
    div.textContent = text;

    if (linkUrl) {
      var br = document.createElement("br");
      var a = document.createElement("a");
      a.href = linkUrl;
      a.target = "_blank";
      a.rel = "noopener";
      a.style.color = "#10B981";
      a.style.fontWeight = "700";
      a.textContent = linkLabel || "Open ↗";
      div.appendChild(br);
      div.appendChild(a);
    }

    chat.appendChild(div);
    div.scrollIntoView({ behavior: "smooth", block: "end" });
  }

  function speakText(text) {
    if (isMuted || !("speechSynthesis" in window)) return;
    try {
      var synth = window.speechSynthesis;
      synth.cancel();
      if (synth.paused) synth.resume();

      var clean = String(text).replace(/[*#_`]/g, "").trim();
      if (!clean) return;

      var utter = new SpeechSynthesisUtterance(clean);
      utter.lang = clean.charCodeAt(0) > 255 ? "te-IN" : "en-IN";
      utter.rate = 1.02;
      utter.pitch = 1.08;
      synth.speak(utter);
    } catch (e) {}
  }

  function handleQuickCommand(raw) {
    var low = raw.toLowerCase().trim();

    if (low === "hey anii" || low === "hey annie" || low === "hi anii") {
      setStatus("What do you want to do now?");
      speakText("What do you want to do now?");
      return true;
    }

    if (low.indexOf("call ") === 0) {
      var num = raw.replace(/[^0-9+]/g, "");
      addBubble("ai", "Calling " + num + "...");
      speakText("Calling " + num);
      window.location.href = "tel:" + num;
      return true;
    }

    if (low.indexOf("whatsapp") !== -1) {
      addBubble("ai", "Opening WhatsApp...", "https://wa.me/", "Tap to Open WhatsApp ↗");
      speakText("Opening WhatsApp");
      window.open("https://wa.me/", "_blank");
      return true;
    }

    if (low.indexOf("google") !== -1 || low.indexOf("search ") === 0) {
      var q = raw.replace(/open google/i, "").replace(/search/i, "").trim();
      var gUrl = q ? "https://www.google.com/search?q=" + encodeURIComponent(q) : "https://www.google.com";
      addBubble("ai", q ? "Searching Google for " + q : "Opening Google...", gUrl, "Tap to Open Google ↗");
      speakText(q ? "Searching Google for " + q : "Opening Google");
      window.open(gUrl, "_blank");
      return true;
    }

    if (low.indexOf("youtube") !== -1) {
      var yq = raw.replace(/open youtube/i, "").replace(/search|play/i, "").trim();
      var yUrl = yq ? "https://www.youtube.com/results?search_query=" + encodeURIComponent(yq) : "https://www.youtube.com";
      addBubble("ai", yq ? "Opening YouTube for " + yq : "Opening YouTube...", yUrl, "Tap to Open YouTube ↗");
      speakText(yq ? "Opening YouTube for " + yq : "Opening YouTube");
      window.open(yUrl, "_blank");
      return true;
    }

    if (low.indexOf("order food") === 0) {
      addBubble("ai", "Opening Swiggy food order page. Please complete your payment.", "https://www.swiggy.com", "Open Swiggy ↗");
      speakText("Opening Swiggy food order page.");
      window.open("https://www.swiggy.com", "_blank");
      return true;
    }

    if (low.indexOf("order") === 0) {
      var item = raw.slice(5).trim();
      var aUrl = item ? "https://www.amazon.in/s?k=" + encodeURIComponent(item) : "https://www.amazon.in";
      addBubble("ai", "Opening order page" + (item ? " for " + item : "") + ". Please complete your payment.", aUrl, "Open Amazon ↗");
      speakText("Opening order page");
      window.open(aUrl, "_blank");
      return true;
    }

    return false;
  }

  function sendMessage(overrideText) {
    var box = getInputBox();
    var text = (typeof overrideText === "string" ? overrideText : (box ? box.value : "")).trim();
    var file = selectedFile;

    if (!text && !file) {
      setStatus("Please type a message first!");
      return;
    }

    if (box) box.value = "";
    selectedFile = null;
    addBubble("user", text || file.name);

    if (text && handleQuickCommand(text)) return;

    setStatus("ANII is thinking...");
    var langEl = getLangSelect();

    fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: text,
        language: langEl ? langEl.value : "auto",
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
        addBubble("ai", reply);
        speakText(reply);
        setStatus("Ready — type a message and tap Send ▶");
      })
      .catch(function (err) {
        addBubble("ai", "Network error: " + err.message);
        setStatus("Error sending message.");
      });
  }

  // Expose globally in case inline onclick attributes call any of these names
  window.sendMessage = sendMessage;
  window.sendMsg = sendMessage;
  window.handleSend = sendMessage;

  function init() {
    var box = getInputBox();
    var sendBtn = byIds(["sendBtn", "send-btn"]) || document.querySelector(".send, .send-btn");
    var muteBtn = byIds(["muteBtn", "private-btn", "mute-btn"]);
    var testBtn = byIds(["testBtn", "test-btn"]);
    var clearBtn = byIds(["clearBtn", "new-chat-btn", "new-btn"]);
    var wakeBtn = byIds(["wakeBtn", "wake-btn"]);
    var micButtons = [
      document.getElementById("micBtn"),
      document.getElementById("mic-btn"),
      document.getElementById("mic-orb-btn"),
      document.getElementById("orb-btn")
    ].filter(Boolean);

    if (sendBtn) {
      sendBtn.onclick = function (e) {
        if (e && e.preventDefault) e.preventDefault();
        sendMessage();
      };
    }

    if (box) {
      box.onkeydown = function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          sendMessage();
        }
      };
    }

    var form = document.querySelector("form");
    if (form) {
      form.onsubmit = function (e) {
        e.preventDefault();
        sendMessage();
        return false;
      };
    }

    if (muteBtn) {
      muteBtn.onclick = function () {
        isMuted = !isMuted;
        muteBtn.textContent = isMuted ? "🔇 Off" : "🔊 On";
        if (isMuted && "speechSynthesis" in window) window.speechSynthesis.cancel();
      };
    }

    if (testBtn) {
      testBtn.onclick = function () {
        isMuted = false;
        if (muteBtn) muteBtn.textContent = "🔊 On";
        addBubble("ai", "Speaker test: ANII AI voice is active.");
        speakText("Speaker test: ANII AI voice is active.");
      };
    }

    if (clearBtn) {
      clearBtn.onclick = function () {
        var chat = getChatBox();
        if (chat) chat.innerHTML = '<div class="msg ai ai-message">New chat started!</div>';
      };
    }

    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    var rec = null;
    if (SR) {
      rec = new SR();
      rec.continuous = false;
      rec.interimResults = false;

      rec.onstart = function () {
        isListening = true;
        setStatus("Listening...");
      };

      rec.onresult = function (e) {
        var spoken = e.results[0][0].transcript.trim();
        if (spoken) sendMessage(spoken);
      };

      rec.onend = function () {
        isListening = false;
        if (wakeEnabled) {
          setTimeout(function () {
            if (wakeEnabled && !isListening) {
              try { rec.start(); } catch (e) {}
            }
          }, 400);
        } else {
          setStatus("Ready — type a message and tap Send ▶");
        }
      };
    }

    function toggleMic() {
      if (!rec) {
        setStatus("Voice mic requires Chrome.");
        return;
      }
      if (isListening) {
        rec.stop();
      } else {
        var langEl = getLangSelect();
        rec.lang = langEl && (langEl.value === "Telugu" || langEl.value === "te-IN") ? "te-IN" : "en-IN";
        try { rec.start(); } catch (e) {}
      }
    }

    micButtons.forEach(function (btn) {
      btn.onclick = toggleMic;
    });

    if (wakeBtn) {
      wakeBtn.onclick = function () {
        if (!rec) {
          setStatus("Voice mic requires Chrome.");
          return;
        }
        wakeEnabled = !wakeEnabled;
        wakeBtn.textContent = wakeEnabled ? "🎤 Hey ANII: ON" : "🎤 Hey ANII: OFF";
        wakeBtn.classList.toggle("active", wakeEnabled);
        if (wakeEnabled && !isListening) {
          try { rec.start(); } catch (e) {}
        } else if (!wakeEnabled && isListening) {
          rec.stop();
        }
      };
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
