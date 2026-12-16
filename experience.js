(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const svgEl = (tag, attrs = {}) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, String(value)));
    return node;
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 700px)');
  let motion = !reduced.matches;
  let userPaused = false;
  const orderAnimations = new Set();
  try { userPaused = localStorage.getItem('margin-genrec-motion') === 'paused'; if (userPaused) motion = false; } catch {}
  const motionButton = $('#motion-toggle');
  function setMotion(value, save = false) {
    motion = Boolean(value) && !reduced.matches;
    document.documentElement.dataset.motion = motion ? 'running' : 'paused';
    motionButton.setAttribute('aria-pressed', String(motion));
    motionButton.setAttribute('aria-label', motion ? 'Pause all motion' : 'Enable motion');
    $('#motion-label').textContent = reduced.matches ? 'Reduced motion' : motion ? 'Motion on' : 'Motion paused';
    motionButton.disabled = reduced.matches;
    if (save) {
      userPaused = !motion;
      try { localStorage.setItem('margin-genrec-motion', motion ? 'running' : 'paused'); } catch {}
    }
    if (!motion) { orderAnimations.forEach(animation => animation.cancel()); orderAnimations.clear(); }
    window.dispatchEvent(new CustomEvent('margin-motion', { detail: { playing: motion } }));
    if (!motion && requestPending) { time = duration * .81; activeStage = -1; paintSystem(); }
    updatePlayback();
    ensureFrame();
  }

  // These intentionally small vectors are a teaching device, not GenRec's model.
  const dimensions = [
    { name: 'Mystery', color: 'var(--accent-violet)' },
    { name: 'Warmth', color: 'var(--dimension-warmth)' },
    { name: 'Sci-fi', color: 'var(--accent-cyan)' },
  ];
  const catalog = [
    { id: 'dark', title: 'Dark', vector: [.95, .08, 1], mark: 'D', color: '#7ba393' },
    { id: 'umbrella', title: 'The Umbrella Academy', vector: [.68, .4, .82], mark: 'U', color: '#b69a73' },
    { id: 'blackmirror', title: 'Black Mirror', vector: [.86, .03, 1], mark: 'B', color: '#91a6b7' },
    { id: 'goodplace', title: 'The Good Place', vector: [.08, 1, .43], mark: 'G', color: '#adb878' },
    { id: 'derry', title: 'Derry Girls', vector: [.02, 1, .02], mark: 'D', color: '#c6977c' },
    { id: 'breaking', title: 'Breaking Bad', vector: [1, .04, .06], mark: 'B', color: '#88a77d' },
  ];
  const profiles = {
    mystery: [
      { title: 'Wednesday', detail: '45 min watched', vector: [.9, .15, .35], mark: 'W', weight: 1 },
      { title: 'Stranger Things', detail: 'Saved to My List', vector: [.6, .13, 1], mark: 'S', weight: .65 },
      { title: 'Mindhunter', detail: '2 hours watched', vector: [1, .02, .02], mark: 'M', weight: 1.5 },
    ],
    scifi: [
      { title: 'Stranger Things', detail: '3 episodes watched', vector: [.6, .13, 1], mark: 'S', weight: 1.4 },
      { title: 'Love, Death & Robots', detail: 'Thumbs-up', vector: [.35, .03, 1], mark: 'L', weight: 1 },
      { title: 'Dark', detail: '50 min watched', vector: [.95, .08, 1], mark: 'D', weight: 1 },
    ],
    comfort: [
      { title: 'The Good Place', detail: '3 episodes watched', vector: [.08, 1, .43], mark: 'G', weight: 1.2 },
      { title: 'Derry Girls', detail: 'Thumbs-up', vector: [.02, 1, .02], mark: 'D', weight: 1.4 },
      { title: 'The Baking Show', detail: '55 min watched', vector: [0, 1, 0], mark: 'B', weight: 1 },
    ],
  };
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  function rank(vector) {
    const rows = catalog.map(item => ({ ...item, score: dot(vector, item.vector) }));
    const denominator = rows.reduce((sum, item) => sum + Math.exp(item.score * 2), 0);
    rows.forEach(item => { item.probability = Math.exp(item.score * 2) / denominator; });
    return rows.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  }
  function animateOrder(container, action) {
    const previous = new Map([...container.children].map(node => [node.dataset.id, node.getBoundingClientRect().top]));
    action();
    if (!motion || reduced.matches) return;
    [...container.children].forEach(node => {
      const before = previous.get(node.dataset.id);
      const difference = before === undefined ? 0 : before - node.getBoundingClientRect().top;
      if (difference && typeof node.animate === 'function') {
        const animation = node.animate([
          { transform: `translateY(${difference}px)` }, { transform: 'translateY(0)' },
        ], { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)' });
        orderAnimations.add(animation);
        animation.onfinish = animation.oncancel = () => orderAnimations.delete(animation);
      }
    });
  }

  // Full-system animation: one coherent clock drives every stage and packet.
  const lab = $('#system-lab');
  const stageText = [
    'Viewing events carry clues about a member’s preferences. Follow them into the context.',
    'Selected events become a compact text prompt. Useful information earns its place in the context.',
    'The LLM reads the prompt. A pooled hidden state represents this member and their context.',
    'The catalog-aware head scores the candidate items in one pass. Higher scores rise to the top.',
  ];
  const colors = ['var(--signal-history)', 'var(--signal-context)', 'var(--signal-embedding)', 'var(--signal-scoring)'];
  let profile = 'mystery';
  let activeEvents = new Set([0, 1, 2]);
  let heroVector = [0, 0, 0];
  let time = 0;
  let speed = 1;
  let playing = true;
  let inView = true;
  let frameId = 0;
  let lastTime = 0;
  let activeStage = -1;
  let curves = [];
  let particles = [];
  const duration = 12000;
  const liveRows = new Map();
  const historyButtons = [];
  let requestPending = false;
  let completedRanking = [];
  let previousRanking = null;
  let geometryFrame = 0;
  function scheduleSceneGeometry() {
    if (geometryFrame) return;
    geometryFrame = requestAnimationFrame(() => { geometryFrame = 0; configureScene(); });
  }
  function encodeHistory() {
    const total = profiles[profile].reduce((sum, item, index) => sum + (activeEvents.has(index) ? item.weight : 0), 0);
    return dimensions.map((_, dimension) => total ? profiles[profile].reduce((sum, item, index) => sum + (activeEvents.has(index) ? item.vector[dimension] * item.weight : 0), 0) / total : 0);
  }
  function toyPrompt() {
    const events = profiles[profile].filter((_, index) => activeEvents.has(index));
    return `Context: TV, evening.\n${events.length ? events.map(event => `${event.title}: ${event.detail}.`).join(' ') : 'No viewing events selected.'}\nTask: rank the six items in the example catalog.`;
  }
  function readHistory(initial = false) {
    $('#history-signal-count').textContent = `${activeEvents.size} signal${activeEvents.size === 1 ? '' : 's'} selected`;
    lab.classList.toggle('no-signals', activeEvents.size === 0);
    $('#hero-experiment').firstChild.textContent = profile === 'comfort' ? 'Try a mystery fan' : 'Try a comfort watcher';
    if (initial) {
      heroVector = encodeHistory();
      renderHeroRank(); renderMiniTokens(); renderVector();
      return;
    }
    // Keep the last completed result visible until this request reaches its scoring head.
    previousRanking = completedRanking.map(item => ({ ...item }));
    requestPending = true;
    lab.dataset.pending = 'true';
    $('#system-transfer').disabled = true;
    $('#output-request-state').textContent = 'Previous run · updating';
    $('#system-outcome-label').textContent = 'NEW HISTORY, NEW REQUEST';
    $('#system-outcome-text').textContent = 'The previous ranking stays visible while the new history travels through the system.';
    time = playing && motion && !reduced.matches ? 0 : duration * .81;
    activeStage = -1;
    paintSystem(); ensureFrame();
  }
  function renderHistory(initial = false) {
    historyButtons.length = 0;
    const fragment = document.createDocumentFragment();
    profiles[profile].forEach((event, index) => {
      const button = el('button', 'live-history-item');
      button.setAttribute('aria-pressed', String(activeEvents.has(index)));
      button.setAttribute('aria-label', `Include ${event.title}: ${event.detail}`);
      button.dataset.event = String(index);
      const poster = el('span', `live-poster poster-${index}`, event.mark);
      const text = el('span', 'live-history-copy');
      text.append(el('strong', '', event.title), el('small', '', event.detail));
      button.append(poster, text, el('span', 'history-selected', '✓'));
      button.addEventListener('click', () => {
        if (activeEvents.has(index)) activeEvents.delete(index); else activeEvents.add(index);
        button.setAttribute('aria-pressed', String(activeEvents.has(index)));
        readHistory();
      });
      historyButtons.push(button);
      fragment.append(button);
    });
    $('#live-history').replaceChildren(fragment);
    $$('[data-live-profile]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.liveProfile === profile)));
    readHistory(initial);
  }
  function renderHeroRank() {
    const allRows = rank(heroVector);
    const rows = allRows.slice(0, 4);
    const container = $('#live-ranking');
    animateOrder(container, () => {
      const visible = new Set(rows.map(item => item.id));
      [...container.children].forEach(node => { if (!visible.has(node.dataset.id)) node.remove(); });
      rows.forEach((item, index) => {
        let row = liveRows.get(item.id);
        if (!row) {
          row = el('div', 'live-rank-row'); row.dataset.id = item.id;
          const data = el('div', 'live-rank-data');
          const heading = el('div', 'live-rank-heading');
          heading.append(el('strong', '', item.title), el('span', 'live-rank-score'));
          const track = el('span', 'live-rank-track'); track.append(el('i'));
          data.append(heading, track);
          row.append(el('span', 'live-rank-position'), data);
          liveRows.set(item.id, row);
        }
        const position = $('.live-rank-position', row);
        position.textContent = String(index + 1).padStart(2, '0');
        const oldIndex = previousRanking ? previousRanking.findIndex(previous => previous.id === item.id) : index;
        const shift = oldIndex - index;
        const badge = el('span', 'live-rank-shift', shift > 0 ? `↑${shift}` : shift < 0 ? `↓${Math.abs(shift)}` : '–');
        badge.hidden = !previousRanking;
        badge.title = shift ? `${Math.abs(shift)} ${Math.abs(shift) === 1 ? 'place' : 'places'} ${shift > 0 ? 'higher' : 'lower'} than the previous run` : 'Same rank as the previous run';
        position.append(badge);
        row.dataset.shift = String(shift);
        row.dataset.direction = shift > 0 ? 'up' : shift < 0 ? 'down' : 'same';
        $('.live-rank-score', row).textContent = item.probability.toFixed(2);
        $('.live-rank-track i', row).style.width = `${item.probability * 100}%`;
        row.dataset.score = String(item.probability);
        container.append(row);
      });
    });
    completedRanking = allRows;
  }
  function completeRequest() {
    heroVector = encodeHistory();
    renderMiniTokens(); renderVector(); renderHeroRank();
    requestPending = false;
    lab.dataset.pending = 'false';
    $('#system-transfer').disabled = false;
    $('#output-request-state').textContent = 'New result · changes marked';
    $('#system-outcome-label').textContent = 'WHAT YOUR CHANGE DID';
    if (!activeEvents.size) {
      $('#system-outcome-text').textContent = 'No history, no preference signal: all six example items receive equal scores.';
    } else if (previousRanking?.length) {
      const oldTop = previousRanking[0];
      const newTop = completedRanking[0];
      const climbers = completedRanking.map((item, index) => ({ ...item, rise: previousRanking.findIndex(previous => previous.id === item.id) - index })).sort((a, b) => b.rise - a.rise);
      const lead = oldTop.id === newTop.id ? `${newTop.title} stays first.` : `The top pick changes from ${oldTop.title} to ${newTop.title}.`;
      const move = climbers[0].rise > 0 ? ` ${climbers[0].title} rises ${climbers[0].rise} ${climbers[0].rise === 1 ? 'place' : 'places'}.` : ' Scores changed, but the order stayed the same.';
      $('#system-outcome-text').textContent = lead + move;
    }
    scheduleSceneGeometry();
  }
  function renderEvidence(stage) {
    const fragment = document.createDocumentFragment();
    if (stage === 0) {
      fragment.append(el('span', 'evidence-eyebrow', 'THE SELECTED INPUT'));
      const events = el('div', 'evidence-events');
      profiles[profile].forEach((event, index) => {
        if (activeEvents.has(index)) events.append(el('span', 'evidence-event', `${event.title} · ${event.detail}`));
      });
      if (!activeEvents.size) events.append(el('span', 'evidence-event', 'No viewing history selected'));
      fragment.append(events);
    } else if (stage === 1) {
      fragment.append(el('span', 'evidence-eyebrow', 'THE PROMPT FOR THIS EXAMPLE'), el('p', 'evidence-prompt', toyPrompt()));
    } else if (stage === 2) {
      fragment.append(el('span', 'evidence-eyebrow', 'THE SAME HISTORY, AS A TOY VECTOR'));
      const vector = el('div', 'evidence-vector');
      dimensions.forEach((dimension, index) => {
        const cell = el('div'); cell.style.setProperty('--dimension-color', dimension.color);
        const bar = el('span', 'evidence-vector-track'); const fill = el('i'); fill.style.width = `${heroVector[index] * 100}%`; bar.append(fill);
        cell.append(el('span', '', dimension.name), el('strong', '', heroVector[index].toFixed(3)), bar); vector.append(cell);
      });
      fragment.append(vector, el('small', 'evidence-caption', 'A weighted average of example vectors, standing in for an LLM representation.'));
    } else {
      const top = completedRanking[0];
      fragment.append(el('span', 'evidence-eyebrow', 'THE CATALOG HEAD PRODUCES THE SCORES'));
      const result = el('div', 'evidence-result');
      result.append(el('strong', '', activeEvents.size ? top.title : 'Six equal scores'), el('span', '', activeEvents.size ? `${top.probability.toFixed(2)} normalized score` : 'No preference signal'));
      fragment.append(result, el('small', 'evidence-caption', 'All six items are scored together. Inspect the raw scores below to follow the arithmetic.'));
    }
    $('#system-evidence').replaceChildren(fragment);
  }
  function renderMiniTokens() {
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < 21; i++) {
      const token = el('i');
      token.style.setProperty('--token-width', `${13 + ((i * 7) % 24)}px`);
      token.style.setProperty('--token-delay', `${i * 55}ms`);
      token.classList.toggle('dim', i >= activeEvents.size * 7);
      fragment.append(token);
    }
    $('#context-mini-tokens').replaceChildren(fragment);
  }
  function renderVector() {
    $('#live-vector').textContent = `h = [${heroVector.map(value => value.toFixed(2)).join(', ')}]`;
  }
  const curve = (phase, coords, event = -1) => ({ phase, coords, event });
  function configureScene() {
    const small = compact.matches;
    $('#system-svg').setAttribute('viewBox', small ? '0 0 500 700' : '0 0 1000 340');
    $('#system-svg').setAttribute('preserveAspectRatio', 'none');
    $('#model-architecture').setAttribute('transform', small ? 'translate(-142 250) scale(.7)' : '');
    $('#system-svg>rect').setAttribute('width', small ? '500' : '1000');
    $('#system-svg>rect').setAttribute('height', small ? '700' : '340');
    if (small) {
      curves = [
        ...[92, 250, 408].map((x, i) => curve(0, [x, 135, x, 163, 250, 142, 250, 191], i)),
        curve(1, [250, 315, 250, 338, 198, 333, 198, 356]),
        curve(2, [300, 390, 325, 390, 340, 390, 365, 390]),
        ...[[130, 540], [370, 540], [130, 620], [370, 620]].map(([x, y]) => curve(3, [400, 430, 400, 480, x, 505, x, y])),
      ];
    } else {
      curves = [
        ...[87, 164, 241].map((y, i) => curve(0, [210, y, 275, y, 258, 166, 315, 166], i)),
        curve(1, [413, 166, 442, 166, 451, 166, 485, 166]),
        curve(2, [635, 181, 644, 181, 652, 181, 665, 181]),
        ...[87, 150, 213, 276].map(y => curve(3, [780, 181, 795, 181, 798, y, 813, y])),
      ];
    }
    // Anchor connectors to the rendered cards, including enlarged text and wrapped titles.
    const bounds = $('#system-svg').getBoundingClientRect();
    const boxPoint = (node, edge) => {
      if (!node || !bounds.width || !bounds.height) return null;
      const box = node.getBoundingClientRect();
      if (!box.width || !box.height) return null;
      let x = box.left + box.width / 2, y = box.top + box.height / 2;
      if (edge === 'left') x = box.left;
      if (edge === 'right') x = box.right;
      if (edge === 'top') y = box.top;
      if (edge === 'bottom') y = box.bottom;
      return [(x - bounds.left) / bounds.width * (small ? 500 : 1000), (y - bounds.top) / bounds.height * (small ? 700 : 340)];
    };
    const connect = (phase, start, end, vertical = false, event = -1) => {
      const distance = vertical ? Math.max(20, Math.abs(end[1] - start[1]) * .5) : Math.max(15, Math.abs(end[0] - start[0]) * .5);
      return curve(phase, vertical
        ? [start[0], start[1], start[0], start[1] + distance, end[0], end[1] - distance, end[0], end[1]]
        : [start[0], start[1], start[0] + distance, start[1], end[0] - distance, end[1], end[0], end[1]], event);
    };
    const contextIn = boxPoint($('.system-context-node'), small ? 'top' : 'left');
    const contextOut = boxPoint($('.system-context-node'), small ? 'bottom' : 'right');
    const modelIn = boxPoint($('.slab-top'), 'left');
    const modelOut = boxPoint($('.slab-middle'), 'right');
    const headIn = boxPoint($('.system-head-node'), 'left');
    const headOut = boxPoint($('.system-head-node'), small ? 'bottom' : 'right');
    const inputs = historyButtons.map(button => boxPoint(button, small ? 'bottom' : 'right'));
    const outputs = $$('.live-rank-row').map(row => boxPoint(row, small ? 'top' : 'left'));
    if (contextIn && contextOut && modelIn && modelOut && headIn && headOut && inputs.every(Boolean) && outputs.every(Boolean)) {
      curves = [
        ...inputs.map((start, index) => connect(0, start, contextIn, small, index)),
        connect(1, contextOut, modelIn, small),
        connect(2, modelOut, headIn),
        ...outputs.map(end => connect(3, headOut, end, small)),
      ];
    }
    particles = [];
    const paths = document.createDocumentFragment();
    const dots = document.createDocumentFragment();
    curves.forEach((route, index) => {
      const p = route.coords;
      route.path = svgEl('path', { d: `M${p[0]},${p[1]} C${p[2]},${p[3]} ${p[4]},${p[5]} ${p[6]},${p[7]}`, stroke: colors[route.phase], 'stroke-width': 1, 'stroke-opacity': '.2', fill: 'none' });
      paths.append(route.path);
      for (let i = 0; i < 5; i++) {
        const glow = svgEl('circle', { r: 6, fill: colors[route.phase], opacity: 0, filter: 'url(#packet-glow)' });
        const dot = svgEl('circle', { r: i % 2 ? 2 : 2.7, fill: colors[route.phase], opacity: 0 });
        dots.append(glow, dot);
        particles.push({ route, dot, glow, offset: i / 5 + index * .032 });
      }
    });
    $('#system-paths').replaceChildren(paths);
    $('#system-packets').replaceChildren(dots);
    paintSystem();
  }
  function point(p, t) {
    const u = 1 - t;
    return [u ** 3 * p[0] + 3 * u ** 2 * t * p[2] + 3 * u * t ** 2 * p[4] + t ** 3 * p[6], u ** 3 * p[1] + 3 * u ** 2 * t * p[3] + 3 * u * t ** 2 * p[5] + t ** 3 * p[7]];
  }
  function paintSystem() {
    const position = (time % duration) / (duration / 4);
    const stage = Math.min(3, Math.floor(position));
    const progress = position - stage;
    if (stage !== activeStage) {
      activeStage = stage;
      if (requestPending && stage >= 1) renderMiniTokens();
      if (requestPending && stage >= 2) { heroVector = encodeHistory(); renderVector(); }
      if (requestPending && stage === 3) completeRequest();
      lab.dataset.stage = String(stage);
      $('#system-explanation').textContent = activeEvents.size ? stageText[stage] : 'No viewing signals are selected. This toy scoring model gives each catalog item the same score. Add a title to personalize the example.';
      $('#system-stage-counter').textContent = `0${stage + 1} / 04`;
      $$('[data-system-stage]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.systemStage) === stage)));
      historyButtons.forEach((button, index) => button.classList.toggle('sending', stage === 0 && activeEvents.has(index)));
      renderEvidence(stage);
    }
    $$('[data-system-stage]').forEach((button, index) => {
      button.style.setProperty('--stage-progress', `${index < stage ? 100 : index === stage ? progress * 100 : 0}%`);
    });
    curves.forEach(route => {
      const enabled = route.event < 0 || activeEvents.has(route.event);
      route.path.classList.toggle('signal-active', enabled && stage === route.phase);
      route.path.setAttribute('stroke-opacity', enabled && stage === route.phase ? '.62' : '.13');
      route.path.setAttribute('stroke-width', stage === route.phase ? '1.6' : '1');
    });
    particles.forEach(particle => {
      const enabled = (particle.route.event < 0 || activeEvents.has(particle.route.event)) && activeEvents.size > 0;
      const visible = enabled && particle.route.phase === stage;
      if (!visible) {
        if (particle.visible !== false) {
          particle.dot.setAttribute('opacity', '0');
          particle.glow.setAttribute('opacity', '0');
        }
        particle.visible = false;
        return;
      }
      particle.visible = true;
      const t = reduced.matches ? .5 : (progress * 2 + particle.offset) % 1;
      const [x, y] = point(particle.route.coords, t);
      [particle.dot, particle.glow].forEach(node => { node.setAttribute('cx', x.toFixed(2)); node.setAttribute('cy', y.toFixed(2)); });
      particle.dot.setAttribute('opacity', visible ? String(.25 + Math.sin(t * Math.PI) * .75) : '0');
      particle.glow.setAttribute('opacity', visible ? '.5' : '0');
    });
  }
  function updatePlayback() {
    const running = playing && motion && !reduced.matches;
    lab.dataset.running = String(running);
    $('#system-play-label').textContent = running ? 'Pause' : 'Play';
    $('#system-play-icon').textContent = running ? 'Ⅱ' : '▶';
    $('#system-play').setAttribute('aria-label', running ? 'Pause pipeline animation' : 'Play pipeline animation');
    $('#system-play').disabled = !motion || reduced.matches;
    $('#system-play').title = !motion ? 'Enable motion in the header, or use the step controls.' : '';
    $('#system-run-state').textContent = running ? 'LIVE SIMULATION' : 'PAUSED · EXPLORE A STEP';
  }
  function tick(now) {
    frameId = 0;
    if (!(playing && motion && inView && !document.hidden && !reduced.matches)) { lastTime = 0; return; }
    if (lastTime) time += Math.min(now - lastTime, 64) * speed * (requestPending ? 2.7 : 1);
    lastTime = now;
    paintSystem();
    frameId = requestAnimationFrame(tick);
  }
  function ensureFrame() {
    if (!frameId && playing && motion && inView && !document.hidden && !reduced.matches) frameId = requestAnimationFrame(tick);
  }
  function goToStage(stage) {
    playing = false;
    time = ((stage + 4) % 4) * (duration / 4) + duration / 16;
    activeStage = -1;
    updatePlayback(); paintSystem();
  }
  $('#system-play').addEventListener('click', () => {
    if (playing && motion) playing = false;
    else { playing = true; if (!motion) setMotion(true, true); }
    updatePlayback(); ensureFrame();
  });
  $('#system-next').addEventListener('click', () => goToStage(activeStage + 1));
  $('#system-prev').addEventListener('click', () => goToStage(activeStage - 1));
  $('#system-reset').addEventListener('click', () => {
    time = 0; activeStage = -1; playing = true;
    updatePlayback(); paintSystem(); ensureFrame();
  });
  $('#system-speed').addEventListener('change', event => { speed = Number(event.target.value); });
  $$('[data-system-stage]').forEach(button => button.addEventListener('click', () => goToStage(Number(button.dataset.systemStage))));
  $$('[data-system-inspect]').forEach(button => button.addEventListener('click', () => goToStage(Number(button.dataset.systemInspect))));
  function selectProfile(name) {
    profile = name;
    activeEvents = new Set([0, 1, 2]);
    renderHistory();
  }
  $$('[data-live-profile]').forEach(button => button.addEventListener('click', () => selectProfile(button.dataset.liveProfile)));
  $('#hero-experiment').addEventListener('click', () => {
    selectProfile(profile === 'comfort' ? 'mystery' : 'comfort');
    lab.scrollIntoView({ block: 'start', behavior: motion && !reduced.matches ? 'smooth' : 'instant' });
    $('[data-live-profile][aria-pressed="true"]').focus({ preventScroll: true });
  });
  compact.addEventListener('change', configureScene);
  addEventListener('resize', scheduleSceneGeometry, { passive: true });
  if ('ResizeObserver' in window) {
    const geometryObserver = new ResizeObserver(scheduleSceneGeometry);
    [$('#system-viewport'), $('#live-history'), $('#live-ranking')].forEach(node => geometryObserver.observe(node));
  }
  document.fonts?.ready.then(scheduleSceneGeometry);
  if ('IntersectionObserver' in window) new IntersectionObserver(entries => {
    inView = entries[0].isIntersecting;
    lab.dataset.visible = String(inView);
    if (inView) { lastTime = 0; ensureFrame(); }
  }, { threshold: .04 }).observe(lab);
  document.addEventListener('visibilitychange', () => { lastTime = 0; ensureFrame(); });
  motionButton.addEventListener('click', () => setMotion(!motion, true));
  reduced.addEventListener('change', () => setMotion(!reduced.matches && !userPaused));
  renderHistory(true); configureScene();

  // The scoring bench uses explicit, inspectable arithmetic and stable item rows.
  let taste = [.8, .15, .6];
  let inspected = 'dark';
  const candidateRows = new Map();
  const tasteInputs = [];
  let scoringTimeout = 0;
  let scoringAnimations = [];
  const scoreMath = $('#score-math-details');
  function syncMathDisclosure() {
    $('#score-lab').classList.toggle('show-math', scoreMath.open);
    if (!scoreMath.open && $('#score-lab').classList.contains('scoring')) endScoring(false);
  }
  scoreMath.addEventListener('toggle', syncMathDisclosure);
  syncMathDisclosure();
  dimensions.forEach((dimension, index) => {
    const label = el('label', 'taste-control');
    label.style.setProperty('--dimension-color', dimension.color);
    const heading = el('span', 'taste-control-heading');
    const output = el('output', '', taste[index].toFixed(2));
    const input = el('input'); input.type = 'range'; input.id = `taste-${index}`;
    input.min = '0'; input.max = '1'; input.step = '.01'; input.value = String(taste[index]);
    label.htmlFor = input.id; output.htmlFor = input.id;
    heading.append(el('strong', '', dimension.name), output); label.append(heading, input);
    input.addEventListener('input', () => {
      endScoring(false);
      taste[index] = Number(input.value); output.value = taste[index].toFixed(2);
      $$('[data-taste]').forEach(button => button.setAttribute('aria-pressed', 'false'));
      renderScoring();
    });
    $('#taste-controls').append(label); tasteInputs.push({ input, output });
  });
  function renderScoring() {
    const rows = rank(taste);
    const container = $('#score-candidates');
    animateOrder(container, () => rows.forEach((item, index) => {
      let row = candidateRows.get(item.id);
      if (!row) {
        row = el('button', 'score-candidate'); row.type = 'button'; row.dataset.id = item.id;
        row.setAttribute('aria-label', `Inspect the score for ${item.title}`);
        const title = el('span', 'score-title');
        title.append(el('span', 'score-position'), el('strong', '', item.title));
        const vector = el('span', 'item-vector'); vector.setAttribute('aria-label', `Item vector: ${item.vector.join(', ')}`);
        item.vector.forEach((value, i) => {
          const cell = el('span', 'vector-cell', value.toFixed(2));
          cell.dataset.dimension = dimensions[i].name;
          cell.style.setProperty('--dimension-color', dimensions[i].color);
          cell.style.setProperty('--value-alpha', String(.06 + value * .21));
          vector.append(cell);
        });
        const score = el('span', 'candidate-score');
        const track = el('span', 'candidate-track'); track.append(el('i'));
        score.append(el('strong'), track); row.append(title, vector, score);
        row.addEventListener('click', () => { endScoring(false); inspected = item.id; scoreMath.open = true; syncMathDisclosure(); renderScoring(); row.focus({ preventScroll: true }); });
        candidateRows.set(item.id, row);
      }
      $('.score-position', row).textContent = String(index + 1).padStart(2, '0');
      $('.candidate-score strong', row).textContent = item.score.toFixed(2);
      $('.candidate-track i', row).style.width = `${item.score / 3 * 100}%`;
      row.dataset.score = String(item.score);
      row.setAttribute('aria-pressed', String(item.id === inspected));
      container.append(row);
    }));
    const leaders = rows.filter(item => Math.abs(item.score - rows[0].score) < 1e-9);
    if (leaders.length === rows.length) $('#score-outcome').textContent = 'All six items tie. With a zero preference vector, this toy head has no basis to favor one title.';
    else if (leaders.length > 1) $('#score-outcome').textContent = `${leaders.map(item => item.title).join(' and ')} tie for the highest score.`;
    else {
      const contributions = dimensions.map((dimension, index) => ({ name: dimension.name, value: taste[index] * rows[0].vector[index] })).sort((a, b) => b.value - a.value);
      $('#score-outcome').textContent = `${rows[0].title} leads. Its ${contributions[0].name.toLowerCase()} component contributes ${contributions[0].value.toFixed(3)} of its ${rows[0].score.toFixed(3)} raw score.`;
    }
    const chosen = catalog.find(item => item.id === inspected);
    $('#inspected-title').textContent = chosen.title;
    const products = document.createDocumentFragment();
    dimensions.forEach((dimension, index) => {
      const product = el('div', 'score-product'); product.style.setProperty('--dimension-color', dimension.color);
      product.append(el('small', '', dimension.name), el('span', '', `${taste[index].toFixed(3)} × ${chosen.vector[index].toFixed(2)}`), el('strong', '', (taste[index] * chosen.vector[index]).toFixed(3)));
      products.append(product);
      if (index < 2) products.append(el('span', 'product-plus', '+'));
    });
    $('#score-products').replaceChildren(products);
    $('#score-sum').textContent = dot(taste, chosen.vector).toFixed(3);
  }
  const presets = { mystery: [.95, .1, .35], scifi: [.6, .08, 1], comfort: [.05, 1, .15] };
  $$('[data-taste]').forEach(button => {
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      endScoring(false);
      taste = [...presets[button.dataset.taste]];
      tasteInputs.forEach(({ input, output }, i) => { input.value = String(taste[i]); output.value = taste[i].toFixed(2); });
      $$('[data-taste]').forEach(candidate => candidate.setAttribute('aria-pressed', String(candidate === button)));
      renderScoring();
    });
  });
  function endScoring(announce = true) {
    clearTimeout(scoringTimeout);
    scoringAnimations.forEach(animation => animation.cancel()); scoringAnimations = [];
    $('#score-lab').classList.remove('scoring');
    $$('.score-product').forEach(product => product.classList.remove('tracing', 'traced'));
    $('#score-sum').textContent = dot(taste, catalog.find(item => item.id === inspected).vector).toFixed(3);
    $('#score-status').textContent = announce ? 'Three contributions. One score.' : 'Ready to inspect';
    $('#score-run').disabled = false;
  }
  $('#score-run').addEventListener('click', () => {
    endScoring(false);
    scoreMath.open = true; syncMathDisclosure();
    $('#score-lab').classList.add('scoring'); $('#score-run').disabled = true;
    $('#score-status').textContent = 'Following the selected item’s calculation…';
    if (!motion || reduced.matches) { endScoring(); return; }
    const selected = catalog.find(item => item.id === inspected);
    const contributions = dimensions.map((_, index) => taste[index] * selected.vector[index]);
    let index = 0, subtotal = 0;
    $('#score-sum').textContent = '0.000';
    function traceTerm() {
      if (index >= dimensions.length) { scoringTimeout = setTimeout(endScoring, 700); return; }
      $$('.score-product').forEach((product, i) => { product.classList.toggle('tracing', i === index); product.classList.toggle('traced', i < index); });
      subtotal += contributions[index];
      $('#score-sum').textContent = subtotal.toFixed(3);
      $('#score-status').textContent = `Add ${dimensions[index].name.toLowerCase()}: +${contributions[index].toFixed(3)}`;
      index++;
      scoringTimeout = setTimeout(traceTerm, 850);
    }
    traceTerm();
  });
  $('#system-transfer').addEventListener('click', () => {
    if (requestPending) return;
    endScoring(false);
    taste = [...heroVector];
    inspected = completedRanking[0].id;
    tasteInputs.forEach(({ input, output }, index) => {
      input.step = 'any'; input.value = String(taste[index]); output.value = taste[index].toFixed(3);
    });
    $$('[data-taste]').forEach(button => button.setAttribute('aria-pressed', 'false'));
    scoreMath.open = true; syncMathDisclosure(); renderScoring();
    $('#score-status').textContent = 'Using the completed hero request';
    $('#score-lab').tabIndex = -1;
    $('#score-lab').scrollIntoView({ block: 'start', behavior: motion && !reduced.matches ? 'smooth' : 'instant' });
    $('#score-lab').focus({ preventScroll: true });
  });
  window.addEventListener('margin-motion', event => { if (!event.detail.playing && $('#score-lab').classList.contains('scoring')) endScoring(); });
  renderScoring();
  setMotion(motion);

  // Reveal a chapter when it enters the reader's viewport, never hide its content.
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('chapter-seen'); observer.unobserve(entry.target); }
    }), { threshold: .08 });
    $$('.content-section').forEach(section => observer.observe(section));
  }
})();
