<p align="center">
  <img src="docs/logo.png" alt="" width="92" height="92">
</p>
<h1 align="center">Cheatcode-Ai</h1>
<p align="center">
  An open-source desktop assistant for live conversations, interview practice and study sessions.
</p>
<p align="center">
  <strong><a href="https://github.com/shivam-srm/Cheatcode-Ai/releases/download/v0.9.5/Cheatcode-Ai-0.9.5-Setup.exe">Download for Windows</a></strong>
  · <a href="https://shivam-srm.github.io/Cheatcode-Ai/">Website &amp; demo</a>
  · <a href="https://github.com/shivam-srm/Cheatcode-Ai/releases/tag/v0.9.5">Release notes</a>
  · Developed by <a href="https://www.techwithshivam.in/">Shivam</a>
</p>

![Cheatcode-Ai Home showing a Business Meeting profile, Hybrid transcription and individual audio, language and screen settings](docs/home.png)

**Cheatcode-Ai** turns spoken questions into text and suggests replies in a desktop overlay. You can also type a question, ask about a chart or code on your screen, and revisit saved answers in History. Choose your own AI provider or run local models on your computer.

## How it works

In [Hybrid mode](#hybrid-transcription-on-windows-x64) on Windows x64, TinyASR transcribes English speech on your PC. Cheatcode-Ai sends the final text to your answer model. If TinyASR fails, the backup API receives the affected audio and subsequent speech until you end the session.

[![Session workflow showing how speech and typed questions reach the answer model, while screenshots go to screen analysis. Both paths display replies in the overlay and save them in History.](docs/workflow.png)](docs/workflow.png)

## What's new in v0.9.5

The Windows x64 installer includes the English TinyASR model and Silero voice activity detector. Choose **Home → AI connection → Custom API → Speech** to use them immediately. The app checks both files before use. No separate speech download is needed on a new PC.

## Dashboard

- **Home** puts the session profile, audio source and language next to Start Session. Custom API users can configure separate response, speech and screen models.
- **Customize AI** offers seven profiles, shared instructions and an optional resume. You decide which profiles may use your experience when answering.
- **Settings** groups capture, appearance, keyboard shortcuts and privacy controls. The dashboard supports light and dark themes and collapses its sidebar in compact windows.

<p align="center">
  <a href="docs/custom.png"><img src="docs/custom.png" alt="Customize AI with profile choices and resume controls" width="49%"></a>
  <a href="docs/resume.png"><img src="docs/resume.png" alt="Resume preview, editing and profile permission" width="49%"></a>
</p>

## Install on Windows

1. Download [Cheatcode-Ai v0.9.5](https://github.com/shivam-srm/Cheatcode-Ai/releases/download/v0.9.5/Cheatcode-Ai-0.9.5-Setup.exe) for Windows 10 or 11 on x64.
2. The installer is **unsigned**. In PowerShell, open the folder containing the download and run the command below. Compare the result with the SHA-256 on the [release page](https://github.com/shivam-srm/Cheatcode-Ai/releases/tag/v0.9.5) before running the installer.

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath '.\Cheatcode-Ai-0.9.5-Setup.exe'
```

Expected SHA-256 for this build

    60564aaf28016dcd2769b61c77ed28f8ad45565a1a7b550b3730f206276f90b2

**Upgrading from NeuroCue AI?** Close any active session first. Cheatcode-Ai reuses your existing preferences and history. A verified model cache can also serve as a fallback. Bookmark the [new download page](https://shivam-srm.github.io/Cheatcode-Ai/).

## Start your first session

1. Open **Home → AI connection**. Choose a provider from the table below and save your settings.
2. Choose a profile, such as **Business Meeting** or **Job Interview**. In **Customize AI**, add instructions such as “Keep answers under three sentences and use Python for examples.”
3. On Home, choose **Speaker only** to capture the remote side of a call, **Microphone only** for your own voice, or **Speaker & microphone** for both. Use headphones to reduce echo.
4. Select the speech language and click **Start Session**. During a session, type a question or use **Ctrl+Enter** on Windows to ask about the screen. Screen analysis requires a compatible model or supported text recognition.
5. End the session when finished. Open **History** to review or delete saved conversations.

| Provider      | Setup                                                                                                                |
| ------------- | -------------------------------------------------------------------------------------------------------------------- |
| Gemini & Groq | Enter a Gemini key for live speech. Add a Groq key if you want Groq to generate answers.                             |
| OpenRouter    | Supply your API key and choose a response model. OpenRouter provides Whisper transcription.                          |
| Custom API    | Enter an OpenAI-compatible URL, model ID and required key. Configure **Speech** and **Screen** separately as needed. |
| Local AI      | Choose a local language model and a Whisper model. The first use downloads the required files.                       |

Hosted providers may charge for usage or apply rate limits. Local models require sufficient memory and disk space.

## Personalize answers with your resume

In **Customize AI**, select a profile and click **Add resume**. Upload a text-based PDF, DOCX or TXT file up to 5 MB, or paste the text. For scanned documents without selectable text, paste the relevant details manually.

Review the extracted text, remove sensitive information and keep it within 12,000 characters. Turn on **Use for** the selected profile and click **Save & use**. Start a new session and try a question such as “Which of my projects best demonstrates API design?”

- The app extracts text on your device and saves reviewed text in local preferences. The answer model receives resume context only for enabled profiles.
- Custom instructions are shared across profiles. If you previously pasted a resume there, remove it separately.
- You can disable the resume for one profile or remove it from all profiles. Earlier answers can still contain personal details. Delete those sessions in History if needed.
- Check suggested claims against your actual experience. AI can make mistakes.

## Hybrid transcription on Windows x64

Choose **Custom API → Speech** and set the speech language on Home to English for TinyASR.

| Mode    | How the app handles audio                                                                                                                   |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| TinyASR | Transcribes English on this PC. Audio stays local even if transcription fails.                                                              |
| Hybrid  | Starts with TinyASR. If the local worker fails, the backup API receives the affected audio and subsequent speech until you end the session. |
| Cloud   | Sends audio to the configured transcription service. Use a provider that supports your chosen language.                                     |

For **Hybrid**, configure the response model and enter your backup transcription model, API base URL and key, then save. For Groq, use `whisper-large-v3-turbo` and `https://api.groq.com/openai/v1`.

If the bundled files fail verification and there is no valid cached copy, use **Repair English speech files** to download a verified replacement (up to 34 MiB). The app only starts a repair at your request.

During a session, **TinyASR** indicates local transcription. **Cloud backup** means the backup service took over. Start a new session to retry local transcription. Local speech recognition still sends the final transcript to your selected answer provider. Choose **Local AI** if you want both speech and answers processed locally after model downloads.

## Privacy and troubleshooting

- Obtain permission before capturing or sharing audio and screenshots. Follow your meeting, workplace and assessment rules. Use the assistant to learn and practice honestly.
- Hosted providers receive the information required for their role. Keep local configuration files private because they can contain credentials and personal data.
- If speech is missing, check capture permissions, the selected audio source, the language and the transcription model.
- For provider errors, verify the endpoint URL, key, model ID, account limits and image support. For local downloads, check available storage and network connectivity.
- Open [an issue](https://github.com/shivam-srm/Cheatcode-Ai/issues) with the version, operating system and steps to reproduce. Remove API keys and personal information first.

## Development

Use Git, Node.js 22.13 or later and npm. The Windows x64 TinyASR worker also requires Rust stable with the MSVC toolchain and Visual Studio C++ build tools. macOS needs audio and screen capture permissions. Linux support is experimental.

```bash
git clone https://github.com/shivam-srm/Cheatcode-Ai.git cheatcode-ai
cd cheatcode-ai
npm ci
# On Windows x64, build the speech worker before starting the app.
npm run build:asr
npm start
```

| Command                  | Purpose                                                                                       |
| ------------------------ | --------------------------------------------------------------------------------------------- |
| `npm run lint`           | Check JavaScript syntax, relative imports, renderer assets and download page links.           |
| `npm test`               | Run the Node.js tests.                                                                        |
| `npm run test:dashboard` | Exercise the dashboard and resume imports in hidden Electron windows with isolated test data. |
| `npm run package`        | Build an unpacked desktop app.                                                                |
| `npm run make`           | Run checks and build a platform-specific installer under `out/`.                              |

Windows x64 packaging builds the pinned speech worker automatically. The build stages only the two pinned TinyASR files under `out/asr/models`, reusing verified cache entries or fetching missing files. The build checks their SHA-256 hashes and packages both beside the native worker. Local AI uses separate Whisper and language model downloads. The Electron main process lives in `src/index.js`, the interface in `src/components/`, provider clients and audio helpers in `src/utils/`, and the download site in `docs/`.

## License and credits

Cheatcode-Ai is developed by [Shivam](https://www.techwithshivam.in/) and based on [Cheating Daddy](https://github.com/sohzm/cheating-daddy). It retains the [GNU General Public License v3.0](LICENSE).

[TinyASR](https://github.com/dkaraush/tinyasr) uses the Apache 2.0 license. See the [speech component notices](native/tinyasr/NOTICE.txt) and [TinyASR license](native/tinyasr/TinyASR-LICENSE.txt).
