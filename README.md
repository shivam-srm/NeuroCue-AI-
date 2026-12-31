<img src="docs/logo.png" width="80" alt="">

# NeuroCue AI

Developed by [Shivam](https://www.techwithshivam.in/)

[Download for Windows](https://github.com/shivam-srm/NeuroCue-AI-/releases/latest) · [Website](https://shivam-srm.github.io/NeuroCue-AI-/)

NeuroCue AI is an open-source desktop assistant for live conversations and study sessions. It can use conversation audio and optional screen context to create suggested responses in a desktop overlay. Choose a hosted AI provider with your own API key, an OpenAI-compatible service, or local models.

> **Use responsibly.** Follow the rules and consent requirements of your school, workplace, meeting, and AI provider. Tell participants when required. Do not use the app to misrepresent your abilities or bypass an assessment's rules.

## Features

- **Multiple AI providers:** Gemini/Groq, OpenRouter, custom OpenAI-compatible endpoints, or local models.
- **Audio and screen context:** capture conversation audio and optionally provide screenshots to a model that supports images.
- **Local AI option:** run local language and transcription models through native runners that NeuroCue AI downloads on first use.
- **Conversation profiles and custom context:** tailor the assistant for the task and add notes that should inform its responses.
- **Desktop overlay and shortcuts:** view streaming suggestions, move or hide the window, and send a manual prompt.
- **Conversation history:** review and manage saved session history from the app.
- **Windows and macOS:** Linux packaging is available, but audio capture support may be limited.

## How a session works

1. **Choose a provider** on the home screen.
   - **Gemini or Groq:** enter your Gemini API key. A Groq key is optional; when it is not configured, Gemini is used for answers.
   - **OpenRouter:** enter an OpenRouter API key and choose a response model. Audio transcription uses OpenRouter's Whisper model.
   - **Custom API:** enter an OpenAI-compatible server URL, model ID, and any required key. Configure a separate transcription service if needed.
   - **Local AI:** choose a language model and Whisper model. NeuroCue AI downloads the required runner and model files the first time.
2. **Add context** in Customize, such as a prompt, notes, or a profile.
3. **Start a session** and choose the screen/audio sources the app requests. Grant operating-system permissions when prompted.
4. **Review suggestions** in the assistant window. Use the configured keyboard shortcut (by default, `Ctrl+Enter` on Windows or `Cmd+Enter` on macOS) to send a manual prompt.
5. **End the session** when finished. Review or delete saved conversations from History.

The exact data path depends on the selected provider. With a hosted provider, audio, prompts, and any submitted screenshots are sent to that provider. Local AI processes session content on the computer after its model files have been downloaded. Credentials and preferences are stored in the user's local NeuroCue AI configuration files; do not share those files.

## Requirements

- Windows 10/11 or a supported macOS version. Linux may work, but is experimental.
- For development: Git, Node.js (current LTS recommended), and npm.
- A provider API key for hosted modes, or enough disk space and memory for the selected local models.
- Screen recording and audio permissions on macOS. On Windows, screen text recognition uses the installed Windows OCR language.

## Install and run from source

```bash
git clone https://github.com/shivam-srm/NeuroCue-AI-.git
cd NeuroCue-AI-
npm install
npm start
```

The first launch in Local AI mode may download model and native-runner files. A network connection is required for those downloads and for hosted-provider modes.

## Build packages

Electron Forge is used to package the desktop application:

```bash
npm run package
npm run make
```

`package` creates an unpacked application under `out/`; `make` creates platform-specific distributables when run on a supported build host. macOS signing/notarization and release publishing require maintainer credentials and are not configured by these commands.

## Development workflow

1. Create a branch for your change.
2. Install dependencies with `npm install`.
3. Run the app with `npm start` and exercise the relevant provider/platform path.
4. Run automated tests with `npm test`.
5. Build the distributable with `npm run package` or `npm run make` when validating packaging.
6. Submit a pull request with a concise description, test results, and any platform-specific limitations.

Tests use Node's built-in test runner. `npm run lint` is currently a placeholder; no lint configuration is included.

## Project layout

```text
src/
  components/       Lit-based application, screens, and views
  utils/            Provider clients, streaming, local AI, OCR, and window helpers
  assets/           UI assets and native audio helper
  index.js          Electron main process and IPC handlers
  preload.js        Renderer-safe application API
  storage.js        Local preferences, credentials, and session history
test/               Node test-runner tests
forge.config.js     Electron Forge packaging configuration
```

## Privacy and troubleshooting

- Select the provider intentionally: hosted modes send the information needed for that session to the selected provider. Review that provider's privacy and retention policies.
- Local mode avoids sending session audio and prompts to a hosted AI provider, but downloading model files still uses the network.
- API credentials are stored in local configuration files under the user's home directory. Keep those files private and never commit them.
- If audio or screen capture is unavailable, check the operating-system privacy permissions and selected capture source, then restart NeuroCue AI.
- If a hosted request fails, verify the provider URL, model ID, API key, account limits, and whether the model accepts image input when screenshots are enabled.
- For local model startup or download issues, check available disk space, network access, and the app's console output.

## Upstream attribution

NeuroCue AI is based on the GPL-3.0-licensed [Cheating Daddy](https://github.com/sohzm/cheating-daddy) project and retains its license. This repository includes subsequent NeuroCue AI changes. See [LICENSE](LICENSE) for the full license text.

## License

GNU General Public License v3.0. See [LICENSE](LICENSE).
