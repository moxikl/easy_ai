(() => {
  'use strict';
  const byId = (id) => document.getElementById(id);
  const all = (selector) => Array.from(document.querySelectorAll(selector));
  const slides = all('.slide');
  const pad = (n) => String(n).padStart(2, '0');
  const fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const integers = new Intl.NumberFormat('en-US');
  const progress = byId('progress');
  const menu = byId('overview-list');
  const stage = byId('stage');
  let active = -1;

  function setCurrent(button, current) {
    if (current) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  }

  slides.forEach((slide, index) => {
    const label = 'Slide ' + (index + 1) + '. ' + slide.dataset.name;
    const mark = document.createElement('button');
    mark.title = label;
    mark.setAttribute('aria-label', label);
    mark.addEventListener('click', () => showSlide(index));
    progress.append(mark);

    const row = document.createElement('button');
    const number = document.createElement('span');
    number.className = 'overview-number';
    number.textContent = pad(index + 1);
    const color = document.createElement('span');
    color.className = 'overview-color';
    color.style.background = slide.dataset.color;
    const name = document.createElement('span');
    name.className = 'overview-name';
    name.textContent = slide.dataset.name;
    row.append(number, color, name);
    row.setAttribute('aria-label', label);
    row.addEventListener('click', () => {
      byId('overview').close();
      showSlide(index);
    });
    menu.append(row);
  });

  function showSlide(index, writeHash = true) {
    if (index < 0 || index >= slides.length || index === active) return;
    const previous = active;
    const movedFocus = previous >= 0 && slides[previous].contains(document.activeElement);
    const slide = slides[index];
    stage.style.setProperty('--travel', index < previous ? '-10px' : '10px');
    slides.forEach((item, i) => {
      item.hidden = index !== i;
      item.classList.toggle('enter', index === i && previous >= 0);
      setCurrent(progress.children[i], index === i);
      progress.children[i].classList.toggle('past', i < index);
      setCurrent(menu.children[i], index === i);
    });
    active = index;
    slide.scrollTop = 0;
    byId('counter').textContent = pad(index + 1);
    byId('current-name').textContent = slide.dataset.name;
    byId('prev').disabled = index === 0;
    byId('next').disabled = index === slides.length - 1;
    document.title = slide.querySelector('h1,h2').innerText.replace(/\s+/g, ' ').trim() + ' · EasyAI';
    byId('announcement').textContent = 'Slide ' + (index + 1) + ' of ' + slides.length + '. ' + slide.dataset.name;
    if (movedFocus) stage.focus({ preventScroll: true });
    if (writeHash && location.hash !== '#' + slide.id) {
      try { history.pushState(null, '', '#' + slide.id); }
      catch { location.hash = slide.id; }
    }
  }

  function readHash() {
    const i = slides.findIndex((s) => '#' + s.id === location.hash);
    showSlide(i < 0 ? 0 : i, false);
  }
  window.addEventListener('hashchange', readHash);
  window.addEventListener('popstate', readHash);
  byId('prev').addEventListener('click', () => showSlide(active - 1));
  byId('next').addEventListener('click', () => showSlide(active + 1));
  all('[data-goto]').forEach((button) => button.addEventListener('click', () => showSlide(Number(button.dataset.goto))));

  function openDialog(dialog) {
    if (!dialog.open) dialog.showModal();
  }
  byId('overview-open').addEventListener('click', () => openDialog(byId('overview')));
  all('[data-dialog]').forEach((button) => button.addEventListener('click', () => openDialog(byId(button.dataset.dialog))));
  all('dialog .dismiss').forEach((button) => button.addEventListener('click', () => button.closest('dialog').close()));
  all('dialog').forEach((dialog) => dialog.addEventListener('click', (event) => {
    const rect = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
  }));

  const fullscreen = byId('fullscreen');
  const inFullscreen = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  const enterFullscreen = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
  const exitFullscreen = document.exitFullscreen || document.webkitExitFullscreen;
  fullscreen.hidden = !(enterFullscreen && exitFullscreen);
  async function toggleFullscreen() {
    if (fullscreen.hidden) return;
    try {
      if (inFullscreen()) await exitFullscreen.call(document);
      else await enterFullscreen.call(document.documentElement);
    } catch {
      byId('announcement').textContent = 'Full screen is unavailable in this browser.';
    }
  }
  fullscreen.addEventListener('click', toggleFullscreen);
  function reflectFullscreen() {
    const label = inFullscreen() ? 'Exit full screen' : 'Enter full screen';
    fullscreen.setAttribute('aria-label', label);
    fullscreen.title = label + ' (F)';
    fullscreen.querySelector('use').setAttribute('href', inFullscreen() ? '#collapse' : '#expand');
  }
  document.addEventListener('fullscreenchange', reflectFullscreen);
  document.addEventListener('webkitfullscreenchange', reflectFullscreen);

  document.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]') ||
        event.target.closest('input, textarea, select, [contenteditable=true]')) return;
    if (event.key === 'ArrowRight' || event.key === 'PageDown') { event.preventDefault(); showSlide(active + 1); }
    else if (event.key === 'ArrowLeft' || event.key === 'PageUp') { event.preventDefault(); showSlide(active - 1); }
    else if (event.key === 'Home') { event.preventDefault(); showSlide(0); }
    else if (event.key === 'End') { event.preventDefault(); showSlide(slides.length - 1); }
    else if (event.key === ' ' && !event.target.closest('button,a')) { event.preventDefault(); showSlide(active + (event.shiftKey ? -1 : 1)); }
    else if (event.code === 'KeyF') { event.preventDefault(); toggleFullscreen(); }
  });

  let touch = null;
  stage.addEventListener('touchstart', (event) => {
    touch = null;
    if (event.touches.length === 1 && !event.target.closest('button,a,input,label')) {
      touch = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    }
  }, { passive: true });
  stage.addEventListener('touchcancel', () => { touch = null; });
  stage.addEventListener('touchend', (event) => {
    if (!touch) return;
    const dx = event.changedTouches[0].clientX - touch.x;
    const dy = event.changedTouches[0].clientY - touch.y;
    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.8) showSlide(active + (dx < 0 ? 1 : -1));
    touch = null;
  }, { passive: true });

  function animateChange(element) {
    element.classList.remove('changed');
    void element.offsetWidth;
    element.classList.add('changed');
  }
  function bindChoice(key, callback) {
    const buttons = all('[data-' + key + ']');
    for (const button of buttons) {
      button.addEventListener('click', () => {
        if (button.getAttribute('aria-pressed') === 'true') return;
        buttons.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
        callback(Number(button.dataset[key]));
      });
    }
  }

  const drafts = [
    ['Make the error message clearer.', 'What’s missing', 'Give AI the original error message and tell it what the user should do next.'],
    ['Rewrite “Upload failed: size limit exceeded” in one line. The limit is 10 MB. Tell the user what to do next.', 'Example AI reply', 'This file is too large. Choose a file 10 MB or smaller.']
  ];
  bindChoice('draft', (index) => {
    const [text, label, comment] = drafts[index];
    byId('draft-text').textContent = text;
    byId('draft-label').textContent = label;
    byId('draft-comment').textContent = comment;
    document.querySelector('.editor').classList.toggle('is-revised', index === 1);
    animateChange(byId('draft-content'));
  });

  // Reference model embedded from frontend/src/resourceProfile.js for offline use.
  function resources(input, output) {
    const energy = input * ((2.4 - 0.3) / 10_000) + output * (0.3 / 500);
    const kwh = energy / 1000;
    return {
        energy,
        water: kwh * (0.26 / 0.24),
        cost: kwh * 0.15,
        co2_kg: kwh * 0.394,
        searches_2009: energy / 0.3,
    };
}
  if (/^https?:$/.test(location.protocol)) byId('open-analyzer').href = new URL('/', location.href).href;
  const fixedInput = 100;
  const range = byId('output-tokens');
  function updateEnergy() {
    const output = Number(range.value);
    const { energy } = resources(fixedInput, output);
    const percent = 100 * resources(fixedInput, 0).energy / energy;
    byId('energy-total').textContent = fmt.format(energy);
    byId('input-share').style.width = percent + '%';
    document.querySelector('.energy-bar').setAttribute('aria-label', 'Prompt share ' + Math.round(percent) + '%, reply share ' + Math.round(100 - percent) + '%');
    const label = integers.format(output) + ' tokens';
    byId('token-number').textContent = label;
    range.setAttribute('aria-valuetext', label);
    range.style.setProperty('--fill', (output - range.min) / (range.max - range.min) * 100 + '%');
  }
  range.addEventListener('input', updateEnergy);
  updateEnergy();

  bindChoice('receipt', (index) => {
    const counted = index === 1;
    const output = counted ? 240 : 500;
    byId('receipt-status').textContent = counted ? 'Reply length after counting' : 'Estimated reply length';
    byId('receipt-out').textContent = output + ' tokens';
    byId('receipt-energy').textContent = fmt.format(resources(fixedInput, output).energy) + ' Wh';
    document.querySelector('.ticket').classList.toggle('counted', counted);
    animateChange(byId('receipt-energy'));
  });

  const scales = [
    ['0.065 g of CO₂ from electricity', '34 seconds', 'for one urban tree to absorb this much CO₂', 'EasyAI assumes one urban tree absorbs 60 kg of CO₂ per year.'],
    ['125 kg of CO₂ from electricity', '25 trees', 'would absorb this much CO₂ in one month', 'That works out to 5 kg of CO₂ per tree in an average month.'],
    ['2 metric tons of CO₂ from electricity', '1 hectare', 'of land for 400 trees planted 5 m apart', 'At this rate, 400 trees would absorb 2 metric tons of CO₂ in a month.']
  ];
  bindChoice('scale', (index) => {
    const [caption, number, line, basis] = scales[index];
    byId('scale-caption').textContent = caption;
    byId('scale-number').textContent = number;
    byId('scale-line').textContent = line;
    byId('scale-basis').textContent = basis;
    all('[data-scene]').forEach((scene, i) => {
      scene.hidden = i !== index;
      if (i === index) animateChange(scene);
    });
  });
  bindChoice('agent', (index) => {
    byId('agent-local').hidden = index !== 0;
    byId('agent-public').hidden = index !== 1;
    animateChange(index === 0 ? byId('agent-local') : byId('agent-public'));
  });
  readHash();
})();
