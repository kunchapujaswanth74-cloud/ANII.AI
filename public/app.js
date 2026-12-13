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
    var a = document
