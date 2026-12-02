/* ============ Fontes da Bíblia ============
   Cada versão tem uma lista de URLs; o app tenta uma por uma até uma funcionar.
   (Os nomes antigos pt_nvi2011.json e pt_ara.json NÃO existem no repositório.) */
const VERSIONS = {
  nvi: {
    name: 'NVI',
    urls: [
      'https://raw.githubusercontent.com/thiagobodruk/bible/master/json/pt_nvi.json',
      'https://cdn.jsdelivr.net/gh/thiagobodruk/bible@master/json/pt_nvi.json',
      'https://raw.githubusercontent.com/thiagobodruk/bible/main/json/pt_nvi.json',
      'https://cdn.jsdelivr.net/gh/thiagobodruk/bible@main/json/pt_nvi.json',
      'https://raw.githubusercontent.com/thiagobodruk/biblia/master/json/nvi.json',
      'https://cdn.jsdelivr.net/gh/thiagobodruk/biblia@master/json/nvi.json'
    ]
  },
  aa: {
    name: 'AA',
    urls: [
      'https://raw.githubusercontent.com/thiagobodruk/bible/master/json/pt_aa.json',
      'https://cdn.jsdelivr.net/gh/thiagobodruk/bible@master/json/pt_aa.json',
      'https://raw.githubusercontent.com/thiagobodruk/bible/main/json/pt_aa.json',
      'https://cdn.jsdelivr.net/gh/thiagobodruk/bible@main/json/pt_aa.json',
      'https://raw.githubusercontent.com/thiagobodruk/biblia/master/json/aa.json',
      'https://cdn.jsdelivr.net/gh/thiagobodruk/biblia@master/json/aa.json'
    ]
  }
};

// Nomes em português (usados se o JSON não trouxer o nome do livro)
const BOOK_NAMES = ['Gênesis','Êxodo','Levítico','Números','Deuteronômio','Josué','Juízes','Rute','1 Samuel','2 Samuel','1 Reis','2 Reis','1 Crônicas','2 Crônicas','Esdras','Neemias','Ester','Jó','Salmos','Provérbios','Eclesiastes','Cantares','Isaías','Jeremias','Lamentações','Ezequiel','Daniel','Oseias','Joel','Amós','Obadias','Jonas','Miqueias','Naum','Habacuque','Sofonias','Ageu','Zacarias','Malaquias','Mateus','Marcos','Lucas','João','Atos','Romanos','1 Coríntios','2 Coríntios','Gálatas','Efésios','Filipenses','Colossenses','1 Tessalonicenses','2 Tessalonicenses','1 Timóteo','2 Timóteo','Tito','Filemom','Hebreus','Tiago','1 Pedro','2 Pedro','1 João','2 João','3 João','Judas','Apocalipse'];

/* ============ Estado ============ */
function safeParse(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : JSON.parse(v);
  } catch (e) { return fallback; }
}
function safeSet(key, value) {
  try { localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value)); } catch (e) {}
}

let currentVersion = localStorage.getItem('versy_version') || 'nvi';
if (currentVersion === 'ara') currentVersion = 'aa';           // valor antigo salvo
if (!VERSIONS[currentVersion]) currentVersion = 'nvi';

let bible = null;
let currentBookIdx = 0;
let currentChapterIdx = 0;
let currentVerseIdx = 0;
let pendingBookIdx = 0;
let loadToken = 0;
let liked = new Set(safeParse('versy_liked', []));
let notes = safeParse('versy_notes', {});
let bookmark = safeParse('versy_bookmark', null);
if (bookmark && bookmark.version === 'ara') bookmark.version = 'aa';

/* ============ Elementos ============ */
const $ = (id) => document.getElementById(id);
const feed = $('feed');
const bookChapterLabel = $('bookChapterLabel');
const bookSelector = $('bookSelector');
const selectorModal = $('selectorModal');
const booksList = $('booksList');
const chaptersList = $('chaptersList');
const closeModal = $('closeModal');
const likeBtn = $('likeBtn');
const shareBtn = $('shareBtn');
const bookmarkBtn = $('bookmarkBtn');
const bookmarkJumpBtn = $('bookmarkJumpBtn');
const notesArea = $('notesArea');
const saveNotes = $('saveNotes');
const notasBtn = $('notasBtn');
const notasModal = $('notasModal');
const closeNotas = $('closeNotas');
const settingsModal = $('settingsModal');
const closeSettings = $('closeSettings');
const themeBtn = $('themeBtn');
const profileBtn = $('profileBtn');

/* ============ Supabase Auth ============ */
// Credenciais do projeto Supabase
const SUPABASE_URL = 'https://rdhkmclwzbykueeazifx.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_HmyRqNCUTSCIOE6a1QKN0Q_ZOFWDMxv';

let supabaseClient = null;
let isRegisterMode = false;
let currentUser = null;

try {
  const { createClient } = supabase;
  supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
} catch (e) {
  console.warn('Supabase não configurado ainda. Configure as chaves no script.js');
}

const authScreen = $('authScreen');
const authForm = $('authForm');
const authEmail = $('authEmail');
const authPassword = $('authPassword');
const authSubmit = $('authSubmit');
const toggleAuthMode = $('toggleAuthMode');
const authModeText = $('authModeText');
const authMessage = $('authMessage');
const logoutBtn = $('logoutBtn');
const appEl = $('app');

function showAuthMessage(msg, type = '') {
  authMessage.textContent = msg;
  authMessage.className = 'auth-message' + (type ? ' ' + type : '');
}

function showApp() {
  authScreen.classList.add('hidden');
  appEl.classList.remove('hidden');
  updateVersionUI();
  if (!bible) loadBible();
}

function showAuth() {
  appEl.classList.add('hidden');
  authScreen.classList.remove('hidden');
  authForm.reset();
  showAuthMessage('');
}

async function checkSession() {
  if (!supabaseClient) {
    showAuthMessage('Erro ao conectar com o serviço de autenticação.', 'error');
    showAuth();
    return;
  }
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session) {
    currentUser = session.user;
    showApp();
  } else {
    showAuth();
  }
}

toggleAuthMode.addEventListener('click', () => {
  isRegisterMode = !isRegisterMode;
  if (isRegisterMode) {
    authSubmit.textContent = 'Criar conta';
    authModeText.textContent = 'Já tem conta?';
    toggleAuthMode.textContent = 'Entrar';
    showAuthMessage('');
  } else {
    authSubmit.textContent = 'Entrar';
    authModeText.textContent = 'Não tem conta?';
    toggleAuthMode.textContent = 'Criar conta';
    showAuthMessage('');
  }
});

authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = authEmail.value.trim();
  const password = authPassword.value;

  if (password.length < 8) {
    showAuthMessage('A senha deve ter no mínimo 8 caracteres.', 'error');
    return;
  }

  if (!supabaseClient) {
    showAuthMessage('Erro de configuração do serviço de autenticação.', 'error');
    return;
  }

  authSubmit.disabled = true;
  showAuthMessage('Aguarde...');

  try {
    if (isRegisterMode) {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: window.location.origin + window.location.pathname
        }
      });
      if (error) throw error;
      showAuthMessage('Conta criada! Verifique seu e-mail para confirmar a conta antes de entrar.', 'success');
      isRegisterMode = false;
      toggleAuthMode.click(); // volta para modo login
    } else {
      const { data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
      });
      if (error) throw error;
      currentUser = data.user;
      showApp();
    }
  } catch (error) {
    showAuthMessage(error.message || 'Erro ao autenticar.', 'error');
  } finally {
    authSubmit.disabled = false;
  }
});

logoutBtn.addEventListener('click', async () => {
  if (supabaseClient) {
    await supabaseClient.auth.signOut();
  }
  currentUser = null;
  showAuth();
  settingsModal.classList.add('hidden');
});

// Escuta mudanças de auth (ex: confirmação de email)
if (supabaseClient) {
  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_IN' && session) {
      currentUser = session.user;
      showApp();
    } else if (event === 'SIGNED_OUT') {
      showAuth();
    }
  });
}

/* ============ Carregamento ============ */
function normalizeBible(data) {
  if (!Array.isArray(data) || data.length < 60) throw new Error('Formato inesperado');
  return data.map((b, i) => {
    if (!b || !Array.isArray(b.chapters)) throw new Error('Formato inesperado');
    return {
      abbrev: b.abbrev || String(i),
      name: b.name || b.book || (data.length === 66 ? BOOK_NAMES[i] : b.abbrev) || `Livro ${i + 1}`,
      chapters: b.chapters
    };
  });
}

async function fetchBibleData(urls) {
  let cache = null;
  try { cache = await caches.open('versy-bible-v1'); } catch (e) {}

  // 1) cache local (funciona offline depois do primeiro carregamento)
  if (cache) {
    for (const url of urls) {
      try {
        const hit = await cache.match(url);
        if (hit) return normalizeBible(JSON.parse((await hit.text()).replace(/^\uFEFF/, '')));
      } catch (e) {}
    }
  }

  // 2) rede, tentando cada URL
  let lastError = new Error('Nenhuma fonte respondeu');
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const raw = (await res.clone().text()).replace(/^\uFEFF/, '');
      const data = normalizeBible(JSON.parse(raw));
      if (cache) { try { await cache.put(url, res); } catch (e) {} }
      return data;
    } catch (e) {
      lastError = e;
      console.warn('Falha em', url, e);
    }
  }
  throw lastError;
}

async function loadBible() {
  const token = ++loadToken;
  const version = VERSIONS[currentVersion];
  bible = null;
  feed.innerHTML = '';
  const loading = document.createElement('div');
  loading.className = 'loading';
  loading.textContent = `Carregando ${version.name}...`;
  feed.appendChild(loading);

  try {
    const data = await fetchBibleData(version.urls);
    if (token !== loadToken) return;            // outra versão foi pedida no meio do caminho
    bible = data;

    if (bookmark && bookmark.version === currentVersion &&
        bible[bookmark.bookIdx] &&
        bible[bookmark.bookIdx].chapters[bookmark.chapterIdx] &&
        bookmark.verseIdx < bible[bookmark.bookIdx].chapters[bookmark.chapterIdx].length) {
      currentBookIdx = bookmark.bookIdx;
      currentChapterIdx = bookmark.chapterIdx;
      currentVerseIdx = bookmark.verseIdx;
    }
    setupBookSelector();
    updateVersionUI();
    renderChapter();
  } catch (e) {
    if (token !== loadToken) return;
    console.error(e);
    feed.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'loading';
    box.innerHTML = 'Erro ao carregar a Bíblia.<br>Verifique a conexão.';
    const small = document.createElement('small');
    small.textContent = e.message;
    const retry = document.createElement('button');
    retry.className = 'retry-btn';
    retry.textContent = 'Tentar novamente';
    retry.addEventListener('click', loadBible);
    box.append(small, retry);
    feed.appendChild(box);
    updateVersionUI();
  }
}

function updateVersionUI() {
  const label = $('versionLabel');
  if (label) label.textContent = VERSIONS[currentVersion].name;
  document.querySelectorAll('.version-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.version === currentVersion);
  });
}

/* ============ Helpers ============ */
function getCurrentBook() { return bible[currentBookIdx]; }
function getCurrentChapter() { return getCurrentBook().chapters[currentChapterIdx]; }
function getVerseKey(b, c, v) { return `${bible[b].abbrev}-${c + 1}-${v + 1}`; }

/* ============ Renderização ============ */
function renderChapter() {
  if (!bible) return;
  const book = getCurrentBook();
  const chapter = getCurrentChapter();
  if (!chapter) return;
  bookChapterLabel.textContent = `${book.name} ${currentChapterIdx + 1}`;

  feed.innerHTML = '';
  chapter.forEach((text, vIdx) => {
    const card = document.createElement('div');
    card.className = 'verse-card';
    card.dataset.verse = vIdx;

    const t = document.createElement('div');
    t.className = 'verse-text';
    t.textContent = text;

    const r = document.createElement('div');
    r.className = 'verse-ref';
    r.textContent = `— ${book.name} ${currentChapterIdx + 1}:${vIdx + 1}`;

    card.append(t, r);
    feed.appendChild(card);
  });

  const target = Math.min(currentVerseIdx, chapter.length - 1);
  currentVerseIdx = target;
  requestAnimationFrame(() => {
    const cards = feed.querySelectorAll('.verse-card');
    if (cards[target]) cards[target].scrollIntoView({ behavior: 'instant', block: 'start' });
    updateLikeButton();
    updateBookmarkButton();
  });
}

function isCurrentBookmark() {
  return !!bookmark &&
    bookmark.version === currentVersion &&
    bookmark.bookIdx === currentBookIdx &&
    bookmark.chapterIdx === currentChapterIdx &&
    bookmark.verseIdx === currentVerseIdx;
}

function updateBookmarkButton() {
  bookmarkBtn.classList.toggle('bookmarked', isCurrentBookmark());
}

function updateLikeButton() {
  if (!bible) { likeBtn.classList.remove('liked'); return; }
  likeBtn.classList.toggle('liked', liked.has(getVerseKey(currentBookIdx, currentChapterIdx, currentVerseIdx)));
}

function onScroll() {
  const cards = [...feed.querySelectorAll('.verse-card')];
  if (!cards.length) return;
  const feedRect = feed.getBoundingClientRect();
  const center = feedRect.top + feedRect.height / 2;
  let closest = 0, minDist = Infinity;
  cards.forEach((card, i) => {
    const rect = card.getBoundingClientRect();
    const dist = Math.abs(rect.top + rect.height / 2 - center);
    if (dist < minDist) { minDist = dist; closest = i; }
  });
  if (closest !== currentVerseIdx) {
    currentVerseIdx = closest;
    updateLikeButton();
    updateBookmarkButton();
  }
}
feed.addEventListener('scroll', onScroll);

/* ============ Ações ============ */
likeBtn.addEventListener('click', () => {
  if (!bible) return;
  const key = getVerseKey(currentBookIdx, currentChapterIdx, currentVerseIdx);
  if (liked.has(key)) liked.delete(key); else liked.add(key);
  safeSet('versy_liked', [...liked]);
  updateLikeButton();
});

bookmarkBtn.addEventListener('click', () => {
  if (!bible) return;
  if (isCurrentBookmark()) {
    bookmark = null;
    try { localStorage.removeItem('versy_bookmark'); } catch (e) {}
  } else {
    bookmark = { version: currentVersion, bookIdx: currentBookIdx, chapterIdx: currentChapterIdx, verseIdx: currentVerseIdx };
    safeSet('versy_bookmark', bookmark);
  }
  updateBookmarkButton();
});

bookmarkJumpBtn.addEventListener('click', async () => {
  if (!bookmark) { alert('Nenhum marcador definido ainda.'); return; }
  if (bookmark.version !== currentVersion) {
    currentVersion = bookmark.version;
    safeSet('versy_version', currentVersion);
    await loadBible();                // loadBible já restaura a posição do marcador
  } else if (bible) {
    currentBookIdx = bookmark.bookIdx;
    currentChapterIdx = bookmark.chapterIdx;
    currentVerseIdx = bookmark.verseIdx;
    renderChapter();
  }
});

shareBtn.addEventListener('click', async () => {
  if (!bible) return;
  const book = getCurrentBook();
  const text = getCurrentChapter()[currentVerseIdx];
  const ref = `${book.name} ${currentChapterIdx + 1}:${currentVerseIdx + 1}`;
  const shareText = `"${text}"\n— ${ref} (${VERSIONS[currentVersion].name})`;
  try {
    if (navigator.share) {
      await navigator.share({ text: shareText, title: ref });
    } else {
      await navigator.clipboard.writeText(shareText);
      alert('Versículo copiado!');
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;     // usuário cancelou
    window.prompt('Copie o versículo:', shareText);
  }
});

/* ============ Seletor de livro/capítulo ============ */
function openBookSelector() {
  if (!bible) {
    alert('A Bíblia ainda não carregou. Aguarde ou toque em "Tentar novamente".');
    return;
  }
  booksList.classList.remove('hidden');
  chaptersList.classList.add('hidden');
  selectorModal.classList.remove('hidden');
}
bookSelector.addEventListener('click', openBookSelector);
$('gridBtn').addEventListener('click', openBookSelector);
closeModal.addEventListener('click', () => selectorModal.classList.add('hidden'));

function setupBookSelector() {
  booksList.innerHTML = '';
  bible.forEach((book, idx) => {
    const btn = document.createElement('button');
    btn.className = 'book-item';
    btn.textContent = book.name;
    btn.addEventListener('click', () => showChapters(idx));
    booksList.appendChild(btn);
  });
}

function showChapters(bookIdx) {
  pendingBookIdx = bookIdx;                 // só vira o livro atual quando escolher o capítulo
  const book = bible[bookIdx];
  booksList.classList.add('hidden');
  chaptersList.classList.remove('hidden');
  chaptersList.innerHTML = '';

  const backBtn = document.createElement('button');
  backBtn.className = 'book-item';
  backBtn.textContent = '← Voltar aos livros';
  backBtn.style.gridColumn = '1 / -1';
  backBtn.addEventListener('click', () => {
    booksList.classList.remove('hidden');
    chaptersList.classList.add('hidden');
  });
  chaptersList.appendChild(backBtn);

  book.chapters.forEach((_, cIdx) => {
    const btn = document.createElement('button');
    btn.className = 'chapter-item';
    btn.textContent = cIdx + 1;
    btn.addEventListener('click', () => {
      currentBookIdx = pendingBookIdx;
      currentChapterIdx = cIdx;
      currentVerseIdx = 0;
      selectorModal.classList.add('hidden');
      booksList.classList.remove('hidden');
      chaptersList.classList.add('hidden');
      renderChapter();
    });
    chaptersList.appendChild(btn);
  });
}

/* ============ Tema e fonte ============ */
let currentTheme = localStorage.getItem('versy_theme') || 'dark';
let fontSizeIndex = parseInt(localStorage.getItem('versy_fontSize') || '1', 10);
let currentFontFamily = localStorage.getItem('versy_fontFamily') || 'system';
const fontSizes = [22, 28, 36];
const fontLabels = ['Pequeno', 'Médio', 'Grande'];
const fontFamilies = {
  system: '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif',
  'Literata': '"Literata", Georgia, serif',
  'Merriweather': '"Merriweather", Georgia, serif',
  'Lora': '"Lora", Georgia, serif',
  'EB Garamond': '"EB Garamond", Georgia, serif',
  'Libre Baskerville': '"Libre Baskerville", Georgia, serif',
  'Source Sans 3': '"Source Sans 3", system-ui, sans-serif'
};
if (!(fontSizeIndex >= 0 && fontSizeIndex < fontSizes.length)) fontSizeIndex = 1;

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  safeSet('versy_theme', theme);
  currentTheme = theme;
  document.querySelectorAll('.theme-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.theme === theme);
  });
}

function applyFontSize() {
  document.documentElement.style.setProperty('--verse-size', fontSizes[fontSizeIndex] + 'px');
  $('fontSizeLabel').textContent = fontLabels[fontSizeIndex];
  safeSet('versy_fontSize', String(fontSizeIndex));
}

function applyFontFamily(family) {
  const stack = fontFamilies[family] || fontFamilies.system;
  document.documentElement.style.setProperty('--verse-font', stack);
  currentFontFamily = family;
  safeSet('versy_fontFamily', family);
  const select = $('fontFamilySelect');
  if (select) select.value = family;
}

applyTheme(currentTheme);
applyFontSize();
applyFontFamily(currentFontFamily);

const openSettings = () => settingsModal.classList.remove('hidden');
themeBtn.addEventListener('click', openSettings);
profileBtn.addEventListener('click', openSettings);
closeSettings.addEventListener('click', () => settingsModal.classList.add('hidden'));

document.querySelectorAll('.theme-btn').forEach(btn => {
  btn.addEventListener('click', () => applyTheme(btn.dataset.theme));
});

$('fontFamilySelect').addEventListener('change', (e) => {
  applyFontFamily(e.target.value);
});

document.querySelectorAll('.version-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const newVersion = btn.dataset.version;
    if (newVersion !== currentVersion || !bible) {
      currentVersion = newVersion;
      safeSet('versy_version', currentVersion);
      currentBookIdx = 0;
      currentChapterIdx = 0;
      currentVerseIdx = 0;
      updateVersionUI();
      loadBible();
    }
  });
});

$('fontSmaller').addEventListener('click', () => {
  if (fontSizeIndex > 0) { fontSizeIndex--; applyFontSize(); }
});
$('fontLarger').addEventListener('click', () => {
  if (fontSizeIndex < fontSizes.length - 1) { fontSizeIndex++; applyFontSize(); }
});

/* ============ Notas ============ */
notasBtn.addEventListener('click', () => {
  if (!bible) return;
  const key = getVerseKey(currentBookIdx, currentChapterIdx, currentVerseIdx);
  notesArea.value = notes[key] || '';
  notasModal.classList.remove('hidden');
});
closeNotas.addEventListener('click', () => notasModal.classList.add('hidden'));
saveNotes.addEventListener('click', () => {
  if (!bible) return;
  const key = getVerseKey(currentBookIdx, currentChapterIdx, currentVerseIdx);
  if (notesArea.value.trim()) notes[key] = notesArea.value; else delete notes[key];
  safeSet('versy_notes', notes);
  notasModal.classList.add('hidden');
});

// Fechar modais ao tocar no fundo escuro
document.querySelectorAll('.modal').forEach(modal => {
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.classList.add('hidden');
  });
});

/* ============ Teclado (desktop) ============ */
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'TEXTAREA' || document.querySelector('.modal:not(.hidden)')) return;
  const cards = feed.querySelectorAll('.verse-card');
  if (e.key === 'ArrowDown' && currentVerseIdx < cards.length - 1) {
    e.preventDefault();
    cards[currentVerseIdx + 1].scrollIntoView({ behavior: 'smooth' });
  } else if (e.key === 'ArrowUp' && currentVerseIdx > 0) {
    e.preventDefault();
    cards[currentVerseIdx - 1].scrollIntoView({ behavior: 'smooth' });
  }
});

/* ============ Início ============ */
updateVersionUI();
checkSession(); // verifica login antes de carregar a Bíblia

