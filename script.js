const VERSIONS = {
  nvi: {
    name: 'NVI 2011',
    url: 'https://raw.githubusercontent.com/thiagobodruk/bible/master/json/pt_nvi2011.json'
  },
  ara: {
    name: 'ARA',
    url: 'https://raw.githubusercontent.com/thiagobodruk/bible/master/json/pt_ara.json'
  }
};

let currentVersion = localStorage.getItem('versy_version') || 'nvi';
let bible = null;
let currentBookIdx = 0;
let currentChapterIdx = 0;
let currentVerseIdx = 0;
let liked = new Set(JSON.parse(localStorage.getItem('versy_liked') || '[]'));
let notes = JSON.parse(localStorage.getItem('versy_notes') || '{}');
let bookmark = JSON.parse(localStorage.getItem('versy_bookmark') || 'null');

const feed = document.getElementById('feed');
const bookChapterLabel = document.getElementById('bookChapterLabel');
const bookSelector = document.getElementById('bookSelector');
const selectorModal = document.getElementById('selectorModal');
const booksList = document.getElementById('booksList');
const chaptersList = document.getElementById('chaptersList');
const closeModal = document.getElementById('closeModal');
const likeBtn = document.getElementById('likeBtn');
const shareBtn = document.getElementById('shareBtn');
const bookmarkBtn = document.getElementById('bookmarkBtn');
const bookmarkJumpBtn = document.getElementById('bookmarkJumpBtn');
const notesArea = document.getElementById('notesArea');
const saveNotes = document.getElementById('saveNotes');

async function loadBible() {
  const version = VERSIONS[currentVersion];
  feed.innerHTML = `<div class="loading">Carregando ${version.name}...</div>`;
  try {
    const res = await fetch(version.url);
    if (!res.ok) throw new Error('Falha ao carregar');
    bible = await res.json();
    // Restaurar marcador se existir para esta versão
    if (bookmark && bookmark.version === currentVersion) {
      if (bookmark.bookIdx < bible.length &&
          bookmark.chapterIdx < bible[bookmark.bookIdx].chapters.length &&
          bookmark.verseIdx < bible[bookmark.bookIdx].chapters[bookmark.chapterIdx].length) {
        currentBookIdx = bookmark.bookIdx;
        currentChapterIdx = bookmark.chapterIdx;
        currentVerseIdx = bookmark.verseIdx;
      }
    }
    renderChapter();
    setupBookSelector();
    updateVersionUI();
  } catch (e) {
    feed.innerHTML = `<div class="loading">Erro ao carregar a Bíblia.<br>Verifique a conexão.<br><small>${e.message}</small></div>`;
    console.error(e);
  }
}

function updateVersionUI() {
  const label = document.getElementById('versionLabel');
  if (label) label.textContent = VERSIONS[currentVersion].name;
  document.querySelectorAll('.version-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.version === currentVersion);
  });
}

function getCurrentBook() {
  return bible[currentBookIdx];
}

function getCurrentChapter() {
  return getCurrentBook().chapters[currentChapterIdx];
}

function getVerseKey(bookIdx, chapterIdx, verseIdx) {
  return `${bible[bookIdx].abbrev}-${chapterIdx + 1}-${verseIdx + 1}`;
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
    updateBookmarkButton();
  }, 50);
}

function updateBookmarkButton() {
  if (!bookmark) {
    bookmarkBtn.classList.remove('bookmarked');
    return;
  }
  const isCurrent = bookmark.version === currentVersion &&
                    bookmark.bookIdx === currentBookIdx &&
                    bookmark.chapterIdx === currentChapterIdx &&
                    bookmark.verseIdx === currentVerseIdx;
  bookmarkBtn.classList.toggle('bookmarked', isCurrent);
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
    updateBookmarkButton();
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

bookmarkBtn.addEventListener('click', () => {
  const isCurrent = bookmark &&
                    bookmark.version === currentVersion &&
                    bookmark.bookIdx === currentBookIdx &&
                    bookmark.chapterIdx === currentChapterIdx &&
                    bookmark.verseIdx === currentVerseIdx;

  if (isCurrent) {
    bookmark = null;
    localStorage.removeItem('versy_bookmark');
  } else {
    bookmark = {
      version: currentVersion,
      bookIdx: currentBookIdx,
      chapterIdx: currentChapterIdx,
      verseIdx: currentVerseIdx
    };
    localStorage.setItem('versy_bookmark', JSON.stringify(bookmark));
  }
  updateBookmarkButton();
});

bookmarkJumpBtn.addEventListener('click', () => {
  if (!bookmark) {
    alert('Nenhum marcador definido ainda.');
    return;
  }
  if (bookmark.version !== currentVersion) {
    currentVersion = bookmark.version;
    localStorage.setItem('versy_version', currentVersion);
    loadBible().then(() => {
      currentBookIdx = bookmark.bookIdx;
      currentChapterIdx = bookmark.chapterIdx;
      currentVerseIdx = bookmark.verseIdx;
      renderChapter();
    });
  } else {
    currentBookIdx = bookmark.bookIdx;
    currentChapterIdx = bookmark.chapterIdx;
    currentVerseIdx = bookmark.verseIdx;
    renderChapter();
  }
});

shareBtn.addEventListener('click', () => {
  const book = getCurrentBook();
  const chapter = getCurrentChapter();
  const text = chapter[currentVerseIdx];
  const ref = `${book.name} ${currentChapterIdx + 1}:${currentVerseIdx + 1}`;
  const shareText = `"${text}"\n— ${ref} (${VERSIONS[currentVersion].name})`;
  if (navigator.share) {
    navigator.share({ text: shareText, title: ref });
  } else {
    navigator.clipboard.writeText(shareText).then(() => {
      alert('Versículo copiado!');
    });
  }
});

function openBookSelector() {
  if (!bible) {
    alert('A Bíblia ainda está carregando. Tente novamente em alguns segundos.');
    return;
  }
  booksList.classList.remove('hidden');
  chaptersList.classList.add('hidden');
  selectorModal.classList.remove('hidden');
}

bookSelector.addEventListener('click', openBookSelector);

document.getElementById('gridBtn').addEventListener('click', openBookSelector);

closeModal.addEventListener('click', () => {
  selectorModal.classList.add('hidden');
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

  // Botão voltar
  const backBtn = document.createElement('button');
  backBtn.className = 'book-item';
  backBtn.textContent = '← Voltar aos livros';
  backBtn.style.gridColumn = '1 / -1';
  backBtn.onclick = () => {
    booksList.classList.remove('hidden');
    chaptersList.classList.add('hidden');
  };
  chaptersList.appendChild(backBtn);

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

const notasBtn = document.getElementById('notasBtn');
const notasModal = document.getElementById('notasModal');
const closeNotas = document.getElementById('closeNotas');
const settingsModal = document.getElementById('settingsModal');
const closeSettings = document.getElementById('closeSettings');
const themeBtn = document.getElementById('themeBtn');

// Theme and font size
let currentTheme = localStorage.getItem('versy_theme') || 'dark';
let fontSizeIndex = parseInt(localStorage.getItem('versy_fontSize') || '1'); // 0 small, 1 medium, 2 large
const fontSizes = [22, 28, 36];
const fontLabels = ['Pequeno', 'Médio', 'Grande'];

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('versy_theme', theme);
  currentTheme = theme;
  document.querySelectorAll('.theme-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.theme === theme);
  });
}

function applyFontSize() {
  document.documentElement.style.setProperty('--verse-size', fontSizes[fontSizeIndex] + 'px');
  document.getElementById('fontSizeLabel').textContent = fontLabels[fontSizeIndex];
  localStorage.setItem('versy_fontSize', fontSizeIndex);
}

applyTheme(currentTheme);
applyFontSize();

notasBtn.addEventListener('click', () => {
  const key = getVerseKey(currentBookIdx, currentChapterIdx, currentVerseIdx);
  notesArea.value = notes[key] || '';
  notasModal.classList.remove('hidden');
});

closeNotas.addEventListener('click', () => {
  notasModal.classList.add('hidden');
});

saveNotes.addEventListener('click', () => {
  const key = getVerseKey(currentBookIdx, currentChapterIdx, currentVerseIdx);
  notes[key] = notesArea.value;
  localStorage.setItem('versy_notes', JSON.stringify(notes));
  notasModal.classList.add('hidden');
});

themeBtn.addEventListener('click', () => {
  settingsModal.classList.remove('hidden');
});

closeSettings.addEventListener('click', () => {
  settingsModal.classList.add('hidden');
});

document.querySelectorAll('.theme-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    applyTheme(btn.dataset.theme);
  });
});

document.querySelectorAll('.version-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const newVersion = btn.dataset.version;
    if (newVersion !== currentVersion) {
      currentVersion = newVersion;
      localStorage.setItem('versy_version', currentVersion);
      currentBookIdx = 0;
      currentChapterIdx = 0;
      currentVerseIdx = 0;
      loadBible();
    }
  });
});

document.getElementById('fontSmaller').addEventListener('click', () => {
  if (fontSizeIndex > 0) {
    fontSizeIndex--;
    applyFontSize();
  }
});

document.getElementById('fontLarger').addEventListener('click', () => {
  if (fontSizeIndex < fontSizes.length - 1) {
    fontSizeIndex++;
    applyFontSize();
  }
});

// Load on start
console.log('Iniciando carregamento da Bíblia...');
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
