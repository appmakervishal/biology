# How to Use BioTopper Smart Board

A practical step-by-step guide for teachers, presenters, and student coordinators operating the **Biology Test Board** on a classroom Smart Board.

---

## 1. Opening on the Classroom Smart Board

1. Open your GitHub Pages URL (or local server) in Chrome, Edge, or your Smart Board's built-in browser.
2. Tap **Full** in the top-right header to enter Fullscreen Smart-Board mode.
3. Tap **Dark / Light** in the top-right header to match your classroom lighting.
4. At startup, the app automatically fetches `questions.txt` and `answers.txt` and caches all files in `localStorage` and the browser Service Worker so the test keeps running smoothly even if classroom Wi-Fi disconnects.

---

## 2. Navigating Question Sheets (1–101)

- **Large Dock Buttons**: Tap **← Previous** or **Next →** at the bottom left/right edges (`52px+` tall for easy touch reach from either side of the board).
- **Touch Swipe**: When zoom is at **Fit · 100%**, swipe left or right across the slide image to move forward or backward.
- **Keyboard Arrows**: Press `←` or `→` on a wireless keyboard/clicker.
- **101-Ring Progress Strip**: The bottom strip shows all 101 sheets as mini circular rings (filled = completed, outlined pulse = active sheet, faint = remaining). Presenters can tap any mini ring to jump directly.

---

## 3. Zooming & Panning on the Smart Board

### Question Stage Zoom (`100%` to `225%`)
- Use the floating **− / Fit · 100% / +** control in the bottom-right corner of the slide viewport.
- Tap **+** to zoom up to `225%` for back-bench visibility.
- When zoomed above `100%`, **drag with a mouse/stylus or swipe with a finger** to pan smoothly across the image.
- Tap **Fit · 100%** (or press **−**) to snap back so the entire question and all 4 options fit the screen with zero scrollbars.

---

## 4. Rounding Completion Circle & Timers

- The SVG circular ring in the bottom dock counts down in **`MM:SS`** using the exact per-question time from `answers.txt` (`120s`, `180s`, `240s`, or `360s`).
- Under **30 seconds**, the ring turns **amber**; under **10 seconds**, it turns **red**.
- When the countdown reaches `00:00`, the board automatically advances to the next sheet (if **Auto-Forward Slides** is enabled).
- Tap **Pause / Resume** in the bottom dock (requires presenter password) to pause the clock during class discussions.

---

## 5. Presenter Passwords & Access Control

Both authorized passwords unlock all presenter features:
- `Myfriendsare10`
- `ceoveride`

Every password prompt includes:
- A **Show / Hide** toggle button to inspect typed characters on touch keyboards.
- A **"Keep presenter controls unlocked"** checkbox so you do not have to re-enter the password repeatedly during the same session.

### One-Tap Presenter Lock
- Tap **Presenter: Locked** in the top header and enter a password to switch to **Presenter: ON**.
- Tap **Presenter: ON** once at any time to immediately re-lock presenter controls.

---

## 6. Settings Modal (Presenter Only)

Tap **Settings** in the top header and authenticate to configure:

- **Auto-Forward Slides**: Toggle ON/OFF.
- **Duration Mode**:
  - **Per `answers.txt` (120s–360s)**: Uses official per-question timing, with optional **`±0.5 min`** offset steps (`− 0.5 min` / `+ 0.5 min` / `Exact`).
  - **Standard Sheet Duration (0.5 min steps)**: Sets a uniform timer across all sheets adjustable in `0.5 min` increments (`0.5 min` to `15.0 min`).
- **Starting Time & Ending Time Auto-Lock**:
  - Set **Starting Time** and **Ending Time** (or tap quick presets like `Start = Now`, `End +15m`, `End +45m`, `End +1h`, `End +287m`).
  - When **Auto-Lock at Ending Time** is enabled and Live Time reaches Ending Time, the entire Smart Board locks behind a non-dismissible password screen.
- **Lock Forward / Backward to Presenter Only**: Prevents students at the board from tapping Previous/Next or swiping to skip questions.
- **Quick Actions**: **Restart Sheet 1**, **Lock Board Now**, **Re-Fetch `questions.txt` & `answers.txt`**, and **Pre-Render All 101 Sheet Images**.

---

## 7. Jump Grid & Unlocking Answers

- **101-Sheet Jump Grid**: Tap **Jump Grid (101)** in the bottom dock (presenter password required) to jump to any sheet `01–101` or open the Answer Key early.
- **After Sheet 101**: On Sheet 101, **Next →** changes to **Answers (Locked)**. Tapping it (or waiting for Sheet 101's countdown to finish) opens the Password Gate to unlock answers.

### Inside the Zoomable Answers View
1. **By Sheet (101)**: Full cards displaying each question, all four options with the correct answer highlighted, and a **View Sheet** button.
2. **Full `answers.txt` (1–101)**: Compact 1–101 answer tiles alongside the Topper Exam Strategies and Category Breakdown.
3. **Answer Zoom (`80%` to `240%`)**: Use the dedicated **− / 100% / +** controls in the Answers toolbar.
4. **Sheet + Answer Preview Modal (`75%` to `250%`)**: Tap **View Sheet** on any card or tap any tile in the 1–101 grid to open the locally rendered answer sheet image with `75%–250%` zoom and Previous/Next sheet stepping.
5. **Lock Answers**: Tap **Lock Answers** in the toolbar to re-lock the answer key immediately.

---

*Licensed for non-commercial classroom use only. Modification and redistribution require explicit permission. Regulated by the Board Committee of the Indian Software Development Association (ISDA).*
