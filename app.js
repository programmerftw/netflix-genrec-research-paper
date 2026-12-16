(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const make = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const storageKey = 'margin-genrec-reading-settings';
  let preferences = { theme: 'dusk', size: 100, technical: false };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (saved && typeof saved === 'object') {
      preferences = {
        theme: saved.theme === 'light' || saved.theme === 'paper' ? 'light' : 'dusk',
        size: [100, 110, 120].includes(saved.size) ? saved.size : 100,
        technical: saved.technical === true,
      };
    }
  } catch { /* Reading controls also work when browser storage is unavailable. */ }

  const savePreferences = () => {
    try { localStorage.setItem(storageKey, JSON.stringify(preferences)); } catch { /* Optional persistence. */ }
  };
  const setPressed = (buttons, predicate) => buttons.forEach(button => {
    const active = predicate(button);
    button.setAttribute('aria-pressed', String(active));
    button.classList.toggle('active', active);
  });

  // Reading controls are local preferences; no request leaves the page.
  function setTheme(value) {
    preferences.theme = value === 'light' ? 'light' : 'dusk';
    document.documentElement.dataset.theme = preferences.theme;
    document.documentElement.style.colorScheme = preferences.theme === 'light' ? 'light' : 'dark';
    $('meta[name="theme-color"]').content = preferences.theme === 'light' ? '#f4f1e7' : '#292b25';
    setPressed($$('[data-reading-theme]'), button => button.dataset.readingTheme === preferences.theme);
  }
  function setTextSize(value) {
    const size = Number(value);
    preferences.size = [100, 110, 120].includes(size) ? size : 100;
    document.documentElement.style.setProperty('--reading-scale', String(preferences.size / 100));
    $('#text-size').value = String(preferences.size);
    $('#text-size-label').value = `${preferences.size}%`;
    $('#text-size-label').textContent = `${preferences.size}%`;
  }
  function setTechnicalNotes(open) {
    preferences.technical = Boolean(open);
    $('#technical-mode').checked = preferences.technical;
    $$('.technical-note').forEach(note => { note.open = preferences.technical; });
  }
  setTheme(preferences.theme);
  setTextSize(preferences.size);
  setTechnicalNotes(preferences.technical);
  $$('[data-reading-theme]').forEach(button => button.addEventListener('click', () => {
    setTheme(button.dataset.readingTheme);
    savePreferences();
  }));
  $('#text-size').addEventListener('input', event => {
    setTextSize(event.target.value);
    savePreferences();
  });
  $('#technical-mode').addEventListener('change', event => {
    setTechnicalNotes(event.target.checked);
    savePreferences();
  });

  const settings = $('#reading-settings');
  const settingsToggle = $('#settings-toggle');
  function setSettings(open, restoreFocus = false) {
    settings.hidden = !open;
    settingsToggle.setAttribute('aria-expanded', String(open));
    if (restoreFocus) settingsToggle.focus({ preventScroll: true });
  }
  settingsToggle.addEventListener('click', () => setSettings(settings.hidden));
  document.addEventListener('click', event => {
    if (!settings.hidden && !event.target.closest('.settings-wrap')) setSettings(false);
  });

  // A compact, keyboard-accessible chapter menu on smaller screens.
  const sidebar = $('#sidebar');
  const menuToggle = $('#menu-toggle');
  const backdrop = $('#sidebar-backdrop');
  const mobile = matchMedia('(max-width: 1050px)');
  let menuOpen = false;
  function setMenu(open, restoreFocus = false) {
    menuOpen = Boolean(open && mobile.matches);
    sidebar.classList.toggle('open', menuOpen);
    document.body.classList.toggle('menu-open', menuOpen);
    menuToggle.setAttribute('aria-expanded', String(menuOpen));
    menuToggle.setAttribute('aria-label', menuOpen ? 'Close chapter menu' : 'Open chapter menu');
    backdrop.hidden = !menuOpen;
    sidebar.inert = mobile.matches && !menuOpen;
    if (menuOpen) {
      setSettings(false);
      $('.chapter-nav a.active', sidebar)?.focus({ preventScroll: true });
    } else if (restoreFocus && mobile.matches) {
      menuToggle.focus({ preventScroll: true });
    }
  }
  menuToggle.addEventListener('click', () => setMenu(!menuOpen, menuOpen));
  backdrop.addEventListener('click', () => setMenu(false, true));
  $$('a[href^="#"]', sidebar).forEach(link => link.addEventListener('click', () => {
    if (!menuOpen) return;
    setMenu(false);
    const target = document.getElementById(link.hash.slice(1));
    if (target) {
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  }));
  mobile.addEventListener('change', () => setMenu(false));
  setMenu(false);

  // The active chapter follows the reading position, including direct hash links.
  const chapters = $$('.chapter');
  const chapterLinks = $$('.chapter-nav a');
  const pageProgress = $('#page-progress');
  const journeyProgress = $('#journey-progress');
  const readingPercent = $('#reading-percent');
  const topbar = $('.topbar');
  let scrollScheduled = false;
  let currentChapter = -1;
  let lastPercent = -1;
  function updateReadingPosition() {
    scrollScheduled = false;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    const ratio = maxScroll ? Math.min(1, Math.max(0, scrollY / maxScroll)) : 0;
    const percent = Math.round(ratio * 100);
    pageProgress.style.width = `${(ratio * 100).toFixed(2)}%`;
    journeyProgress.style.width = `${(ratio * 100).toFixed(2)}%`;
    if (lastPercent !== percent) {
      readingPercent.textContent = `${percent}%`;
      lastPercent = percent;
    }
    topbar.classList.toggle('scrolled', scrollY > 12);
    let activeIndex = 0;
    const cutoff = topbar.getBoundingClientRect().height + 90;
    chapters.forEach((chapter, index) => {
      if (chapter.getBoundingClientRect().top <= cutoff) activeIndex = index;
    });
    if (maxScroll > 0 && maxScroll - scrollY < 4) activeIndex = chapters.length - 1;
    if (activeIndex !== currentChapter) {
      currentChapter = activeIndex;
      chapterLinks.forEach((link, index) => {
        link.classList.toggle('active', index === activeIndex);
        link.classList.toggle('completed', index < activeIndex);
        if (index === activeIndex) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
  }
  function scheduleReadingUpdate() {
    if (scrollScheduled) return;
    scrollScheduled = true;
    requestAnimationFrame(updateReadingPosition);
  }
  addEventListener('scroll', scheduleReadingUpdate, { passive: true });
  addEventListener('resize', scheduleReadingUpdate, { passive: true });
  addEventListener('hashchange', scheduleReadingUpdate);
  document.addEventListener('toggle', scheduleReadingUpdate, true);
  if ('ResizeObserver' in window) new ResizeObserver(scheduleReadingUpdate).observe(document.body);
  scheduleReadingUpdate();

  const phases = {
    '1': {
      label: 'PHASE 01 · THE FOUNDATION',
      title: 'Learn the catalog. Understand the member.',
      description: 'Netflix adapts an open-source LLM on its own data, building content understanding, personalization, and language skills. This broad foundation is updated relatively infrequently.',
      value: '+10–20%',
      result: 'offline MRR',
      note: 'vs. using an off-the-shelf LLM as the backbone',
    },
    '2': {
      label: 'PHASE 02 · THE RECOMMENDATION TASK',
      title: 'Teach the foundation to rank—and keep it fresh.',
      description: 'Recommendation-specific histories, engagement labels, and reward signals teach the model to rank catalog items. More frequent updates help it follow new releases, changing popularity, and evolving member interests.',
      value: '+35–50%',
      result: 'offline MRR',
      note: 'vs. a freshly trained Phase-1 model; the relative benefit grows as that foundation becomes stale',
    },
  };
  $$('[data-phase]').forEach(button => button.addEventListener('click', () => {
    const phase = phases[button.dataset.phase];
    $('#phase-label').textContent = phase.label;
    $('#phase-title').textContent = phase.title;
    $('#phase-description').textContent = phase.description;
    $('#phase-result-value').textContent = phase.value;
    $('#phase-result-label').textContent = phase.result;
    $('#phase-result-note').textContent = phase.note;
    setPressed($$('[data-phase]'), candidate => candidate === button);
  }));

  // Real text editing and word counting; this does not estimate GenRec quality.
  function contextText(omitNoise, compressBinge, keepDetail) {
    const paragraphs = ['Context: a member is browsing on TV this evening.'];
    paragraphs.push(keepDetail
      ? 'High-signal history: watched Mindhunter, a crime investigation series, for two hours. Gave Wednesday, a supernatural mystery series, a thumbs-up after a 45-minute play.'
      : 'Recent history: watched Mindhunter and Wednesday.');
    paragraphs.push(compressBinge
      ? 'Repeated activity: watched four episodes of Stranger Things in one evening.'
      : 'At 7:00 PM, played episode one of Stranger Things. At 7:50 PM, played episode two of Stranger Things. At 8:40 PM, played episode three of Stranger Things. At 9:30 PM, played episode four of Stranger Things.');
    if (!omitNoise) {
      paragraphs.push('Brief activity: opened a comedy title and stopped after five seconds. Opened a second comedy title and stopped after eight seconds. Clicked a documentary preview, then immediately returned to browsing. Opened an action title and stopped after three seconds.');
    }
    if (keepDetail) paragraphs.push('Saved for later: Dark, a German mystery series involving time travel and interconnected families.');
    else paragraphs.push('Saved for later: Dark.');
    paragraphs.push('Task: score items from the catalog for this member.');
    return paragraphs.join('\n\n');
  }
  const countWords = text => text.trim() ? text.trim().split(/\s+/u).length : 0;
  const maximumWords = countWords(contextText(false, false, true));
  function renderContext() {
    const omitNoise = $('#omit-noise').checked;
    const compressBinge = $('#compress-binge').checked;
    const keepDetail = $('#keep-detail').checked;
    const prompt = contextText(omitNoise, compressBinge, keepDetail);
    const words = countWords(prompt);
    $('#context-prompt').textContent = prompt;
    $('#context-prompt').style.whiteSpace = 'pre-wrap';
    $('#context-word-count').textContent = String(words);
    $('#context-token-bar').style.width = `${(words / maximumWords) * 100}%`;
    let feedback;
    if (!keepDetail) feedback = 'Shorter, but some useful engagement and title details are now missing.';
    else if (omitNoise && compressBinge) feedback = 'Useful detail stays; noisy clicks and repeated wording go.';
    else if (!omitNoise && !compressBinge) feedback = 'The longest version: useful details compete with noise and repeated events.';
    else if (omitNoise) feedback = 'Noise removed. The repeated episode descriptions still take up space.';
    else feedback = 'The binge is summarized. Brief, low-signal activity still uses space.';
    $('#context-feedback').textContent = feedback;
  }
  ['omit-noise', 'compress-binge', 'keep-detail'].forEach(id => {
    $(`#${id}`).addEventListener('change', renderContext);
  });
  $('#context-reset').addEventListener('click', () => {
    ['omit-noise', 'compress-binge', 'keep-detail'].forEach(id => { $(`#${id}`).checked = true; });
    renderContext();
  });
  renderContext();

  $$('[data-results]').forEach(button => button.addEventListener('click', () => {
    const selected = button.dataset.results;
    $('#offline-results').hidden = selected !== 'offline';
    $('#online-results').hidden = selected !== 'online';
    setPressed($$('[data-results]'), candidate => candidate === button);
  }));
  function renderReciprocalRank() {
    const rank = Number($('#mrr-rank').value);
    $('#mrr-rank-label').textContent = `rank ${rank}`;
    $('#mrr-value').textContent = `1 / ${rank} = ${(1 / rank).toFixed(3)}`;
    $$('.mrr-positions span').forEach((position, index) => position.classList.toggle('active', index + 1 === rank));
    $('#mrr-rank').setAttribute('aria-valuetext', `Rank ${rank}; reciprocal rank ${(1 / rank).toFixed(3)}`);
  }
  $('#mrr-rank').addEventListener('input', renderReciprocalRank);
  renderReciprocalRank();

  const quizMessages = {
    scores: 'Exactly. GenRec reads the context once, then its catalog-aware head produces item scores. Those scores determine the ranking.',
    text: 'The backbone can model language, but deployed GenRec uses its ranking head. It outputs scores for catalog items, rather than a chat response. Try again.',
    features: 'GenRec moves much of the work toward context engineering. Its output is a ranking of catalog items, not a new handcrafted feature set. Try again.',
  };
  $$('[data-answer]').forEach(button => {
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      const answer = button.dataset.answer;
      const correct = answer === 'scores';
      $$('[data-answer]').forEach(candidate => {
        const selected = candidate === button;
        candidate.classList.toggle('selected', selected);
        candidate.classList.toggle('correct', selected && correct);
        candidate.classList.toggle('incorrect', selected && !correct);
        candidate.setAttribute('aria-pressed', String(selected));
      });
      const feedback = $('#quiz-feedback');
      feedback.textContent = quizMessages[answer];
      feedback.classList.toggle('correct', correct);
      feedback.classList.toggle('incorrect', !correct);
    });
  });

  const glossary = [
    { term: 'Ranker', aliases: 'ranking recommendation ordering', definition: 'A model that assigns scores to items so they can be placed in a personalized order. GenRec ranks the catalog, or a supplied candidate set, for a member and their context.' },
    { term: 'LLM', aliases: 'large language model transformer backbone', definition: 'A large language model learns patterns in text. GenRec uses a decoder-only Transformer adapted to Netflix data, then adds a head for recommendation scoring.' },
    { term: 'Context engineering', aliases: 'prompt verbalization history signals', definition: 'Choosing which information the model receives and how to express it. For GenRec, this includes retaining meaningful engagements, removing noise, and compressing repeated events within a limited context budget.' },
    { term: 'Token', aliases: 'tokenization words context window', definition: 'A unit of text processed by a language model: often part of a word, a whole short word, or punctuation. A word count is not a token count. More input tokens generally mean more computation.' },
    { term: 'Catalog-aware scoring head', aliases: 'catalog head ranking output items embedding', definition: 'The part of GenRec that combines the member representation with learned item embeddings to score catalog items. Its output space is restricted to those items, preventing recommendations of invented titles outside that space.' },
    { term: 'Embedding', aliases: 'representation vector hidden state', definition: 'A learned list of numbers representing an item or some context. GenRec combines a pooled representation of the member’s context with learned embeddings of catalog items to compute ranking scores.' },
    { term: 'Prefill-only inference', aliases: 'prefill serving forward pass decoding', definition: 'An inference design that reads the input context once and produces item scores in one forward pass. GenRec skips the repeated token-by-token decoding that a text-generating chatbot would use.' },
    { term: 'Post-training', aliases: 'phase 2 finetuning fine tuning learning', definition: 'Further training that specializes an existing model for a task. GenRec’s Phase 2 teaches the Netflix foundation model to rank recommendations using task-specific data, engagement labels, and reward signals.' },
    { term: 'Reward-weighted loss', aliases: 'alignment satisfaction training objective reward signals', definition: 'A training approach that gives some examples more influence than others. GenRec uses weights from reward models to favor long-term value and rebalance content or engagement types. This is not the same as running a full reinforcement-learning algorithm.' },
    { term: 'MRR', aliases: 'mean reciprocal rank offline metric reciprocal ranking', definition: 'Mean reciprocal rank. For each request, take one divided by the rank of a relevant item, then average across requests. A relevant item at rank 1 contributes 1; at rank 2 it contributes 0.5. Higher is better.' },
    { term: 'A/B test', aliases: 'online experiment treatment control significance p value', definition: 'An experiment comparing a treatment with a control on live traffic. The paper compares GenRec with the production ranker for four weeks on selected batch-compute surfaces. Statistical significance describes evidence of a difference, not how large that difference is.' },
    { term: 'Batch-compute surface', aliases: 'batch offline precomputed deployment serving', definition: 'A recommendation setting where scores can be computed in batches rather than requiring a fresh interactive response for every action. The paper’s online evidence concerns selected surfaces of this kind.' },
  ];
  const dialog = $('#glossary-dialog');
  const glossarySearch = $('#glossary-search');
  const glossaryEntries = $('#glossary-entries');
  let glossaryTrigger = null;
  let highlightedTerm = '';

  function renderGlossary() {
    const query = glossarySearch.value.trim().toLocaleLowerCase();
    const matches = glossary.filter(entry => `${entry.term} ${entry.aliases} ${entry.definition}`.toLocaleLowerCase().includes(query));
    const fragment = document.createDocumentFragment();
    matches.forEach(entry => {
      const article = make('article', 'glossary-entry');
      article.id = `glossary-${glossary.indexOf(entry)}`;
      article.dataset.term = entry.term;
      article.tabIndex = -1;
      article.classList.toggle('highlighted', entry.term === highlightedTerm);
      article.append(make('h3', '', entry.term), make('p', '', entry.definition));
      fragment.append(article);
    });
    glossaryEntries.replaceChildren(fragment);
    $('#glossary-empty').hidden = matches.length > 0;
  }
  function openGlossary(trigger, term = '') {
    glossaryTrigger = trigger;
    highlightedTerm = term;
    glossarySearch.value = '';
    renderGlossary();
    setSettings(false);
    if (menuOpen) setMenu(false);
    if (!dialog.open) dialog.showModal();
    requestAnimationFrame(() => {
      if (!dialog.open) return;
      const entry = $$('.glossary-entry', dialog).find(article => article.dataset.term === term);
      if (entry) {
        entry.focus({ preventScroll: true });
        entry.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      } else {
        glossarySearch.focus({ preventScroll: true });
        dialog.scrollTop = 0;
      }
    });
  }
  $$('[data-open-glossary]').forEach(button => button.addEventListener('click', () => openGlossary(button)));
  $$('[data-term]').forEach(button => button.addEventListener('click', () => openGlossary(button, button.dataset.term)));
  glossarySearch.addEventListener('input', () => {
    highlightedTerm = '';
    renderGlossary();
  });
  $('#glossary-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    const restore = glossaryTrigger && !glossaryTrigger.closest('[inert]') ? glossaryTrigger : menuToggle;
    if (restore?.isConnected) restore.focus({ preventScroll: true });
  });
  renderGlossary();

  document.addEventListener('keydown', event => {
    // Native <dialog> handles Escape and traps focus while the glossary is open.
    if (dialog.open) return;
    if (event.key === 'Escape') {
      if (!settings.hidden) {
        setSettings(false, true);
        event.preventDefault();
      }
      if (menuOpen) {
        setMenu(false, true);
        event.preventDefault();
      }
    }
    if (event.key === 'Tab' && menuOpen) {
      const focusable = $$('a[href], button:not([disabled]), input:not([disabled])', sidebar);
      const choices = [...focusable, menuToggle];
      const current = choices.indexOf(document.activeElement);
      const direction = event.shiftKey ? -1 : 1;
      const next = current < 0 ? 0 : (current + direction + choices.length) % choices.length;
      event.preventDefault();
      choices[next].focus();
    }
  });
})();
