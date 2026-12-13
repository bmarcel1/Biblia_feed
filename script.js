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
  },
  // NTLH e ARA: os 1ºs endereços são cópias hospedadas junto com o app (raiz ou pasta bibles/),
  // que é a forma mais confiável (mesmo domínio, sem bloqueio de CORS). Veja o README.
  ntlh: {
    name: 'NTLH',
    urls: [
      'NTLH.json',
      'bibles/NTLH.json',
      'https://github.com/damarals/biblias/releases/latest/download/NTLH.json'
    ]
  },
  arev: {
    name: 'ARA',
    urls: [
      'ARA.json',
      'bibles/ARA.json',
      'https://github.com/damarals/biblias/releases/latest/download/ARA.json'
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

function setAuthMode(register) {
  isRegisterMode = register;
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
}
toggleAuthMode.addEventListener('click', () => setAuthMode(!isRegisterMode));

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
      setAuthMode(false); // volta para modo login
      showAuthMessage('Conta criada! Verifique seu e-mail para confirmar a conta antes de entrar.', 'success');
    } else {
      const { data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
      });
      if (error) throw error;
      if (!currentUser || currentUser.id !== data.user.id) {
        currentUser = data.user;
        showApp();
      }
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
  userDataReady = false;
  showAuth();
  settingsModal.classList.add('hidden');
});

// Escuta mudanças de auth (ex: confirmação de email)
if (supabaseClient) {
  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_IN' && session) {
      // SIGNED_IN também dispara ao voltar para a aba; evita recarregar tudo
      if (currentUser && currentUser.id === session.user.id) return;
      currentUser = session.user;
      showApp();
    } else if (event === 'SIGNED_OUT') {
      currentUser = null;
      showAuth();
    }
  });
}

/* ============ Sincronização com perfil do usuário (Supabase) ============ */
let userDataReady = false;   // só sincroniza para a nuvem depois de ler a nuvem com sucesso

// Guarda uma cópia local de segurança antes de qualquer fusão/migração
function backupLocal(reason) {
  try {
    const snap = { at: new Date().toISOString(), reason, liked: [...liked], notes, categories, bookmarks };
    if (!snap.liked.length && !Object.keys(notes).length && !Object.keys(categories).length && !bookmarks.length) return;
    localStorage.setItem('versy_backup_last', JSON.stringify(snap));
  } catch (e) { /* sem espaço: ignora */ }
}

function showSyncWarning(show, detail) {
  let bar = document.getElementById('syncWarning');
  if (!show) { if (bar) bar.remove(); return; }
  if (bar) bar.remove();
  bar = document.createElement('div');
  bar.id = 'syncWarning';
  bar.style.cssText = 'position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 8px);z-index:9999;background:#b3261e;color:#fff;padding:10px 12px;border-radius:10px;font-size:14px;display:flex;gap:10px;align-items:center;';
  const t = document.createElement('span');
  t.style.flex = '1';
  t.textContent = 'Não consegui carregar seus dados da nuvem. Nada será sobrescrito até conseguir.' + (detail ? ` (${detail})` : '');
  const b = document.createElement('button');
  b.textContent = 'Tentar de novo';
  b.style.cssText = 'background:#fff;color:#b3261e;border:none;border-radius:8px;padding:6px 10px;font-weight:600;';
  b.addEventListener('click', () => loadUserData());
  bar.append(t, b);
  document.body.appendChild(bar);
}

async function loadUserData() {
  if (!supabaseClient || !currentUser) return;
  try {
    const { data, error } = await supabaseClient
      .from('user_data')
      .select('*')
      .eq('user_id', currentUser.id)
      .maybeSingle();
    if (error) throw error;
    backupLocal('antes de carregar da nuvem');

    if (data) {
      // FUSÃO: nada se perde nem do aparelho nem da nuvem
      if (Array.isArray(data.likes)) data.likes.forEach(k => liked.add(k));
      if (data.notes && typeof data.notes === 'object') {
        Object.keys(data.notes).forEach(k => { if (!notes[k]) notes[k] = data.notes[k]; });
      }
      if (data.categories && typeof data.categories === 'object') {
        Object.keys(data.categories).forEach(k => {
          categories[k] = [...new Set([...(categories[k] || []), ...(data.categories[k] || [])])];
        });
      }
      if (Array.isArray(data.bookmarks)) {
        const id = b => `${b.bookIdx}:${b.chapterIdx}:${b.verseIdx}`;
        const seen = new Set(bookmarks.map(id));
        data.bookmarks.forEach(b => { if (b && !seen.has(id(b))) { bookmarks.push(b); seen.add(id(b)); } });
      }
    }
    userDataReady = true;
    showSyncWarning(false);
    if (bible) migrateKeys();
    syncPaused = true;
    safeSet('versy_liked', [...liked]);
    safeSet('versy_notes', notes);
    safeSet('versy_categories', categories);
    safeSet('versy_bookmarks', bookmarks);
    syncPaused = false;
    saveUserData();   // envia o resultado da fusão (cobre dados só locais e nuvem vazia)
  } catch (e) {
    userDataReady = false;
    console.warn('Falha ao carregar dados do usuário:', e);
    showSyncWarning(true, [e && e.code, e && e.message].filter(Boolean).join(' · ').slice(0, 140));
  }
}

async function saveUserData() {
  if (!supabaseClient || !currentUser || !userDataReady) return;   // nunca grava por cima sem ter lido antes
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

// Envolve as funções de salvamento local para também sincronizar (com debounce)
let syncTimer = null;
let syncPaused = false;
function scheduleSync() {
  if (syncPaused) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(saveUserData, 800);
}
const originalSafeSet = safeSet;
safeSet = function(key, value) {
  originalSafeSet(key, value);
  if (['versy_liked', 'versy_notes', 'versy_categories', 'versy_bookmarks'].includes(key)) {
    scheduleSync();
  }
};
// Aceita vários formatos de JSON:
//  [{abbrev, chapters:[[versos]]}]                      (thiagobodruk)
//  [{name|book, chapters:[{chapter, verses:[{verse,text}]}]}]
//  {books:[...]}  ou  {"Gênesis": {"1": {"1": "texto"}}}
const numericSort = (a, b) => parseInt(a, 10) - parseInt(b, 10);
const GAP_TEXT = '(incluído no versículo anterior)';

function verseText(v) {
  if (typeof v === 'string') return v;
  if (v && typeof v === 'object') return String(v.text ?? v.texto ?? v.verse_text ?? v.t ?? '');
  return String(v ?? '');
}
function verseNumber(v) {
  if (v && typeof v === 'object') {
    const n = parseInt(v.verse ?? v.number ?? v.versiculo ?? v.n, 10);
    return isNaN(n) ? null : n;
  }
  return null;
}
// Lista de versículos → array de textos. Preenche "buracos" (versículos agrupados, ex.: NTLH 1-2)
function normalizeVerses(list) {
  let items;
  if (Array.isArray(list)) {
    items = list.map((v, i) => ({ n: verseNumber(v) ?? i + 1, t: verseText(v) }));
  } else if (list && typeof list === 'object') {
    items = Object.keys(list).sort(numericSort).map(k => ({ n: parseInt(k, 10), t: verseText(list[k]) }));
  } else {
    return [];
  }
  const out = [];
  items.forEach(({ n, t }) => {
    while (out.length < n - 1) out.push(GAP_TEXT);
    out[n - 1] = t;
  });
  return out.map(t => t === undefined ? GAP_TEXT : t);
}
function normalizeChapters(chs) {
  if (Array.isArray(chs)) {
    return chs.map(ch => normalizeVerses(Array.isArray(ch) ? ch : (ch && (ch.verses || ch.versiculos)) || ch));
  }
  if (chs && typeof chs === 'object') {
    return Object.keys(chs).sort(numericSort).map(k => normalizeVerses(chs[k] && chs[k].verses ? chs[k].verses : chs[k]));
  }
  return [];
}

function normalizeBible(data) {
  let books = data;
  if (!Array.isArray(books) && books && typeof books === 'object') {
    books = books.books || books.livros || books.data || Object.entries(books).map(([name, chapters]) => ({ name, chapters }));
  }
  if (!Array.isArray(books) || books.length < 60) throw new Error('Formato inesperado');
  return books.map((b, i) => {
    const chapters = normalizeChapters(Array.isArray(b) ? b : b && b.chapters);
    if (!b || !chapters.length) throw new Error('Formato inesperado');
    return {
      abbrev: b.abbrev || String(i),
      name: (books.length === 66 ? BOOK_NAMES[i] : (b.name || b.book || b.abbrev)) || `Livro ${i + 1}`,
      chapters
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
    migrateKeys();

    // Restaura a última posição lida, se existir e for válida
    if (lastRead &&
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
    box.innerHTML = 'Erro ao carregar a Bíblia.<br>Verifique a conexão' + (currentVersion === 'ntlh' || currentVersion === 'arev' ? ' ou se a pasta <b>bibles/</b> contém o arquivo desta versão (veja o README).' : '.');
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

// Remove acentos e põe em minúsculas (busca tolerante: "oracao" acha "oração")
function fold(str) {
  return String(str).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

/* Chave de versículo baseada no ÍNDICE do livro (b0:1:1 = Gênesis 1:1).
   Antes usava a abreviação do JSON, que podia colidir/variar entre versões e
   levava ao livro errado (ex.: João abrindo Hebreus). O índice é único e igual
   em NVI e AA. */
function getVerseKey(b, c, v) { return `b${b}:${c + 1}:${v + 1}`; }

function parseVerseKey(key) {
  const m = /^b(\d+):(\d+):(\d+)$/.exec(key);
  if (!m) return null;
  return { bookIdx: +m[1], chapterIdx: +m[2] - 1, verseIdx: +m[3] - 1 };
}

// Converte chaves antigas (abrev-cap-vers) para o formato novo
function legacyKeyToNew(key) {
  if (parseVerseKey(key)) return key;
  const parts = String(key).split('-');
  if (parts.length < 3) return null;
  const v = parseInt(parts.pop(), 10);
  const c = parseInt(parts.pop(), 10);
  const abbrev = parts.join('-');
  if (isNaN(v) || isNaN(c)) return null;
  let idx = bible.findIndex(b => b.abbrev === abbrev);
  if (idx < 0) idx = bible.findIndex(b => (b.abbrev || '').toLowerCase() === abbrev.toLowerCase());   // Jo ≠ Jó
  if (idx < 0) idx = bible.findIndex(b => fold(b.abbrev || '') === fold(abbrev));
  if (idx < 0) idx = bible.findIndex(b => fold(b.name || '').replace(/\s+/g, '') === fold(abbrev).replace(/\s+/g, ''));
  if (idx < 0) return null;
  return getVerseKey(idx, c - 1, v - 1);
}

function migrateKeys() {
  let changed = false;
  const newLiked = new Set();
  liked.forEach(k => {
    const nk = legacyKeyToNew(k);
    if (nk) { newLiked.add(nk); if (nk !== k) changed = true; }
    else newLiked.add(k);   // não conseguiu converter: mantém a chave original (nunca apaga)
  });
  const convertMap = (obj, merge) => {
    const out = {};
    Object.keys(obj).forEach(k => {
      const nk = legacyKeyToNew(k);
      if (!nk) { out[k] = obj[k]; return; }   // mantém o que não deu para converter
      if (nk !== k) changed = true;
      out[nk] = merge && out[nk] ? [...new Set([...out[nk], ...obj[k]])] : obj[k];
    });
    return out;
  };
  const newNotes = convertMap(notes, false);
  const newCats = convertMap(categories, true);
  if (changed) {
    backupLocal('antes de converter chaves');
    liked = newLiked; notes = newNotes; categories = newCats;
    safeSet('versy_liked', [...liked]);
    safeSet('versy_notes', notes);
    safeSet('versy_categories', categories);
  }
}

// Resolve um marcador salvo para posição válida (usa os índices; chave só como reserva)
function resolveBookmark(bm) {
  const valid = (b, c, v) => bible[b] && bible[b].chapters[c] && bible[b].chapters[c][v] !== undefined;
  if (valid(bm.bookIdx, bm.chapterIdx, bm.verseIdx)) return { bookIdx: bm.bookIdx, chapterIdx: bm.chapterIdx, verseIdx: bm.verseIdx };
  const nk = bm.key && legacyKeyToNew(bm.key);
  const p = nk && parseVerseKey(nk);
  return p && valid(p.bookIdx, p.chapterIdx, p.verseIdx) ? p : null;
}

// Item clicável de lista (curtidas, marcadores, busca, tags) — sem innerHTML com dados externos
function makeResultItem(r, onClick, opts = {}) {
  const item = document.createElement('div');
  item.className = 'filter-result-item';
  const ref = document.createElement('div');
  ref.className = 'filter-result-ref';
  ref.textContent = r.ref;
  const txt = document.createElement('div');
  txt.className = 'filter-result-text';
  if (opts.highlight) txt.innerHTML = opts.highlight; else txt.textContent = r.text;
  item.append(ref, txt);
  if (opts.note) {
    const n = document.createElement('div');
    n.className = 'filter-result-note';
    n.textContent = opts.note;
    item.appendChild(n);
  }
  if (r.tags && r.tags.length) {
    const t = document.createElement('div');
    t.className = 'filter-result-tags';
    t.textContent = r.tags.map(x => '#' + x).join(' ');
    item.appendChild(t);
  }
  item.addEventListener('click', onClick);
  return item;
}

// Salta para um versículo (fecha o modal e rola até ele)
function goToVerse(r, modalEl) {
  currentBookIdx = r.bookIdx;
  currentChapterIdx = r.chapterIdx;
  currentVerseIdx = r.verseIdx;
  if (modalEl) modalEl.classList.add('hidden');
  renderChapter(true);
}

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
  if (text === GAP_TEXT) t.classList.add('verse-gap');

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
  // Mantém a posição visual ao adicionar conteúdo acima (sem animação e sem "snap")
  withInstantScroll(() => { feed.scrollTop = oldScrollTop + (feed.scrollHeight - oldScrollHeight); });
  return true;
}

// Executa uma mudança de rolagem sem animação e sem scroll-snap interferindo
function withInstantScroll(fn) {
  const prevSnap = feed.style.scrollSnapType;
  const prevBehavior = feed.style.scrollBehavior;
  feed.style.scrollSnapType = 'none';
  feed.style.scrollBehavior = 'auto';
  fn();
  // força o layout antes de restaurar o snap
  void feed.offsetHeight;
  feed.style.scrollSnapType = prevSnap;
  feed.style.scrollBehavior = prevBehavior;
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

function findCard(b, c, v) {
  return feed.querySelector(`.verse-card[data-book="${b}"][data-chapter="${c}"][data-verse="${v}"]`);
}

function renderChapter(forceJump = false) {
  if (!bible) return;
  const chapter = getCurrentChapter();
  if (!chapter) return;

  isJumping = true;
  const target = Math.min(currentVerseIdx, chapter.length - 1);
  currentVerseIdx = target;
  const tb = currentBookIdx, tc = currentChapterIdx;

  // Limpa e recomeça a partir do capítulo atual
  feed.innerHTML = '';
  loadedChapters.clear();
  appendChapter(tb, tc);
  if (!forceJump) preloadPrevChapters(tb, tc, 2);
  preloadNextChapters(tb, tc, 2);

  const goToTarget = () => {
    const targetCard = findCard(tb, tc, target);
    if (targetCard) {
      withInstantScroll(() => {
        feed.scrollTop += targetCard.getBoundingClientRect().top - feed.getBoundingClientRect().top;
      });
    }
  };

  requestAnimationFrame(() => {
    goToTarget();
    const b = bible[tb];
    if (b) bookChapterLabel.textContent = `${b.name} ${tc + 1}`;
    lastRead = { version: currentVersion, bookIdx: tb, chapterIdx: tc, verseIdx: target };
    safeSet('versy_lastRead', lastRead);
    updateLikeButton();
    updateBookmarkButton();

    // Depois do salto, carrega capítulos anteriores (o prepend preserva a posição)
    setTimeout(() => {
      if (forceJump) {
        preloadPrevChapters(tb, tc, 2);
        goToTarget();            // garante que continua no versículo pedido
      }
      isJumping = false;
    }, forceJump ? 200 : 0);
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

let scrollTick = false;
function onScroll() {
  if (isJumping || scrollTick) return;
  scrollTick = true;
  requestAnimationFrame(() => { scrollTick = false; handleScroll(); });
}

function handleScroll() {
  if (isJumping || !bible) return;
  const firstCard = feed.firstElementChild;
  const lastCard = feed.lastElementChild;
  if (!firstCard || !lastCard || !firstCard.classList.contains('verse-card')) return;

  const feedRect = feed.getBoundingClientRect();
  // Card no centro da tela
  let closest = null;
  const el = document.elementFromPoint(feedRect.left + feedRect.width / 2, feedRect.top + feedRect.height / 2);
  if (el) closest = el.closest('.verse-card');
  if (closest) updatePositionFromCard(closest);

  // Perto do fim: carrega o próximo capítulo
  if (lastCard.getBoundingClientRect().bottom < feedRect.bottom + feedRect.height) {
    const next = getNextChapter(parseInt(lastCard.dataset.book, 10), parseInt(lastCard.dataset.chapter, 10));
    if (next) {
      appendChapter(next.bookIdx, next.chapterIdx);
      const after = getNextChapter(next.bookIdx, next.chapterIdx);
      if (after) appendChapter(after.bookIdx, after.chapterIdx);
    }
  }

  // Perto do início: carrega o capítulo anterior
  if (firstCard.getBoundingClientRect().top > feedRect.top - feedRect.height) {
    const prev = getPrevChapter(parseInt(firstCard.dataset.book, 10), parseInt(firstCard.dataset.chapter, 10));
    if (prev) {
      prependChapter(prev.bookIdx, prev.chapterIdx);
      const before = getPrevChapter(prev.bookIdx, prev.chapterIdx);
      if (before) prependChapter(before.bookIdx, before.chapterIdx);
    }
  }

  updateLikeButton();
  updateBookmarkButton();
}
feed.addEventListener('scroll', onScroll);

function isCurrentBookmark() {
  return bookmarks.some(b =>
    b.bookIdx === currentBookIdx &&
    b.chapterIdx === currentChapterIdx &&
    b.verseIdx === currentVerseIdx
  );
}

function updateBookmarkButton() {
  bookmarkBtn.classList.toggle('bookmarked', isCurrentBookmark());
}

function updateNoteButton() {
  const noteBtn = $('noteBtn');
  if (!noteBtn) return;
  const has = !!bible && !!notes[getVerseKey(currentBookIdx, currentChapterIdx, currentVerseIdx)];
  noteBtn.classList.toggle('has-note', has);
}

function updateLikeButton() {
  updateNoteButton();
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
  const keyMatch = (b) => b.bookIdx === currentBookIdx && b.chapterIdx === currentChapterIdx && b.verseIdx === currentVerseIdx;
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

  const list = bookmarks;
  const resolved = [];
  [...list].reverse().forEach(bm => {
    const pos = resolveBookmark(bm);
    if (!pos) return;
    resolved.push({
      ...pos,
      text: bible[pos.bookIdx].chapters[pos.chapterIdx][pos.verseIdx],
      ref: `${bible[pos.bookIdx].name} ${pos.chapterIdx + 1}:${pos.verseIdx + 1}`
    });
  });

  if (!resolved.length) {
    bookmarksList.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:20px;">Nenhum versículo marcado ainda.</p>';
    return;
  }
  resolved.forEach(r => bookmarksList.appendChild(makeResultItem(r, () => goToVerse(r, bookmarksModal))));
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
    const p = parseVerseKey(key);
    if (!p) return;
    const chapter = bible[p.bookIdx] && bible[p.bookIdx].chapters[p.chapterIdx];
    if (!chapter || chapter[p.verseIdx] === undefined) return;
    results.push({
      ...p,
      text: chapter[p.verseIdx],
      ref: `${bible[p.bookIdx].name} ${p.chapterIdx + 1}:${p.verseIdx + 1}`
    });
  });

  if (!results.length) {
    likesList.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:20px;">Nenhum versículo curtido encontrado.</p>';
    return;
  }
  results.reverse().forEach(r => likesList.appendChild(makeResultItem(r, () => goToVerse(r, likesModal))));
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
const versesList = $('versesList');
const selectorTitle = $('selectorTitle');

function showBooksStep() {
  booksList.classList.remove('hidden');
  chaptersList.classList.add('hidden');
  versesList.classList.add('hidden');
  selectorTitle.textContent = 'Selecionar Livro';
}

function openBookSelector() {
  if (!bible) {
    alert('A Bíblia ainda não carregou. Aguarde ou toque em "Tentar novamente".');
    return;
  }
  showBooksStep();
  selectorModal.classList.remove('hidden');
  booksList.scrollTop = 0;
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
  backBtn.addEventListener('click', showBooksStep);
  chaptersList.appendChild(backBtn);
  selectorTitle.textContent = `${book.name} — capítulo`;

  book.chapters.forEach((_, cIdx) => {
    const btn = document.createElement('button');
    btn.className = 'chapter-item';
    btn.textContent = cIdx + 1;
    btn.addEventListener('click', () => showVerses(pendingBookIdx, cIdx));
    chaptersList.appendChild(btn);
  });
}

function showVerses(bookIdx, cIdx) {
  const book = bible[bookIdx];
  const total = book.chapters[cIdx].length;
  chaptersList.classList.add('hidden');
  versesList.classList.remove('hidden');
  versesList.innerHTML = '';
  selectorTitle.textContent = `${book.name} ${cIdx + 1} — versículo`;

  const go = (vIdx) => {
    currentBookIdx = bookIdx;
    currentChapterIdx = cIdx;
    currentVerseIdx = vIdx;
    selectorModal.classList.add('hidden');
    showBooksStep();
    renderChapter(true);
  };

  const backBtn = document.createElement('button');
  backBtn.className = 'book-item';
  backBtn.textContent = '← Voltar aos capítulos';
  backBtn.style.gridColumn = '1 / -1';
  backBtn.addEventListener('click', () => showChapters(bookIdx));
  versesList.appendChild(backBtn);

  const startBtn = document.createElement('button');
  startBtn.className = 'book-item';
  startBtn.textContent = `Começar no início do capítulo ${cIdx + 1}`;
  startBtn.style.gridColumn = '1 / -1';
  startBtn.addEventListener('click', () => go(0));
  versesList.appendChild(startBtn);

  for (let v = 0; v < total; v++) {
    const btn = document.createElement('button');
    btn.className = 'chapter-item';
    btn.textContent = v + 1;
    btn.addEventListener('click', () => go(v));
    versesList.appendChild(btn);
  }
}

/* ============ Tema e fonte ============ */
let currentTheme = localStorage.getItem('versy_theme') || 'dark';
const fontSizes = [12, 14, 16, 18, 20, 22, 25, 28, 32, 36, 42, 48];   // px
// Migração: o valor antigo era um índice (0,1,2 = 22,28,36 px)
let fontSizeIndex = (() => {
  const px = parseInt(localStorage.getItem('versy_fontSizePx'), 10);
  if (px) return Math.max(0, fontSizes.findIndex(f => f >= px) === -1 ? fontSizes.length - 1 : fontSizes.findIndex(f => f >= px));
  const old = parseInt(localStorage.getItem('versy_fontSize'), 10);
  return [5, 7, 9][old] ?? 7;
})();
let currentFontFamily = localStorage.getItem('versy_fontFamily') || 'system';
const fontFamilies = {
  system: '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif',
  'Literata': '"Literata", Georgia, serif',
  'Merriweather': '"Merriweather", Georgia, serif',
  'Lora': '"Lora", Georgia, serif',
  'EB Garamond': '"EB Garamond", Georgia, serif',
  'Libre Baskerville': '"Libre Baskerville", Georgia, serif',
  'Source Sans 3': '"Source Sans 3", system-ui, sans-serif'
};
if (!(fontSizeIndex >= 0 && fontSizeIndex < fontSizes.length)) fontSizeIndex = 7;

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
  $('fontSizeLabel').textContent = fontSizes[fontSizeIndex] + ' px';
  $('fontSmaller').disabled = fontSizeIndex === 0;
  $('fontLarger').disabled = fontSizeIndex === fontSizes.length - 1;
  safeSet('versy_fontSizePx', String(fontSizes[fontSizeIndex]));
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
      if (bible) { lastRead = { version: newVersion, bookIdx: currentBookIdx, chapterIdx: currentChapterIdx, verseIdx: currentVerseIdx }; safeSet('versy_lastRead', lastRead); }
      updateVersionUI();
      loadBible();   // mantém a posição atual (lastRead) na nova versão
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
// Botão de ação (ao lado do curtir): criar / editar a nota do versículo atual
const noteBtn = $('noteBtn');
const noteRef = $('noteRef');
const deleteNoteBtn = $('deleteNote');
let editingNoteKey = null;

function openNoteEditor() {
  if (!bible) return;
  editingNoteKey = getVerseKey(currentBookIdx, currentChapterIdx, currentVerseIdx);
  noteRef.textContent = `${bible[currentBookIdx].name} ${currentChapterIdx + 1}:${currentVerseIdx + 1}`;
  notesArea.value = notes[editingNoteKey] || '';
  deleteNoteBtn.classList.toggle('hidden', !notes[editingNoteKey]);
  notasModal.classList.remove('hidden');
  notesArea.focus();
}
noteBtn.addEventListener('click', openNoteEditor);
closeNotas.addEventListener('click', () => notasModal.classList.add('hidden'));
saveNotes.addEventListener('click', () => {
  if (!bible || !editingNoteKey) return;
  if (notesArea.value.trim()) notes[editingNoteKey] = notesArea.value.trim(); else delete notes[editingNoteKey];
  safeSet('versy_notes', notes);
  notasModal.classList.add('hidden');
  updateNoteButton();
});
deleteNoteBtn.addEventListener('click', () => {
  if (!editingNoteKey || !confirm('Excluir esta nota?')) return;
  delete notes[editingNoteKey];
  safeSet('versy_notes', notes);
  notasModal.classList.add('hidden');
  updateNoteButton();
});

// Botão do menu inferior: ver todas as notas (como a lista de curtidas)
const notesListModal = $('notesListModal');
const notesList = $('notesList');

function renderNotesList() {
  notesList.innerHTML = '';
  const results = [];
  Object.keys(notes).forEach(key => {
    const p = parseVerseKey(key);
    if (!p || !notes[key]) return;
    const chapter = bible[p.bookIdx] && bible[p.bookIdx].chapters[p.chapterIdx];
    if (!chapter || chapter[p.verseIdx] === undefined) return;
    results.push({ ...p, key, text: chapter[p.verseIdx], ref: `${bible[p.bookIdx].name} ${p.chapterIdx + 1}:${p.verseIdx + 1}` });
  });
  if (!results.length) {
    notesList.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:20px;">Nenhuma nota ainda. Toque no ícone de nota em um versículo para criar.</p>';
    return;
  }
  results.sort((a, b) => a.bookIdx - b.bookIdx || a.chapterIdx - b.chapterIdx || a.verseIdx - b.verseIdx);
  results.forEach(r => {
    const item = makeResultItem(r, () => goToVerse(r, notesListModal), { note: notes[r.key] });
    // editar sem sair da lista
    const edit = document.createElement('button');
    edit.className = 'note-edit-btn';
    edit.textContent = 'Editar nota';
    edit.addEventListener('click', (e) => {
      e.stopPropagation();
      currentBookIdx = r.bookIdx; currentChapterIdx = r.chapterIdx; currentVerseIdx = r.verseIdx;
      notesListModal.classList.add('hidden');
      renderChapter(true);
      openNoteEditor();
    });
    item.appendChild(edit);
    notesList.appendChild(item);
  });
}

notasBtn.addEventListener('click', () => {
  if (!bible) { alert('Aguarde a Bíblia carregar.'); return; }
  renderNotesList();
  notesListModal.classList.remove('hidden');
});
$('closeNotesList').addEventListener('click', () => notesListModal.classList.add('hidden'));

/* ============ Categorias (#) ============ */
const tagsModal = $('tagsModal');
const closeTags = $('closeTags');
const currentTagsEl = $('currentTags');
const tagInput = $('tagInput');
const addTagsBtn = $('addTagsBtn');

function normalizeTag(tag) {
  return fold(tag.replace(/^#+/, '').trim()).replace(/[^\p{L}\p{N}_-]/gu, '');
}

// Todas as tags já usadas, com contagem: [{ tag, count }] (mais usadas primeiro)
function getAllTags() {
  const counts = {};
  Object.values(categories).forEach(tags => tags.forEach(t => { counts[t] = (counts[t] || 0) + 1; }));
  return Object.entries(counts).map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

// Versículos que possuem a tag (busca parcial: #fam acha #familia)
function findVersesByTag(term, bookFilter = '') {
  const results = [];
  for (const [key, tags] of Object.entries(categories)) {
    const matched = tags.filter(t => fold(t).includes(term));
    if (!matched.length) continue;
    const p = parseVerseKey(key);
    if (!p) continue;
    if (bookFilter !== '' && parseInt(bookFilter, 10) !== p.bookIdx) continue;
    const chapter = bible[p.bookIdx] && bible[p.bookIdx].chapters[p.chapterIdx];
    if (!chapter || chapter[p.verseIdx] === undefined) continue;
    results.push({
      ...p,
      text: chapter[p.verseIdx],
      ref: `${bible[p.bookIdx].name} ${p.chapterIdx + 1}:${p.verseIdx + 1}`,
      tags
    });
  }
  results.sort((a, b) => a.bookIdx - b.bookIdx || a.chapterIdx - b.chapterIdx || a.verseIdx - b.verseIdx);
  return results;
}

// Mostra as tags existentes como botões; tocar numa tag executa a busca
function renderTagChips(container, onPick) {
  const all = getAllTags();
  if (!all.length) return;
  const wrap = document.createElement('div');
  wrap.className = 'tags-list tag-suggestions';
  all.forEach(({ tag, count }) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tag-pill tag-chip';
    b.textContent = `#${tag} (${count})`;
    b.addEventListener('click', () => onPick(tag));
    wrap.appendChild(b);
  });
  container.appendChild(wrap);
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
    pill.append(document.createTextNode('#' + tag + ' '));
    const rm = document.createElement('button');
    rm.className = 'remove-tag';
    rm.dataset.tag = tag;
    rm.textContent = '×';
    pill.appendChild(rm);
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
  filterCategory.value = '';
  filterModal.classList.remove('hidden');
  runTagSearch();   // já mostra as categorias existentes
});

closeFilter.addEventListener('click', () => filterModal.classList.add('hidden'));

function runTagSearch() {
  if (!bible) return;
  const bookFilter = filterBookSelect.value;
  const searchTag = normalizeTag(filterCategory.value);
  filterResults.innerHTML = '';
  if (!searchTag) {
    const p = document.createElement('p');
    p.style.cssText = 'text-align:center;color:var(--text-muted);';
    p.textContent = getAllTags().length ? 'Toque numa categoria ou digite uma (ex: #familia)' : 'Você ainda não criou categorias. Use o botão # em um versículo.';
    filterResults.appendChild(p);
    renderTagChips(filterResults, (t) => { filterCategory.value = '#' + t; runTagSearch(); });
    return;
  }
  const results = findVersesByTag(searchTag, bookFilter);
  if (!results.length) {
    filterResults.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:20px;">Nenhum versículo encontrado com essa categoria.</p>';
    return;
  }
  results.forEach(r => filterResults.appendChild(makeResultItem(r, () => goToVerse(r, filterModal))));
}
searchFilterBtn.addEventListener('click', runTagSearch);
filterCategory.addEventListener('keydown', (e) => { if (e.key === 'Enter') runTagSearch(); });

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
  searchQuery.placeholder = 'Palavras do versículo ou #categoria';
  searchModal.classList.remove('hidden');
  searchQuery.focus();
});

closeSearch.addEventListener('click', () => searchModal.classList.add('hidden'));

function runSearch() {
  if (!bible) return;
  const raw = searchQuery.value.trim();
  const bookFilter = searchBookSelect.value;
  searchResults.innerHTML = '';

  // ---- Busca por categoria: começa com # ----
  if (raw.startsWith('#')) {
    const term = normalizeTag(raw);
    if (!term) {   // só "#": lista todas as categorias
      const p = document.createElement('p');
      p.style.cssText = 'text-align:center;color:var(--text-muted);';
      p.textContent = getAllTags().length ? 'Toque numa categoria:' : 'Você ainda não criou categorias. Use o botão # em um versículo.';
      searchResults.appendChild(p);
      renderTagChips(searchResults, (t) => { searchQuery.value = '#' + t; runSearch(); });
      return;
    }
    const found = findVersesByTag(term, bookFilter);
    if (!found.length) {
      searchResults.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:20px;">Nenhum versículo com essa categoria.</p>';
      return;
    }
    found.forEach(r => searchResults.appendChild(makeResultItem(r, () => goToVerse(r, searchModal))));
    return;
  }

  // ---- Busca por texto (ignora acentos e maiúsculas) ----
  const query = fold(raw);
  if (query.length < 2) {
    searchResults.innerHTML = '<p style="text-align:center;color:var(--text-muted);">Digite pelo menos 2 letras (ou # para buscar por categoria).</p>';
    return;
  }

  const maxResults = 50;
  const results = [];
  outer:
  for (let bIdx = 0; bIdx < bible.length; bIdx++) {
    if (bookFilter !== '' && parseInt(bookFilter, 10) !== bIdx) continue;
    const book = bible[bIdx];
    for (let cIdx = 0; cIdx < book.chapters.length; cIdx++) {
      const chapter = book.chapters[cIdx];
      for (let vIdx = 0; vIdx < chapter.length; vIdx++) {
        if (fold(chapter[vIdx]).includes(query)) {
          results.push({ bookIdx: bIdx, chapterIdx: cIdx, verseIdx: vIdx, text: chapter[vIdx], ref: `${book.name} ${cIdx + 1}:${vIdx + 1}` });
          if (results.length >= maxResults) break outer;
        }
      }
    }
  }

  if (!results.length) {
    searchResults.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:20px;">Nenhum versículo encontrado.</p>';
    return;
  }

  results.forEach(r => {
    // destaca o termo (comparando o texto sem acentos, caractere a caractere)
    const folded = [...r.text].map(ch => fold(ch)).join('');
    let html = '', pos = 0, i;
    if (folded.length === r.text.length) {
      while ((i = folded.indexOf(query, pos)) !== -1) {
        html += escapeHTML(r.text.slice(pos, i)) + '<mark class="search-mark">' + escapeHTML(r.text.slice(i, i + query.length)) + '</mark>';
        pos = i + query.length;
      }
      html += escapeHTML(r.text.slice(pos));
    } else {
      html = escapeHTML(r.text);
    }
    searchResults.appendChild(makeResultItem(r, () => goToVerse(r, searchModal), { highlight: html }));
  });

  if (results.length >= maxResults) {
    const note = document.createElement('p');
    note.style.cssText = 'text-align:center;color:var(--text-muted);font-size:13px;padding:12px;';
    note.textContent = 'Mostrando os primeiros 50 resultados. Refine a busca para ver mais.';
    searchResults.appendChild(note);
  }
}
doSearchBtn.addEventListener('click', runSearch);
searchQuery.addEventListener('keydown', (e) => { if (e.key === 'Enter') runSearch(); });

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



// PWA: registra o service worker (necessário para o app instalável / Play Store)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}


/* ============ Backup manual (texto) ============ */
(function setupBackup() {
  const box = document.getElementById('backupText');
  const msg = document.getElementById('backupMsg');
  const autoBtn = document.getElementById('backupAuto');
  if (!box) return;
  const say = (t) => { msg.textContent = t; };

  if (localStorage.getItem('versy_backup_last')) autoBtn.classList.remove('hidden');

  function mergeBackup(b) {
    if (!b || typeof b !== 'object') throw new Error('formato');
    (b.liked || b.likes || []).forEach(k => liked.add(k));
    Object.keys(b.notes || {}).forEach(k => { if (!notes[k]) notes[k] = b.notes[k]; });
    Object.keys(b.categories || {}).forEach(k => {
      categories[k] = [...new Set([...(categories[k] || []), ...b.categories[k]])];
    });
    const id = x => `${x.bookIdx}:${x.chapterIdx}:${x.verseIdx}`;
    const seen = new Set(bookmarks.map(id));
    (b.bookmarks || []).forEach(x => { if (x && !seen.has(id(x))) { bookmarks.push(x); seen.add(id(x)); } });
    if (bible) migrateKeys();
    safeSet('versy_liked', [...liked]);
    safeSet('versy_notes', notes);
    safeSet('versy_categories', categories);
    safeSet('versy_bookmarks', bookmarks);
    updateLikeButton(); updateBookmarkButton();
  }

  document.getElementById('backupExport').addEventListener('click', async () => {
    box.value = JSON.stringify({ app: 'biblegram', at: new Date().toISOString(), liked: [...liked], notes, categories, bookmarks });
    box.select();
    try { await navigator.clipboard.writeText(box.value); say('Backup copiado. Cole em um lugar seguro (ex.: nas suas notas).'); }
    catch (e) { say('Backup gerado acima. Copie o texto manualmente.'); }
  });

  document.getElementById('backupImport').addEventListener('click', () => {
    try {
      mergeBackup(JSON.parse(box.value));
      say(`Restaurado: ${liked.size} curtidas, ${bookmarks.length} marcadores, ${Object.keys(notes).length} notas, ${Object.keys(categories).length} versículos com categoria.`);
    } catch (e) { say('Texto de backup inválido.'); }
  });

  autoBtn.addEventListener('click', () => {
    try {
      mergeBackup(JSON.parse(localStorage.getItem('versy_backup_last')));
      say('Backup automático restaurado (fundido com os dados atuais).');
    } catch (e) { say('Não foi possível ler o backup automático.'); }
  });
})();
