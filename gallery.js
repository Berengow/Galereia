'use strict';

const { demo, paintings } = window.galleryData;
const gallery = document.querySelector('#gallery');
const viewer = document.querySelector('#viewer');
const viewerBody = document.querySelector('#viewer-body');
const image = document.querySelector('#viewer-image');
const position = document.querySelector('#viewer-position');
const title = document.querySelector('#viewer-title');
const credit = document.querySelector('#viewer-credit');
const description = document.querySelector('#viewer-description');
const source = document.querySelector('#viewer-source');
const closeButton = document.querySelector('#close-viewer');
const previousButton = document.querySelector('#previous');
const nextButton = document.querySelector('#next');

const motionButton = document.querySelector('#motion-toggle');
const motionLabel = document.querySelector('#motion-label');
const motionCanvas = document.querySelector('#motion-canvas');
const motionStatus = document.querySelector('#motion-status');

let motionVersion = 0;
let stopAnimation;

let current = 0;
let opener;

if (!demo) document.querySelector('#intro-copy').textContent = 'Живопись из экспозиции Института ИГН Алтайского государственного университета.';
document.querySelector('#collection-label').hidden = !demo;
document.querySelector('#demo-about').hidden = !demo;
document.querySelector('#empty').hidden = paintings.length > 0;
document.querySelector('#viewer-navigation').hidden = paintings.length < 2;

function paintingCredit(painting) {
  return [painting.author, painting.year].filter(Boolean).join(' · ');
}

function stopMotion() {
  motionVersion++;
  stopAnimation?.();
  stopAnimation = undefined;
  motionButton.classList.remove('is-playing');
  motionButton.removeAttribute('aria-busy');
  motionLabel.textContent = 'Оживить картину';
  motionStatus.textContent = '';
}

async function toggleMotion() {
  if (motionButton.classList.contains('is-playing')) {
    stopMotion();
    return;
  }

  const version = ++motionVersion;
  const painting = paintings[current];
  motionButton.classList.add('is-playing');
  motionButton.setAttribute('aria-busy', 'true');
  motionLabel.textContent = 'Остановить';
  motionStatus.textContent = '';

  try {
    await image.decode();
    if (version !== motionVersion || !viewer.open) return;
    stopAnimation = window.paintingMotion.start(motionCanvas, image, painting.motion);
    motionButton.removeAttribute('aria-busy');
  } catch {
    if (version !== motionVersion) return;
    stopMotion();
    motionStatus.textContent = 'Анимация недоступна в этом браузере.';
  }
}
function showPainting(index) {
  stopMotion();
  current = (index + paintings.length) % paintings.length;
  const painting = paintings[current];

  motionButton.hidden = !window.paintingMotion.supports(painting.motion);
  image.alt = painting.alt || painting.title;
  image.src = painting.image;
  position.textContent = (current + 1) + ' / ' + paintings.length;
  title.textContent = painting.title;
  credit.textContent = paintingCredit(painting);
  description.textContent = painting.description || '';

  source.parentElement.hidden = !painting.source;
  if (painting.source) source.href = painting.source;
  else source.removeAttribute('href');
  viewerBody.scrollTop = 0;
}

function connectViewer(button, painting, index) {
  button.setAttribute('aria-label', 'Рассмотреть картину «' + painting.title + '»');
  button.addEventListener('click', () => {
    opener = button;
    showPainting(index);
    viewer.showModal();
    viewerBody.scrollTop = 0;
  });
}

function setPreviewImage(thumbnail, painting) {
  thumbnail.width = painting.width;
  thumbnail.height = painting.height;
  thumbnail.alt = painting.alt || '';
  thumbnail.src = painting.thumbnail || painting.image;
}

function createArtwork(painting, index) {
  const card = document.createElement('article');
  card.className = 'artwork';

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'artwork-button';
  connectViewer(button, painting, index);

  const thumbnail = document.createElement('img');
  thumbnail.loading = index < 3 ? 'eager' : 'lazy';
  thumbnail.decoding = 'async';
  setPreviewImage(thumbnail, painting);

  const expand = document.createElement('span');
  expand.className = 'expand';
  expand.setAttribute('aria-hidden', 'true');

  const name = document.createElement('h3');
  name.textContent = painting.title;
  const author = document.createElement('p');
  author.textContent = paintingCredit(painting);
  button.append(thumbnail, expand);
  card.append(button, name, author);
  if (window.paintingMotion.supports(painting.motion)) {
    const hint = document.createElement('span');
    hint.className = 'motion-hint';
    hint.textContent = 'Можно оживить';
    author.append(hint);
  }
  return card;
}

if (paintings.length) {
  const featuredIndex = Math.max(0, paintings.findIndex(painting => painting.featured));
  const painting = paintings[featuredIndex];
  const featuredButton = document.querySelector('#featured-button');

  setPreviewImage(document.querySelector('#featured-image'), painting);
  connectViewer(featuredButton, painting, featuredIndex);
  document.querySelector('#featured-title').textContent = painting.title;
  document.querySelector('#featured-credit').textContent = paintingCredit(painting);
  document.querySelector('#featured').hidden = false;
}

const cards = paintings.map(createArtwork);
gallery.replaceChildren(...cards);

if ('ResizeObserver' in window && cards.length) {
  const narrow = matchMedia('(max-width: 490px)');
  function measureCards() {
    gallery.classList.toggle('is-masonry', !narrow.matches);
    if (narrow.matches) {
      for (const card of cards) card.style.removeProperty('grid-row-end');
      return;
    }
    const row = parseFloat(getComputedStyle(gallery).gridAutoRows);
    const spans = cards.map(card => Math.ceil(card.getBoundingClientRect().height / row));
    cards.forEach((card, index) => {
      card.style.gridRowEnd = 'span ' + spans[index];
    });
  }

  const observer = new ResizeObserver(measureCards);
  cards.forEach(card => observer.observe(card));
  narrow.addEventListener('change', measureCards);
  measureCards();
}

function step(offset) {
  if (paintings.length > 1) showPainting(current + offset);
}

previousButton.addEventListener('click', () => step(-1));
nextButton.addEventListener('click', () => step(1));
closeButton.addEventListener('click', () => viewer.close());
motionButton.addEventListener('click', toggleMotion);
viewer.addEventListener('close', () => {
  stopMotion();
  opener?.focus({ preventScroll: true });
});
viewer.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
  }
});

let pressedBackdrop = false;
viewer.addEventListener('pointerdown', event => {
  pressedBackdrop = event.target === viewer;
});
viewer.addEventListener('click', event => {
  if (pressedBackdrop && event.target === viewer) viewer.close();
  pressedBackdrop = false;
});


