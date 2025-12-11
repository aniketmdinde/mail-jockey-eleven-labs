// background.js

const GMAIL_API_BASE = "https://www.googleapis.com/gmail/v1/users/me";

/**
 * Get an OAuth token (interactive first time).
 */
async function getAuthTokenInteractive() {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive: true }, (token) => {
      if (chrome.runtime.lastError || !token) {
        return reject(chrome.runtime.lastError || new Error("No token"));
      }
      resolve(token);
    });
  });
}

/**
 * Fetch today's newsletter-like emails.
 * You can tweak the query to better match your newsletters.
 */
async function fetchTodaysNewsletters() {
  const token = await getAuthTokenInteractive();

  // Start of today (local)
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const afterEpoch = Math.floor(today.getTime() / 1000);

  // Gmail query examples:
  //  - after:timestamp category:promotions
  //  - label:newsletters
  // Adjust according to what works for you.
  const query = `after:${afterEpoch} category:promotions`;

  const listUrl = `${GMAIL_API_BASE}/messages?q=${encodeURIComponent(query)}`;

  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!listRes.ok) {
    const text = await listRes.text().catch(() => "");
    throw new Error("Failed to list messages: " + text);
  }

  const listData = await listRes.json();
  // Limit to top 10 results (API returns newest first)
  const messages = (listData.messages || []).slice(0, 10);

  const fullMessages = [];
  for (const m of messages) {
    const msgUrl = `${GMAIL_API_BASE}/messages/${m.id}?format=full`;
    const msgRes = await fetch(msgUrl, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!msgRes.ok) continue;
    const msg = await msgRes.json();
    fullMessages.push(parseGmailMessage(msg));
  }

  return fullMessages;
}

/**
 * Parse Gmail message to {id, subject, from, body}
 */
function parseGmailMessage(msg) {
  const headers = msg.payload?.headers || [];
  const subject =
    headers.find((h) => h.name === "Subject")?.value || "(No subject)";
  const from = headers.find((h) => h.name === "From")?.value || "(Unknown)";

  const body = getBodyFromPayload(msg.payload);
  const cleaned = cleanEmailBody(body);

  return { id: msg.id, subject, from, body: cleaned };
}

/**
 * Extract text body from Gmail payload.
 */
function getBodyFromPayload(payload) {
  if (!payload) return "";

  if (payload.parts && payload.parts.length) {
    // Try text/plain parts first
    for (const part of payload.parts) {
      if (
        (part.mimeType === "text/plain" ||
          part.mimeType === "text/html") &&
        part.body &&
        part.body.data
      ) {
        return decodeBase64(part.body.data);
      }
    }
    // Fallback: recurse into first part
    return getBodyFromPayload(payload.parts[0]);
  }

  if (payload.body && payload.body.data) {
    return decodeBase64(payload.body.data);
  }

  return "";
}

/**
 * Gmail uses URL-safe base64.
 */
function decodeBase64(str) {
  try {
    str = str.replace(/-/g, "+").replace(/_/g, "/");
    return decodeURIComponent(escape(atob(str)));
  } catch (e) {
    console.error("Base64 decode error", e);
    return "";
  }
}

/**
 * Clean up email body a bit to be read by TTS.
 */
function cleanEmailBody(text) {
  return text
    .replace(/https?:\/\/\S+/g, "") // remove URLs
    .replace(/Unsubscribe.*$/i, "") // crude unsubscribe/footer removal
    .replace(/\s{2,}/g, " ") // collapse spaces
    .replace(/=20/g, " ") // quoted-printable artifacts
    .replace(/=\r?\n/g, "") // soft line breaks
    .trim();
}

/**
 * Listen for messages from popup/contentScript.
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "FETCH_TODAYS_NEWSLETTERS") {
    fetchTodaysNewsletters()
      .then((newsletters) => sendResponse({ success: true, newsletters }))
      .catch((err) => {
        console.error(err);
        sendResponse({ success: false, error: err.message || String(err) });
      });
    return true; // keep sendResponse alive (async)
  }
});
