<p align="center">
  <img src="./src/renderer/assets/alastrix-logo.png" alt="Alastrix" width="280" />
</p>

# Alastrix

**Alastrix** is a lightweight, dark-glass Electron desktop AI copilot overlay built for real-time interviews, meetings, sales calls, presentations, and negotiations. It stays always-on-top, excludes itself from screenshots and screen sharing, captures live microphone/system audio, and analyzes your screen with a single global hotkey.

---

## Direct Download (Windows Setup `.exe`)

Download the latest Windows (64-bit) installer from **GitHub Releases**:

- **Windows Installer (`Alastrix-1.0.0 Setup.exe`)**: Upload/attach `Alastrix-1.0.0 Setup.exe` to your GitHub Release (`Releases -> Latest`).
- **Portable Build (`Alastrix-win32-x64-1.0.0.zip`)**: Extract and run `Alastrix.exe` without installing.

> **Note:** GitHub repositories have a 100 MB per-file limit for `git push`, so the `~126.6 MB` `Alastrix-1.0.0 Setup.exe` installer is distributed via **GitHub Releases** rather than committed to git.

---

## Features

- **Stealth Dark-Glass Overlay**: Frameless, transparent, always-on-top window with adjustable opacity (`25%`–`100%`), click-through toggle, and OS-level content protection (`setContentProtection`) to stay hidden from screenshots and screen sharing.
- **Multi-Provider AI Streaming**: Supports **Gemini** and **Groq** with streaming Markdown + syntax-highlighted code responses (`marked` + `highlight.js`).
- **One-Hotkey Screen Capture & Analysis**: Capture the screen (`Ctrl+Shift+S` / `Cmd+Shift+S`) and send it directly to the AI for instant analysis.
- **Live Audio Capture**: Record microphone and system/tab audio in-app for real-time context.
- **Role Profiles & Custom Instructions**: Built-in profiles for **Interview Practice**, **Sales**, **Meeting**, **Presentation**, and **Negotiation**, plus custom instructions and response language selection.
- **Resume Context Injection**: Upload **PDF** (`pdf-parse`), **DOCX** (`mammoth`), or **TXT** resumes; extracted text is injected into the system prompt so answers are tailored to your background.
- **Session History & Quick Notes**: Save, browse, reopen, and delete past chat sessions, plus a floating **Quick Notes** overlay.
- **Optional Backend Proxy (`backend/`)**: Express server that keeps provider API keys in server-side `.env` variables and exposes an authenticated streaming `POST /chat` endpoint.
- **Hardened Packaging**: Configured with Electron Fuses (`RunAsNode` off, `NodeOptions` off, CLI inspect off, cookie encryption on, embedded ASAR integrity validation on, `OnlyLoadAppFromAsar` on), strict CSP, and `update-electron-app`.

---

## Default Global Hotkeys

| Action | Shortcut (Windows / Linux) |
| --- | --- |
| Show / Hide Overlay | `Ctrl + \` |
| Toggle Click-Through | `Ctrl + Shift + T` |
| Capture & Analyze Screen | `Ctrl + Shift + S` |
| Move Window | `Alt + Arrow Keys` |
| Previous / Next Response | `Ctrl + [` / `Ctrl + ]` |
| Scroll Response Up / Down | `Ctrl + Shift + Up` / `Down` |

All hotkeys can be customized in the **Hotkeys** tab.

---

## Prerequisites

- **Node.js**: v20 LTS or v22 LTS recommended *(Windows `electron-forge make` / `extract-zip` requires Node 20/22 LTS)*
- **npm**: v10+
- **OS**: Windows 10/11 (x64) for `.exe` / Squirrel installer builds

---

## How to Run & Build from Source

### 1. Clone and Install Dependencies

```bash
git clone <your-repo-url>
cd alastrix-github
npm install
```

### 2. Run in Development Mode

```bash
npm start
```

### 3. Build Portable App (`out/Alastrix-win32-x64/`)

```bash
npm run package
```

### 4. Build Windows Setup Installer (`Alastrix-1.0.0 Setup.exe` & `.zip`)

```bash
npm run make
```

After `npm run make` completes, your build outputs are generated in `out/`:

- **Windows Setup Installer**: `out/make/squirrel.windows/x64/Alastrix-1.0.0 Setup.exe`
- **Portable Zip**: `out/make/zip/win32/x64/Alastrix-win32-x64-1.0.0.zip`
- **Unpacked App**: `out/Alastrix-win32-x64/Alastrix.exe`

---

## Optional: Backend Proxy Setup (`backend/`)

If you want to keep API keys off the client:

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your API keys and proxy auth token
node server.js
```

---

## Project Structure

```text
├── assets/icons/           # App icons (alastrix.ico, alastrix.png)
├── backend/                # Optional Express streaming proxy server
├── src/
│   ├── main/               # Electron main process, window, IPC, hotkeys, storage, updater
│   ├── preload/            # Secure contextBridge preload script
│   ├── providers/          # Gemini, Groq, proxy & SSE streaming providers
│   └── renderer/           # Lit UI components, Markdown/Highlight assets, logos
├── forge.config.js         # Electron Forge packager, Squirrel & Fuses config
└── package.json
```

---

## License

GPL-3.0
