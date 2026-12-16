(() => {
  'use strict';

  const anchor = document.querySelector('#architecture .key-insight');
  if (!anchor || document.getElementById('serving-lab')) return;
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const svg = (tag, attributes = {}) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, String(value)));
    return node;
  };
  const control = (id, text, label) => {
    const node = make('button', '', text);
    node.id = id;
    node.type = 'button';
    node.setAttribute('aria-label', label);
    return node;
  };

  const lab = make('section', 'serving-lab');
  lab.id = 'serving-lab';
  lab.dataset.step = '0';
  lab.setAttribute('aria-labelledby', 'serving-lab-title');
  const header = make('div', 'sl-header');
  const title = make('h3', '', 'One input. Two output paths.');
  title.id = 'serving-lab-title';
  const transport = make('div', 'sl-controls');
  transport.setAttribute('role', 'group');
  transport.setAttribute('aria-label', 'Inference comparison controls');
  const play = control('serving-play', 'Play', 'Play the inference comparison');
  const next = control('serving-step', 'Step →', 'Advance one inference step');
  const reset = control('serving-reset', 'Reset', 'Reset the inference comparison');
  transport.append(play, next, reset);
  header.append(title, transport);

  const shared = make('div', 'sl-shared-input');
  const sharedLabel = make('span', 'sl-input-label', 'SAME VIEWING HISTORY');
  const sharedCopy = make('span', 'sl-input-copy', 'Each path reads its input once: prefill.');
  const prefillState = make('span', 'sl-prefill-state', 'Ready');
  prefillState.id = 'serving-prefill-state';
  shared.append(sharedLabel, sharedCopy, prefillState);

  const lanes = make('div', 'sl-lanes');
  const textLane = make('div', 'sl-lane sl-text-lane');
  const textHeading = make('div', 'sl-lane-heading');
  textHeading.append(make('strong', '', 'Generate a text response'));
  const textState = make('span', 'sl-lane-state', 'Prefill, then decode');
  textState.id = 'serving-text-state';
  textHeading.append(textState);
  const textScene = make('div', 'sl-scene');
  const loop = svg('svg', { class: 'sl-return-route', viewBox: '0 0 400 104', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  loop.append(svg('path', { d: 'M344 76 C344 8 80 8 80 57', class: 'sl-return-path' }));
  loop.append(svg('path', { d: 'm76 51 4 6 4-6', class: 'sl-return-arrow' }));
  const packet = svg('circle', { class: 'sl-return-packet', cx: '344', cy: '76', r: '3.6' });
  loop.append(packet);
  const loopLabel = make('span', 'sl-loop-label', 'Next token → another decode step');
  const textModel = make('div', 'sl-model sl-text-model');
  textModel.append(make('strong', '', 'LLM'), make('span', '', 'Cached state'));
  const textArrow = make('span', 'sl-forward-arrow', '→');
  textArrow.setAttribute('aria-hidden', 'true');
  const tokens = make('div', 'sl-tokens');
  tokens.id = 'serving-tokens';
  tokens.setAttribute('role', 'group');
  tokens.setAttribute('aria-label', 'Generated token pieces');
  const pieces = ['Try', ' Dark', ' tonight', '.'];
  const tokenNodes = pieces.map((piece, index) => {
    const node = make('span', 'sl-token', piece);
    node.dataset.token = String(index);
    node.hidden = true;
    tokens.append(node);
    return node;
  });
  const textPlaceholder = make('span', 'sl-output-placeholder', 'Text appears one piece at a time');
  tokens.append(textPlaceholder);
  textScene.append(loop, loopLabel, textModel, textArrow, tokens);
  textLane.append(textHeading, textScene);

  const rankLane = make('div', 'sl-lane sl-rank-lane');
  const rankHeading = make('div', 'sl-lane-heading');
  rankHeading.append(make('strong', '', 'GenRec: score the catalog'));
  const rankState = make('span', 'sl-lane-state', 'Prefill + scoring head');
  rankState.id = 'serving-rank-state';
  rankHeading.append(rankState);
  const rankScene = make('div', 'sl-scene');
  const rankModel = make('div', 'sl-model sl-rank-model');
  rankModel.append(make('strong', '', 'GenRec'), make('span', '', 'One read'));
  const fan = svg('svg', { class: 'sl-score-fan', viewBox: '0 0 70 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  [15, 38, 61, 84].forEach(y => fan.append(svg('path', { d: `M0 50 C38 50 35 ${y} 70 ${y}` })));
  const rankOutput = make('div', 'sl-ranking');
  rankOutput.id = 'serving-ranking';
  rankOutput.setAttribute('role', 'group');
  rankOutput.setAttribute('aria-label', 'Catalog scores, four illustrative items shown');
  const rankItems = [['Dark', 88], ['Umbrella Academy', 71], ['Black Mirror', 55], ['The Good Place', 34]];
  rankItems.forEach(([name, width]) => {
    const row = make('div', 'sl-score-row');
    row.append(make('span', '', name));
    const track = make('span', 'sl-score-track');
    track.setAttribute('aria-hidden', 'true');
    const bar = make('i');
    bar.style.setProperty('--sl-score-width', `${width}%`);
    track.append(bar);
    row.append(track);
    rankOutput.append(row);
  });
  const rankPlaceholder = make('span', 'sl-ranking-placeholder', 'All candidate scores appear together');
  rankScene.append(rankModel, fan, rankOutput, rankPlaceholder);
  rankLane.append(rankHeading, rankScene);
  lanes.append(textLane, rankLane);

  const footer = make('div', 'sl-explanation');
  const stepLabel = make('span', 'sl-step-label', 'READY');
  stepLabel.id = 'serving-counter';
  const status = make('p', 'sl-status');
  status.id = 'serving-status';
  status.setAttribute('aria-live', 'off');
  footer.append(stepLabel, status);
  const note = make('p', 'sl-footnote', 'Illustrative token pieces and score bars. Later text tokens reuse cached state. This compares output mechanisms, not measured latency or Netflix’s production baseline.');
  lab.append(header, shared, lanes, footer, note);
  anchor.after(lab);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let globalMotion = document.documentElement.dataset.motion !== 'paused';
  const motionAllowed = () => globalMotion && !reduced.matches;
  let visible = !('IntersectionObserver' in window);
  let autoStarted = false;
  let playing = false;
  let stage = 0;
  let elapsed = 0;
  let previousTime = null;
  let frame = null;
  const beat = 1600;
  const messages = [
    'Both paths start with the same input. Play or step to follow what each produces.',
    'Prefill completes: the text model produces its first token. GenRec produces the candidate scores together.',
    'The text model decodes its next token using cached state. GenRec’s ranking is already available.',
    'Another decode step extends the response. The catalog ranking does not need this text-generation loop.',
    'The response is complete. GenRec obtained its ranking after prefill, without decoding a title token by token.',
  ];

  function paintPacket(progress) {
    const show = playing && visible && motionAllowed() && stage > 0 && stage < 4 && !document.hidden;
    packet.style.opacity = show ? '1' : '0';
    if (!show) return;
    const t = progress;
    const u = 1 - t;
    const x = u ** 3 * 344 + 3 * u ** 2 * t * 344 + 3 * u * t ** 2 * 80 + t ** 3 * 80;
    const y = u ** 3 * 76 + 3 * u ** 2 * t * 8 + 3 * u * t ** 2 * 8 + t ** 3 * 57;
    packet.setAttribute('cx', x.toFixed(2));
    packet.setAttribute('cy', y.toFixed(2));
  }
  function syncControls() {
    const allowed = motionAllowed();
    lab.classList.toggle('sl-playing', playing && visible && allowed && !document.hidden);
    lab.classList.toggle('sl-motion-paused', !allowed);
    play.textContent = !allowed ? 'Motion paused' : playing ? 'Pause' : stage === 4 ? 'Replay' : 'Play';
    play.setAttribute('aria-label', !allowed ? 'Animation paused; use Step to explore' : playing ? 'Pause the inference comparison' : stage === 4 ? 'Replay the inference comparison' : 'Play the inference comparison');
    play.setAttribute('aria-pressed', String(playing && allowed));
    play.disabled = !allowed;
    next.disabled = stage === 4;
    paintPacket(elapsed / beat);
  }
  function render(announce = false) {
    lab.dataset.step = String(stage);
    lab.classList.toggle('sl-has-prefilled', stage >= 1);
    tokenNodes.forEach((node, index) => { node.hidden = index >= stage; });
    textPlaceholder.hidden = stage > 0;
    rankOutput.classList.toggle('sl-ready', stage > 0);
    rankOutput.setAttribute('aria-hidden', String(stage === 0));
    rankPlaceholder.hidden = stage > 0;
    prefillState.textContent = stage === 0 ? 'Ready' : 'Input read ✓';
    textState.textContent = stage === 0 ? 'Prefill, then decode' : stage === 1 ? 'First token from prefill' : `Decode ${stage - 1}${stage === 4 ? ' · response complete' : ' · next token'}`;
    rankState.textContent = stage === 0 ? 'Prefill + scoring head' : 'All candidate scores ready ✓';
    stepLabel.textContent = stage === 0 ? 'READY' : stage === 1 ? 'PREFILL' : `DECODE ${stage - 1}`;
    status.setAttribute('aria-live', announce ? 'polite' : 'off');
    status.textContent = messages[stage];
    syncControls();
  }
  function tick(time) {
    frame = null;
    if (!playing || !visible || !motionAllowed() || document.hidden) { previousTime = null; return; }
    if (previousTime !== null) elapsed += Math.min(time - previousTime, 100);
    previousTime = time;
    if (elapsed >= beat) {
      elapsed = 0;
      stage = Math.min(4, stage + 1);
      if (stage === 4) playing = false;
      render();
    }
    paintPacket(elapsed / beat);
    if (playing) frame = requestAnimationFrame(tick);
  }
  function schedule() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    previousTime = null;
    syncControls();
    if (playing && visible && motionAllowed() && !document.hidden) frame = requestAnimationFrame(tick);
  }
  play.addEventListener('click', () => {
    if (!motionAllowed()) return;
    autoStarted = true;
    if (stage === 4) { stage = 0; elapsed = 0; }
    playing = !playing;
    render(true);
    schedule();
  });
  next.addEventListener('click', () => {
    autoStarted = true;
    playing = false;
    elapsed = 0;
    stage = Math.min(4, stage + 1);
    render(true);
    schedule();
  });
  reset.addEventListener('click', () => {
    autoStarted = true;
    playing = false;
    elapsed = 0;
    stage = 0;
    render(true);
    schedule();
  });
  window.addEventListener('margin-motion', event => {
    globalMotion = event.detail?.playing === true;
    schedule();
  });
  reduced.addEventListener('change', schedule);
  document.addEventListener('visibilitychange', schedule);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible && !autoStarted && motionAllowed()) {
        autoStarted = true;
        playing = true;
      }
      schedule();
    }, { threshold: .25 }).observe(lab);
  }
  render();
})();
