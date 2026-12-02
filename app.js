(function () {
  'use strict';

  const VALID_PASSWORDS = ['Myfriendsare10', 'ceoveride'];
  const CACHE_NAME = 'bio-smartboard-v4';
  const RING_RADIUS = 24;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

  const LS_KEYS = {
    QUESTIONS_RAW: 'bio_raw_questions_v1',
    ANSWERS_RAW: 'bio_raw_answers_v1',
    CACHE_META: 'bio_cache_meta_v1',
    SETTINGS: 'bio_smartboard_settings_v3',
    STATE: 'bio_smartboard_state_v3',
  };

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toHHMM(date) {
    return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
  }

  function formatTime12(date) {
    let h = date.getHours();
    const m = pad2(date.getMinutes());
    const s = pad2(date.getSeconds());
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${pad2(h)}:${m}:${s} ${ampm}`;
  }

  function formatHHMM12(hhmm) {
    if (!hhmm || !hhmm.includes(':')) return '--:--';
    const [hStr, mStr] = hhmm.split(':');
    let h = Number(hStr);
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${pad2(h)}:${mStr} ${ampm}`;
  }

  function formatMMSS(totalSeconds) {
    const sec = Math.max(0, Math.round(totalSeconds));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${pad2(m)}:${pad2(s)}`;
  }

  function addMinutesToHHMM(baseDate, minutesToAdd) {
    const d = new Date(baseDate.getTime() + minutesToAdd * 60000);
    return toHHMM(d);
  }

  function parseHHMMToMinutes(hhmm) {
    if (!hhmm || !hhmm.includes(':')) return null;
    const [h, m] = hhmm.split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    return h * 60 + m;
  }

  const nowInit = new Date();
  const defaultSettings = {
    zoom: 1.0, // Stage zoom: 1.00 to 2.25
    ansZoom: 1.0, // Answers view zoom: 0.80 to 2.40
    previewZoom: 1.0, // Preview modal zoom: 0.75 to 2.50
    theme: 'light',
    autoForward: true,
    timerMode: 'answers', // 'answers' | 'standard'
    standardDurationMin: 3.0, // 0.5 min steps
    answersOffsetMin: 0.0, // 0.5 min steps adjustment on answers.txt
    startTime: toHHMM(nowInit),
    endTime: addMinutesToHHMM(nowInit, 120),
    endLockEnabled: true,
    presenterLock: false,
    keepAdminUnlocked: false,
  };

  const defaultSessionState = {
    currentIndex: 0,
    previewIndex: 0,
    questionRemainingSec: null,
    timerRunning: true,
    view: 'question', // 'question' | 'gate' | 'answers'
    answerViewMode: 'cards', // 'cards' | 'grid'
    answersUnlocked: false,
    boardLocked: false,
    bypassedEndTime: null,
  };

  let settings = loadJson(LS_KEYS.SETTINGS, defaultSettings);
  let state = loadJson(LS_KEYS.STATE, defaultSessionState);
  let adminSessionUnlocked = Boolean(settings.keepAdminUnlocked);
  let pendingAdminAction = null;

  let dataset = {
    questions: [],
    strategies: [],
    categorySummary: [],
    totalRecommendedSeconds: 0,
  };

  const renderedImageCache = new Map();
  let fontsLoaded = false;

  const el = {
    hudSheetBadge: document.getElementById('hud-sheet-badge'),
    hudSectionBadge: document.getElementById('hud-section-badge'),
    hudStartTime: document.getElementById('hud-start-time'),
    hudEndTime: document.getElementById('hud-end-time'),
    hudLiveTime: document.getElementById('hud-live-time'),
    btnPresenterToggle: document.getElementById('btn-presenter-toggle'),
    presenterBtnLabel: document.getElementById('presenter-btn-label'),
    btnOpenSettings: document.getElementById('btn-open-settings'),
    btnThemeToggle: document.getElementById('btn-theme-toggle'),
    themeToggleLabel: document.getElementById('theme-toggle-label'),
    btnFullscreen: document.getElementById('btn-fullscreen'),
    fullscreenLabel: document.getElementById('fullscreen-label'),

    stageQuestion: document.getElementById('stage-question'),
    imageViewport: document.getElementById('image-viewport'),
    questionSlideImg: document.getElementById('question-slide-img'),
    imageLoading: document.getElementById('image-loading'),
    btnZoomOut: document.getElementById('btn-zoom-out'),
    btnZoomReset: document.getElementById('btn-zoom-reset'),
    btnZoomIn: document.getElementById('btn-zoom-in'),

    btnPrev: document.getElementById('btn-prev'),
    btnNext: document.getElementById('btn-next'),
    ringContainer: document.getElementById('ring-container'),
    ringProgress: document.getElementById('ring-progress'),
    ringMmss: document.getElementById('ring-mmss'),
    autoSlideStatus: document.getElementById('auto-slide-status'),
    qTargetLabel: document.getElementById('q-target-label'),
    btnTimerToggle: document.getElementById('btn-timer-toggle'),
    timerToggleLabel: document.getElementById('timer-toggle-label'),
    btnOpenJump: document.getElementById('btn-open-jump'),
    progressStrip: document.getElementById('progress-strip'),

    stageGate: document.getElementById('stage-gate'),
    gateForm: document.getElementById('gate-form'),
    gatePasswordInput: document.getElementById('gate-password-input'),
    btnGateToggleVis: document.getElementById('btn-gate-toggle-vis'),
    gateKeepUnlocked: document.getElementById('gate-keep-unlocked'),
    gateError: document.getElementById('gate-error'),
    btnGateBack: document.getElementById('btn-gate-back'),

    stageAnswers: document.getElementById('stage-answers'),
    answersSummaryMeta: document.getElementById('answers-summary-meta'),
    btnAnsModeCards: document.getElementById('btn-ans-mode-cards'),
    btnAnsModeGrid: document.getElementById('btn-ans-mode-grid'),
    btnAnsZoomOut: document.getElementById('btn-ans-zoom-out'),
    btnAnsZoomReset: document.getElementById('btn-ans-zoom-reset'),
    btnAnsZoomIn: document.getElementById('btn-ans-zoom-in'),
    btnAnsBackBoard: document.getElementById('btn-ans-back-board'),
    btnAnsRelock: document.getElementById('btn-ans-relock'),
    ansCardsView: document.getElementById('ans-cards-view'),
    ansFullView: document.getElementById('ans-full-view'),
    strategyStrip: document.getElementById('strategy-strip'),
    categorySummaryStrip: document.getElementById('category-summary-strip'),
    ansNumberGrid: document.getElementById('ans-number-grid'),

    lockOverlay: document.getElementById('lock-overlay'),
    lockForm: document.getElementById('lock-form'),
    lockPasswordInput: document.getElementById('lock-password-input'),
    btnLockToggleVis: document.getElementById('btn-lock-toggle-vis'),
    lockKeepUnlocked: document.getElementById('lock-keep-unlocked'),
    lockError: document.getElementById('lock-error'),

    authModal: document.getElementById('auth-modal'),
    authTitle: document.getElementById('auth-title'),
    authDesc: document.getElementById('auth-desc'),
    authForm: document.getElementById('auth-form'),
    authPasswordInput: document.getElementById('auth-password-input'),
    btnAuthToggleVis: document.getElementById('btn-auth-toggle-vis'),
    authKeepUnlocked: document.getElementById('auth-keep-unlocked'),
    authError: document.getElementById('auth-error'),
    btnAuthCancel: document.getElementById('btn-auth-cancel'),

    jumpModal: document.getElementById('jump-modal'),
    jumpModalGrid: document.getElementById('jump-modal-grid'),
    btnJumpOpenAnswers: document.getElementById('btn-jump-open-answers'),
    btnCloseJump: document.getElementById('btn-close-jump'),

    answerPreviewModal: document.getElementById('answer-preview-modal'),
    previewKicker: document.getElementById('preview-kicker'),
    previewModalTitle: document.getElementById('preview-modal-title'),
    btnPrevZoomOut: document.getElementById('btn-prev-zoom-out'),
    btnPrevZoomReset: document.getElementById('btn-prev-zoom-reset'),
    btnPrevZoomIn: document.getElementById('btn-prev-zoom-in'),
    btnPreviewClose: document.getElementById('btn-preview-close'),
    previewViewport: document.getElementById('preview-viewport'),
    previewSlideImg: document.getElementById('preview-slide-img'),
    btnPreviewPrev: document.getElementById('btn-preview-prev'),
    previewCounter: document.getElementById('preview-counter'),
    btnPreviewNext: document.getElementById('btn-preview-next'),

    settingsModal: document.getElementById('settings-modal'),
    btnRestartSheet1: document.getElementById('btn-restart-sheet1'),
    btnLockNow: document.getElementById('btn-lock-now'),
    btnCloseSettings: document.getElementById('btn-close-settings'),
    setAutoForward: document.getElementById('set-auto-forward'),
    setModeAnswers: document.getElementById('set-mode-answers'),
    setModeStandard: document.getElementById('set-mode-standard'),
    standardDurationWrap: document.getElementById('standard-duration-wrap'),
    answersScaleWrap: document.getElementById('answers-scale-wrap'),
    btnDurMinus: document.getElementById('btn-dur-minus'),
    standardDurReadout: document.getElementById('standard-dur-readout'),
    btnDurPlus: document.getElementById('btn-dur-plus'),
    btnOffsetMinus: document.getElementById('btn-offset-minus'),
    answersOffsetReadout: document.getElementById('answers-offset-readout'),
    btnOffsetPlus: document.getElementById('btn-offset-plus'),
    btnOffsetReset: document.getElementById('btn-offset-reset'),
    btnResetQTimer: document.getElementById('btn-reset-q-timer'),
    setEndLockEnabled: document.getElementById('set-end-lock-enabled'),
    setStartTime: document.getElementById('set-start-time'),
    setEndTime: document.getElementById('set-end-time'),
    btnSetStartNow: document.getElementById('btn-set-start-now'),
    setPresenterLock: document.getElementById('set-presenter-lock'),
    setKeepAdminUnlocked: document.getElementById('set-keep-admin-unlocked'),
    cacheStatusText: document.getElementById('cache-status-text'),
    btnResyncFiles: document.getElementById('btn-resync-files'),
    btnPrerenderAll: document.getElementById('btn-prerender-all'),
    btnOpenAnswersAdmin: document.getElementById('btn-open-answers-admin'),
  };

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return { ...fallback };
      return { ...fallback, ...JSON.parse(raw) };
    } catch {
      return { ...fallback };
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(LS_KEYS.SETTINGS, JSON.stringify(settings));
    } catch {
      // ignore quota errors
    }
  }

  function saveState() {
    try {
      localStorage.setItem(LS_KEYS.STATE, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }

  function isValidPassword(input) {
    return VALID_PASSWORDS.includes(String(input || '').trim());
  }

  function isPresenterUnlocked() {
    return Boolean(adminSessionUnlocked || settings.keepAdminUnlocked);
  }

  function parseAnswersText(raw) {
    const answerMap = new Map();
    const regex = /(\d+)\s*=>\s*([a-d])\((\d+)\)/g;
    let match = regex.exec(raw);
    while (match !== null) {
      answerMap.set(Number(match[1]), {
        option: match[2],
        seconds: Number(match[3]),
      });
      match = regex.exec(raw);
    }

    const strategies = [];
    const categorySummary = [];
    const lines = raw.split(/\r?\n/);
    for (const line of lines) {
      const sMatch = line.match(/^\s*(\d+)\.\s+([^:]+):\s+(.+)$/);
      if (sMatch) {
        strategies.push({
          number: Number(sMatch[1]),
          title: sMatch[2].trim(),
          detail: sMatch[3].trim(),
        });
      }
      const cMatch = line.match(/^\s*-\s+(Category\s+\d+\([^)]+\):\s+.+)$/);
      if (cMatch) {
        categorySummary.push(cMatch[1].trim());
      }
    }
    return { answerMap, strategies, categorySummary };
  }

  function parseQuestionsText(raw, answerMap) {
    const lines = raw.split(/\r?\n/);
    const questions = [];
    let current = null;

    const qHeaderRegex = /^Q(\d+)\.\s+\[(.+?)\s+\[(\d+)\/(\d+)\]\]\s+(.+)$/;
    const optionRegex = /^\s{2,}([a-d])\)\s+(.+)$/;
    const metaRegex = /^\s*-->\s+Category\s+(\d+)\(([^)]+)\)\s+\|\s+How to answer:\s+(.+)$/;

    function flush() {
      if (!current) return;
      const fullPrompt = current.promptLines.join('\n').trim();
      let assertionText = '';
      let reasonText = '';
      const arMatch = fullPrompt.match(
        /^Assertion \(A\):\s*([\s\S]+?)\nReason \(R\):\s*([\s\S]+)$/
      );
      if (arMatch) {
        assertionText = arMatch[1].trim();
        reasonText = arMatch[2].trim();
      }
      const ans = answerMap.get(current.id) || { option: 'a', seconds: 180 };
      questions.push({
        id: current.id,
        section: current.section,
        sectionIndex: current.sectionIndex,
        sectionTotal: current.sectionTotal,
        prompt: fullPrompt,
        assertionText,
        reasonText,
        options: {
          a: current.options.a || '',
          b: current.options.b || '',
          c: current.options.c || '',
          d: current.options.d || '',
        },
        categoryLevel: current.categoryLevel,
        categoryLabel: current.categoryLabel,
        skills: current.skills,
        correctOption: ans.option,
        recommendedSeconds: ans.seconds,
      });
      current = null;
    }

    for (const line of lines) {
      const qMatch = line.match(qHeaderRegex);
      if (qMatch) {
        flush();
        current = {
          id: Number(qMatch[1]),
          section: qMatch[2].trim(),
          sectionIndex: Number(qMatch[3]),
          sectionTotal: Number(qMatch[4]),
          promptLines: [qMatch[5].trim()],
          options: {},
          categoryLevel: 2,
          categoryLabel: 'medium',
          skills: [],
        };
        continue;
      }
      if (!current) continue;

      const optMatch = line.match(optionRegex);
      if (optMatch) {
        current.options[optMatch[1]] = optMatch[2].trim();
        continue;
      }

      const metaMatch = line.match(metaRegex);
      if (metaMatch) {
        current.categoryLevel = Number(metaMatch[1]);
        current.categoryLabel = metaMatch[2].trim();
        current.skills = metaMatch[3]
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        flush();
        continue;
      }

      if (line.trim().length > 0 && Object.keys(current.options).length === 0) {
        current.promptLines.push(line.trim());
      }
    }
    flush();
    return questions;
  }

  function hydrateDataset(qRaw, aRaw) {
    const { answerMap, strategies, categorySummary } = parseAnswersText(aRaw);
    const questions = parseQuestionsText(qRaw, answerMap);
    const totalRecommendedSeconds = questions.reduce(
      (sum, q) => sum + q.recommendedSeconds,
      0
    );
    dataset = { questions, strategies, categorySummary, totalRecommendedSeconds };
  }

  // =========================================================================
  // LOCAL 16:9 SMART BOARD CANVAS-TO-IMAGE RENDERER (1 Question = 1 PNG)
  // =========================================================================
  function getThemePalette(theme) {
    if (theme === 'dark') {
      return {
        bg: '#111827',
        border: '#263244',
        subtleBg: '#1e293b',
        subtleBorder: '#334155',
        textPrimary: '#f8fafc',
        textSecondary: '#cbd5e1',
        textMuted: '#94a3b8',
        accent: '#10b981',
        accentSoft: 'rgba(16, 185, 129, 0.16)',
        badgeText: '#ffffff',
      };
    }
    return {
      bg: '#ffffff',
      border: '#e2e8f0',
      subtleBg: '#f8fafc',
      subtleBorder: '#cbd5e1',
      textPrimary: '#0f172a',
      textSecondary: '#334155',
      textMuted: '#64748b',
      accent: '#059669',
      accentSoft: '#ecfdf5',
      badgeText: '#ffffff',
    };
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxWidth) {
    const paragraphs = String(text || '').split('\n');
    const lines = [];
    for (const para of paragraphs) {
      const words = para.trim().split(/\s+/).filter(Boolean);
      if (words.length === 0) {
        lines.push('');
        continue;
      }
      let current = words[0];
      for (let i = 1; i < words.length; i++) {
        const test = `${current} ${words[i]}`;
        if (ctx.measureText(test).width <= maxWidth) {
          current = test;
        } else {
          lines.push(current);
          current = words[i];
        }
      }
      lines.push(current);
    }
    return lines;
  }

  function measureSlideLayout(mctx, q, isAnswerSlide, scaleFactor) {
    const W = 1680;
    const PAD_X = 56;
    const PAD_TOP = 38;
    const PAD_BOTTOM = 34;
    const CONTENT_W = W - PAD_X * 2;
    const COL_GAP = 18;
    const COL_W = (CONTENT_W - COL_GAP) / 2;

    const fontDisplay = '"Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
    const fontBody = '"Plus Jakarta Sans", system-ui, sans-serif';

    const headerH = 42;
    let cursorY = PAD_TOP + headerH + 22;

    const promptSize = Math.round(32 * scaleFactor);
    const promptLH = Math.round(44 * scaleFactor);
    const arSize = Math.round(26 * scaleFactor);
    const arLH = Math.round(36 * scaleFactor);
    const optSize = Math.round(23 * scaleFactor);
    const optLH = Math.round(32 * scaleFactor);
    const optPadY = Math.round(18 * scaleFactor);

    let promptLines = [];
    let assertionLines = [];
    let reasonLines = [];
    let aBoxH = 0;
    let rBoxH = 0;

    if (q.assertionText && q.reasonText) {
      mctx.font = `600 ${arSize}px ${fontDisplay}`;
      assertionLines = wrapLines(mctx, q.assertionText, CONTENT_W - 44);
      reasonLines = wrapLines(mctx, q.reasonText, CONTENT_W - 44);
      aBoxH = 42 + assertionLines.length * arLH + 16;
      rBoxH = 42 + reasonLines.length * arLH + 16;
      cursorY += aBoxH + 12 + rBoxH + 24;
    } else {
      mctx.font = `600 ${promptSize}px ${fontDisplay}`;
      promptLines = wrapLines(mctx, q.prompt, CONTENT_W);
      cursorY += promptLines.length * promptLH + 26;
    }

    const OPT_TEXT_X_OFFSET = 70;
    const OPT_RIGHT_PAD = 22;
    const OPT_MAX_TEXT_W = COL_W - OPT_TEXT_X_OFFSET - OPT_RIGHT_PAD;

    mctx.font = `500 ${optSize}px ${fontBody}`;
    const optCards = ['a', 'b', 'c', 'd'].map((key) => {
      const lines = wrapLines(mctx, q.options[key], OPT_MAX_TEXT_W);
      const extraTagH = isAnswerSlide && q.correctOption === key ? 24 : 0;
      const textBlockH = Math.max(38, lines.length * optLH + extraTagH);
      return {
        key,
        lines,
        rawBoxH: optPadY * 2 + textBlockH,
      };
    });

    const row1H = Math.max(optCards[0].rawBoxH, optCards[1].rawBoxH);
    const row2H = Math.max(optCards[2].rawBoxH, optCards[3].rawBoxH);
    const ROW_GAP = 16;

    cursorY += row1H + ROW_GAP + row2H;

    const footerGap = 22;
    const footerH = 22;
    const totalH = cursorY + footerGap + footerH + PAD_BOTTOM;

    return {
      W,
      H: totalH,
      PAD_X,
      PAD_TOP,
      CONTENT_W,
      COL_GAP,
      COL_W,
      headerH,
      promptSize,
      promptLH,
      arSize,
      arLH,
      optSize,
      optLH,
      optPadY,
      OPT_TEXT_X_OFFSET,
      promptLines,
      assertionLines,
      reasonLines,
      aBoxH,
      rBoxH,
      optCards,
      row1H,
      row2H,
      ROW_GAP,
    };
  }

  function renderQuestionToImageUrl(q, isAnswerSlide, theme) {
    const cacheKey = `${q.id}_${theme}_${isAnswerSlide ? 'ans' : 'q'}`;
    if (renderedImageCache.has(cacheKey)) {
      return renderedImageCache.get(cacheKey);
    }

    const palette = getThemePalette(theme);
    const DPR = 2;
    const measureCanvas = document.createElement('canvas');
    const mctx = measureCanvas.getContext('2d');

    let layout = measureSlideLayout(mctx, q, isAnswerSlide, 1.0);
    if (layout.H > 880) {
      layout = measureSlideLayout(mctx, q, isAnswerSlide, 0.9);
    }
    if (layout.H > 910) {
      layout = measureSlideLayout(mctx, q, isAnswerSlide, 0.82);
    }

    const targetMinH = 740;
    const H = Math.max(layout.H, targetMinH);
    const extraVerticalSpace = H - layout.H;

    const canvas = document.createElement('canvas');
    canvas.width = layout.W * DPR;
    canvas.height = H * DPR;
    const ctx = canvas.getContext('2d');
    ctx.scale(DPR, DPR);
    ctx.textBaseline = 'top';

    const fontDisplay = '"Outfit", "Plus Jakarta Sans", system-ui, sans-serif';
    const fontBody = '"Plus Jakarta Sans", system-ui, sans-serif';
    const fontMono = '"IBM Plex Mono", ui-monospace, monospace';

    ctx.fillStyle = palette.bg;
    drawRoundedRect(ctx, 1, 1, layout.W - 2, H - 2, 22);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = palette.border;
    ctx.stroke();

    // Header Row
    const catWord = q.categoryLabel.charAt(0).toUpperCase() + q.categoryLabel.slice(1);
    ctx.font = `700 22px ${fontMono}`;
    ctx.fillStyle = palette.textPrimary;
    const qTag = `SHEET ${pad2(q.id)} · Q${q.id}`;
    ctx.fillText(qTag, layout.PAD_X, layout.PAD_TOP + 3);
    const qTagW = ctx.measureText(qTag).width;

    ctx.font = `500 18px ${fontBody}`;
    ctx.fillStyle = palette.textMuted;
    const metaText = `  ·  ${q.section} [${q.sectionIndex}/${q.sectionTotal}]  ·  Category ${q.categoryLevel} (${catWord})  ·  ${formatMMSS(q.recommendedSeconds)}`;
    ctx.fillText(metaText, layout.PAD_X + qTagW + 4, layout.PAD_TOP + 6);

    if (isAnswerSlide) {
      const badgeLabel = `CORRECT: OPTION ${q.correctOption.toUpperCase()}`;
      ctx.font = `700 16px ${fontMono}`;
      const bw = ctx.measureText(badgeLabel).width + 28;
      const bx = layout.W - layout.PAD_X - bw;
      const by = layout.PAD_TOP - 1;
      ctx.fillStyle = palette.accentSoft;
      drawRoundedRect(ctx, bx, by, bw, 34, 8);
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = palette.accent;
      ctx.stroke();
      ctx.fillStyle = palette.accent;
      ctx.fillText(badgeLabel, bx + 14, by + 8);
    }

    const divY = layout.PAD_TOP + layout.headerH;
    ctx.beginPath();
    ctx.moveTo(layout.PAD_X, divY);
    ctx.lineTo(layout.W - layout.PAD_X, divY);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = palette.border;
    ctx.stroke();

    let y = divY + 22 + Math.round(extraVerticalSpace * 0.28);

    if (q.assertionText && q.reasonText) {
      const drawARBox = (label, lines, boxH) => {
        ctx.fillStyle = palette.subtleBg;
        drawRoundedRect(ctx, layout.PAD_X, y, layout.CONTENT_W, boxH, 14);
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = palette.border;
        ctx.stroke();

        ctx.font = `700 15px ${fontBody}`;
        ctx.fillStyle = palette.textMuted;
        ctx.fillText(label, layout.PAD_X + 22, y + 14);

        ctx.font = `600 ${layout.arSize}px ${fontDisplay}`;
        ctx.fillStyle = palette.textPrimary;
        let ly = y + 40;
        for (const line of lines) {
          ctx.fillText(line, layout.PAD_X + 22, ly);
          ly += layout.arLH;
        }
        y += boxH;
      };

      drawARBox('Assertion (A)', layout.assertionLines, layout.aBoxH);
      y += 12;
      drawARBox('Reason (R)', layout.reasonLines, layout.rBoxH);
      y += 24 + Math.round(extraVerticalSpace * 0.25);
    } else {
      ctx.font = `600 ${layout.promptSize}px ${fontDisplay}`;
      ctx.fillStyle = palette.textPrimary;
      for (const line of layout.promptLines) {
        ctx.fillText(line, layout.PAD_X, y);
        y += layout.promptLH;
      }
      y += 26 + Math.round(extraVerticalSpace * 0.28);
    }

    // 2x2 Option Grid
    const rowHeights = [layout.row1H, layout.row2H];
    for (let i = 0; i < 4; i++) {
      const opt = layout.optCards[i];
      const rowIdx = Math.floor(i / 2);
      const colIdx = i % 2;
      const ox = layout.PAD_X + colIdx * (layout.COL_W + layout.COL_GAP);
      const oy = y + rowIdx * (layout.row1H + layout.ROW_GAP);
      const boxH = rowHeights[rowIdx];

      const isCorrect = isAnswerSlide && q.correctOption === opt.key;
      ctx.fillStyle = isCorrect ? palette.accentSoft : palette.bg;
      drawRoundedRect(ctx, ox, oy, layout.COL_W, boxH, 14);
      ctx.fill();
      ctx.lineWidth = isCorrect ? 2.5 : 1.5;
      ctx.strokeStyle = isCorrect ? palette.accent : palette.border;
      ctx.stroke();

      const letterSize = 38;
      const lx = ox + 16;
      const ly = oy + layout.optPadY - 1;
      ctx.fillStyle = isCorrect ? palette.accent : palette.subtleBg;
      drawRoundedRect(ctx, lx, ly, letterSize, letterSize, 9);
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = isCorrect ? palette.accent : palette.subtleBorder;
      ctx.stroke();

      ctx.font = `700 19px ${fontMono}`;
      ctx.fillStyle = isCorrect ? palette.badgeText : palette.textPrimary;
      const letterChar = opt.key.toUpperCase();
      const charW = ctx.measureText(letterChar).width;
      ctx.fillText(letterChar, lx + (letterSize - charW) / 2, ly + 8);

      ctx.font = isCorrect
        ? `600 ${layout.optSize}px ${fontBody}`
        : `500 ${layout.optSize}px ${fontBody}`;
      ctx.fillStyle = palette.textPrimary;
      let ty = oy + layout.optPadY + 1;
      for (const line of opt.lines) {
        ctx.fillText(line, ox + layout.OPT_TEXT_X_OFFSET, ty);
        ty += layout.optLH;
      }

      if (isCorrect) {
        ctx.font = `700 15px ${fontBody}`;
        ctx.fillStyle = palette.accent;
        ctx.fillText('Correct Answer', ox + layout.OPT_TEXT_X_OFFSET, ty + 4);
      }
    }

    // Card Footer
    const fy = H - 34 - 20;
    ctx.font = `500 16px ${fontBody}`;
    ctx.fillStyle = palette.textMuted;
    ctx.fillText(`Skills: ${q.skills.join(' · ')}`, layout.PAD_X, fy);

    const slideLabel = `Sheet ${pad2(q.id)} of ${dataset.questions.length}`;
    ctx.font = `600 16px ${fontMono}`;
    const slW = ctx.measureText(slideLabel).width;
    ctx.fillText(slideLabel, layout.W - layout.PAD_X - slW, fy);

    const dataUrl = canvas.toDataURL('image/png');
    renderedImageCache.set(cacheKey, dataUrl);
    return dataUrl;
  }

  function prewarmNeighbors(centerIndex, isAnswerSlide) {
    const indices = [centerIndex + 1, centerIndex + 2, centerIndex - 1];
    indices.forEach((idx, step) => {
      if (idx >= 0 && idx < dataset.questions.length) {
        window.setTimeout(() => {
          const q = dataset.questions[idx];
          if (q) renderQuestionToImageUrl(q, isAnswerSlide, settings.theme);
        }, 40 * (step + 1));
      }
    });
  }

  async function syncAndCacheFiles(forceNetwork) {
    const cachedQ = localStorage.getItem(LS_KEYS.QUESTIONS_RAW);
    const cachedA = localStorage.getItem(LS_KEYS.ANSWERS_RAW);

    if (!forceNetwork && cachedQ && cachedA) {
      hydrateDataset(cachedQ, cachedA);
      renderAll();
    }

    try {
      const [qRes, aRes] = await Promise.all([
        fetch('./questions.txt', { cache: forceNetwork ? 'reload' : 'no-cache' }),
        fetch('./answers.txt', { cache: forceNetwork ? 'reload' : 'no-cache' }),
      ]);

      if (qRes.ok && aRes.ok) {
        const [qText, aText] = await Promise.all([qRes.text(), aRes.text()]);
        localStorage.setItem(LS_KEYS.QUESTIONS_RAW, qText);
        localStorage.setItem(LS_KEYS.ANSWERS_RAW, aText);
        localStorage.setItem(
          LS_KEYS.CACHE_META,
          JSON.stringify({
            syncedAt: new Date().toISOString(),
            questionsBytes: qText.length,
            answersBytes: aText.length,
          })
        );

        if ('caches' in window) {
          try {
            const cache = await caches.open(CACHE_NAME);
            await cache.addAll([
              './',
              './index.html',
              './styles.css',
              './app.js',
              './questions.txt',
              './answers.txt',
            ]);
          } catch {
            // ignore Cache API restrictions
          }
        }

        const questionsChanged = cachedQ !== qText;
        const answersChanged = cachedA !== aText;
        if (questionsChanged || answersChanged) {
          renderedImageCache.clear();
        }
        hydrateDataset(qText, aText);
        if (cachedA && answersChanged && dataset.questions.length > 0) {
          state.questionRemainingSec = getAllocatedSecondsForQuestion(
            dataset.questions[state.currentIndex]
          );
          state.bypassedEndTime = null;
          saveState();
          const totalMins = Math.round(dataset.totalRecommendedSeconds / 60);
          const startMins = parseHHMMToMinutes(settings.startTime);
          if (startMins !== null && totalMins > 0) {
            const endMins = (startMins + totalMins) % (24 * 60);
            settings.endTime = `${pad2(Math.floor(endMins / 60))}:${pad2(endMins % 60)}`;
            saveSettings();
          }
        }
        renderAll();
        updateCacheStatusText();
        return true;
      }
    } catch {
      if (cachedQ && cachedA && dataset.questions.length === 0) {
        hydrateDataset(cachedQ, cachedA);
        renderAll();
      }
    }
    updateCacheStatusText();
    return false;
  }

  function updateCacheStatusText() {
    try {
      const metaRaw = localStorage.getItem(LS_KEYS.CACHE_META);
      if (metaRaw) {
        const meta = JSON.parse(metaRaw);
        const dt = new Date(meta.syncedAt);
        el.cacheStatusText.textContent = `Cached ${dataset.questions.length} sheets in localStorage & Cache API · ${renderedImageCache.size} sheet images rendered locally (synced ${formatTime12(dt)}).`;
        return;
      }
    } catch {
      // ignore
    }
    el.cacheStatusText.textContent = `${dataset.questions.length} sheets loaded · ${renderedImageCache.size} images cached.`;
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  function getAllocatedSecondsForQuestion(q) {
    if (!q) return 180;
    if (settings.timerMode === 'standard') {
      return Math.max(30, Math.round((Number(settings.standardDurationMin) || 3) * 60));
    }
    const offsetSec = Math.round((Number(settings.answersOffsetMin) || 0) * 60);
    return Math.max(15, q.recommendedSeconds + offsetSec);
  }

  function ensureCurrentTimerInitialized() {
    const q = dataset.questions[state.currentIndex];
    if (!q) return;
    if (state.questionRemainingSec === null || state.questionRemainingSec === undefined) {
      state.questionRemainingSec = getAllocatedSecondsForQuestion(q);
    }
  }

  function applyTheme() {
    document.body.setAttribute('data-theme', settings.theme);
    el.themeToggleLabel.textContent = settings.theme === 'dark' ? 'Light' : 'Dark';
  }

  function applyZoomToViewport(viewportEl, zoomVal) {
    if (!viewportEl) return;
    if (zoomVal > 1.01) {
      viewportEl.classList.remove('is-fit');
      viewportEl.classList.add('is-zoomed');
    } else {
      viewportEl.classList.remove('is-zoomed');
      viewportEl.classList.add('is-fit');
      viewportEl.scrollTop = 0;
      viewportEl.scrollLeft = 0;
    }
  }

  // Stage Floating Zoom (100% to 225%)
  function applyStageZoom() {
    const clamped = Math.max(1.0, Math.min(2.25, Number(settings.zoom) || 1.0));
    settings.zoom = Number(clamped.toFixed(2));
    document.documentElement.style.setProperty('--zoom', String(settings.zoom));
    const pct = Math.round(settings.zoom * 100);
    el.btnZoomReset.textContent = pct === 100 ? 'Fit · 100%' : `${pct}%`;
    applyZoomToViewport(el.imageViewport, settings.zoom);
  }

  function adjustStageZoom(delta) {
    settings.zoom = Math.max(
      1.0,
      Math.min(2.25, Number((settings.zoom + delta).toFixed(2)))
    );
    saveSettings();
    applyStageZoom();
  }

  // Answers View Zoom (80% to 240%)
  function applyAnsZoom() {
    const clamped = Math.max(0.8, Math.min(2.4, Number(settings.ansZoom) || 1.0));
    settings.ansZoom = Number(clamped.toFixed(2));
    document.documentElement.style.setProperty('--ans-zoom', String(settings.ansZoom));
    el.btnAnsZoomReset.textContent = `${Math.round(settings.ansZoom * 100)}%`;
  }

  function adjustAnsZoom(delta) {
    settings.ansZoom = Math.max(
      0.8,
      Math.min(2.4, Number((settings.ansZoom + delta).toFixed(2)))
    );
    saveSettings();
    applyAnsZoom();
  }

  // Preview Modal Zoom (75% to 250%)
  function applyPreviewZoom() {
    const clamped = Math.max(0.75, Math.min(2.5, Number(settings.previewZoom) || 1.0));
    settings.previewZoom = Number(clamped.toFixed(2));
    document.documentElement.style.setProperty('--preview-zoom', String(settings.previewZoom));
    el.btnPrevZoomReset.textContent = `${Math.round(settings.previewZoom * 100)}%`;
    applyZoomToViewport(el.previewViewport, settings.previewZoom);
  }

  function adjustPreviewZoom(delta) {
    settings.previewZoom = Math.max(
      0.75,
      Math.min(2.5, Number((settings.previewZoom + delta).toFixed(2)))
    );
    saveSettings();
    applyPreviewZoom();
  }

  function renderHud() {
    const total = dataset.questions.length || 101;
    const q = dataset.questions[state.currentIndex];
    el.hudSheetBadge.textContent = `Sheet ${pad2(state.currentIndex + 1)}/${total}`;
    el.hudSectionBadge.textContent = q
      ? `${q.section} [${q.sectionIndex}/${q.sectionTotal}]`
      : 'Biology';
    el.hudStartTime.textContent = formatHHMM12(settings.startTime);
    el.hudEndTime.textContent = formatHHMM12(settings.endTime);
    el.hudLiveTime.textContent = formatTime12(new Date());

    const unlocked = isPresenterUnlocked();
    el.presenterBtnLabel.textContent = unlocked ? 'Presenter: ON' : 'Presenter: Locked';
    el.btnPresenterToggle.classList.toggle('hud-btn-active', unlocked);

    el.timerToggleLabel.textContent = state.timerRunning ? 'Pause' : 'Resume';
    el.fullscreenLabel.textContent = document.fullscreenElement ? 'Exit Full' : 'Full';
  }

  function renderRing() {
    const q = dataset.questions[state.currentIndex];
    if (!q) return;
    ensureCurrentTimerInitialized();

    const total = getAllocatedSecondsForQuestion(q);
    const rem = Math.max(0, state.questionRemainingSec);
    const ratio = total > 0 ? rem / total : 0;

    el.ringProgress.style.strokeDasharray = String(RING_CIRCUMFERENCE);
    el.ringProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - ratio));
    el.ringMmss.textContent = formatMMSS(rem);

    // Amber under 30 seconds, urgent crimson under 10 seconds
    el.ringContainer.classList.remove('is-amber', 'is-urgent');
    if (rem <= 10) {
      el.ringContainer.classList.add('is-urgent');
    } else if (rem < 30) {
      el.ringContainer.classList.add('is-amber');
    }

    if (!state.timerRunning) {
      el.autoSlideStatus.textContent = 'Paused';
    } else if (settings.autoForward) {
      el.autoSlideStatus.textContent = 'Auto ON';
    } else {
      el.autoSlideStatus.textContent = 'Auto OFF';
    }
    el.qTargetLabel.textContent = `Target ${formatMMSS(total)}`;
  }

  function renderProgressStrip() {
    const total = dataset.questions.length || 101;
    const unlocked = isPresenterUnlocked();
    if (el.progressStrip.childElementCount !== total) {
      el.progressStrip.innerHTML = '';
      for (let i = 0; i < total; i++) {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'mini-ring';
        dot.title = `Sheet ${pad2(i + 1)}`;
        dot.setAttribute('aria-label', `Sheet ${i + 1}`);
        dot.addEventListener('click', () => {
          requestAdminAction(
            () => goToQuestion(i),
            'Jump to Sheet',
            `Enter a presenter password to jump directly to Sheet ${pad2(i + 1)}.`
          );
        });
        el.progressStrip.appendChild(dot);
      }
    }

    const children = el.progressStrip.children;
    for (let i = 0; i < children.length; i++) {
      const node = children[i];
      node.classList.toggle('is-completed', i < state.currentIndex);
      node.classList.toggle('is-active', i === state.currentIndex);
      node.classList.toggle('is-clickable', unlocked);
    }
  }

  function renderQuestionSlide() {
    const q = dataset.questions[state.currentIndex];
    if (!q) return;

    const imgUrl = renderQuestionToImageUrl(q, false, settings.theme);
    el.questionSlideImg.src = imgUrl;
    el.questionSlideImg.alt = `Biology Sheet ${q.id} with options A, B, C, D`;
    el.imageLoading.classList.add('hidden');
    el.imageViewport.scrollTop = 0;
    el.imageViewport.scrollLeft = 0;

    el.btnPrev.disabled = state.currentIndex === 0;
    const isLast = state.currentIndex === dataset.questions.length - 1;
    if (isLast) {
      el.btnNext.textContent = state.answersUnlocked
        ? 'Answers →'
        : 'Answers (Locked)';
    } else {
      el.btnNext.textContent = 'Next →';
    }

    renderRing();
    renderProgressStrip();
    prewarmNeighbors(state.currentIndex, false);
  }

  function renderAnswersView() {
    if (!state.answersUnlocked || dataset.questions.length === 0) return;

    const totalMins = (dataset.totalRecommendedSeconds / 60).toFixed(1);
    el.answersSummaryMeta.textContent = `${dataset.questions.length} Sheets · ${dataset.totalRecommendedSeconds.toLocaleString()}s (${totalMins} min) Recommended Time`;

    el.btnAnsModeCards.classList.toggle('active', state.answerViewMode === 'cards');
    el.btnAnsModeGrid.classList.toggle('active', state.answerViewMode === 'grid');

    if (state.answerViewMode === 'cards') {
      el.ansCardsView.classList.remove('hidden');
      el.ansFullView.classList.add('hidden');
      renderBySheetCards();
    } else {
      el.ansCardsView.classList.add('hidden');
      el.ansFullView.classList.remove('hidden');
      renderFullAnswersGrid();
    }
  }

  function renderBySheetCards() {
    el.ansCardsView.innerHTML = dataset.questions
      .map((q, idx) => {
        const optsHtml = ['a', 'b', 'c', 'd']
          .map((key) => {
            const isCorrect = q.correctOption === key;
            return `<div class="ans-card-opt ${isCorrect ? 'is-correct' : ''}"><strong>${key.toUpperCase()})</strong> ${escapeHtml(q.options[key])}</div>`;
          })
          .join('');
        return `
          <article class="ans-sheet-card">
            <div class="ans-card-head">
              <span class="sheet-pill tabular-nums">Sheet ${pad2(q.id)} · Ans ${q.correctOption.toUpperCase()}</span>
              <span class="ans-card-meta tabular-nums">${escapeHtml(q.section)} · ${formatMMSS(q.recommendedSeconds)}</span>
            </div>
            <p class="ans-card-q">${escapeHtml(q.prompt)}</p>
            <div class="ans-card-opts">${optsHtml}</div>
            <button type="button" class="view-sheet-btn" data-preview-idx="${idx}">
              View Sheet
            </button>
          </article>
        `;
      })
      .join('');

    el.ansCardsView.querySelectorAll('.view-sheet-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-preview-idx'));
        openAnswerPreviewModal(idx);
      });
    });
  }

  function renderFullAnswersGrid() {
    el.strategyStrip.innerHTML = dataset.strategies
      .map(
        (s) => `
      <div class="strategy-card">
        <h4>${s.number}. ${escapeHtml(s.title)}</h4>
        <p>${escapeHtml(s.detail)}</p>
      </div>
    `
      )
      .join('');

    el.categorySummaryStrip.innerHTML = dataset.categorySummary
      .map((item) => `<span class="cat-chip">${escapeHtml(item)}</span>`)
      .join('');

    el.ansNumberGrid.innerHTML = dataset.questions
      .map(
        (q, idx) => `
      <button type="button" class="ans-tile-btn" data-preview-idx="${idx}" title="Open Sheet ${pad2(q.id)} Preview">
        <div>
          <div class="ans-tile-q">${pad2(q.id)}</div>
          <div class="ans-tile-sec">${q.recommendedSeconds}s</div>
        </div>
        <span class="ans-tile-ans">${q.correctOption.toUpperCase()}</span>
      </button>
    `
      )
      .join('');

    el.ansNumberGrid.querySelectorAll('.ans-tile-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-preview-idx'));
        openAnswerPreviewModal(idx);
      });
    });
  }

  function openAnswerPreviewModal(index) {
    if (dataset.questions.length === 0) return;
    state.previewIndex = Math.max(0, Math.min(dataset.questions.length - 1, index));
    saveState();
    renderPreviewModal();
    el.answerPreviewModal.classList.remove('hidden');
  }

  function renderPreviewModal() {
    const q = dataset.questions[state.previewIndex];
    if (!q) return;

    const imgUrl = renderQuestionToImageUrl(q, true, settings.theme);
    el.previewSlideImg.src = imgUrl;
    el.previewKicker.textContent = `Sheet ${pad2(q.id)} / ${dataset.questions.length} · ${q.section}`;
    el.previewModalTitle.textContent = `Answer: Option ${q.correctOption.toUpperCase()} (${formatMMSS(q.recommendedSeconds)})`;
    el.previewCounter.textContent = `Sheet ${pad2(q.id)} / ${dataset.questions.length}`;
    el.btnPreviewPrev.disabled = state.previewIndex === 0;
    el.btnPreviewNext.disabled = state.previewIndex === dataset.questions.length - 1;
    el.previewViewport.scrollTop = 0;
    el.previewViewport.scrollLeft = 0;
    applyPreviewZoom();
    prewarmNeighbors(state.previewIndex, true);
  }

  function openJumpModal() {
    el.jumpModalGrid.innerHTML = '';
    dataset.questions.forEach((q, idx) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'jump-tile' + (idx === state.currentIndex ? ' is-current' : '');
      tile.innerHTML = `<span class="jump-tile-num">${pad2(q.id)}</span><span class="jump-tile-sec">${formatMMSS(getAllocatedSecondsForQuestion(q))}</span>`;
      tile.addEventListener('click', () => {
        el.jumpModal.classList.add('hidden');
        goToQuestion(idx);
      });
      el.jumpModalGrid.appendChild(tile);
    });
    el.jumpModal.classList.remove('hidden');
  }

  function renderStageVisibility() {
    el.stageQuestion.classList.add('hidden');
    el.stageGate.classList.add('hidden');
    el.stageAnswers.classList.add('hidden');

    if (state.view === 'answers' && state.answersUnlocked) {
      el.stageAnswers.classList.remove('hidden');
      renderAnswersView();
    } else if (state.view === 'gate') {
      el.stageGate.classList.remove('hidden');
    } else {
      el.stageQuestion.classList.remove('hidden');
      renderQuestionSlide();
    }

    el.lockOverlay.classList.toggle('hidden', !state.boardLocked);
  }

  function renderSettingsControls() {
    el.setAutoForward.checked = Boolean(settings.autoForward);
    el.setModeAnswers.classList.toggle('active', settings.timerMode === 'answers');
    el.setModeStandard.classList.toggle('active', settings.timerMode === 'standard');
    el.standardDurationWrap.classList.toggle('hidden', settings.timerMode !== 'standard');
    el.answersScaleWrap.classList.toggle('hidden', settings.timerMode !== 'answers');

    const stdMin = Number(settings.standardDurationMin) || 3.0;
    el.standardDurReadout.textContent = `${stdMin.toFixed(1)} min (${Math.round(stdMin * 60)}s)`;

    const offMin = Number(settings.answersOffsetMin) || 0.0;
    const sign = offMin > 0 ? '+' : '';
    el.answersOffsetReadout.textContent =
      offMin === 0
        ? '+0.0 min (Exact answers.txt)'
        : `${sign}${offMin.toFixed(1)} min (${sign}${Math.round(offMin * 60)}s)`;

    el.setEndLockEnabled.checked = Boolean(settings.endLockEnabled);
    el.setStartTime.value = settings.startTime;
    el.setEndTime.value = settings.endTime;
    el.setPresenterLock.checked = Boolean(settings.presenterLock);
    el.setKeepAdminUnlocked.checked = Boolean(settings.keepAdminUnlocked);

    updateCacheStatusText();
  }

  function renderAll() {
    applyTheme();
    applyStageZoom();
    applyAnsZoom();
    applyPreviewZoom();
    renderHud();
    renderStageVisibility();
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function goToQuestion(index) {
    if (dataset.questions.length === 0) return;
    const clamped = Math.max(0, Math.min(dataset.questions.length - 1, index));
    state.currentIndex = clamped;
    const q = dataset.questions[clamped];
    state.questionRemainingSec = getAllocatedSecondsForQuestion(q);
    state.view = 'question';
    saveState();
    renderAll();
  }

  function requestAdminAction(actionFn, title, desc) {
    if (isPresenterUnlocked()) {
      actionFn();
      return;
    }
    pendingAdminAction = actionFn;
    el.authTitle.textContent = title || 'Enter Presenter Password';
    el.authDesc.textContent =
      desc ||
      'Controls, settings, timer pause/resume, and the 101-sheet Jump Grid are protected.';
    el.authKeepUnlocked.checked = Boolean(settings.keepAdminUnlocked);
    el.authError.classList.add('hidden');
    el.authPasswordInput.value = '';
    el.authModal.classList.remove('hidden');
    window.setTimeout(() => el.authPasswordInput.focus(), 50);
  }

  function handlePrevSlide() {
    if (state.boardLocked) return;
    const doPrev = () => {
      if (state.currentIndex > 0) {
        goToQuestion(state.currentIndex - 1);
      }
    };
    if (settings.presenterLock) {
      requestAdminAction(
        doPrev,
        'Presenter Navigation Locked',
        'Forward and backward controls are locked to presenters only.'
      );
    } else {
      doPrev();
    }
  }

  function handleNextSlide() {
    if (state.boardLocked) return;
    const doNext = () => {
      if (state.currentIndex < dataset.questions.length - 1) {
        goToQuestion(state.currentIndex + 1);
      } else {
        openAnswerGate();
      }
    };
    if (settings.presenterLock) {
      requestAdminAction(
        doNext,
        'Presenter Navigation Locked',
        'Forward and backward controls are locked to presenters only.'
      );
    } else {
      doNext();
    }
  }

  function openAnswerGate() {
    if (state.answersUnlocked) {
      state.view = 'answers';
      saveState();
      renderStageVisibility();
      return;
    }
    state.view = 'gate';
    el.gateKeepUnlocked.checked = Boolean(settings.keepAdminUnlocked);
    el.gateError.classList.add('hidden');
    el.gatePasswordInput.value = '';
    saveState();
    renderStageVisibility();
    window.setTimeout(() => el.gatePasswordInput.focus(), 60);
  }

  function openSettings() {
    renderSettingsControls();
    el.settingsModal.classList.remove('hidden');
  }

  function closeSettings() {
    el.settingsModal.classList.add('hidden');
    renderHud();
    renderRing();
    renderProgressStrip();
  }

  function tickEverySecond() {
    const now = new Date();
    el.hudLiveTime.textContent = formatTime12(now);

    if (settings.endLockEnabled && !state.boardLocked) {
      const startMins = parseHHMMToMinutes(settings.startTime);
      const endMins = parseHHMMToMinutes(settings.endTime);
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const crossesMidnight =
        startMins !== null && endMins !== null && endMins < startMins;
      const hasReachedEnd =
        endMins !== null &&
        (crossesMidnight
          ? nowMins < startMins && nowMins >= endMins
          : nowMins >= endMins);
      if (hasReachedEnd && state.bypassedEndTime !== settings.endTime) {
        state.boardLocked = true;
        saveState();
        renderStageVisibility();
        window.setTimeout(() => el.lockPasswordInput.focus(), 60);
      }
    }

    if (
      state.view === 'question' &&
      !state.boardLocked &&
      state.timerRunning &&
      dataset.questions.length > 0 &&
      el.settingsModal.classList.contains('hidden')
    ) {
      ensureCurrentTimerInitialized();
      if (state.questionRemainingSec > 0) {
        state.questionRemainingSec -= 1;
        saveState();
        renderRing();
      } else if (settings.autoForward) {
        if (state.currentIndex < dataset.questions.length - 1) {
          goToQuestion(state.currentIndex + 1);
        } else {
          openAnswerGate();
        }
      }
    }
  }

  function bindPasswordToggle(btn, input) {
    btn.addEventListener('click', () => {
      const isPass = input.type === 'password';
      input.type = isPass ? 'text' : 'password';
      btn.textContent = isPass ? 'Hide' : 'Show';
    });
  }

  function bindDragToPan(viewportEl, getZoomFn) {
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let scrollX = 0;
    let scrollY = 0;

    viewportEl.addEventListener('pointerdown', (e) => {
      if (getZoomFn() <= 1.01) return;
      if (e.pointerType === 'touch') return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      scrollX = viewportEl.scrollLeft;
      scrollY = viewportEl.scrollTop;
      viewportEl.classList.add('is-panning');
      viewportEl.setPointerCapture?.(e.pointerId);
    });

    viewportEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      viewportEl.scrollLeft = scrollX - dx;
      viewportEl.scrollTop = scrollY - dy;
    });

    const stop = () => {
      if (!dragging) return;
      dragging = false;
      viewportEl.classList.remove('is-panning');
    };
    viewportEl.addEventListener('pointerup', stop);
    viewportEl.addEventListener('pointercancel', stop);
  }

  function bindEvents() {
    // Floating Stage Zoom (100% to 225%)
    el.btnZoomOut.addEventListener('click', () => adjustStageZoom(-0.25));
    el.btnZoomIn.addEventListener('click', () => adjustStageZoom(0.25));
    el.btnZoomReset.addEventListener('click', () => {
      settings.zoom = 1.0;
      saveSettings();
      applyStageZoom();
    });

    window.addEventListener(
      'wheel',
      (e) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          if (!el.answerPreviewModal.classList.contains('hidden')) {
            adjustPreviewZoom(e.deltaY < 0 ? 0.15 : -0.15);
          } else if (state.view === 'answers') {
            adjustAnsZoom(e.deltaY < 0 ? 0.15 : -0.15);
          } else {
            adjustStageZoom(e.deltaY < 0 ? 0.15 : -0.15);
          }
        }
      },
      { passive: false }
    );

    bindDragToPan(el.imageViewport, () => settings.zoom);
    bindDragToPan(el.previewViewport, () => settings.previewZoom);

    // Header Controls
    el.btnPresenterToggle.addEventListener('click', () => {
      if (isPresenterUnlocked()) {
        adminSessionUnlocked = false;
        settings.keepAdminUnlocked = false;
        saveSettings();
        renderHud();
        renderProgressStrip();
      } else {
        requestAdminAction(
          () => {
            renderHud();
            renderProgressStrip();
          },
          'Unlock Presenter Mode',
          'Enter a presenter password to unlock Settings, Jump Grid, and Pause/Resume.'
        );
      }
    });

    el.btnOpenSettings.addEventListener('click', () => {
      requestAdminAction(
        openSettings,
        'Open Presenter Settings',
        'Settings, timing steps, schedule lock, and presenter restrictions are password-protected.'
      );
    });

    el.btnThemeToggle.addEventListener('click', () => {
      settings.theme = settings.theme === 'light' ? 'dark' : 'light';
      saveSettings();
      applyTheme();
      renderStageVisibility();
      if (!el.answerPreviewModal.classList.contains('hidden')) {
        renderPreviewModal();
      }
    });

    el.btnFullscreen.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
    document.addEventListener('fullscreenchange', renderHud);

    // Bottom Dock Controls
    el.btnPrev.addEventListener('click', handlePrevSlide);
    el.btnNext.addEventListener('click', handleNextSlide);

    el.btnTimerToggle.addEventListener('click', () => {
      requestAdminAction(
        () => {
          state.timerRunning = !state.timerRunning;
          saveState();
          renderHud();
          renderRing();
        },
        'Timer Pause / Resume',
        'Enter a presenter password to pause or resume the countdown timer.'
      );
    });

    el.btnOpenJump.addEventListener('click', () => {
      requestAdminAction(
        openJumpModal,
        'Open 101-Sheet Jump Grid',
        'Enter a presenter password to jump to any sheet or open the Answer Key.'
      );
    });

    el.btnCloseJump.addEventListener('click', () => {
      el.jumpModal.classList.add('hidden');
    });
    el.btnJumpOpenAnswers.addEventListener('click', () => {
      el.jumpModal.classList.add('hidden');
      state.answersUnlocked = true;
      state.view = 'answers';
      saveState();
      renderStageVisibility();
    });

    // Touch Swipe on Smart Board Image Viewport
    let touchStartX = null;
    let touchStartY = null;
    el.imageViewport.addEventListener(
      'touchstart',
      (e) => {
        if (e.changedTouches.length !== 1) return;
        touchStartX = e.changedTouches[0].clientX;
        touchStartY = e.changedTouches[0].clientY;
      },
      { passive: true }
    );
    el.imageViewport.addEventListener(
      'touchend',
      (e) => {
        if (touchStartX === null || touchStartY === null) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        touchStartX = null;
        touchStartY = null;
        if (
          settings.zoom <= 1.01 &&
          Math.abs(dx) > 75 &&
          Math.abs(dx) > Math.abs(dy) * 1.4
        ) {
          if (dx < 0) handleNextSlide();
          else handlePrevSlide();
        }
      },
      { passive: true }
    );

    // Keyboard Navigation
    window.addEventListener('keydown', (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (state.boardLocked) return;

      if (!el.answerPreviewModal.classList.contains('hidden')) {
        if (e.key === 'ArrowRight' && state.previewIndex < dataset.questions.length - 1) {
          state.previewIndex += 1;
          saveState();
          renderPreviewModal();
        } else if (e.key === 'ArrowLeft' && state.previewIndex > 0) {
          state.previewIndex -= 1;
          saveState();
          renderPreviewModal();
        } else if (e.key === 'Escape') {
          el.answerPreviewModal.classList.add('hidden');
        }
        return;
      }

      if (e.key === 'ArrowRight' && state.view === 'question') {
        handleNextSlide();
      } else if (e.key === 'ArrowLeft' && state.view === 'question') {
        handlePrevSlide();
      } else if (e.key === '+' || e.key === '=') {
        if (state.view === 'answers') adjustAnsZoom(0.2);
        else adjustStageZoom(0.25);
      } else if (e.key === '-') {
        if (state.view === 'answers') adjustAnsZoom(-0.2);
        else adjustStageZoom(-0.25);
      } else if (e.key === 'Escape') {
        el.authModal.classList.add('hidden');
        el.settingsModal.classList.add('hidden');
        el.jumpModal.classList.add('hidden');
      }
    });

    // Gate Form
    bindPasswordToggle(el.btnGateToggleVis, el.gatePasswordInput);
    el.btnGateBack.addEventListener('click', () => {
      state.view = 'question';
      saveState();
      renderStageVisibility();
    });
    el.gateForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (isValidPassword(el.gatePasswordInput.value)) {
        adminSessionUnlocked = true;
        if (el.gateKeepUnlocked.checked) {
          settings.keepAdminUnlocked = true;
          saveSettings();
        }
        state.answersUnlocked = true;
        state.view = 'answers';
        el.gateError.classList.add('hidden');
        saveState();
        renderHud();
        renderStageVisibility();
      } else {
        el.gateError.textContent = 'Incorrect password. Try again.';
        el.gateError.classList.remove('hidden');
      }
    });

    // Answers View Controls
    el.btnAnsModeCards.addEventListener('click', () => {
      state.answerViewMode = 'cards';
      saveState();
      renderAnswersView();
    });
    el.btnAnsModeGrid.addEventListener('click', () => {
      state.answerViewMode = 'grid';
      saveState();
      renderAnswersView();
    });
    el.btnAnsZoomOut.addEventListener('click', () => adjustAnsZoom(-0.2));
    el.btnAnsZoomIn.addEventListener('click', () => adjustAnsZoom(0.2));
    el.btnAnsZoomReset.addEventListener('click', () => {
      settings.ansZoom = 1.0;
      saveSettings();
      applyAnsZoom();
    });
    el.btnAnsBackBoard.addEventListener('click', () => {
      state.view = 'question';
      saveState();
      renderStageVisibility();
    });
    el.btnAnsRelock.addEventListener('click', () => {
      state.answersUnlocked = false;
      state.view = 'gate';
      saveState();
      renderStageVisibility();
    });

    // Answer Sheet Preview Modal (75% - 250%)
    el.btnPrevZoomOut.addEventListener('click', () => adjustPreviewZoom(-0.25));
    el.btnPrevZoomIn.addEventListener('click', () => adjustPreviewZoom(0.25));
    el.btnPrevZoomReset.addEventListener('click', () => {
      settings.previewZoom = 1.0;
      saveSettings();
      applyPreviewZoom();
    });
    el.btnPreviewClose.addEventListener('click', () => {
      el.answerPreviewModal.classList.add('hidden');
    });
    el.btnPreviewPrev.addEventListener('click', () => {
      if (state.previewIndex > 0) {
        state.previewIndex -= 1;
        saveState();
        renderPreviewModal();
      }
    });
    el.btnPreviewNext.addEventListener('click', () => {
      if (state.previewIndex < dataset.questions.length - 1) {
        state.previewIndex += 1;
        saveState();
        renderPreviewModal();
      }
    });

    // Lock Overlay Form
    bindPasswordToggle(el.btnLockToggleVis, el.lockPasswordInput);
    el.lockForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (isValidPassword(el.lockPasswordInput.value)) {
        state.boardLocked = false;
        state.bypassedEndTime = settings.endTime;
        adminSessionUnlocked = true;
        if (el.lockKeepUnlocked.checked) {
          settings.keepAdminUnlocked = true;
          saveSettings();
        }
        el.lockError.classList.add('hidden');
        el.lockPasswordInput.value = '';
        saveState();
        renderHud();
        renderProgressStrip();
        renderStageVisibility();
      } else {
        el.lockError.textContent = 'Incorrect password.';
        el.lockError.classList.remove('hidden');
      }
    });

    // Presenter Auth Modal Form
    bindPasswordToggle(el.btnAuthToggleVis, el.authPasswordInput);
    el.btnAuthCancel.addEventListener('click', () => {
      pendingAdminAction = null;
      el.authModal.classList.add('hidden');
    });
    el.authForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (isValidPassword(el.authPasswordInput.value)) {
        adminSessionUnlocked = true;
        if (el.authKeepUnlocked.checked) {
          settings.keepAdminUnlocked = true;
          saveSettings();
        }
        el.authError.classList.add('hidden');
        el.authModal.classList.add('hidden');
        renderHud();
        renderProgressStrip();
        const action = pendingAdminAction;
        pendingAdminAction = null;
        if (action) action();
      } else {
        el.authError.textContent = 'Incorrect password.';
        el.authError.classList.remove('hidden');
      }
    });

    // Settings Modal Controls
    el.btnCloseSettings.addEventListener('click', closeSettings);
    el.btnRestartSheet1.addEventListener('click', () => {
      state.answersUnlocked = false;
      state.boardLocked = false;
      goToQuestion(0);
      closeSettings();
    });
    el.btnLockNow.addEventListener('click', () => {
      state.boardLocked = true;
      adminSessionUnlocked = false;
      settings.keepAdminUnlocked = false;
      saveSettings();
      el.settingsModal.classList.add('hidden');
      saveState();
      renderHud();
      renderStageVisibility();
    });

    el.setAutoForward.addEventListener('change', (e) => {
      settings.autoForward = e.target.checked;
      saveSettings();
      renderRing();
    });

    el.setModeAnswers.addEventListener('click', () => {
      settings.timerMode = 'answers';
      saveSettings();
      state.questionRemainingSec = getAllocatedSecondsForQuestion(
        dataset.questions[state.currentIndex]
      );
      saveState();
      renderSettingsControls();
      renderRing();
    });

    el.setModeStandard.addEventListener('click', () => {
      settings.timerMode = 'standard';
      saveSettings();
      state.questionRemainingSec = getAllocatedSecondsForQuestion(
        dataset.questions[state.currentIndex]
      );
      saveState();
      renderSettingsControls();
      renderRing();
    });

    // 0.5 min Stepper for Standard Duration
    el.btnDurMinus.addEventListener('click', () => {
      settings.standardDurationMin = Math.max(
        0.5,
        Number(((Number(settings.standardDurationMin) || 3) - 0.5).toFixed(1))
      );
      saveSettings();
      state.questionRemainingSec = getAllocatedSecondsForQuestion(
        dataset.questions[state.currentIndex]
      );
      saveState();
      renderSettingsControls();
      renderRing();
    });
    el.btnDurPlus.addEventListener('click', () => {
      settings.standardDurationMin = Math.min(
        15.0,
        Number(((Number(settings.standardDurationMin) || 3) + 0.5).toFixed(1))
      );
      saveSettings();
      state.questionRemainingSec = getAllocatedSecondsForQuestion(
        dataset.questions[state.currentIndex]
      );
      saveState();
      renderSettingsControls();
      renderRing();
    });

    // 0.5 min Stepper for answers.txt Offset
    el.btnOffsetMinus.addEventListener('click', () => {
      settings.answersOffsetMin = Math.max(
        -1.5,
        Number(((Number(settings.answersOffsetMin) || 0) - 0.5).toFixed(1))
      );
      saveSettings();
      state.questionRemainingSec = getAllocatedSecondsForQuestion(
        dataset.questions[state.currentIndex]
      );
      saveState();
      renderSettingsControls();
      renderRing();
    });
    el.btnOffsetPlus.addEventListener('click', () => {
      settings.answersOffsetMin = Math.min(
        5.0,
        Number(((Number(settings.answersOffsetMin) || 0) + 0.5).toFixed(1))
      );
      saveSettings();
      state.questionRemainingSec = getAllocatedSecondsForQuestion(
        dataset.questions[state.currentIndex]
      );
      saveState();
      renderSettingsControls();
      renderRing();
    });
    el.btnOffsetReset.addEventListener('click', () => {
      settings.answersOffsetMin = 0.0;
      saveSettings();
      state.questionRemainingSec = getAllocatedSecondsForQuestion(
        dataset.questions[state.currentIndex]
      );
      saveState();
      renderSettingsControls();
      renderRing();
    });

    el.btnResetQTimer.addEventListener('click', () => {
      state.questionRemainingSec = getAllocatedSecondsForQuestion(
        dataset.questions[state.currentIndex]
      );
      saveState();
      renderRing();
    });

    el.setEndLockEnabled.addEventListener('change', (e) => {
      settings.endLockEnabled = e.target.checked;
      saveSettings();
    });

    el.setStartTime.addEventListener('change', (e) => {
      settings.startTime = e.target.value;
      saveSettings();
      renderHud();
    });

    el.setEndTime.addEventListener('change', (e) => {
      settings.endTime = e.target.value;
      state.bypassedEndTime = null;
      saveSettings();
      saveState();
      renderHud();
    });

    el.btnSetStartNow.addEventListener('click', () => {
      settings.startTime = toHHMM(new Date());
      saveSettings();
      renderSettingsControls();
      renderHud();
    });

    document.querySelectorAll('.end-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mins = Number(btn.getAttribute('data-mins'));
        settings.endTime = addMinutesToHHMM(new Date(), mins);
        state.bypassedEndTime = null;
        saveSettings();
        saveState();
        renderSettingsControls();
        renderHud();
      });
    });

    el.setPresenterLock.addEventListener('change', (e) => {
      settings.presenterLock = e.target.checked;
      saveSettings();
    });

    el.setKeepAdminUnlocked.addEventListener('change', (e) => {
      settings.keepAdminUnlocked = e.target.checked;
      adminSessionUnlocked = e.target.checked;
      saveSettings();
      renderHud();
      renderProgressStrip();
    });

    el.btnResyncFiles.addEventListener('click', async () => {
      el.cacheStatusText.textContent = 'Re-fetching questions.txt and answers.txt...';
      renderedImageCache.clear();
      await syncAndCacheFiles(true);
    });

    el.btnPrerenderAll.addEventListener('click', () => {
      if (dataset.questions.length === 0) return;
      el.btnPrerenderAll.disabled = true;
      let idx = 0;
      function batch() {
        const end = Math.min(idx + 5, dataset.questions.length);
        for (; idx < end; idx++) {
          renderQuestionToImageUrl(dataset.questions[idx], false, settings.theme);
        }
        updateCacheStatusText();
        if (idx < dataset.questions.length) {
          window.setTimeout(batch, 16);
        } else {
          el.btnPrerenderAll.disabled = false;
        }
      }
      batch();
    });

    el.btnOpenAnswersAdmin.addEventListener('click', () => {
      state.answersUnlocked = true;
      state.view = 'answers';
      saveState();
      closeSettings();
      renderStageVisibility();
    });
  }

  async function init() {
    registerServiceWorker();
    bindEvents();
    applyTheme();
    applyStageZoom();
    applyAnsZoom();
    applyPreviewZoom();

    await syncAndCacheFiles(false);
    ensureCurrentTimerInitialized();
    renderAll();

    if (document.fonts && document.fonts.ready) {
      Promise.race([
        document.fonts.ready,
        new Promise((resolve) => window.setTimeout(resolve, 1200)),
      ])
        .then(() => {
          if (!fontsLoaded) {
            fontsLoaded = true;
            renderedImageCache.clear();
            renderStageVisibility();
          }
        })
        .catch(() => {});
    }

    window.setInterval(tickEverySecond, 1000);
  }

  init();
})();
