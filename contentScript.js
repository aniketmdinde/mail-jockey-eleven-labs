// contentScript.js
(function () {
    if (window.__newsletter_rj_injected) {
      return;
    }
    window.__newsletter_rj_injected = true;
  
    // Create floating button
    const btn = document.createElement("div");
    btn.id = "newsletter-rj-floating-btn";
    btn.title = "Newsletter RJ";
    btn.textContent = "📻";
    document.body.appendChild(btn);
  
    // Create drawer
    const drawer = document.createElement("div");
    drawer.id = "newsletter-rj-drawer";
    drawer.innerHTML = `
      <div class="nrj-header">
        <span>Today's Newsletters Radio</span>
        <button id="nrj-close" class="nrj-close-btn">✕</button>
      </div>
      <div class="nrj-content">
        <button id="nrj-fetch" class="nrj-fetch-btn">Fetch & Play</button>
        <div id="nrj-status" class="nrj-status"></div>
        <div id="nrj-list" class="nrj-list"></div>
        <audio id="nrj-audio" controls style="width: 100%; margin-top: 10px;"></audio>
      </div>
    `;
    document.body.appendChild(drawer);
  
    const listEl = drawer.querySelector("#nrj-list");
    const audioEl = drawer.querySelector("#nrj-audio");
    const statusEl = drawer.querySelector("#nrj-status");
  
    // Toggle drawer
    btn.addEventListener("click", () => {
      drawer.classList.toggle("nrj-open");
    });
  
    drawer.querySelector("#nrj-close").addEventListener("click", () => {
      drawer.classList.remove("nrj-open");
    });
  
    drawer.querySelector("#nrj-fetch").addEventListener("click", () => {
      statusEl.textContent = "Loading newsletters...";
      listEl.innerHTML = "";
      audioEl.src = "";
  
      chrome.runtime.sendMessage(
        { type: "FETCH_TODAYS_NEWSLETTERS" },
        async (res) => {
          if (chrome.runtime.lastError) {
            statusEl.textContent =
              "Error: " + chrome.runtime.lastError.message;
            return;
          }
  
          if (!res || !res.success) {
            statusEl.textContent =
              "Failed to fetch: " + (res?.error || "Unknown error");
            return;
          }
  
          const newsletters = res.newsletters || [];
          if (!newsletters.length) {
            statusEl.textContent = "No newsletters found for today.";
            return;
          }
  
          statusEl.textContent = `Found ${newsletters.length} newsletter(s). Generating audio...`;
  
          // Render list with per-item play buttons
          listEl.innerHTML = "";
          newsletters.forEach((n, i) => {
            const item = document.createElement("div");
            item.className = "nrj-item";
            item.innerHTML = `
              <div class="nrj-row">
                <div>
                  <div class="nrj-subject">${escapeHtml(n.subject)}</div>
                  <div class="nrj-from">${escapeHtml(n.from)}</div>
                </div>
                <button class="nrj-play-btn">▶ Play</button>
              </div>
              <div class="nrj-item-status"></div>
            `;

            const playBtn = item.querySelector(".nrj-play-btn");
            const itemStatus = item.querySelector(".nrj-item-status");

            playBtn.addEventListener("click", async () => {
              statusEl.textContent = `Generating audio for newsletter ${
                i + 1
              }...`;
              itemStatus.textContent = "Generating...";
              playBtn.disabled = true;
              try {
                const text = buildNewsletterScript(n, i);
                const audioUrl = await generateElevenLabsAudioFromLongText(
                  text
                );
                statusEl.textContent = `Playing newsletter ${i + 1}...`;
                itemStatus.textContent = "Playing";
                audioEl.src = audioUrl;
                audioEl.play().catch(() => {
                  itemStatus.textContent =
                    "Audio ready. Press play if it didn't start automatically.";
                });
              } catch (e) {
                console.error(e);
                statusEl.textContent =
                  "Failed to generate audio: " + e.message;
                itemStatus.textContent = "Error: " + e.message;
              } finally {
                playBtn.disabled = false;
              }
            });

            listEl.appendChild(item);
          });

          statusEl.textContent =
            "Select a newsletter and press Play to generate audio.";
        }
      );
    });
  
    /**
     * ElevenLabs TTS integration
     * NOTE: This exposes your API key in the extension – better to proxy via your backend in production.
     */
    function buildNewsletterScript(n, idx) {
      const intro =
        "Good day! This is your browser radio jockey, bringing you today's newsletter.";
      const outro = "That's all for now. Stay tuned for more updates.";
      const body = `Newsletter ${idx + 1}. From ${n.from}. Subject: ${
        n.subject
      }. ${n.body}`;
      return `${intro}\n\n${body}\n\n${outro}`;
    }

    async function generateElevenLabsAudioFromLongText(text) {
      const MAX_CHARS = 9500; // keep under API 10k limit
      const chunks = chunkText(text, MAX_CHARS);
      const blobs = [];

      for (const chunk of chunks) {
        const blob = await generateElevenLabsAudio(chunk);
        blobs.push(blob);
      }

      const merged = new Blob(blobs, { type: "audio/mpeg" });
      return URL.createObjectURL(merged);
    }

    function chunkText(str, max) {
      const parts = [];
      let remaining = str.trim();
      while (remaining.length > max) {
        // try to break on a sentence end before the limit
        const slice = remaining.slice(0, max);
        const lastBreak =
          slice.lastIndexOf(". ") > 0 ? slice.lastIndexOf(". ") + 1 : max;
        parts.push(remaining.slice(0, lastBreak).trim());
        remaining = remaining.slice(lastBreak).trim();
      }
      if (remaining) parts.push(remaining);
      return parts;
    }

    async function generateElevenLabsAudio(text) {
      const ELEVEN_API_KEY = "sk_f9cde3ffdb01a8c24f0fa12ffb14db51a614c84f9c99d30e"; // TODO: move to backend for security
      // Default ElevenLabs voice (Rachel) from docs: https://api.elevenlabs.io/docs
      const VOICE_ID = "21m00Tcm4TlvDq8ikWAM";
  
      const url = `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}`;
  
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "xi-api-key": ELEVEN_API_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          text,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.4,
            similarity_boost: 0.8,
            style: 0.75,
            use_speaker_boost: true
          }
        })
      });
  
      if (!res.ok) {
        const t = await res.text().catch(() => "");
        throw new Error("ElevenLabs API error: " + t);
      }
  
      const blob = await res.blob();
      return blob;
    }
  
    function escapeHtml(str) {
      return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }
  })();
  