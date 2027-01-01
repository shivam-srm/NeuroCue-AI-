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

1. Open **Home → AI connection** and choose a provider.
   - **Gemini or Groq:** enter your Gemini API key. A Groq key is optional; when it is not configured, Gemini is used for answers.
   - **OpenRouter:** enter an OpenRouter API key and choose a response model. Audio transcription uses OpenRouter's Whisper model.
   - **Custom API:** enter an OpenAI-compatible server URL, model ID, and any required key. Configure a separate transcription service if needed.
   - **Local AI:** choose a language model and Whisper model. NeuroCue AI downloads the required runner and model files the first time.
2. Save the connection, then open **Customize AI** to choose a session profile and add instructions. The instructions are shared across profiles and save as you type.
3. **Start a session** and choose the screen/audio sources the app requests. Grant operating-system permissions when prompted.
4. **Review suggestions** in the assistant window. Use the configured keyboard shortcut (by default, `Ctrl+Enter` on Windows or `Cmd+Enter` on macOS) to send a manual prompt.
5. **End the session** when finished. Review or delete saved conversations from History.

Hosted services receive the data needed for their role. Local AI processes session content on the computer after its models are downloaded. Keep your local configuration files private because they include credentials.

## Use a resume for personalized answers

In **Customize AI**, choose a profile and open **Resume**. Import a text-based PDF, DOCX or TXT file up to 5 MB, or paste text. Review the extracted text before saving. If a scan has no selectable text, paste it manually. Keep the relevant experience, projects and skills within 12,000 characters.

The app saves the reviewed text in local preferences. Remove contact details or confidential information before saving. Enable it only for the profiles that need it. At the next session, the selected answer model receives that text as reference material. Hosted providers can receive the text even with local speech recognition. A model can make mistakes, so check suggested claims against your experience.

Disable the resume for a profile to stop using it there, or remove it to clear the saved copy. Previous answers can still contain details from the resume. You can delete those sessions in **History**. If you previously pasted a resume into shared instructions, clear it there separately.

## Hybrid transcription on Windows x64

1. On **Home**, select English and **Speaker only** to listen to the remote side of the call. In **AI connection**, choose **Custom API** and configure the response API.
2. In **Speech**, select **Hybrid**. Download the English model and speech detector once (about 34 MiB). NeuroCue verifies both files and stores them under `%LOCALAPPDATA%\NeuroCue AI\models\tinyasr-v10`.
3. Enter the backup transcription model, URL and key. For Groq, use `whisper-large-v3-turbo` and `https://api.groq.com/openai/v1`. Click **Save** to return to Home.

**TinyASR** in the status line means audio is processed on this PC. Preview words may change while someone speaks. Only a final transcript goes to the response API. If the local worker fails to start or stops responding, **Cloud backup** indicates the affected utterance and subsequent speech will go to the configured transcription API. Start a new session to retry TinyASR.

Select **TinyASR · local transcription only** to prevent audio fallback. This still sends transcripts to the response API. **Cloud** keeps the original transcription flow. Other languages currently require Cloud.

The [TinyASR library and models](https://github.com/dkaraush/tinyasr) use Apache 2.0. See [third-party notices](native/tinyasr/NOTICE.txt) for Silero VAD.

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

For TinyASR development on Windows x64, install Rust stable with the MSVC toolchain and Visual Studio C++ build tools, then run `npm run build:asr` before starting the app. Windows x64 packaging runs this step automatically. The script fetches pinned Rust sources into `out/asr-source`. Model downloads are separate.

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

Tests use Node's built-in test runner. `npm run lint` checks JavaScript syntax, relative imports and renderer assets. Run `npm run test:dashboard` on a desktop to exercise the dashboard and resume imports in a hidden Electron window with isolated test settings.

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
