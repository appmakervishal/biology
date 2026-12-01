# BioTopper — Biology Test Board (101 Questions)

> **GitHub Repository Description (for GitHub About section):**
> `16:9 Smart Board classroom projector for 101 Class 10 Biology MCQs (Reproduction & Heredity). Converts questions locally into zoomable slide images with circular countdowns, auto-advance, presenter lock, offline caching, and static GitHub Pages support.`

**Suggested GitHub Topics:** `smartboard` `biology` `education` `static-site` `github-pages` `classroom-projector` `vanilla-js`

---

## Overview

**BioTopper** is a static HTML/CSS/JavaScript web application engineered specifically for **16:9 interactive classroom Smart Boards** (touch boards and flat-panel displays). Rather than acting as an interactive student quiz, it projects **101 Class 10 Biology questions** (`How Do Organisms Reproduce & Heredity`) one sheet at a time so students seated on benches can read clearly and write answers on paper.

Every question and its four options (`A`, `B`, `C`, `D`) are converted **locally in the browser** via HTML5 `<canvas>` into crisp high-DPI slide images (`3360px` wide at 2x DPR) and fitted cleanly to the Smart Board viewport with zero overflow.

For complete classroom instructions, see **[HOW_TO_USE.md](./HOW_TO_USE.md)**.

---

## Key Features

- **Specialized 16:9 Smart-Board Header & Viewport**: Displays active sheet context (`Sheet 01/101`), question section, topic title, Start/End/Live clock (`HH:MM:SS`), Presenter Lock toggle, Settings, Light/Dark mode, and Fullscreen toggle.
- **Local Canvas-to-Image Rendering**: Parses `questions.txt` and `answers.txt` directly in the browser and renders each question + options locally as a crisp PNG image (`100%` Fit mode by default).
- **Touch-Friendly Zoom & Pan**: Floating `− / Fit · 100% / +` zoom controls (`100%` to `225%`) with smooth drag-to-pan and touch scrolling, plus dedicated zoom controls in Answers (`80%–240%`) and Sheet Preview (`75%–250%`).
- **Bottom Touch Dock & 101-Ring Progress Strip**:
  - `52px+` Previous / Next touch buttons (`Answers (Locked)` on Sheet 101)
  - Live SVG **Rounding Completion Circle** (`MM:SS`, turns amber under `30s`, auto-advances at `00:00`)
  - Password-protected **Pause / Resume** and **101-Sheet Jump Grid**
  - **101-Slide Mini Circular Rings Strip** tracking completed, active, and remaining sheets
- **Dual-Password Presenter Security & Schedule Auto-Lock**:
  - Authorized passwords (`Myfriendsare10` / `ceoveride`) unlock Settings, Presenter mode, Pause/Resume, Jump Grid, End-Time lock, and Answers.
  - Automatically locks the board when Live Time reaches the configured Ending Time.
- **Zero-Build Static Hosting & Offline Cache**: Stores `questions.txt`, `answers.txt`, and static assets in `localStorage` and Service Worker Cache API (`sw.js`). Works directly on **GitHub Pages without GitHub Actions**.

---

## Deploying on GitHub Pages (No GitHub Actions Required)

1. Push the repository files (`index.html`, `styles.css`, `app.js`, `sw.js`, `questions.txt`, `answers.txt`, `README.md`, `HOW_TO_USE.md`, `LICENSE`) to your GitHub branch (e.g., `main`).
2. Open **Settings → Pages** in your GitHub repository.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Select branch **`main`** and folder **`/ (root)`**, then click **Save**.
5. Your Smart Board site is live immediately at `https://<username>.github.io/<repo>/`.

---

## Running Locally (Optional)

If running with Node.js locally:

```bash
npm install
npm start
```

Open `http://localhost:3000` in your browser.

---

## Project Files

- `index.html` — Smart Board UI structure, header, stage, touch dock, and modals
- `styles.css` — 16:9 locked-viewport layout, Light/Dark themes, and touch styling
- `app.js` — `questions.txt` / `answers.txt` parser, local Canvas-to-image renderer, timers, zoom, and security logic
- `sw.js` — Service Worker for offline classroom caching
- `questions.txt` — 101 Biology MCQ dataset with sections, difficulty categories, and skills
- `answers.txt` — Answer key, per-question time allocations (`17,220s` total), and Topper Exam Strategies
- `HOW_TO_USE.md` — Step-by-step teacher & presenter guide
- `LICENSE` — License & regulatory governance terms

---

## Authority, Acknowledgement & License

- **Free for Non-Commercial Use** as-is.
- **No Modification** without explicit written permission from the Owner (**Vishal / `appmakervishal`**).
- **No Commercial Use & No Redistribution**.
- **Special Authority & Acknowledgement**: Full regulatory authority and special acknowledgement are granted to the **Indian Software Development Association (ISDA)**. The **Board Committee of the Indian Software Development Association** regulates the use and governance of this project.

See **[LICENSE](./LICENSE)** for full legal terms.
