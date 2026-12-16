(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let globalMotion = document.documentElement.dataset.motion !== 'paused';
  const activeAnimations = new Set();
  const motionAllowed = () => globalMotion && !reducedMotion.matches;
  const cancelLabAnimations = () => {
    activeAnimations.forEach(animation => animation.cancel());
    activeAnimations.clear();
  };
  window.addEventListener('margin-motion', event => {
    globalMotion = event.detail?.playing === true;
    if (!motionAllowed()) cancelLabAnimations();
  });
  reducedMotion.addEventListener('change', () => {
    if (!motionAllowed()) cancelLabAnimations();
  });
  const element = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const svgNode = (tag, attributes = {}, text) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, String(value)));
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (text, className, accessibleName = text) => {
    const node = element('button', className, text);
    node.type = 'button';
    node.setAttribute('aria-label', accessibleName);
    return node;
  };
  const animate = (node, frames, options) => {
    if (!motionAllowed() || typeof node.animate !== 'function') return;
    const animation = node.animate(frames, options);
    activeAnimations.add(animation);
    const release = () => activeAnimations.delete(animation);
    animation.addEventListener('finish', release, { once: true });
    animation.addEventListener('cancel', release, { once: true });
  };

  function createRewardLab() {
    const section = $('#training');
    if (!section || $('#reward-lab')) return;

    // These probabilities and weights are invented teaching values. The arithmetic is real.
    const examples = [
      { name: 'Series completion', short: 'A full series watched', probability: 0.55, initialWeight: 1, color: 'var(--green)' },
      { name: 'New-title discovery', short: 'A new favorite found', probability: 0.35, initialWeight: 1.5, color: 'var(--rust)' },
      { name: 'A rewarding game session', short: 'A game worth returning to', probability: 0.25, initialWeight: 0.8, color: 'var(--muted)' },
    ].map(example => ({ ...example, weight: example.initialWeight, loss: -Math.log(example.probability) }));

    const lab = element('section', 'interactive-panel visual-lab reward-lab');
    lab.id = 'reward-lab';
    lab.setAttribute('aria-labelledby', 'reward-lab-title');
    const toolbar = element('div', 'panel-toolbar');
    const tag = element('span', 'experiment-label', 'WATCH THE LEARNING SIGNAL');
    tag.prepend(element('span'));
    const controls = element('div', 'lab-controls');
    const play = button('Pause', 'lab-play', 'Pause the training-signal animation');
    play.id = 'reward-play';
    const step = button('Next example →', 'lab-step', 'Follow the next training example');
    step.id = 'reward-step';
    const reset = button('Reset', 'lab-reset', 'Reset all reward weights');
    reset.id = 'reward-reset';
    controls.append(play, step, reset);
    toolbar.append(tag, controls);

    const intro = element('div', 'lab-intro');
    const title = element('h3', '', 'Which examples get more say?');
    title.id = 'reward-lab-title';
    intro.append(title, element('p', '', 'Loss measures the model’s error on an example. Move a weight to change how much that example’s loss counts in the training objective.'));

    const layout = element('div', 'reward-lab-layout');
    const weightControls = element('div', 'reward-controls');
    examples.forEach((example, index) => {
      const label = element('label', 'reward-control');
      label.htmlFor = `reward-weight-${index}`;
      label.style.setProperty('--sample-color', example.color);
      const heading = element('span', 'reward-control-heading');
      const output = element('output', 'reward-weight', `${example.weight.toFixed(1)}×`);
      output.htmlFor = label.htmlFor;
      output.id = `reward-weight-value-${index}`;
      heading.append(element('strong', '', example.name), output);
      const input = element('input');
      input.id = label.htmlFor;
      input.type = 'range';
      input.min = '0';
      input.max = '3';
      input.step = '0.1';
      input.value = String(example.weight);
      const note = element('span', 'reward-control-note');
      note.id = `reward-note-${index}`;
      input.setAttribute('aria-describedby', note.id);
      label.append(heading, input, note);
      weightControls.append(label);
      Object.assign(example, { input, output, note, control: label });
    });

    const visual = element('div', 'reward-visual');
    const svg = svgNode('svg', { class: 'reward-flow', viewBox: '0 0 640 285', role: 'img', 'aria-labelledby': 'reward-flow-title reward-flow-description' });
    svg.style.width = '100%';
    svg.style.display = 'block';
    svg.append(
      svgNode('title', { id: 'reward-flow-title' }, 'Three reward-weighted training examples contribute learning signals'),
      svgNode('desc', { id: 'reward-flow-description' }, 'Colored paths carry each example toward a shared model update. Larger weights scale that example’s loss and gradient. The paths are a teaching diagram, not a measured neural network.'),
    );
    const svgText = (x, y, text, extra = {}) => svgNode('text', { x, y, fill: 'var(--muted)', 'font-family': 'var(--sans)', 'font-size': 11, ...extra }, text);
    svg.append(svgText(23, 17, 'TRAINING EXAMPLES', { 'font-size': 9, 'letter-spacing': '1.3' }));
    svg.append(svgText(360, 17, 'WEIGHTED LEARNING SIGNAL', { 'font-size': 9, 'letter-spacing': '1.3' }));

    const paths = [];
    const sourceGroups = [];
    const compactReward = matchMedia('(max-width: 700px)');
    examples.forEach((example, index) => {
      const y = 63 + index * 78;
      const path = svgNode('path', {
        d: `M 177 ${y} C 257 ${y}, 267 142, 356 142`,
        fill: 'none', stroke: example.color, 'stroke-width': 2, 'stroke-opacity': 0.45,
        class: 'reward-signal-path',
      });
      paths.push(path);
      svg.append(path);
      const group = svgNode('g', { class: 'reward-svg-example' });
      const box = svgNode('rect', { x: 20, y: y - 26, width: 157, height: 52, rx: 9, fill: 'var(--surface-soft)', stroke: 'var(--line-strong)' });
      group.append(box, svgNode('circle', { cx: 34, cy: y - 5, r: 3, fill: example.color }));
      const sourceTitle = svgText(46, y - 1, index === 2 ? 'Game session' : example.name, { fill: 'var(--ink)', 'font-size': 14 });
      group.append(sourceTitle);
      const caption = svgText(34, y + 17, `Training weight: ${example.weight.toFixed(1)}×`, { 'font-size': 11 });
      group.append(caption);
      sourceGroups.push({ group, box, caption, sourceTitle, y });
      svg.append(group);
    });

    const outputLines = svgNode('g', { stroke: 'var(--green)', 'stroke-opacity': 0.32, 'stroke-width': 1.5 });
    const neurons = [];
    [79, 110, 141, 172, 203].forEach((y, index) => {
      outputLines.append(svgNode('path', { d: `M 461 142 C 496 142, 505 ${y}, 539 ${y}`, fill: 'none' }));
      const neuron = svgNode('circle', { cx: 548, cy: y, r: 6, fill: 'var(--sage-strong)', stroke: 'var(--green)', 'stroke-opacity': 0.7 });
      neurons.push(neuron);
      outputLines.append(neuron);
      outputLines.append(svgNode('line', { x1: 559, y1: y, x2: 584 + ((index * 11) % 25), y2: y }));
    });
    svg.append(outputLines);
    const model = svgNode('g', { class: 'reward-model-node' });
    const modelHalo = svgNode('circle', { cx: 409, cy: 142, r: 58, fill: 'none', stroke: 'var(--green)', 'stroke-opacity': 0.14 });
    model.append(modelHalo, svgNode('rect', { x: 358, y: 99, width: 102, height: 86, rx: 19, fill: 'var(--sage)', stroke: 'var(--green)' }));
    model.append(svgText(409, 138, 'MODEL', { 'text-anchor': 'middle', fill: 'var(--green)', 'font-size': 12, 'letter-spacing': 2 }));
    model.append(svgText(409, 158, 'UPDATE', { 'text-anchor': 'middle', fill: 'var(--green)', 'font-size': 12, 'letter-spacing': 2 }));
    svg.append(model);
    svg.append(svgText(526, 237, 'parameters', { 'font-size': 10 }));
    svg.append(svgText(267, 267, 'A bigger weight scales the same example’s learning signal.', { 'font-size': 10, 'text-anchor': 'middle' }));
    const particle = svgNode('circle', { r: 5, cx: 177, cy: 63, fill: 'var(--green)', class: 'reward-particle' });
    particle.style.pointerEvents = 'none';
    svg.append(particle);
    visual.append(svg);

    const contributions = element('div', 'reward-contributions');
    contributions.append(element('span', 'small-eyebrow', 'SHARE OF THIS EXAMPLE BATCH’S WEIGHTED LOSS'));
    examples.forEach(example => {
      const row = element('div', 'reward-contribution');
      row.style.setProperty('--sample-color', example.color);
      const track = element('span', 'reward-contribution-track');
      const fill = element('i');
      fill.style.background = example.color;
      track.setAttribute('aria-hidden', 'true');
      track.append(fill);
      const output = element('output');
      output.setAttribute('aria-label', `${example.name}: share of weighted loss`);
      row.append(element('span', 'reward-contribution-name', example.name), track, output);
      contributions.append(row);
      Object.assign(example, { contribution: row, fill, shareOutput: output, share: 0 });
    });
    visual.append(contributions);
    layout.append(weightControls, visual);

    const equation = element('div', 'lab-equation');
    equation.id = 'reward-equation';
    const status = element('p', 'lab-status');
    status.id = 'reward-status';
    status.setAttribute('aria-live', 'off');
    const plainStatus = element('p', 'lab-status reward-plain-status');
    plainStatus.id = 'reward-plain-status';
    plainStatus.setAttribute('role', 'status');
    plainStatus.setAttribute('aria-live', 'off');
    const mathDetails = element('details', 'reward-math-details technical-note');
    mathDetails.open = $('#technical-mode')?.checked === true;
    mathDetails.append(element('summary', '', 'Inspect the training math'));
    const mathBody = element('div', 'reward-math-body');
    mathBody.append(
      element('p', '', 'For each example, p is the fixed probability assigned to the engaged item. Its cross-entropy loss is −ln(p). The reward weight multiplies that example’s loss before we sum the three terms below.'),
      equation,
      status,
      element('p', '', 'For this softmax example, the derivative with respect to the engaged item’s logit is weight × (p − 1). A negative derivative pushes that logit upward under gradient descent. The bars show shares of weighted loss; they do not measure shares of a model’s parameter update.'),
    );
    mathDetails.append(mathBody);
    const footnote = element('p', 'lab-footnote', 'Illustrative examples with fixed predictions and chosen weights. Real GenRec weights come from reward models. These bars show shares of an example batch’s weighted loss, not measured effects on recommendations or member satisfaction.');
    lab.append(toolbar, intro, layout, plainStatus, mathDetails, footnote);
    section.insertBefore(lab, $('.technical-note', section));

    let activeIndex = 0;
    let playRequested = true;
    let inView = !('IntersectionObserver' in window);
    let elapsed = 0;
    let previousTime = null;
    let frame = null;
    let totalLoss = 0;
    const duration = 3000;

    function writeStatus(announce = false) {
      const example = examples[activeIndex];
      const share = totalLoss > 0 ? example.weight * example.loss / totalLoss * 100 : 0;
      plainStatus.setAttribute('aria-live', announce ? 'polite' : 'off');
      plainStatus.textContent = totalLoss === 0
        ? 'All weights are zero. None of these examples contributes to the weighted ranking loss.'
        : example.weight === 0
          ? `${example.name} has a weight of 0.0×, so its loss is excluded from this example batch. The predictions themselves stay fixed.`
          : `${example.name} has a weight of ${example.weight.toFixed(1)}× and contributes ${share.toFixed(1)}% of this example batch’s weighted loss. Changing the weight scales its loss; the predictions themselves stay fixed.`;
      status.textContent = totalLoss === 0
        ? 'All weights are zero: this example batch contributes no ranking loss or learning signal.'
        : `Example ${activeIndex + 1} of 3 · ${example.name}: ${example.weight.toFixed(1)} × ${example.loss.toFixed(3)} = ${(example.weight * example.loss).toFixed(3)} weighted loss. Its target-logit gradient is ${(example.weight * (example.probability - 1)).toFixed(3)}.`;
    }
    function highlightExample(announce = false) {
      examples.forEach((example, index) => {
        const active = index === activeIndex;
        example.control.classList.toggle('active', active);
        example.contribution.classList.toggle('active', active);
        sourceGroups[index].group.classList.toggle('active', active);
        sourceGroups[index].box.setAttribute('stroke', active ? example.color : 'var(--line-strong)');
        sourceGroups[index].box.setAttribute('stroke-width', active ? '2' : '1');
        paths[index].setAttribute('stroke-opacity', active ? '0.85' : '0.26');
      });
      particle.setAttribute('fill', examples[activeIndex].color);
      writeStatus(announce);
    }
    function showParticle(progress) {
      const example = examples[activeIndex];
      const visible = motionAllowed() && example.weight > 0 && totalLoss > 0;
      particle.style.visibility = visible ? 'visible' : 'hidden';
      if (!visible) return;
      const path = paths[activeIndex];
      if (typeof path.getTotalLength !== 'function') return;
      const travel = Math.min(1, progress / 0.75);
      const point = path.getPointAtLength(path.getTotalLength() * travel);
      particle.setAttribute('cx', point.x);
      particle.setAttribute('cy', point.y);
      particle.setAttribute('r', 3.5 + example.weight * 1.1);
      particle.setAttribute('opacity', progress > 0.85 ? Math.max(0, (1 - progress) / 0.15) : 1);
      const pulse = progress > 0.65 ? Math.sin(((progress - 0.65) / 0.35) * Math.PI) : 0;
      modelHalo.setAttribute('r', 58 + pulse * 9);
      modelHalo.setAttribute('stroke-opacity', 0.14 + pulse * 0.35);
      neurons.forEach((neuron, index) => {
        neuron.setAttribute('r', 6 + pulse * (index % 2 === 0 ? 2 : 1));
        neuron.setAttribute('fill', pulse > 0.4 ? example.color : 'var(--sage-strong)');
      });
    }
    function refreshLosses(animateBars = true) {
      totalLoss = examples.reduce((sum, example) => sum + example.weight * example.loss, 0);
      examples.forEach((example, index) => {
        const share = totalLoss > 0 ? (example.weight * example.loss / totalLoss) * 100 : 0;
        const previousShare = example.share;
        example.output.textContent = `${example.weight.toFixed(1)}×`;
        example.note.textContent = mathDetails.open
          ? `p = ${example.probability.toFixed(2)} · base loss ${example.loss.toFixed(3)} → ${(example.weight * example.loss).toFixed(3)} weighted`
          : `${share.toFixed(1)}% of this batch’s weighted loss.`;
        const compact = compactReward.matches;
        const source = sourceGroups[index];
        source.sourceTitle.textContent = compact ? ['1 · Series', '2 · Discovery', '3 · Games'][index] : index === 2 ? 'Game session' : example.name;
        source.sourceTitle.setAttribute('font-size', compact ? '23' : '14');
        source.sourceTitle.setAttribute('y', source.y - (compact ? 3 : 1));
        source.caption.setAttribute('font-size', compact ? '21' : '12');
        source.caption.setAttribute('y', source.y + (compact ? 20 : 17));
        source.caption.textContent = mathDetails.open
          ? compact ? `p = ${example.probability.toFixed(2)}` : `p = ${example.probability.toFixed(2)} · loss = ${example.loss.toFixed(3)}`
          : compact ? `${example.weight.toFixed(1)}× weight` : `Training weight: ${example.weight.toFixed(1)}×`;
        example.input.setAttribute('aria-valuetext', `${example.weight.toFixed(1)} times weight; ${(example.weight * example.loss).toFixed(3)} weighted loss`);
        example.shareOutput.textContent = `${share.toFixed(1)}%`;
        example.fill.getAnimations?.().forEach(animation => animation.cancel());
        example.fill.style.width = `${share}%`;
        if (animateBars) animate(example.fill, [{ width: `${previousShare}%` }, { width: `${share}%` }], { duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)' });
        example.share = share;
        paths[index].setAttribute('stroke-width', 1.2 + example.weight);
      });
      equation.textContent = `Σ weight × [−ln(p)] = ${examples.map(example => (example.weight * example.loss).toFixed(3)).join(' + ')} ≈ ${totalLoss.toFixed(3)}`;
      highlightExample();
      showParticle(elapsed / duration);
    }
    function tick(time) {
      frame = null;
      if (!playRequested || !motionAllowed() || !inView || document.hidden) return;
      if (previousTime !== null) elapsed += Math.min(time - previousTime, 80);
      previousTime = time;
      if (elapsed >= duration) {
        elapsed %= duration;
        activeIndex = (activeIndex + 1) % examples.length;
        highlightExample();
      }
      showParticle(elapsed / duration);
      frame = requestAnimationFrame(tick);
    }
    function syncPlayback() {
      const allowed = motionAllowed();
      const running = playRequested && allowed && inView && !document.hidden;
      play.textContent = allowed ? (playRequested ? 'Pause' : 'Play') : 'Motion paused';
      play.setAttribute('aria-label', allowed ? (playRequested ? 'Pause the training-signal animation' : 'Play the training-signal animation') : 'Animation is paused by the page motion setting or reduced-motion preference');
      play.setAttribute('aria-pressed', String(playRequested && allowed));
      play.disabled = !allowed;
      lab.classList.toggle('playing', running);
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      previousTime = null;
      showParticle(elapsed / duration);
      if (running) frame = requestAnimationFrame(tick);
    }

    examples.forEach((example, index) => example.input.addEventListener('input', () => {
      example.weight = Number(example.input.value);
      activeIndex = index;
      elapsed = 0;
      refreshLosses();
      writeStatus(true);
    }));
    play.addEventListener('click', () => {
      if (!motionAllowed()) return;
      playRequested = !playRequested;
      syncPlayback();
      writeStatus(true);
    });
    step.addEventListener('click', () => {
      playRequested = false;
      activeIndex = (activeIndex + 1) % examples.length;
      elapsed = 0;
      syncPlayback();
      highlightExample(true);
      showParticle(0);
    });
    reset.addEventListener('click', () => {
      examples.forEach(example => {
        example.weight = example.initialWeight;
        example.input.value = String(example.initialWeight);
      });
      activeIndex = 0;
      elapsed = 0;
      refreshLosses();
      writeStatus(true);
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        inView = entries[0].isIntersecting;
        syncPlayback();
      }, { threshold: 0.12 }).observe(lab);
    }
    document.addEventListener('visibilitychange', syncPlayback);
    window.addEventListener('margin-motion', syncPlayback);
    reducedMotion.addEventListener('change', () => {
      refreshLosses(false);
      syncPlayback();
    });
    mathDetails.addEventListener('toggle', () => refreshLosses(false));
    compactReward.addEventListener('change', () => refreshLosses(false));
    refreshLosses(false);
    syncPlayback();
  }

  function enhanceRankLab() {
    const lab = $('.mrr-explainer');
    const rankInput = $('#mrr-rank');
    if (!lab || !rankInput || $('#mrr-ranked-list')) return;
    lab.classList.add('visual-lab', 'mrr-lab');
    lab.setAttribute('role', 'group');
    lab.setAttribute('aria-label', 'Interactive ranking and mean reciprocal rank lab');
    const intro = lab.firstElementChild;
    intro.classList.add('mrr-lab-intro');
    const originalControl = $('.mrr-control', lab);
    const toolbar = element('div', 'panel-toolbar');
    const tag = element('span', 'experiment-label', 'MOVE THE TITLE. SEE THE METRIC.');
    tag.prepend(element('span'));
    toolbar.append(tag, element('span', 'illustrative-label', 'Fictional titles · real arithmetic'));
    lab.prepend(toolbar);

    const grid = element('div', 'mrr-lab-grid');
    const stage = element('div', 'mrr-ranked-stage');
    stage.append(element('span', 'small-eyebrow', 'THE ORDER THIS VIEWER SEES'));
    const list = element('ol', 'mrr-ranked-list');
    list.id = 'mrr-ranked-list';
    list.setAttribute('aria-label', 'Five example titles in recommendation order');
    const names = ['Orbit Nine', 'Paper Moons', 'The Last Lighthouse', 'Small Hours', 'The Quiet Planet'];
    const engagedName = 'The Last Lighthouse';
    const rows = new Map();
    names.forEach((name, index) => {
      const row = element('li', `mrr-ranked-item${name === engagedName ? ' engaged' : ''}`);
      row.dataset.title = name;
      const position = element('span', 'mrr-position', String(index + 1).padStart(2, '0'));
      position.setAttribute('aria-hidden', 'true');
      const title = element('span', 'mrr-title', name);
      row.append(position, title);
      if (name === engagedName) row.append(element('span', 'mrr-engaged-badge', 'ACTUALLY WATCHED'));
      else {
        const line = element('span', 'mrr-item-line');
        line.setAttribute('aria-hidden', 'true');
        row.append(line);
      }
      rows.set(name, row);
      list.append(row);
    });
    stage.append(list, element('p', 'lab-footnote', 'Move the highlighted title earlier or later. The other titles keep their relative order.'));

    const controls = element('div', 'mrr-lab-controls');
    const actions = element('div', 'mrr-move-buttons');
    const up = button('↑ Move up', 'mrr-lab-up', 'Move the engaged title one rank earlier');
    up.id = 'mrr-move-up';
    const down = button('↓ Move down', 'mrr-lab-down', 'Move the engaged title one rank later');
    down.id = 'mrr-move-down';
    const reset = button('Reset', 'mrr-lab-reset', 'Reset the engaged title to rank three');
    reset.id = 'mrr-reset';
    actions.append(up, down, reset);
    controls.append(originalControl, actions, element('p', 'mrr-lab-hint', 'The title’s identity stays the same. Only its position changes—and so does the reciprocal rank.'));
    grid.append(stage, controls);
    lab.append(grid);

    const meanPanel = element('div', 'mrr-mean-panel');
    meanPanel.append(element('span', 'small-eyebrow', 'NOW AVERAGE ACROSS FOUR REQUESTS'));
    const requestGrid = element('div', 'mrr-request-grid');
    const requests = [
      { name: 'Your request', rank: Number(rankInput.value), interactive: true },
      { name: 'Request B', rank: 1 },
      { name: 'Request C', rank: 2 },
      { name: 'Request D', rank: 5 },
    ];
    requests.forEach(request => {
      const card = element('div', `mrr-request${request.interactive ? ' interactive' : ''}`);
      card.setAttribute('role', 'group');
      const rank = element('span', 'mrr-request-rank');
      const value = element('strong', 'mrr-request-value');
      const track = element('span', 'mrr-request-track');
      const fill = element('i');
      track.setAttribute('aria-hidden', 'true');
      track.append(fill);
      card.append(element('span', 'mrr-request-name', request.name), rank, value, track, element('small', '', request.interactive ? 'Changes with you' : 'Fixed example'));
      Object.assign(request, { card, rankLabel: rank, value, fill });
      requestGrid.append(card);
    });
    const readout = element('div', 'mrr-mean-readout');
    const meanLabel = element('div');
    const mean = element('output');
    mean.id = 'mrr-mean';
    mean.setAttribute('aria-label', 'Mean reciprocal rank across the four example requests');
    meanLabel.append(element('span', 'small-eyebrow', 'MEAN RECIPROCAL RANK'), mean);
    const equation = element('p', 'lab-equation');
    equation.id = 'mrr-mean-equation';
    meanLabel.append(element('small', '', 'Higher means the engaged titles appear earlier.'));
    readout.append(meanLabel, equation);
    meanPanel.append(requestGrid, readout);
    lab.append(meanPanel, element('p', 'lab-footnote', 'Each example request has one relevant title. This miniature dataset explains MRR; it does not simulate Netflix’s evaluation data.'));

    function renderRank(animateChange = true) {
      const rank = Number(rankInput.value);
      const previousPositions = new Map();
      rows.forEach((row, name) => {
        previousPositions.set(name, row.getBoundingClientRect().top);
        row.getAnimations?.().forEach(animation => animation.cancel());
      });
      const ordered = names.filter(name => name !== engagedName);
      ordered.splice(rank - 1, 0, engagedName);
      ordered.forEach((name, index) => {
        const row = rows.get(name);
        $('.mrr-position', row).textContent = String(index + 1).padStart(2, '0');
        row.setAttribute('aria-label', `Rank ${index + 1}: ${name}${name === engagedName ? ', the title actually watched' : ''}`);
        list.append(row);
      });
      if (animateChange && motionAllowed()) {
        rows.forEach((row, name) => {
          const delta = previousPositions.get(name) - row.getBoundingClientRect().top;
          if (Math.abs(delta) > 0.5) animate(row, [{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }], { duration: 480, easing: 'cubic-bezier(.2,.8,.2,1)' });
        });
      }
      up.disabled = rank === 1;
      down.disabled = rank === 5;
      requests[0].rank = rank;
      requests.forEach(request => {
        const reciprocal = 1 / request.rank;
        request.rankLabel.textContent = `Rank ${request.rank}`;
        request.card.setAttribute('aria-label', `${request.name}: relevant title at rank ${request.rank}, reciprocal rank ${reciprocal.toFixed(3)}`);
        request.value.textContent = `1/${request.rank} = ${reciprocal.toFixed(3)}`;
        request.fill.style.width = `${reciprocal * 100}%`;
      });
      const result = requests.reduce((sum, request) => sum + 1 / request.rank, 0) / requests.length;
      const formatted = (Math.round((result + Number.EPSILON) * 1000) / 1000).toFixed(3);
      mean.textContent = formatted;
      mean.value = formatted;
      equation.textContent = `(${requests.map(request => `1/${request.rank}`).join(' + ')}) ÷ 4 ≈ ${formatted}`;
    }
    function changeRank(value) {
      rankInput.value = String(Math.max(1, Math.min(5, value)));
      // Reuse the original app.js slider handler so its RR display stays synchronized.
      rankInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
    up.addEventListener('click', () => changeRank(Number(rankInput.value) - 1));
    down.addEventListener('click', () => changeRank(Number(rankInput.value) + 1));
    reset.addEventListener('click', () => changeRank(3));
    rankInput.addEventListener('input', () => renderRank());
    renderRank(false);
  }

  createRewardLab();
  enhanceRankLab();
})();
