const cover = document.querySelector('#cover');
const unseal = document.querySelector('#unseal');
const music = document.querySelector('#music');
const musicToggle = document.querySelector('#music-toggle');
let fade;

function setMusicState() {
  const playing = !music.paused;
  musicToggle.setAttribute('aria-pressed', playing);
  musicToggle.setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
}

function playMusic() {
  clearInterval(fade);
  music.volume = 0;
  music.play().then(() => {
    fade = setInterval(() => {
      music.volume = Math.min(1, music.volume + 0.05);
      if (music.volume === 1) clearInterval(fade);
    }, 100);
  }).catch(() => {});
}

musicToggle.hidden = false;
musicToggle.addEventListener('click', () => {
  if (music.paused) playMusic();
  else {
    clearInterval(fade);
    music.pause();
  }
});
['play', 'pause'].forEach(type => music.addEventListener(type, setMusicState));

let resumeMusic = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    resumeMusic = !music.paused;
    music.pause();
  } else if (resumeMusic) {
    resumeMusic = false;
    music.play().catch(() => {});
  }
});

// A refresh always restarts at the cover, even if the URL kept a #section from an earlier tap.
const reloaded = performance.getEntriesByType('navigation')[0]?.type === 'reload';
if (reloaded) {
  history.scrollRestoration = 'manual';
  history.replaceState(null, '', location.pathname + location.search);
  scrollTo(0, 0);
}

if ((reloaded || !location.hash) && typeof cover.showModal === 'function') {
  cover.showModal();
  document.body.classList.add('cover-open');
  cover.addEventListener('close', () => {
    document.body.classList.remove('cover-open');
    document.querySelector('#names').focus({ preventScroll: true });
  });
  unseal.addEventListener('click', () => {
    if (cover.classList.contains('unsealed')) return;
    playMusic();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      cover.close();
      return;
    }

    const finish = () => {
      if (!cover.open) return;
      document.body.classList.add('hero-reveal');
      cover.close();
    };
    cover.querySelector('.cover-bg').addEventListener('animationend', finish, { once: true });
    cover.classList.add('unsealed');
    setTimeout(finish, 1200);
  });
}

const scratch = document.querySelector('#scratch');
const foil = document.querySelector('#scratch-foil');
const skip = document.querySelector('#scratch-skip');
let revealed = false;
let scratching = false;
let lastPoint = null;

function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

function paintFoil() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  foil.width = scratch.clientWidth * ratio;
  foil.height = scratch.clientHeight * ratio;
  const g = foil.getContext('2d');
  const { width: w, height: h } = foil;
  const gold = g.createLinearGradient(0, 0, w, h);
  [[0, '#b8862e'], [.3, '#f3d98a'], [.5, '#c99a3c'], [.72, '#f7e3a3'], [1, '#a9782a']].forEach(([at, color]) => gold.addColorStop(at, color));
  g.fillStyle = gold;
  g.fillRect(0, 0, w, h);
  const rand = rng(7);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(255,255,255,${.15 + .45 * rand()})`;
    g.fillRect(rand() * w, rand() * h, ratio * (.6 + rand()), ratio * (.6 + rand()));
  }
  g.strokeStyle = 'rgba(120,80,20,.35)';
  g.lineWidth = ratio;
  g.setLineDash([4 * ratio, 4 * ratio]);
  g.strokeRect(8 * ratio, 8 * ratio, w - 16 * ratio, h - 16 * ratio);
  g.setLineDash([]);
  g.fillStyle = 'rgba(90,55,10,.85)';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `600 ${Math.round(Math.min(13, scratch.clientWidth / 22) * ratio)}px Georgia, serif`;
  g.fillText('\u2726 SCRATCH TO REVEAL THE DATE \u2726', w / 2, h / 2);
}

function wipe(event) {
  if (!scratching || revealed) return;
  const box = foil.getBoundingClientRect();
  const k = foil.width / box.width;
  const point = { x: (event.clientX - box.left) * k, y: (event.clientY - box.top) * k };
  const g = foil.getContext('2d');
  g.globalCompositeOperation = 'destination-out';
  g.strokeStyle = '#000';
  g.lineCap = g.lineJoin = 'round';
  g.lineWidth = 34 * k;
  g.beginPath();
  g.moveTo((lastPoint || point).x, (lastPoint || point).y);
  g.lineTo(point.x, point.y);
  g.stroke();
  lastPoint = point;
}

function clearedShare() {
  const { data } = foil.getContext('2d').getImageData(0, 0, foil.width, foil.height);
  let seen = 0;
  let clear = 0;
  for (let i = 3; i < data.length; i += 96) {
    seen++;
    if (data[i] < 40) clear++;
  }
  return clear / seen;
}

const petalColors = ['#f2b8c0', '#e98aa3', '#fbe1dc', '#f4a6a0', '#c2456b'];
const marigoldColors = { yellow: ['#f7c948', '#f4b223', '#e8960f', '#c97a0a'], orange: ['#f59a2b', '#e67a12', '#d4600a', '#b44a06'] };

function flowerSvg(kind, color) {
  const open = '<svg viewBox="-12 -12 24 24" aria-hidden="true">';
  if (kind === 'marigold') return open + [11, 8, 5, 2].map((r, i) => `<circle r="${r}" fill="${marigoldColors[color][i]}"/>`).join('') + '</svg>';
  if (kind === 'jasmine') return open + [0, 72, 144, 216, 288].map(a => `<ellipse cy="-6" rx="3.6" ry="6" fill="#fffdf6" transform="rotate(${a})"/>`).join('') + '<circle r="2.4" fill="#f1d77a"/></svg>';
  return `${open}<path d="M0-10C7-6 7 6 0 10C-7 6-7-6 0-10Z" fill="${color}"/></svg>`;
}

function shower(light) {
  const box = scratch.getBoundingClientRect();
  const x0 = box.left + box.width / 2;
  const y0 = box.top + box.height / 2;
  const rand = rng(23);
  const layer = document.createElement('div');
  layer.className = 'shower';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < (light ? 36 : 70); i++) {
    const kind = i % 5 === 0 ? 'marigold' : i % 7 === 0 ? 'jasmine' : 'petal';
    const color = kind === 'marigold' ? (rand() > .5 ? 'yellow' : 'orange') : petalColors[i % petalColors.length];
    const size = kind === 'petal' ? 12 + 12 * rand() : 18 + 12 * rand();
    const angle = rand() * Math.PI * 2;
    const reach = 90 + 220 * rand();
    const burstX = Math.cos(angle) * reach;
    const burstY = Math.sin(angle) * reach * .7 - 160 - 140 * rand();
    const fallX = (rand() - .5) * 160;
    const spin = (rand() > .5 ? 1 : -1) * (240 + 480 * rand());
    const wrap = document.createElement('div');
    wrap.innerHTML = flowerSvg(kind, color);
    const el = wrap.firstElementChild;
    el.style.cssText = `left:${x0 - size / 2}px;top:${y0 - size / 2}px;width:${size}px;height:${size}px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.18))`;
    el.animate([
      { transform: 'translate(0,0) scale(.3) rotate(0deg)', opacity: 0, easing: 'ease-out' },
      { transform: `translate(${burstX}px,${burstY}px) scale(1) rotate(${spin * .3}deg)`, opacity: 1, offset: .18, easing: 'ease-in' },
      { transform: `translate(${burstX + fallX}px,${innerHeight - y0 + 80}px) scale(1) rotate(${spin}deg)`, opacity: 1 }
    ], { duration: (3.4 + 2.4 * rand()) * 1000, delay: 250 * rand(), fill: 'both' });
    layer.append(el);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 6500);
}

function reveal(light) {
  if (revealed) return;
  revealed = true;
  foil.classList.add('gone');
  skip.hidden = true;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) shower(light);
}

if (foil.getContext) {
  foil.hidden = false;
  skip.hidden = false;
  new ResizeObserver(() => { if (!revealed) paintFoil(); }).observe(scratch);
  foil.addEventListener('pointerdown', event => {
    scratching = true;
    lastPoint = null;
    foil.setPointerCapture(event.pointerId);
    wipe(event);
  });
  foil.addEventListener('pointermove', wipe);
  ['pointerup', 'pointercancel'].forEach(type => foil.addEventListener(type, () => {
    scratching = false;
    lastPoint = null;
    if (!revealed && clearedShare() > .5) reveal(false);
  }));
  skip.addEventListener('click', () => reveal(true));
}

const start = Date.parse(document.querySelector('.hero-date time').dateTime);
const countdown = document.querySelector('#countdown');
const units = document.querySelector('#countdown-units');
const ended = document.querySelector('#countdown-ended');
const numbers = ['days', 'hours', 'minutes', 'seconds'].map(id => document.getElementById(id));

function tick() {
  const untilStart = start - Date.now();
  if (untilStart <= 0) {
    units.hidden = true;
    ended.hidden = false;
    return;
  }

  const remaining = Math.ceil(untilStart / 1000);
  const values = [Math.floor(remaining / 86400), Math.floor(remaining / 3600) % 24, Math.floor(remaining / 60) % 60, remaining % 60];
  numbers.forEach((number, index) => {
    const value = String(values[index]).padStart(2, '0');
    if (number.textContent !== value) number.textContent = value;
  });
  setTimeout(tick, untilStart % 1000 || 1000);
}

if (Number.isFinite(start)) {
  tick();
  countdown.hidden = false;
}

const rsvp = document.querySelector('.rsvp-form');
const attendingDetails = document.querySelector('#attending-details');
const guestCount = document.querySelector('#guest-count');
const eventBoxes = Array.from(rsvp.querySelectorAll('input[name="events[]"]'));
eventBoxes.forEach(box => { box.defaultChecked = true; });
const stepButtons = Array.from(rsvp.querySelectorAll('.step'));
stepButtons.forEach(button => {
  button.hidden = false;
  button.addEventListener('click', () => {
    guestCount.value = Math.max(1, (Number(guestCount.value) || 1) + Number(button.dataset.step));
  });
});

function updateAttendance() {
  const choice = rsvp.elements.attendance.value;
  const attending = choice === 'Accepts';
  const declined = choice === 'Declines';
  // Guest count and events stay visible until the guest declines.
  attendingDetails.hidden = declined;
  guestCount.required = attending;
  if (!declined && !guestCount.value) guestCount.value = '1';
  guestCount.disabled = declined;
  stepButtons.forEach(button => { button.disabled = declined; });
  // Disabled boxes are not submitted, so a decline sends no event list.
  eventBoxes.forEach(box => { box.disabled = declined; });
  const none = !eventBoxes.some(box => box.checked);
  eventBoxes[0].setCustomValidity(attending && none ? 'Choose at least one event.' : '');
}

rsvp.addEventListener('change', event => {
  if (event.target.name === 'attendance' || event.target.name === 'events[]') updateAttendance();
});
window.addEventListener('pageshow', updateAttendance);
updateAttendance();

const photoDialog = document.querySelector('#photo-dialog');

if (typeof photoDialog.showModal === 'function') {
  const photoStrip = document.querySelector('#photo-strip');
  const photoLinks = Array.from(photoStrip.querySelectorAll('a'));
  const photo = new Image();
  const photoNumber = document.querySelector('#photo-number');
  let opener;
  let index = 0;

  document.querySelector('#photo-frame').append(photo);

  function showPhoto(next) {
    index = (next + photoLinks.length) % photoLinks.length;
    const link = photoLinks[index];
    photo.src = link.href;
    photo.alt = link.querySelector('img').alt;
    photoNumber.textContent = `${index + 1} / ${photoLinks.length}`;
  }

  photoStrip.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    opener = link;
    showPhoto(photoLinks.indexOf(link));
    photoDialog.showModal();
  });
  photoDialog.querySelectorAll('[data-photo-step]').forEach(button => {
    button.addEventListener('click', () => showPhoto(index + Number(button.dataset.photoStep)));
  });
  const frame = document.querySelector('#photo-frame');
  let touchX;
  frame.addEventListener('touchstart', event => { touchX = event.touches[0].clientX; }, { passive: true });
  frame.addEventListener('touchend', event => {
    const dx = event.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) showPhoto(index + (dx < 0 ? 1 : -1));
  }, { passive: true });
  photoDialog.addEventListener('click', event => {
    if (event.target !== photoDialog) return;
    const box = photoDialog.getBoundingClientRect();
    const outside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
    if (outside) photoDialog.close();
  });
  photoDialog.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    showPhoto(index + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  photoDialog.addEventListener('close', () => opener.focus({ preventScroll: true }));
}
