# Friday

Friday is a locally hosted voice assistant with a hologram-style interface, local notes and tasks, tutorials, and optional computer tools.

## Install and start on Windows

1. Install Node.js 20 or newer and Google Chrome or Microsoft Edge.
2. Open this folder in PowerShell and run `npm.cmd ci` once.
3. Run `Start-Friday.cmd`.
4. Click **INITIALISE** and allow microphone access. Say **“Hey Friday”**.
5. In Chrome or Edge, use the browser menu to install Friday as an app.

`Start-Friday.cmd` launches the local Claude Code bridge. Claude Code must be installed and signed in. Its model usage follows the limits and billing for that account. The bridge may send conversation and file contents to the selected Claude model.

Use `Start-Friday-Ollama.cmd` for local-model chat and approved Desktop text-file reading. Install Ollama and run `ollama pull qwen3.5:4b` first. Ollama's tool-calling API is used to request the read-only file tools; Friday checks every path before reading it. Text files are limited to 256 KB per read.

## Desktop file access and safety

The bridge listens on this computer only. Friday can read the dedicated `~/.jarvis/workspace` and the Windows Desktop folder. The assistant starts read-only: file writes, deletes, and shell commands are disabled. The launcher excludes external MCP servers by default. The approved-folder check also blocks credential folders and common secret files, and checks resolved paths to prevent a shortcut or symlink from escaping the allowed folders.

Ask Friday to read a Desktop file by its name or path. Only put files there that you are comfortable having the selected AI model process. Avoid passwords, account tokens, private keys, and sensitive personal information. Do not turn on write access for voice commands.

Voice uses Chrome/Edge speech recognition by default for faster wake response; it may send audio to the browser's speech service. To process speech with local Whisper instead, set `VITE_VOICE_INPUT=local` before building. The noise setting cannot identify a particular speaker. Microphone and camera access remain controlled by browser permission prompts.

Friday is not connected to the public internet as a remote service. The launchers do not expose it through your router or set up remote access. Remote use needs a private network and strong authentication; never forward the local ports directly to the internet.

## Features

- Animated interface, voice wake phrase, local voice transcription, optional hand gestures, and installable browser app.
- Ollama local chat and Desktop text-file reading; Claude Code bridge mode is optional.
- Desktop file access is scoped to the Desktop and Friday's workspace. Only list/read tools are exposed in Ollama mode.
- Local tasks, notes, timers, privacy controls, and eight tutorials with project steps and starter code.
- Transcript and workspace preferences saved in the browser profile. Local browser storage is not encrypted.

## Tutorials

Open **Workspace → Learn** for guided projects covering JavaScript basics, a study task list, safe voice commands, Ollama, microphone noise handling, hand gestures, saved preferences, and approval checks for actions.

For the existing technical notes, see [README-technical.md](README-technical.md).

## Sync chats and workspace data across devices

Friday can sync saved chat history, tasks, notes, and tutorial progress between devices signed into the same Supabase account. This sends that data to your Supabase project; it does not stream your screen, microphone, camera, or computer files. Ollama and Desktop file access still run only on the computer where they are installed.

1. Run `supabase/schema.sql` once in your Supabase project's SQL Editor.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local` for local builds.
3. Add those same names as GitHub Actions repository **Variables** for the Pages build.
4. In Supabase Auth URL settings, allow the local app address and the GitHub Pages URL for this repository.
5. Rebuild/redeploy, create or sign into the same account on each device, then choose **Workspace > Sync > Enable sync**.

Use only the public publishable/anon key in the app. Never use a service-role or secret key in browser code. Row-level security in `supabase/schema.sql` restricts each account to its own sync row. Sync runs while online and checks for updates about every eight seconds.

### Google sign-in

The Sync screen offers **Continue with Google**. To enable it, configure the Google OAuth provider in Supabase Authentication settings with credentials from a Google Cloud OAuth client, and add Friday's local and deployed URLs to the Supabase redirect allow list. The Google button signs into Friday with a Google account; it does not grant Friday access to the Gmail inbox.

## Use Friday on a phone

The GitHub Pages workflow in `.github/workflows/deploy-pages.yml` publishes the installable PWA after you push this repository to GitHub and enable **Settings → Pages → GitHub Actions**. Open the Pages link on your phone and choose **Add to Home Screen** (iPhone) or **Install app** (Android browser). The phone copy can use the local workspace features, but it cannot reach Ollama or the Desktop folder on your computer. To use the AI from your phone, you would need Ollama on a reachable device behind a private, authenticated connection; this project deliberately does not expose the computer to the internet.
