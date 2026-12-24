# Sony Sound Connect Web

**Live App:** [https://sony-sound-connect.vercel.app/](https://sony-sound-connect.vercel.app/)

A browser controller for Sony Bluetooth headphones and earbuds over the **Web Serial API** (Classic Bluetooth RFCOMM / SPP), built with **Vite, React, TypeScript, and Tailwind CSS**. Control **Noise Canceling & Ambient Sound**, **Equalizer**, **Multipoint & Device Switching**, **Touch Controls**, **Eartip Fit Test**, **Speak-to-Chat**, **DSEE Extreme**, and view **live Battery & Codec telemetry** directly from desktop Chrome, Brave, Arc, or Edge — no native app required.

## Features

- **Device Info, Battery & Codec Status Bar** — Model name, firmware version (read-only), series/color, Left/Right/Charging Case (or single) battery percentages with charging status, and active Bluetooth audio codec (`SBC`, `AAC`, `LDAC`, `aptX`, `LC3`)
- **Noise Canceling & Ambient Sound** — ANC / Ambient Sound / Off switching, Ambient Sound level slider (1–20), **Focus on Voice**, and **Auto Ambient Sound** (`0x19` Noise Adaptive sensitivity)
- **Equalizer (`EQEBB_*`)** — Supports all 59 Sony Sound Connect presets (Sound Profiles, Genre, Tone/10-band, Gaming/FPS, Custom 1–5, and dynamic Creators' EQ), automatically filtered to only the presets supported by the connected device via `EQEBB_RET_CAPABILITY`, plus **Clear Bass** and interactive frequency band sliders
- **Device Switching & Multipoint (`PERIPHERAL_*`, Table 2 `0x0E`)** — View paired and connected Bluetooth devices, see the active audio source, **Play Here** (source switch), **Connect / Disconnect / Unpair**, toggle **Multipoint**, and enter **Pairing Mode**
- **Touch / Button Controls (`ASSIGNABLE_SETTING`)** — Customize Left/Right earbud touch sensors or headphone buttons dynamically from device capability, with per-side status sync and one-click **Disable Voice Assistant & Apply** when Voice Assistant requires Playback Control
- **Eartip Fit Test (`WEARING_STATUS_DETECTOR`)** — Interactive acoustic airtightness test (`0x06`) with Start/Cancel controls, Left/Right seal results, and detailed error messages
- **Audio Quality & System Settings** — **Speak-to-Chat** (on/off, sensitivity, timeout), **DSEE Extreme**, **Bluetooth Connection Quality** (Sound Quality vs. Stable Connection), **Pause when headphones are removed**, **Auto Power Off**, **Power Off**, and **Voice Guidance** (on/off and volume)
- **Automatic Feature Detection & Live Sync** — Reads `CONNECT_RET_SUPPORT_FUNCTION` (Table 1 `0x0C` & Table 2 `0x0E`) to show only controls supported by your model, with full bidirectional live sync and a built-in **Packet Log**
- **Layered TypeScript Architecture** — Protocol-agnostic `core/` and `transports/` layers with pluggable protocol drivers under `protocols/` and a React + Tailwind CSS UI

## Quick Start

### Use the Hosted App (Recommended)

1. Pair and connect your Sony headphones/earbuds to your computer via Bluetooth.
2. Open **[https://sony-sound-connect.vercel.app/](https://sony-sound-connect.vercel.app/)** in a Chromium-based browser (**Chrome**, **Brave**, **Arc**, or **Edge** — Web Serial over Bluetooth RFCOMM requires Chromium).
3. Click **Connect** and select your headphones in the Bluetooth serial port picker.

### Run Locally

```bash
cd web
npm install
npm run dev
```

Or run `./web/serve.sh` to start the Vite dev server on [http://localhost:8765](http://localhost:8765) in a Chromium-based browser.

### Run Tests & Typecheck

```bash
cd web
npm run typecheck
npm test
npm run build
```

## Supported Models

This controller speaks the Sony Tandem **V2** (`Table Set 2`) RFCOMM protocol across both `DATA_MDR` (`0x0C`) and `DATA_MDR_NO2` (`0x0E`), auto-detecting supported features via `CONNECT_RET_SUPPORT_FUNCTION` and `NcAsmInquiredType` (`0x17`, `0x19`, and `0x16`).

| Model | Protocol | Status | Notes |
| :--- | :---: | :---: | :--- |
| **Sony WF-1000XM5** | V2 (`0x17` / `0x19`) | ✅ Verified | Tested on macOS (FW 6.1.0: ANC/ASM, EQ presets, battery/codec, multipoint, touch controls, eartip fit test) |
| **Sony WH-1000XM5** | V2 | 🧪 Needs Testing | Expected to work over V2 RFCOMM |
| **Sony WF-1000XM4** | V2 | 🧪 Needs Testing | Expected to work (`0x16` / `0x17`) |
| **Sony WH-1000XM4** | V2 | 🧪 Needs Testing | Expected to work (`0x16` / `0x17`) |
| **Sony LinkBuds S** | V2 | 🧪 Needs Testing | Expected to work (`0x17`) |

Have another Sony model? Test it and open a **Model Compatibility** issue using the issue template so we can update this table and add support!

## Repository Layout

- `web/` — Vite + React + TypeScript + Tailwind CSS Web Serial controller (`src/core/`, `src/transports/`, `src/protocols/`, `src/components/`, `src/hooks/`)
- `notes/sony-anc-protocol.md` — Bluetooth RFCOMM framing, escaping, ACK/sequence handshake, and `NCASM_*` protocol reference
- `notes/sony-advanced-protocol.md` — Verified Tandem V2 (Table 1 `0x0C` & Table 2 `0x0E`) payloads and enums for Device Info, Battery, Codec, EQ, Touch Controls, Multipoint, Eartip Fit Test, Speak-to-Chat, Audio Quality, and Voice Guidance
- `.github/` — Issue and Pull Request templates for contributors

## Contributing

Contributions are welcome — whether it's testing another Sony headphone model, fixing a bug, adding support for additional Tandem V2 commands or models, or improving the UI.

- **Tested a model?** Open a [Model Compatibility](../../issues/new?template=model-compatibility.md) issue with your model name, OS/browser, and packet log output.
- **Found a bug?** Open a [Bug Report](../../issues/new?template=bug_report.md).
- **Want to submit code?** Fork the repo, make your changes, and open a Pull Request using the PR template.

## Disclaimer

This is an unofficial, independent open-source project created for personal interoperability and educational purposes. It is not affiliated with, endorsed by, or sponsored by Sony Group Corporation. Sony, Sound Connect, WF-1000XM5, WH-1000XM5, WF-1000XM4, WH-1000XM4, and LinkBuds are trademarks of Sony Group Corporation. No proprietary binaries, firmware, or copyrighted Sony assets are included in this repository.
