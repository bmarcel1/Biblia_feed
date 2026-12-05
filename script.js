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
let categories = safeParse('versy_categories', {}); // { verseKey: ['familia', 'amor'] }
let bookmarks = safeParse('versy_bookmarks', []);
let lastRead = safeParse('versy_lastRead', null); // { version, bookIdx, chapterIdx, verseIdx }
// Migra o marcador antigo (único) se existir
const oldBookmark = safeParse('versy_bookmark', null);
if (oldBookmark && !bookmarks.some(b => b.version === oldBookmark.version && b.bookIdx === oldBookmark.bookIdx && b.chapterIdx === oldBookmark.chapterIdx && b.verseIdx === oldBookmark.verseIdx)) {
  bookmarks.push(oldBookmark);
  safeSet('versy_bookmarks', bookmarks);
  try { localStorage.removeItem('versy_bookmark'); } catch (e) {}
}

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
const tagBtn = $('tagBtn');
const filterBtn = $('filterBtn');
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
  loadUserData().then(() => {
    if (!bible) loadBible();
    else updateLikeButton();
  });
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
      currentUser = null;
      showAuth();
    }
  });
}

/* ============ Sincronização com perfil do usuário (Supabase) ============ */
async function loadUserData() {
  if (!supabaseClient || !currentUser) return;
  try {
    const { data, error } = await supabaseClient
      .from('user_data')
      .select('*')
      .eq('user_id', currentUser.id)
      .single();
    if (error && error.code !== 'PGRST116') {
      console.warn('Erro ao carregar dados do usuário:', error.message);
      return;
    }
    if (data) {
      if (data.likes) liked = new Set(data.likes);
      if (data.notes) notes = data.notes;
      if (data.categories) categories = data.categories;
      if (data.bookmarks) bookmarks = data.bookmarks;
      // Atualiza localStorage como cache
      safeSet('versy_liked', [...liked]);
      safeSet('versy_notes', notes);
      safeSet('versy_categories', categories);
      safeSet('versy_bookmarks', bookmarks);
    }
  } catch (e) {
    console.warn('Falha ao sincronizar dados:', e);
  }
}

async function saveUserData() {
  if (!supabaseClient || !currentUser) return;
  try {
    const payload = {
      user_id: currentUser.id,
      likes: [...liked],
      notes,
      categories,
      bookmarks,
      updated_at: new Date().toISOString()
    };
    const { error } = await supabaseClient
      .from('user_data')
      .upsert(payload, { onConflict: 'user_id' });
    if (error) console.warn('Erro ao salvar dados do usuário:', error.message);
  } catch (e) {
    console.warn('Falha ao salvar dados:', e);
  }
}

// Envolve as funções de salvamento local para também sincronizar
const originalSafeSet = safeSet;
safeSet = function(key, value) {
  originalSafeSet(key, value);
  if (['versy_liked', 'versy_notes', 'versy_categories', 'versy_bookmarks'].includes(key)) {
    saveUserData();
  }
};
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

    // Restaura a última posição lida, se existir e for válida
    if (lastRead && lastRead.version === currentVersion &&
        bible[lastRead.bookIdx] &&
        bible[lastRead.bookIdx].chapters[lastRead.chapterIdx] &&
        lastRead.verseIdx < bible[lastRead.bookIdx].chapters[lastRead.chapterIdx].length) {
      currentBookIdx = lastRead.bookIdx;
      currentChapterIdx = lastRead.chapterIdx;
      currentVerseIdx = lastRead.verseIdx;
    } else {
      currentBookIdx = 0;
      currentChapterIdx = 0;
      currentVerseIdx = 0;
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
let loadedChapters = new Set(); // "bookIdx-chapterIdx"

function createVerseCard(bookIdx, chapterIdx, verseIdx, text) {
  const book = bible[bookIdx];
  const card = document.createElement('div');
  card.className = 'verse-card';
  card.dataset.book = bookIdx;
  card.dataset.chapter = chapterIdx;
  card.dataset.verse = verseIdx;

  const t = document.createElement('div');
  t.className = 'verse-text';
  t.textContent = text;

  const r = document.createElement('div');
  r.className = 'verse-ref';
  r.textContent = `— ${book.name} ${chapterIdx + 1}:${verseIdx + 1}`;

  card.append(t, r);
  return card;
}

function appendChapter(bookIdx, chapterIdx) {
  if (!bible || bookIdx < 0 || bookIdx >= bible.length) return false;
  const book = bible[bookIdx];
  if (chapterIdx < 0 || chapterIdx >= book.chapters.length) return false;

  const key = `${bookIdx}-${chapterIdx}`;
  if (loadedChapters.has(key)) return false;
  loadedChapters.add(key);

  const chapter = book.chapters[chapterIdx];
  const fragment = document.createDocumentFragment();
  chapter.forEach((text, vIdx) => {
    fragment.appendChild(createVerseCard(bookIdx, chapterIdx, vIdx, text));
  });
  feed.appendChild(fragment);
  return true;
}

function prependChapter(bookIdx, chapterIdx) {
  if (!bible || bookIdx < 0 || bookIdx >= bible.length) return false;
  const book = bible[bookIdx];
  if (chapterIdx < 0 || chapterIdx >= book.chapters.length) return false;

  const key = `${bookIdx}-${chapterIdx}`;
  if (loadedChapters.has(key)) return false;
  loadedChapters.add(key);

  const chapter = book.chapters[chapterIdx];
  const fragment = document.createDocumentFragment();
  chapter.forEach((text, vIdx) => {
    fragment.appendChild(createVerseCard(bookIdx, chapterIdx, vIdx, text));
  });

  const oldScrollHeight = feed.scrollHeight;
  const oldScrollTop = feed.scrollTop;
  feed.insertBefore(fragment, feed.firstChild);
  // Mantém a posição visual ao adicionar conteúdo acima
  feed.scrollTop = oldScrollTop + (feed.scrollHeight - oldScrollHeight);
  return true;
}

function getNextChapter(bookIdx, chapterIdx) {
  const book = bible[bookIdx];
  if (chapterIdx + 1 < book.chapters.length) {
    return { bookIdx, chapterIdx: chapterIdx + 1 };
  }
  if (bookIdx + 1 < bible.length) {
    return { bookIdx: bookIdx + 1, chapterIdx: 0 };
  }
  return null;
}

function getPrevChapter(bookIdx, chapterIdx) {
  if (chapterIdx > 0) {
    return { bookIdx, chapterIdx: chapterIdx - 1 };
  }
  if (bookIdx > 0) {
    const prevBook = bible[bookIdx - 1];
    return { bookIdx: bookIdx - 1, chapterIdx: prevBook.chapters.length - 1 };
  }
  return null;
}

function preloadNextChapters(fromBook, fromChapter, count = 2) {
  let next = getNextChapter(fromBook, fromChapter);
  for (let i = 0; i < count && next; i++) {
    appendChapter(next.bookIdx, next.chapterIdx);
    next = getNextChapter(next.bookIdx, next.chapterIdx);
  }
}

function preloadPrevChapters(fromBook, fromChapter, count = 2) {
  let prev = getPrevChapter(fromBook, fromChapter);
  for (let i = 0; i < count && prev; i++) {
    prependChapter(prev.bookIdx, prev.chapterIdx);
    prev = getPrevChapter(prev.bookIdx, prev.chapterIdx);
  }
}

let isJumping = false;

function renderChapter(forceJump = false) {
  if (!bible) return;
  const book = getCurrentBook();
  const chapter = getCurrentChapter();
  if (!chapter) return;

  isJumping = true;

  // Limpa e recomeça a partir do capítulo atual
  feed.innerHTML = '';
  loadedChapters.clear();

  // Primeiro adiciona o capítulo alvo
  appendChapter(currentBookIdx, currentChapterIdx);

  // Só pré-carrega anteriores se não for um salto direto
  if (!forceJump) {
    preloadPrevChapters(currentBookIdx, currentChapterIdx, 2);
  }
  preloadNextChapters(currentBookIdx, currentChapterIdx, 2);

  const target = Math.min(currentVerseIdx, chapter.length - 1);
  currentVerseIdx = target;

  requestAnimationFrame(() => {
    const cards = feed.querySelectorAll('.verse-card');
    let targetCard = null;
    for (const card of cards) {
      if (parseInt(card.dataset.book, 10) === currentBookIdx &&
          parseInt(card.dataset.chapter, 10) === currentChapterIdx &&
          parseInt(card.dataset.verse, 10) === target) {
        targetCard = card;
        break;
      }
    }
    if (targetCard) {
      targetCard.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
    // Garante que o cabeçalho reflita a posição atual
    const b = bible[currentBookIdx];
    if (b) bookChapterLabel.textContent = `${b.name} ${currentChapterIdx + 1}`;
    updateLikeButton();
    updateBookmarkButton();

    // Depois do salto, carrega capítulos anteriores (o prepend já preserva a posição)
    if (forceJump) {
      setTimeout(() => {
        preloadPrevChapters(currentBookIdx, currentChapterIdx, 2);
        isJumping = false;
      }, 200);
    } else {
      isJumping = false;
    }
  });
}

function updatePositionFromCard(card) {
  if (!card) return;
  const b = parseInt(card.dataset.book, 10);
  const c = parseInt(card.dataset.chapter, 10);
  const v = parseInt(card.dataset.verse, 10);
  if (isNaN(b) || isNaN(c) || isNaN(v)) return;

  if (b !== currentBookIdx || c !== currentChapterIdx || v !== currentVerseIdx) {
    currentBookIdx = b;
    currentChapterIdx = c;
    currentVerseIdx = v;
    const book = bible[b];
    if (book) {
      bookChapterLabel.textContent = `${book.name} ${c + 1}`;
    }
    // Salva a última posição lida
    lastRead = { version: currentVersion, bookIdx: b, chapterIdx: c, verseIdx: v };
    safeSet('versy_lastRead', lastRead);
  }
}

function onScroll() {
  if (isJumping) return;
  const cards = [...feed.querySelectorAll('.verse-card')];
  if (!cards.length) return;

  const feedRect = feed.getBoundingClientRect();
  const center = feedRect.top + feedRect.height / 2;
  let closest = null, minDist = Infinity;

  cards.forEach(card => {
    const rect = card.getBoundingClientRect();
    const dist = Math.abs(rect.top + rect.height / 2 - center);
    if (dist < minDist) {
      minDist = dist;
      closest = card;
    }
  });

  if (closest) updatePositionFromCard(closest);

  // Se o último card está próximo do fundo, carrega o próximo capítulo
  const lastCard = cards[cards.length - 1];
  if (lastCard) {
    const lastRect = lastCard.getBoundingClientRect();
    if (lastRect.bottom < feedRect.bottom + feedRect.height) {
      const lastBook = parseInt(lastCard.dataset.book, 10);
      const lastChapter = parseInt(lastCard.dataset.chapter, 10);
      const next = getNextChapter(lastBook, lastChapter);
      if (next) {
        appendChapter(next.bookIdx, next.chapterIdx);
        const after = getNextChapter(next.bookIdx, next.chapterIdx);
        if (after) appendChapter(after.bookIdx, after.chapterIdx);
      }
    }
  }

  // Se o primeiro card está próximo do topo, carrega o capítulo anterior
  const firstCard = cards[0];
  if (firstCard) {
    const firstRect = firstCard.getBoundingClientRect();
    if (firstRect.top > feedRect.top - feedRect.height) {
      const firstBook = parseInt(firstCard.dataset.book, 10);
      const firstChapter = parseInt(firstCard.dataset.chapter, 10);
      const prev = getPrevChapter(firstBook, firstChapter);
      if (prev) {
        prependChapter(prev.bookIdx, prev.chapterIdx);
        const before = getPrevChapter(prev.bookIdx, prev.chapterIdx);
        if (before) prependChapter(before.bookIdx, before.chapterIdx);
      }
    }
  }

  updateLikeButton();
  updateBookmarkButton();
}
feed.addEventListener('scroll', onScroll);

function isCurrentBookmark() {
  return bookmarks.some(b =>
    b.version === currentVersion &&
    b.bookIdx === currentBookIdx &&
    b.chapterIdx === currentChapterIdx &&
    b.verseIdx === currentVerseIdx
  );
}

function updateBookmarkButton() {
  bookmarkBtn.classList.toggle('bookmarked', isCurrentBookmark());
}

function updateLikeButton() {
  if (!bible) { likeBtn.classList.remove('liked'); return; }
  likeBtn.classList.toggle('liked', liked.has(getVerseKey(currentBookIdx, currentChapterIdx, currentVerseIdx)));
}

/* ============ Ações ============ */
likeBtn.addEventListener('click', () => {
  if (!bible) return;
  const key = getVerseKey(currentBookIdx, currentChapterIdx, currentVerseIdx);
  if (liked.has(key)) {
    liked.delete(key);
  } else {
    liked.add(key);
  }
  safeSet('versy_liked', [...liked]);
  updateLikeButton();
});

bookmarkBtn.addEventListener('click', () => {
  if (!bible) return;
  const keyMatch = (b) => b.version === currentVersion && b.bookIdx === currentBookIdx && b.chapterIdx === currentChapterIdx && b.verseIdx === currentVerseIdx;
  const idx = bookmarks.findIndex(keyMatch);
  if (idx >= 0) {
    bookmarks.splice(idx, 1);
  } else {
    bookmarks.push({
      version: currentVersion,
      bookIdx: currentBookIdx,
      chapterIdx: currentChapterIdx,
      verseIdx: currentVerseIdx,
      key: getVerseKey(currentBookIdx, currentChapterIdx, currentVerseIdx),
      text: getCurrentChapter()[currentVerseIdx],
      ref: `${getCurrentBook().name} ${currentChapterIdx + 1}:${currentVerseIdx + 1}`
    });
  }
  safeSet('versy_bookmarks', bookmarks);
  updateBookmarkButton();
});

/* ============ Lista de marcadores ============ */
const bookmarksModal = $('bookmarksModal');
const closeBookmarks = $('closeBookmarks');
const bookmarksList = $('bookmarksList');

function renderBookmarksList() {
  bookmarksList.innerHTML = '';
  if (!bible) {
    bookmarksList.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:20px;">Aguarde a Bíblia carregar.</p>';
    return;
  }

  const list = bookmarks.filter(b => b.version === currentVersion);
  if (!list.length) {
    bookmarksList.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:20px;">Nenhum versículo marcado ainda.</p>';
    return;
  }

  // Resolve posições atuais e mostra do mais recente para o mais antigo
  const resolved = [];
  [...list].reverse().forEach(bm => {
    let bookIdx = bm.bookIdx;
    let chapterIdx = bm.chapterIdx;
    let verseIdx = bm.verseIdx;
    let text = bm.text || '';
    let ref = bm.ref || '';

    // Tenta resolver pela chave se existir, ou valida os índices
    if (bm.key) {
      const parts = bm.key.split('-');
      if (parts.length >= 3) {
        const vNum = parseInt(parts.pop(), 10);
        const cNum = parseInt(parts.pop(), 10);
        const abbrev = parts.join('-');
        for (let i = 0; i < bible.length; i++) {
          if (bible[i].abbrev === abbrev) {
            bookIdx = i;
            chapterIdx = cNum - 1;
            verseIdx = vNum - 1;
            break;
          }
        }
      }
    }

    if (bible[bookIdx] && bible[bookIdx].chapters[chapterIdx] && bible[bookIdx].chapters[chapterIdx][verseIdx]) {
      text = bible[bookIdx].chapters[chapterIdx][verseIdx];
      ref = `${bible[bookIdx].name} ${chapterIdx + 1}:${verseIdx + 1}`;
    }

    resolved.push({ bookIdx, chapterIdx, verseIdx, text, ref, original: bm });
  });

  if (!resolved.length) {
    bookmarksList.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:20px;">Nenhum versículo marcado válido encontrado.</p>';
    return;
  }

  resolved.forEach(r => {
    const item = document.createElement('div');
    item.className = 'filter-result-item';
    item.innerHTML = `
      <div class="filter-result-ref">${r.ref}</div>
      <div class="filter-result-text">${r.text}</div>
    `;
    item.addEventListener('click', () => {
      currentBookIdx = r.bookIdx;
      currentChapterIdx = r.chapterIdx;
      currentVerseIdx = r.verseIdx;
      bookmarksModal.classList.add('hidden');
      const book = bible[r.bookIdx];
      if (book) bookChapterLabel.textContent = `${book.name} ${r.chapterIdx + 1}`;
      renderChapter(true);
    });
    bookmarksList.appendChild(item);
  });
}

bookmarkJumpBtn.addEventListener('click', () => {
  if (!bible) {
    alert('Aguarde a Bíblia carregar.');
    return;
  }
  renderBookmarksList();
  bookmarksModal.classList.remove('hidden');
});

closeBookmarks.addEventListener('click', () => bookmarksModal.classList.add('hidden'));

/* ============ Lista de curtidas ============ */
const likesModal = $('likesModal');
const closeLikes = $('closeLikes');
const likesList = $('likesList');
const likesBtn = $('likesBtn');

function renderLikesList() {
  likesList.innerHTML = '';
  if (!bible) {
    likesList.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:20px;">Aguarde a Bíblia carregar.</p>';
    return;
  }
  if (!liked.size) {
    likesList.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:20px;">Nenhum versículo curtido ainda.</p>';
    return;
  }

  const results = [];
  liked.forEach(key => {
    // key format: abbrev-chapter-verse
    const parts = key.split('-');
    if (parts.length < 3) return;
    const verseNum = parseInt(parts.pop(), 10);
    const chapterNum = parseInt(parts.pop(), 10);
    const abbrev = parts.join('-');

    let bookIdx = -1;
    const abbrevLower = abbrev.toLowerCase();
    for (let i = 0; i < bible.length; i++) {
      if ((bible[i].abbrev || '').toLowerCase() === abbrevLower) { bookIdx = i; break; }
    }
    if (bookIdx === -1) {
      // Fallback: tenta pelo nome se o abbrev falhar
      for (let i = 0; i < bible.length; i++) {
        if ((bible[i].name || '').toLowerCase().replace(/\s+/g, '') === abbrevLower.replace(/\s+/g, '')) {
          bookIdx = i;
          break;
        }
      }
    }
    if (bookIdx === -1) return;

    const chapter = bible[bookIdx].chapters[chapterNum - 1];
    if (!chapter || verseNum < 1 || verseNum > chapter.length) return;

    results.push({
      bookIdx,
      chapterIdx: chapterNum - 1,
      verseIdx: verseNum - 1,
      text: chapter[verseNum - 1],
      ref: `${bible[bookIdx].name} ${chapterNum}:${verseNum}`,
      key
    });
  });

  if (!results.length) {
    likesList.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:20px;">Nenhum versículo curtido encontrado nesta versão.</p>';
    return;
  }

  results.reverse().forEach(r => {
    const item = document.createElement('div');
    item.className = 'filter-result-item';
    item.innerHTML = `
      <div class="filter-result-ref">${r.ref}</div>
      <div class="filter-result-text">${r.text}</div>
    `;
    item.addEventListener('click', () => {
      currentBookIdx = r.bookIdx;
      currentChapterIdx = r.chapterIdx;
      currentVerseIdx = r.verseIdx;
      likesModal.classList.add('hidden');
      const book = bible[r.bookIdx];
      if (book) bookChapterLabel.textContent = `${book.name} ${r.chapterIdx + 1}`;
      renderChapter(true);
    });
    likesList.appendChild(item);
  });
}

likesBtn.addEventListener('click', () => {
  if (!bible) {
    alert('Aguarde a Bíblia carregar.');
    return;
  }
  renderLikesList();
  likesModal.classList.remove('hidden');
});

closeLikes.addEventListener('click', () => likesModal.classList.add('hidden'));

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
      renderChapter(true);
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

/* ============ Categorias (#) ============ */
const tagsModal = $('tagsModal');
const closeTags = $('closeTags');
const currentTagsEl = $('currentTags');
const tagInput = $('tagInput');
const addTagsBtn = $('addTagsBtn');

function normalizeTag(tag) {
  return tag.replace(/^#+/, '').trim().toLowerCase();
}

function getCurrentTags() {
  if (!bible) return [];
  const key = getVerseKey(currentBookIdx, currentChapterIdx, currentVerseIdx);
  return categories[key] || [];
}

function renderCurrentTags() {
  const tags = getCurrentTags();
  currentTagsEl.innerHTML = '';
  if (!tags.length) {
    currentTagsEl.innerHTML = '<span style="color:var(--text-muted);font-size:14px;">Nenhuma categoria ainda</span>';
    return;
  }
  tags.forEach(tag => {
    const pill = document.createElement('span');
    pill.className = 'tag-pill';
    pill.innerHTML = `#${tag} <button class="remove-tag" data-tag="${tag}">×</button>`;
    currentTagsEl.appendChild(pill);
  });
  currentTagsEl.querySelectorAll('.remove-tag').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = getVerseKey(currentBookIdx, currentChapterIdx, currentVerseIdx);
      const tag = btn.dataset.tag;
      categories[key] = (categories[key] || []).filter(t => t !== tag);
      if (!categories[key].length) delete categories[key];
      safeSet('versy_categories', categories);
      renderCurrentTags();
    });
  });
}

tagBtn.addEventListener('click', () => {
  if (!bible) return;
  renderCurrentTags();
  tagInput.value = '';
  tagsModal.classList.remove('hidden');
  tagInput.focus();
});

closeTags.addEventListener('click', () => tagsModal.classList.add('hidden'));

addTagsBtn.addEventListener('click', () => {
  if (!bible) return;
  const raw = tagInput.value.trim();
  if (!raw) return;
  const newTags = raw.split(/[\s,]+/).map(normalizeTag).filter(Boolean);
  if (!newTags.length) return;

  const key = getVerseKey(currentBookIdx, currentChapterIdx, currentVerseIdx);
  const existing = new Set(categories[key] || []);
  newTags.forEach(t => existing.add(t));
  categories[key] = [...existing];
  safeSet('versy_categories', categories);
  tagInput.value = '';
  renderCurrentTags();
});

/* ============ Filtro por categoria ============ */
const filterModal = $('filterModal');
const closeFilter = $('closeFilter');
const filterBookSelect = $('filterBookSelect');
const filterCategory = $('filterCategory');
const searchFilterBtn = $('searchFilterBtn');
const filterResults = $('filterResults');

function populateFilterBooks() {
  filterBookSelect.innerHTML = '<option value="">Todos os livros</option>';
  if (!bible) return;
  bible.forEach((book, idx) => {
    const opt = document.createElement('option');
    opt.value = idx;
    opt.textContent = book.name;
    filterBookSelect.appendChild(opt);
  });
}

filterBtn.addEventListener('click', () => {
  if (!bible) {
    alert('Aguarde a Bíblia carregar.');
    return;
  }
  populateFilterBooks();
  filterResults.innerHTML = '';
  filterCategory.value = '';
  filterModal.classList.remove('hidden');
});

closeFilter.addEventListener('click', () => filterModal.classList.add('hidden'));

searchFilterBtn.addEventListener('click', () => {
  if (!bible) return;
  const bookFilter = filterBookSelect.value; // "" or index as string
  const catRaw = filterCategory.value.trim();
  if (!catRaw) {
    filterResults.innerHTML = '<p style="text-align:center;color:var(--text-muted);">Digite uma categoria (ex: #familia)</p>';
    return;
  }
  const searchTag = normalizeTag(catRaw);
  if (!searchTag) return;

  const results = [];
  for (const [key, tags] of Object.entries(categories)) {
    if (!tags.includes(searchTag)) continue;
    // key format: abbrev-chapter-verse
    const parts = key.split('-');
    if (parts.length < 3) continue;
    const verseNum = parseInt(parts.pop(), 10);
    const chapterNum = parseInt(parts.pop(), 10);
    const abbrev = parts.join('-');

    // Find book
    let bookIdx = -1;
    for (let i = 0; i < bible.length; i++) {
      if (bible[i].abbrev === abbrev) { bookIdx = i; break; }
    }
    if (bookIdx === -1) continue;

    if (bookFilter !== '' && parseInt(bookFilter, 10) !== bookIdx) continue;

    const chapter = bible[bookIdx].chapters[chapterNum - 1];
    if (!chapter || !chapter[verseNum - 1]) continue;

    results.push({
      bookIdx,
      chapterIdx: chapterNum - 1,
      verseIdx: verseNum - 1,
      text: chapter[verseNum - 1],
      ref: `${bible[bookIdx].name} ${chapterNum}:${verseNum}`,
      tags: tags
    });
  }

  filterResults.innerHTML = '';
  if (!results.length) {
    filterResults.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:20px;">Nenhum versículo encontrado com essa categoria.</p>';
    return;
  }

  results.forEach(r => {
    const item = document.createElement('div');
    item.className = 'filter-result-item';
    item.innerHTML = `
      <div class="filter-result-ref">${r.ref}</div>
      <div class="filter-result-text">${r.text}</div>
      <div class="filter-result-tags">${r.tags.map(t => '#' + t).join(' ')}</div>
    `;
    item.addEventListener('click', () => {
      currentBookIdx = r.bookIdx;
      currentChapterIdx = r.chapterIdx;
      currentVerseIdx = r.verseIdx;
      filterModal.classList.add('hidden');
      renderChapter(true);
    });
    filterResults.appendChild(item);
  });
});

/* ============ Pesquisa de versículos ============ */
const searchModal = $('searchModal');
const closeSearch = $('closeSearch');
const searchBtn = $('searchBtn');
const searchBookSelect = $('searchBookSelect');
const searchQuery = $('searchQuery');
const doSearchBtn = $('doSearchBtn');
const searchResults = $('searchResults');

function populateSearchBooks() {
  searchBookSelect.innerHTML = '<option value="">Todos os livros</option>';
  if (!bible) return;
  bible.forEach((book, idx) => {
    const opt = document.createElement('option');
    opt.value = idx;
    opt.textContent = book.name;
    searchBookSelect.appendChild(opt);
  });
}

searchBtn.addEventListener('click', () => {
  if (!bible) {
    alert('Aguarde a Bíblia carregar.');
    return;
  }
  populateSearchBooks();
  searchResults.innerHTML = '';
  searchQuery.value = '';
  searchModal.classList.remove('hidden');
  searchQuery.focus();
});

closeSearch.addEventListener('click', () => searchModal.classList.add('hidden'));

doSearchBtn.addEventListener('click', () => {
  if (!bible) return;
  const query = searchQuery.value.trim().toLowerCase();
  if (!query || query.length < 2) {
    searchResults.innerHTML = '<p style="text-align:center;color:var(--text-muted);">Digite pelo menos 2 letras para pesquisar.</p>';
    return;
  }

  const bookFilter = searchBookSelect.value;
  const results = [];
  const maxResults = 50;

  for (let bIdx = 0; bIdx < bible.length && results.length < maxResults; bIdx++) {
    if (bookFilter !== '' && parseInt(bookFilter, 10) !== bIdx) continue;
    const book = bible[bIdx];
    book.chapters.forEach((chapter, cIdx) => {
      if (results.length >= maxResults) return;
      chapter.forEach((text, vIdx) => {
        if (results.length >= maxResults) return;
        if (text.toLowerCase().includes(query)) {
          results.push({
            bookIdx: bIdx,
            chapterIdx: cIdx,
            verseIdx: vIdx,
            text: text,
            ref: `${book.name} ${cIdx + 1}:${vIdx + 1}`
          });
        }
      });
    });
  }

  searchResults.innerHTML = '';
  if (!results.length) {
    searchResults.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:20px;">Nenhum versículo encontrado.</p>';
    return;
  }

  results.forEach(r => {
    const item = document.createElement('div');
    item.className = 'filter-result-item';
    // Destaca o termo buscado
    const highlighted = r.text.replace(
      new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'),
      '<mark style="background:#e8d5b7;color:#111;padding:0 2px;border-radius:3px;">$1</mark>'
    );
    item.innerHTML = `
      <div class="filter-result-ref">${r.ref}</div>
      <div class="filter-result-text">${highlighted}</div>
    `;
    item.addEventListener('click', () => {
      currentBookIdx = r.bookIdx;
      currentChapterIdx = r.chapterIdx;
      currentVerseIdx = r.verseIdx;
      searchModal.classList.add('hidden');
      renderChapter(true);
    });
    searchResults.appendChild(item);
  });

  if (results.length >= maxResults) {
    const note = document.createElement('p');
    note.style.cssText = 'text-align:center;color:var(--text-muted);font-size:13px;padding:12px;';
    note.textContent = 'Mostrando os primeiros 50 resultados. Refine a busca para ver mais.';
    searchResults.appendChild(note);
  }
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
  const cards = [...feed.querySelectorAll('.verse-card')];
  if (!cards.length) return;

  let currentIndex = cards.findIndex(card =>
    parseInt(card.dataset.book, 10) === currentBookIdx &&
    parseInt(card.dataset.chapter, 10) === currentChapterIdx &&
    parseInt(card.dataset.verse, 10) === currentVerseIdx
  );
  if (currentIndex === -1) currentIndex = 0;

  if (e.key === 'ArrowDown' && currentIndex < cards.length - 1) {
    e.preventDefault();
    cards[currentIndex + 1].scrollIntoView({ behavior: 'smooth' });
  } else if (e.key === 'ArrowUp' && currentIndex > 0) {
    e.preventDefault();
    cards[currentIndex - 1].scrollIntoView({ behavior: 'smooth' });
  }
});

/* ============ Início ============ */
updateVersionUI();
checkSession(); // verifica login antes de carregar a Bíblia

