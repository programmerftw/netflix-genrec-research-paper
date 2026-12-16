(() => {
  'use strict';
  const panel = document.querySelector('.context-panel');
  const editor = panel?.querySelector('.context-editor');
  const prompt = document.getElementById('context-prompt');
  if (!panel || !editor || !prompt || document.getElementById('context-lab')) return;

  const make = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const svg = (tag, attributes = {}) => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    return element;
  };
  const fields = {
    omit: document.getElementById('omit-noise'),
    compress: document.getElementById('compress-binge'),
    detail: document.getElementById('keep-detail'),
  };
  const rawParagraphs = [
    'Context: a member is browsing on TV this evening.',
    'High-signal history: watched Mindhunter, a crime investigation series, for two hours. Gave Wednesday, a supernatural mystery series, a thumbs-up after a 45-minute play.',
    'At 7:00 PM, played episode one of Stranger Things. At 7:50 PM, played episode two of Stranger Things. At 8:40 PM, played episode three of Stranger Things. At 9:30 PM, played episode four of Stranger Things.',
    'Brief activity: opened a comedy title and stopped after five seconds. Opened a second comedy title and stopped after eight seconds. Clicked a documentary preview, then immediately returned to browsing. Opened an action title and stopped after three seconds.',
    'Saved for later: Dark, a German mystery series involving time travel and interconnected families.',
    'Task: score items from the catalog for this member.',
  ];
  const categoryNames = { context: 'request context', signal: 'meaningful engagement', repeat: 'repeated viewing', noise: 'brief activity', saved: 'saved title', task: 'ranking task' };
  function categoryFor(text) {
    if (text.startsWith('Context:')) return 'context';
    if (text.startsWith('High-signal') || text.startsWith('Recent history:')) return 'signal';
    if (text.startsWith('At ') || text.startsWith('Repeated activity:')) return 'repeat';
    if (text.startsWith('Brief activity:')) return 'noise';
    if (text.startsWith('Saved for later:')) return 'saved';
    return 'task';
  }
  function tokenize(text) {
    const occurrences = new Map();
    return text.trim().split(/\n\s*\n/u).filter(Boolean).flatMap(paragraph => {
      const category = categoryFor(paragraph);
      return paragraph.trim().split(/\s+/u).map(word => {
        const prefix = `${category}:${word}`;
        const count = occurrences.get(prefix) || 0;
        occurrences.set(prefix, count + 1);
        return { word, category, key: `${prefix}:${count}` };
      });
    });
  }
  const rawWords = tokenize(rawParagraphs.join('\n\n'));
  const root = make('section', 'context-lab');
  root.id = 'context-lab';
  root.setAttribute('aria-label', 'Animated context curation experiment');
  const header = make('div', 'cl-header');
  const heading = make('div');
  heading.append(make('span', 'cl-overline', 'WATCH THE EDIT HAPPEN'), make('h3', '', 'Keep the signal. Let the noise go.'));
  const controlGroup = make('div', 'cl-transport');
  controlGroup.setAttribute('role', 'group');
  controlGroup.setAttribute('aria-label', 'Context animation controls');
  const play = make('button', 'cl-play', '▶ Run cleanup');
  play.type = 'button';
  play.id = 'context-lab-play';
  const step = make('button', 'cl-step', 'Step →');
  step.type = 'button';
  step.id = 'context-lab-step';
  const replay = make('button', 'cl-replay', '↻');
  replay.type = 'button';
  replay.id = 'context-lab-replay';
  replay.setAttribute('aria-label', 'Replay the context cleanup');
  controlGroup.append(play, step, replay);
  header.append(heading, controlGroup);

  const stage = make('div', 'cl-stage');
  const source = make('div', 'cl-source');
  const sourceLabel = make('div', 'cl-board-label');
  sourceLabel.append(make('span', '', 'RAW HISTORY'), make('strong', '', `${rawWords.length} words`));
  const sourceBoard = make('div', 'cl-word-map cl-raw-map');
  sourceBoard.setAttribute('aria-hidden', 'true');
  const sourceCells = new Map();
  rawWords.forEach(token => {
    const cell = make('span', `cl-word cl-${token.category}`);
    cell.dataset.key = token.key;
    cell.title = `${token.word} · ${categoryNames[token.category]}`;
    sourceCells.set(token.key, cell);
    sourceBoard.append(cell);
  });
  const packets = make('div', 'cl-packets');
  const packetData = [
    { category: 'signal', title: 'Long plays & a thumbs-up', detail: 'Mindhunter · Wednesday' },
    { category: 'repeat', title: 'Four episodes, one evening', detail: 'Stranger Things · repeated events' },
    { category: 'noise', title: 'Four fleeting interactions', detail: 'Brief plays · a preview click' },
  ];
  const packetNodes = {};
  packetData.forEach(item => {
    const row = make('div', `cl-packet cl-${item.category}`);
    const marker = make('i', 'cl-packet-marker');
    const copy = make('div');
    copy.append(make('strong', '', item.title), make('span', '', item.detail));
    const count = make('span', 'cl-packet-count');
    row.append(marker, copy, count);
    packets.append(row);
    packetNodes[item.category] = { row, count };
  });
  source.append(sourceLabel, sourceBoard, packets);

  const gate = make('div', 'cl-gate');
  const gateArt = svg('svg', { viewBox: '0 0 180 220', fill: 'none', 'aria-hidden': 'true' });
  const defs = svg('defs');
  const gradient = svg('linearGradient', { id: 'cl-flow-gradient', x1: '0', x2: '180', y1: '110', y2: '110', gradientUnits: 'userSpaceOnUse' });
  gradient.append(svg('stop', { 'stop-color': 'var(--context-gradient-start)', 'stop-opacity': '.15' }), svg('stop', { offset: '.5', 'stop-color': 'var(--context-gradient-middle)', 'stop-opacity': '.8' }), svg('stop', { offset: '1', 'stop-color': 'var(--context-gradient-end)', 'stop-opacity': '.25' }));
  defs.append(gradient);
  gateArt.append(defs);
  ['M0 30C60 30 35 110 90 110S130 55 180 55', 'M0 70C45 70 48 110 90 110S140 85 180 85', 'M0 110H180', 'M0 150C45 150 48 110 90 110S140 135 180 135', 'M0 190C60 190 35 110 90 110S130 165 180 165'].forEach((path, index) => {
    gateArt.append(svg('path', { d: path, stroke: 'url(#cl-flow-gradient)', 'stroke-width': '1.25' }));
    const moving = svg('path', { d: path, class: 'cl-flow-line', 'stroke-width': '2', 'stroke-dasharray': '5 160', style: `animation-delay:${index * -.4}s` });
    gateArt.append(moving);
  });
  gateArt.append(svg('circle', { cx: '90', cy: '110', r: '31', class: 'cl-gate-halo' }), svg('circle', { cx: '90', cy: '110', r: '24', class: 'cl-gate-ring' }));
  const gateGlyph = svg('path', { d: 'M76 102H104M81 110H99M86 118H94', class: 'cl-gate-glyph', 'stroke-linecap': 'round', 'stroke-width': '2' });
  gateArt.append(gateGlyph);
  const gateText = make('span', 'cl-gate-label', 'CURATE');
  gate.append(gateArt, gateText);

  const output = make('div', 'cl-output');
  const outputLabel = make('div', 'cl-board-label');
  const outputCount = make('strong');
  outputCount.id = 'context-lab-count';
  outputLabel.append(make('span', '', 'WHAT THE MODEL GETS'), outputCount);
  const outputBoard = make('div', 'cl-word-map cl-clean-map');
  outputBoard.tabIndex = 0;
  outputBoard.setAttribute('role', 'group');
  outputBoard.setAttribute('aria-label', 'Current prompt word map. Use left and right arrow keys to inspect words.');
  const inspector = make('div', 'cl-inspector', 'Each square is one word. Hover to inspect.');
  inspector.setAttribute('aria-live', 'polite');
  const savings = make('div', 'cl-savings');
  const savingsValue = make('strong');
  const savingsDescription = make('span');
  savings.append(savingsValue, savingsDescription);
  const outputNote = make('p', 'cl-output-note');
  output.append(outputLabel, outputBoard, inspector, savings, outputNote);
  stage.append(source, gate, output);

  const timeline = make('div', 'cl-timeline');
  const stageNames = ['Read the history', 'Omit noisy events', 'Compress the binge', 'Keep useful detail'];
  const stageButtons = stageNames.map((label, index) => {
    const button = make('button', 'cl-timeline-step');
    button.type = 'button';
    button.dataset.cleanupStage = String(index);
    button.append(make('span', '', String(index + 1).padStart(2, '0')), make('strong', '', label));
    timeline.append(button);
    return button;
  });
  timeline.setAttribute('role', 'group');
  timeline.setAttribute('aria-label', 'Context cleanup stages');
  const status = make('p', 'cl-status');
  status.setAttribute('aria-live', 'polite');
  const legend = make('div', 'cl-legend');
  ['signal', 'repeat', 'noise'].forEach((category, index) => {
    const item = make('span', `cl-legend-item cl-${category}`);
    item.append(make('i'), make('span', '', ['Useful signal', 'Repeated behavior', 'Low-signal activity'][index]));
    legend.append(item);
  });
  legend.append(make('span', 'cl-disclaimer', 'Word-level illustration · not model tokens'));
  root.append(header, stage, timeline, status, legend);
  editor.before(root);

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let motionAllowed = !reducedMotion.matches && document.documentElement.dataset.motion !== 'paused';
  let visible = true;
  let playing = false;
  let currentStage = 3;
  let elapsed = 0;
  let previousTime = 0;
  let frame = 0;
  let internalChange = false;
  let selectedWord = -1;
  let currentTokens = [];
  const animations = new Set();
  const currentCells = new Map();
  const duration = 1800;

  function animate(element, keyframes, options) {
    if (!motionAllowed || reducedMotion.matches || !visible || typeof element.animate !== 'function') return null;
    const animation = element.animate(keyframes, options);
    animations.add(animation);
    animation.finished.then(() => animations.delete(animation)).catch(() => animations.delete(animation));
    return animation;
  }
  function cancelTransientAnimations() {
    animations.forEach(animation => animation.cancel());
    animations.clear();
    root.querySelectorAll('.cl-flight').forEach(node => node.remove());
  }
  function flyWords(tokens, removed) {
    if (!motionAllowed || reducedMotion.matches || !visible) return;
    const bounds = root.getBoundingClientRect();
    const gateBounds = gate.getBoundingClientRect();
    const selected = tokens.filter((_, index) => index % Math.max(1, Math.floor(tokens.length / 13)) === 0).slice(0, 13);
    selected.forEach((token, index) => {
      const sourceCell = sourceCells.get(token.key);
      const outputCell = currentCells.get(token.key);
      if (!sourceCell || (!removed && !outputCell)) return;
      const from = sourceCell.getBoundingClientRect();
      const target = removed ? gateBounds : outputCell.getBoundingClientRect();
      if (!from.width || !target.width) return;
      const flight = make('span', `cl-flight cl-${token.category}`, token.word);
      flight.style.left = `${from.left - bounds.left}px`;
      flight.style.top = `${from.top - bounds.top}px`;
      flight.setAttribute('aria-hidden', 'true');
      root.append(flight);
      const dx = target.left - from.left + (removed ? target.width / 2 : 0);
      const dy = target.top - from.top + (removed ? target.height / 2 : 0);
      const animation = animate(flight, [
        { transform: 'translate(0, 0) scale(.45)', opacity: 0 },
        { transform: `translate(${dx * .32}px, ${dy * .25 - 25}px) scale(1)`, opacity: .9, offset: .35 },
        { transform: `translate(${dx}px, ${dy}px) scale(.3)`, opacity: 0 },
      ], { duration: 930, delay: index * 37, easing: 'cubic-bezier(.2,.65,.3,1)', fill: 'both' });
      if (animation) animation.finished.then(() => flight.remove()).catch(() => flight.remove());
      else flight.remove();
    });
  }
  function describeWord(index) {
    if (!currentTokens.length) return;
    selectedWord = Math.max(0, Math.min(currentTokens.length - 1, index));
    const token = currentTokens[selectedWord];
    currentCells.forEach((cell, key) => cell.classList.toggle('is-inspected', key === token.key));
    inspector.textContent = `“${token.word}” · ${categoryNames[token.category]} · word ${selectedWord + 1} of ${currentTokens.length}`;
  }
  outputBoard.addEventListener('pointerover', event => {
    const tile = event.target.closest('.cl-word');
    if (tile) describeWord(currentTokens.findIndex(token => token.key === tile.dataset.key));
  });
  outputBoard.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    describeWord(event.key === 'Home' ? 0 : event.key === 'End' ? currentTokens.length - 1 : selectedWord + (event.key === 'ArrowRight' ? 1 : -1));
  });

  function render(animateChanges = true) {
    cancelTransientAnimations();
    const oldTokens = currentTokens;
    const oldRects = new Map([...currentCells].map(([key, cell]) => [key, cell.getBoundingClientRect()]));
    currentTokens = tokenize(prompt.textContent);
    const keys = new Set(currentTokens.map(token => token.key));
    const oldKeys = new Set(oldTokens.map(token => token.key));
    for (const [key, cell] of currentCells) if (!keys.has(key)) { cell.remove(); currentCells.delete(key); }
    currentTokens.forEach((token, index) => {
      let cell = currentCells.get(token.key);
      const isNew = !cell;
      if (!cell) {
        cell = make('span', `cl-word cl-${token.category}`);
        cell.dataset.key = token.key;
        cell.setAttribute('aria-hidden', 'true');
        cell.title = token.word;
        currentCells.set(token.key, cell);
      }
      outputBoard.append(cell);
      if (animateChanges && isNew) animate(cell, [{ opacity: 0, transform: 'scale(.15)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 450, delay: (index % 19) * 16, fill: 'both', easing: 'cubic-bezier(.2,.8,.3,1)' });
    });
    if (animateChanges) {
      currentCells.forEach((cell, key) => {
        const before = oldRects.get(key);
        if (!before) return;
        const after = cell.getBoundingClientRect();
        const dx = before.left - after.left;
        const dy = before.top - after.top;
        if (dx || dy) animate(cell, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }], { duration: 600, easing: 'cubic-bezier(.2,.8,.3,1)' });
      });
      const removed = oldTokens.filter(token => !keys.has(token.key));
      flyWords(removed.length ? removed : currentTokens.filter(token => !oldKeys.has(token.key)), removed.length > 0);
    }
    rawWords.forEach(token => {
      const retained = keys.has(token.key);
      sourceCells.get(token.key).classList.toggle('is-removed', !retained);
    });
    for (const category of ['signal', 'repeat', 'noise']) {
      const total = rawWords.filter(token => token.category === category).length;
      const current = currentTokens.filter(token => token.category === category).length;
      packetNodes[category].count.textContent = total === current ? `${total}w` : `${total} → ${current}w`;
      packetNodes[category].row.classList.toggle('is-omitted', current === 0);
      packetNodes[category].row.classList.toggle('is-compressed', current > 0 && current < total);
    }
    outputCount.textContent = `${currentTokens.length} words`;
    const removedCount = rawWords.length - currentTokens.length;
    savingsValue.textContent = `${Math.round((removedCount / rawWords.length) * 100)}%`;
    savingsDescription.textContent = `less text · ${removedCount} words removed`;
    outputNote.textContent = fields.detail.checked ? 'The long plays, explicit feedback, and useful title details survive the edit.' : 'Smaller is not automatically better: important engagement and title details are missing.';
    root.classList.toggle('is-detail-trimmed', !fields.detail.checked);
    selectedWord = -1;
    inspector.textContent = 'Each square is one word. Hover or use ← → to inspect.';
    updateControls();
  }
  const stageMessages = [
    'Start with the full event log. Useful details, repeated events, and fleeting clicks all compete for space.',
    'Omit low-signal activity: the brief plays and noisy preview click leave the context.',
    'Compress four episode descriptions into one statement about a single evening of viewing.',
    'Keep the meaningful details. This is deliberate editing, rather than cutting everything shorter.',
  ];
  function updateControls() {
    root.classList.toggle('is-playing', playing && visible && motionAllowed);
    root.classList.toggle('is-motion-paused', !motionAllowed || reducedMotion.matches);
    play.textContent = playing ? 'Ⅱ Pause' : !motionAllowed ? 'Step cleanup →' : currentStage >= 3 ? '▶ Run cleanup' : '▶ Continue';
    play.setAttribute('aria-label', playing ? 'Pause context cleanup animation' : !motionAllowed ? 'Step through the context cleanup' : 'Play context cleanup animation');
    play.setAttribute('aria-pressed', String(playing));
    stageButtons.forEach((button, index) => {
      button.classList.toggle('is-active', index === currentStage);
      button.classList.toggle('is-done', currentStage >= index);
      button.setAttribute('aria-pressed', String(index === currentStage));
    });
    root.style.setProperty('--cleanup-progress', String(Math.max(0, currentStage) / 3));
    status.textContent = currentStage >= 0 ? stageMessages[currentStage] : 'Your edit, visualized. Toggle the options below and watch the words reorganize.';
  }
  function applyStage(index) {
    currentStage = index;
    internalChange = true;
    fields.omit.checked = index >= 1;
    fields.compress.checked = index >= 2;
    fields.detail.checked = true;
    fields.omit.dispatchEvent(new Event('change', { bubbles: true }));
    internalChange = false;
    render();
    if (index === 3) {
      playing = false;
      updateControls();
      for (const cell of currentCells.values()) {
        if (cell.classList.contains('cl-signal') || cell.classList.contains('cl-saved')) animate(cell, [{ filter: 'brightness(1)' }, { filter: 'brightness(2)', offset: .4 }, { filter: 'brightness(1)' }], { duration: 900 });
      }
    }
  }
  function schedule() {
    cancelAnimationFrame(frame);
    if (playing && visible && motionAllowed && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function tick(time) {
    if (!playing || !visible || !motionAllowed || document.hidden) return;
    if (previousTime) elapsed += Math.min(time - previousTime, 100);
    previousTime = time;
    if (elapsed >= duration) { elapsed = 0; applyStage(Math.min(3, currentStage + 1)); }
    schedule();
  }
  function setPlaying(next) {
    playing = next && motionAllowed;
    previousTime = 0;
    animations.forEach(animation => { if (playing) animation.play(); else animation.pause(); });
    updateControls();
    schedule();
  }
  function nextStage() {
    setPlaying(false);
    elapsed = 0;
    applyStage(currentStage < 0 || currentStage >= 3 ? 0 : currentStage + 1);
  }
  play.addEventListener('click', () => {
    if (!motionAllowed) { nextStage(); return; }
    if (playing) { setPlaying(false); return; }
    if (currentStage < 0 || currentStage >= 3) { elapsed = 0; applyStage(0); }
    setPlaying(true);
  });
  replay.addEventListener('click', () => { elapsed = 0; applyStage(0); setPlaying(motionAllowed); });
  step.addEventListener('click', nextStage);
  stageButtons.forEach((button, index) => button.addEventListener('click', () => { setPlaying(false); elapsed = 0; applyStage(index); }));
  Object.values(fields).forEach(field => field.addEventListener('change', () => {
    if (internalChange) return;
    setPlaying(false);
    currentStage = -1;
    render();
  }));
  document.getElementById('context-reset')?.addEventListener('click', () => { setPlaying(false); currentStage = 3; render(); });
  window.addEventListener('margin-motion', event => {
    motionAllowed = Boolean(event.detail?.playing) && !reducedMotion.matches;
    if (!motionAllowed) { setPlaying(false); animations.forEach(animation => animation.pause()); }
    updateControls();
  });
  reducedMotion.addEventListener('change', () => { motionAllowed = !reducedMotion.matches && document.documentElement.dataset.motion !== 'paused'; if (!motionAllowed) setPlaying(false); updateControls(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      previousTime = 0;
      if (!visible) animations.forEach(animation => animation.pause());
      else if (motionAllowed) animations.forEach(animation => animation.play());
      updateControls();
      schedule();
    }, { rootMargin: '100px' }).observe(root);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { previousTime = 0; cancelAnimationFrame(frame); animations.forEach(animation => animation.pause()); }
    else { previousTime = 0; if (motionAllowed) animations.forEach(animation => animation.play()); schedule(); }
  });
  render(false);
})();
