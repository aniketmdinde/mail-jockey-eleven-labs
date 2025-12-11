# Newsletter Radio Jockey (Chrome Extension)

Reads your latest Gmail newsletters in a playful radio-jockey style. Supports conversational voice interaction (Web Speech) and ElevenLabs TTS for natural audio.

## Features
- OAuth with Google to read today’s newsletters (top 10).
- Floating UI on any page; drawer lists newsletters with per-item Play.
- Conversational intro: enumerates subjects and listens for your spoken choice; interrupts TTS when you speak.
- ElevenLabs TTS with chunking to stay within 10k char limits.

## External APIs & Permissions
- **Gmail API** (`https://www.googleapis.com/gmail/v1/users/me`): list/read messages after OAuth (`https://www.googleapis.com/auth/gmail.readonly` scope). Uses `chrome.identity.getAuthToken`.
- **ElevenLabs Text-to-Speech API** (`https://api.elevenlabs.io/v1/text-to-speech/{voice_id}`): generates audio for newsletter content. Requires `xi-api-key` header and a valid `voice_id`.
  - Default voice: `21m00Tcm4TlvDq8ikWAM` (Rachel).
  - Model: `eleven_multilingual_v2`; voice_settings tuned for stability/similarity/style.
  - Client-side chunking (~9.5k chars) to respect 10k request limit; blobs merged to one audio URL.
- **Web Speech API (browser)**: speech recognition for voice choice; falls back to a prompt if unavailable.
- **Chrome extension permissions**: `identity`, `scripting`, `storage`, `host_permissions` for Gmail/ElevenLabs, and `microphone` for speech input.

## Setup
1) Clone/download this repository.  
2) In Chrome/Edge, go to `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select this folder.  
3) Ensure you have a valid ElevenLabs API key (replace placeholder in `contentScript.js` for production).  

## Usage
1) Click the extension icon → **Sign in with Google** (grants Gmail read-only).  
2) Open Gmail (or any page), click the floating 📻 button.  
3) The drawer opens, fetches today’s top 10 newsletters, greets you, reads subjects, and listens for your spoken choice. You can also click **▶ Play** beside any newsletter.  
4) Audio plays via ElevenLabs; speech recognition interrupts if you start talking during TTS.  

## Files of Interest
- `manifest.json` – permissions, OAuth client, resources.  
- `background.js` – Gmail fetch/parsing (top 10).  
- `contentScript.js` – floating UI, conversation flow, TTS calls, speech recognition.  
- `styles.css` – drawer, chat UI, mic indicator, buttons.  
- `popup.js/html` – login trigger to obtain Gmail access.  

## Notes
- API keys in client code are for demo only; proxy or secure storage is recommended for production.  
- Speech recognition depends on browser support; falls back to text prompt where unsupported.  


