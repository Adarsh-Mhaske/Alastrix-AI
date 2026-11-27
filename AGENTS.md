# Project rules (read before every task)

App: "Alastrix", an Electron desktop AI copilot overlay for interview
practice, sales calls, meetings, presentations, negotiation prep.

Stack (do not change): Electron + Electron Forge, plain JavaScript (no
TypeScript), CommonJS in main process, Lit for UI, Marked + Highlight.js.

Folder layout:
  src/main/        main process (window, hotkeys, IPC handlers, storage)
  src/preload/     preload script (only exposes a small IPC API)
  src/renderer/    UI (Lit components)
  src/providers/   gemini.js, groq.js,
  backend/         Express proxy (added later)

Hard rules:
- contextIsolation: true, nodeIntegration: false, always.
- Renderer never touches Node APIs; everything goes through preload IPC.
- Never hardcode or obfuscate API keys. Keys come from user settings,
  stored with Electron safeStorage. No plaintext fallback.
- Show REAL model IDs in the UI, no aliases.
- Show a visible recording indicator whenever mic/audio is captured.
- Do not spoof User-Agent or strip headers.
- Work on ONE step at a time. Do not build features from later steps.
  When the step is done, summarize what changed and STOP.
- Keep files small and commented. Ask me if something is ambiguous.
