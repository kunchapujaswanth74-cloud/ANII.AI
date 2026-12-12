function handleAppAction(rawText) {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  // 1. Open WhatsApp (or send a message)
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

  // 3. Order / Buy items (opens search & hands checkout/payment to user)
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
