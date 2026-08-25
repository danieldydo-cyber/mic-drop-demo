# Mic DJ — 3D Visualizer

This repository contains a single-page demo: a 3D particle visualizer synced to your microphone using Web Audio API and three.js.

Features
- Microphone input (getUserMedia) analyzed with an AnalyserNode
- 3D particle field rendered with three.js that reacts to frequency/time-domain data
- Simple controls: Start/Stop mic, Threshold, Sensitivity, BPM, Particle count
- "MIC DROP" button for a big visual pulse

How to run locally
1. Clone the repo and open a terminal in the folder.
2. Serve the folder via a local server (required for getUserMedia). Examples:
   - Python: `python -m http.server 8000`
   - Node: `npx http-server -p 8000`
3. Open http://localhost:8000 in a modern browser (Chrome/Edge/Firefox).
4. Click "Start" and allow microphone access.

Deploy
- You can publish this repository with GitHub Pages (Settings → Pages) or use Netlify/Vercel.

Privacy
- All audio processing happens locally in your browser. No audio is recorded, sent, or stored by this demo.

Want more?
- I can add: uploaded tracks / playback, multi-client sync via WebSocket, GPU shader effects, export GIF/video recording, or a mobile-friendly UI.
