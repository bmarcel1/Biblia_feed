const BIBLE_URL = 'https://raw.githubusercontent.com/maatheusgois/bible/main/versions/pt-br/nvi.json';

let bible = null;
let currentBookIdx = 0;
let currentChapterIdx = 0;
let currentVerseIdx = 0;
let liked = new Set(JSON.parse(localStorage.getItem('versy_liked') || '[]'));
let notes = JSON.parse(localStorage.getItem('versy_notes') || '{}');

const feed = document.getElementById('feed');
const bookChapterLabel = document.getElementById('bookChapterLabel');
const bookSelector = document.getElementById('bookSelector');
const selectorModal = document.getElementById('selectorModal');
const booksList = document.getElementById('booksList');
const chaptersList = document.getElementById('chaptersList');
const closeModal = document.getElementById('closeModal');
const likeBtn = document.getElementById('likeBtn');
const shareBtn = document.getElementById('shareBtn');
const explicarBtn = document.getElementById('explicarBtn');
const explicarModal = document.getElementById('explicarModal');
const closeExplicar = document.getElementById('closeExplicar');
const notesArea = document.getElementById('notesArea');
const saveNotes = document.getElementById('saveNotes');

async function loadBible() {
  feed.innerHTML = '<div class="loading">Carregando a Bíblia NVI...</div>';
  try {
    const res = await fetch(BIBLE_URL);
    if (!res.ok) throw new Error('Falha ao carregar');
    bible = await res.json();
    renderChapter();
    setupBookSelector();
  } catch (e) {
    feed.innerHTML = `<div class="loading">Erro ao carregar a Bíblia.<br>Verifique a conexão.<br><small>${e.message}</small></div>`;
    console.error(e);
  }
}

function getCurrentBook() {
  return bible[currentBookIdx];
}

function getCurrentChapter() {
  return getCurrentBook().chapters[currentChapterIdx];
}

function getVerseKey(bookIdx, chapterIdx, verseIdx) {
  return `${bible[bookIdx].id}-${chapterIdx + 1}-${verseIdx + 1}`;
}

function renderChapter() {
  if (!bible) return;
  const book = getCurrentBook();
  const chapter = getCurrentChapter();
  bookChapterLabel.textContent = `${book.name} ${currentChapterIdx + 1}`;

  feed.innerHTML = '';
  chapter.forEach((text, vIdx) => {
    const card = document.createElement('div');
    card.className = 'verse-card';
    card.dataset.verse = vIdx;
    card.innerHTML = `
      <div class="verse-text">${text}</div>
      <div class="verse-ref">— ${book.name} ${currentChapterIdx + 1}:${vIdx + 1}</div>
    `;
    feed.appendChild(card);
  });

  // Scroll to first or current
  setTimeout(() => {
    const cards = feed.querySelectorAll('.verse-card');
    if (cards[currentVerseIdx]) {
      cards[currentVerseIdx].scrollIntoView({ behavior: 'auto' });
    }
    updateLikeButton();
  }, 50);
}

function updateLikeButton() {
  const key = getVerseKey(currentBookIdx, currentChapterIdx, currentVerseIdx);
  if (liked.has(key)) {
    likeBtn.classList.add('liked');
  } else {
    likeBtn.classList.remove('liked');
  }
}

function onScroll() {
  const cards = [...feed.querySelectorAll('.verse-card')];
  if (!cards.length) return;
  const feedRect = feed.getBoundingClientRect();
  const center = feedRect.top + feedRect.height / 2;
  let closest = 0;
  let minDist = Infinity;
  cards.forEach((card, i) => {
    const rect = card.getBoundingClientRect();
    const dist = Math.abs(rect.top + rect.height / 2 - center);
    if (dist < minDist) {
      minDist = dist;
      closest = i;
    }
  });
  if (closest !== currentVerseIdx) {
    currentVerseIdx = closest;
    updateLikeButton();
  }
}

feed.addEventListener('scroll', onScroll);

likeBtn.addEventListener('click', () => {
  const key = getVerseKey(currentBookIdx, currentChapterIdx, currentVerseIdx);
  if (liked.has(key)) {
    liked.delete(key);
  } else {
    liked.add(key);
  }
  localStorage.setItem('versy_liked', JSON.stringify([...liked]));
  updateLikeButton();
});

shareBtn.addEventListener('click', () => {
  const book = getCurrentBook();
  const chapter = getCurrentChapter();
  const text = chapter[currentVerseIdx];
  const ref = `${book.name} ${currentChapterIdx + 1}:${currentVerseIdx + 1}`;
  const shareText = `"${text}"\n— ${ref} (NVI)`;
  if (navigator.share) {
    navigator.share({ text: shareText, title: ref });
  } else {
    navigator.clipboard.writeText(shareText).then(() => {
      alert('Versículo copiado!');
    });
  }
});

function setupBookSelector() {
  booksList.innerHTML = '';
  bible.forEach((book, idx) => {
    const btn = document.createElement('button');
    btn.className = 'book-item';
    btn.textContent = book.name;
    btn.onclick = () => showChapters(idx);
    booksList.appendChild(btn);
  });
}

function showChapters(bookIdx) {
  currentBookIdx = bookIdx;
  const book = bible[bookIdx];
  booksList.classList.add('hidden');
  chaptersList.classList.remove('hidden');
  chaptersList.innerHTML = '';
  book.chapters.forEach((_, cIdx) => {
    const btn = document.createElement('button');
    btn.className = 'chapter-item';
    btn.textContent = cIdx + 1;
    btn.onclick = () => {
      currentChapterIdx = cIdx;
      currentVerseIdx = 0;
      selectorModal.classList.add('hidden');
      booksList.classList.remove('hidden');
      chaptersList.classList.add('hidden');
      renderChapter();
    };
    chaptersList.appendChild(btn);
  });
}

bookSelector.addEventListener('click', () => {
  booksList.classList.remove('hidden');
  chaptersList.classList.add('hidden');
  selectorModal.classList.remove('hidden');
});

closeModal.addEventListener('click', () => {
  selectorModal.classList.add('hidden');
});

explicarBtn.addEventListener('click', () => {
  const key = getVerseKey(currentBookIdx, currentChapterIdx, currentVerseIdx);
  notesArea.value = notes[key] || '';
  explicarModal.classList.remove('hidden');
});

closeExplicar.addEventListener('click', () => {
  explicarModal.classList.add('hidden');
});

saveNotes.addEventListener('click', () => {
  const key = getVerseKey(currentBookIdx, currentChapterIdx, currentVerseIdx);
  notes[key] = notesArea.value;
  localStorage.setItem('versy_notes', JSON.stringify(notes));
  explicarModal.classList.add('hidden');
});

// Grid button opens book selector
document.getElementById('gridBtn').addEventListener('click', () => {
  booksList.classList.remove('hidden');
  chaptersList.classList.add('hidden');
  selectorModal.classList.remove('hidden');
});

// Theme button - simple toggle or placeholder
document.getElementById('themeBtn').addEventListener('click', () => {
  alert('Tema claro em breve. Atualmente otimizado para o modo escuro, como no Versy.');
});

// Load on start
loadBible();

// Keyboard navigation for desktop
document.addEventListener('keydown', (e) => {
  const cards = feed.querySelectorAll('.verse-card');
  if (e.key === 'ArrowDown' && currentVerseIdx < cards.length - 1) {
    currentVerseIdx++;
    cards[currentVerseIdx].scrollIntoView({ behavior: 'smooth' });
  } else if (e.key === 'ArrowUp' && currentVerseIdx > 0) {
    currentVerseIdx--;
    cards[currentVerseIdx].scrollIntoView({ behavior: 'smooth' });
  }
});
