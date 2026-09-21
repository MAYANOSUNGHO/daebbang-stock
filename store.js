// 인형 목록 / 오늘 진열 개수 / 사진을 기기에 저장하고 읽는 곳.
// 화면 코드(app.js)는 이 파일을 통해서만 저장소를 건드린다.

const KEY = {
  dolls: 'daebbang.dolls',
  counts: 'daebbang.counts',
  gwanmul: 'daebbang.gwanmul',
  memo: 'daebbang.memo',
  viewMode: 'daebbang.viewMode',
  seedVersion: 'daebbang.seedVersion',
  seenManual: 'daebbang.seenManual',
  image: (id) => `daebbang.img.${id}`,
};

// file:// 처럼 저장소가 막힌 환경에서도 앱이 멈추지 않게 감싼다.
const raw = {
  get(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  set(key, value) {
    // 용량 초과 등 실패는 호출한 쪽에서 안내해야 하므로 예외를 그대로 올린다.
    localStorage.setItem(key, value);
  },
  remove(key) {
    try { localStorage.removeItem(key); } catch { /* 무시 */ }
  },
};

function readJSON(key, fallback) {
  const text = raw.get(key);
  if (!text) return fallback;
  try { return JSON.parse(text); } catch { return fallback; }
}

/* ---------- 가나다 분류 ---------- */

// 시트의 가/나/다/라/마 분류를 이름 첫 글자에서 자동으로 뽑는다.
const CHOSUNG_GROUP = [
  '가', '가', '나', '다', '다', '라', '마', '바', '바', '사',
  '사', '아', '자', '자', '차', '카', '타', '파', '하',
];

function groupOf(name) {
  const first = (name || '').trim().charAt(0);
  if (!first) return '기타';
  const code = first.charCodeAt(0);
  if (code >= 0xac00 && code <= 0xd7a3) {
    return CHOSUNG_GROUP[Math.floor((code - 0xac00) / 588)];
  }
  if (code >= 0x3131 && code <= 0x314e) return '기타'; // 낱자음
  return first.toUpperCase(); // 영문/숫자는 그 글자 그대로
}

function byName(a, b) {
  return a.name.localeCompare(b.name, 'ko');
}

/* ---------- 기본 목록 만들기 ---------- */

const ID_PREFIX = { large: 'L', bigplus: 'B', medium: 'M', mini: 'S' };

function seedPrice(categoryId, name) {
  const table = (typeof SEED_PRICES === 'object' && SEED_PRICES) || {};
  const byName = table[categoryId] || {};
  return asPrice(byName[name]);
}

function buildSeed() {
  const list = [];
  for (const category of CATEGORIES) {
    const names = SEED_NAMES[category.id] || [];
    names.forEach((name, index) => {
      list.push({
        id: ID_PREFIX[category.id] + String(index + 1).padStart(3, '0'),
        category: category.id,
        name,
        price: seedPrice(category.id, name),
      });
    });
  }
  return list;
}

const nameKey = (doll) => `${doll.category}|${doll.name}`;

// 기본 목록이 바뀌었을 때, 이름이 같은 인형은 예전 번호를 그대로 물려받게 한다.
// 그래야 등록해 둔 사진과 오늘 기록이 그대로 따라온다.
function mergeWithSaved(saved) {
  const seed = buildSeed();
  if (!Array.isArray(saved) || !saved.length) return seed;

  const previousByKey = new Map(saved.map((d) => [nameKey(d), d]));
  const used = new Set();

  const merged = seed.map((doll) => {
    const previous = previousByKey.get(nameKey(doll));
    let id = previous && !used.has(previous.id) ? previous.id : doll.id;
    while (used.has(id)) id = `${doll.id}_${Math.random().toString(36).slice(2, 5)}`;
    used.add(id);
    // 설정에서 직접 고쳐 둔 단가가 있으면 그것을 지키고, 아직 0원이면 시트 단가를 넣는다.
    const saved = asPrice(previous && previous.price);
    return { ...doll, id, price: saved || doll.price };
  });

  // 설정에서 직접 추가한 인형은 그대로 남긴다.
  const seedKeys = new Set(seed.map(nameKey));
  for (const doll of saved) {
    if (String(doll.id).startsWith('D') && !seedKeys.has(nameKey(doll)) && !used.has(doll.id)) {
      merged.push(doll);
      used.add(doll.id);
    }
  }
  return merged;
}

/* ---------- 인형 목록 ---------- */

let dolls;
const savedDolls = readJSON(KEY.dolls, null);
const savedVersion = Number(raw.get(KEY.seedVersion) || 0);

if (!Array.isArray(savedDolls)) {
  dolls = buildSeed();
} else if (savedVersion !== SEED_VERSION) {
  dolls = mergeWithSaved(savedDolls);
} else {
  dolls = savedDolls;
}

function saveDolls() {
  raw.set(KEY.dolls, JSON.stringify(dolls));
}

if (!Array.isArray(savedDolls) || savedVersion !== SEED_VERSION) {
  try {
    saveDolls();
    raw.set(KEY.seedVersion, String(SEED_VERSION));
  } catch { /* 저장이 막힌 환경에서는 이번 실행 동안만 쓴다 */ }
}

(function ensurePrices() {
  let changed = false;
  dolls = dolls.map((doll) => {
    const price = asPrice(doll.price);
    if (doll.price === price) return doll;
    changed = true;
    return { ...doll, price };
  });
  if (!changed) return;
  try { saveDolls(); } catch { /* 무시 */ }
})();

function newId() {
  return 'D' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/* ---------- 오늘 진열 개수 ---------- */

let counts = readJSON(KEY.counts, {});
if (typeof counts !== 'object' || counts === null) counts = {};

function saveCounts() {
  raw.set(KEY.counts, JSON.stringify(counts));
}

let gwanmul = readJSON(KEY.gwanmul, {});
if (typeof gwanmul !== 'object' || gwanmul === null) gwanmul = {};

function saveGwanmul() {
  raw.set(KEY.gwanmul, JSON.stringify(gwanmul));
}

function asCount(value) {
  const n = Math.trunc(Number(value) || 0);
  return n < 0 ? 0 : n;
}

function asPrice(value) {
  const n = Math.trunc(Number(value) || 0);
  return n < 0 ? 0 : n;
}

/* ---------- 사진: IndexedDB (localStorage 는 수 MB 한도라 사진이 금방 찬다) ---------- */

const imageCache = new Map();

function openImageDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('daebbang', 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('images')) {
        req.result.createObjectStore('images');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbPut(id, dataUrl) {
  return openImageDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction('images', 'readwrite');
    tx.objectStore('images').put(dataUrl, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  }));
}

function idbDelete(id) {
  return openImageDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction('images', 'readwrite');
    tx.objectStore('images').delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  }));
}

function idbLoadAll() {
  return openImageDb().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction('images', 'readonly');
    const req = tx.objectStore('images').openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) {
        resolve();
        return;
      }
      imageCache.set(cursor.key, cursor.value);
      cursor.continue();
    };
    req.onerror = () => reject(req.error);
  }));
}

async function migrateLocalImages() {
  const prefix = 'daebbang.img.';
  const moved = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        moved.push([key.slice(prefix.length), localStorage.getItem(key)]);
      }
    }
  } catch {
    return;
  }
  for (const [id, data] of moved) {
    if (!data) continue;
    try {
      imageCache.set(id, data);
      await idbPut(id, data);
      raw.remove(KEY.image(id));
    } catch {
      /* 이번 사진은 다음에 다시 옮긴다 */
    }
  }
}

/* ---------- 공개 API ---------- */

const store = {
  groupOf,

  categoryName(categoryId) {
    const category = CATEGORIES.find((c) => c.id === categoryId);
    return category ? category.name : '';
  },

  allDolls() {
    return dolls.slice();
  },

  dollsOf(categoryId) {
    return dolls.filter((d) => d.category === categoryId).sort(byName);
  },

  doll(id) {
    return dolls.find((d) => d.id === id) || null;
  },

  // 같은 카테고리 안에서 앞/뒤 인형 (끝에 닿으면 반대쪽으로 돈다)
  neighbour(id, step) {
    const doll = store.doll(id);
    if (!doll) return null;
    const list = store.dollsOf(doll.category);
    if (list.length < 2) return null;
    const index = list.findIndex((d) => d.id === id);
    return list[(index + step + list.length) % list.length];
  },

  search(query) {
    const text = query.trim().toLowerCase();
    if (!text) return [];
    return dolls
      .filter((d) => d.name.toLowerCase().includes(text))
      .sort((a, b) => {
        const order = CATEGORIES.findIndex((c) => c.id === a.category)
          - CATEGORIES.findIndex((c) => c.id === b.category);
        return order !== 0 ? order : byName(a, b);
      });
  },

  addDoll(name, categoryId, price) {
    const doll = {
      id: newId(),
      category: categoryId,
      name: name.trim(),
      price: asPrice(price),
    };
    dolls.push(doll);
    saveDolls();
    return doll;
  },

  // 같은 카테고리에 이름이 겹치는 인형이 있는지 (자기 자신은 뺀다)
  nameTaken(name, categoryId, exceptId) {
    const key = `${categoryId}|${String(name).trim()}`;
    return dolls.some((d) => d.id !== exceptId && nameKey(d) === key);
  },

  updateDoll(id, { name, category, price }) {
    const doll = store.doll(id);
    if (!doll) return null;
    if (typeof name === 'string' && name.trim()) doll.name = name.trim();
    if (category && CATEGORIES.some((c) => c.id === category)) doll.category = category;
    if (price !== undefined) doll.price = asPrice(price);
    saveDolls();
    return doll;
  },

  removeDoll(id) {
    dolls = dolls.filter((d) => d.id !== id);
    delete counts[id];
    delete gwanmul[id];
    imageCache.delete(id);
    raw.remove(KEY.image(id));
    idbDelete(id).catch(() => { /* 무시 */ });
    saveDolls();
    saveCounts();
    saveGwanmul();
  },

  /* 오늘 진열 개수 (일반 기기 / 관물대) */

  count(id) {
    return counts[id] || 0;
  },

  setCount(id, value) {
    const n = asCount(value);
    if (n === 0) delete counts[id];
    else counts[id] = n;
    saveCounts();
  },

  gwanmulCount(id) {
    return gwanmul[id] || 0;
  },

  setGwanmulCount(id, value) {
    const n = asCount(value);
    if (n === 0) delete gwanmul[id];
    else gwanmul[id] = n;
    saveGwanmul();
  },

  totalOut(id) {
    return store.count(id) + store.gwanmulCount(id);
  },

  // 오늘 개수가 바뀐 인형만 대형 → 중형 → 미니, 각 카테고리 안에서는 가나다순
  changedDolls() {
    const result = [];
    for (const category of CATEGORIES) {
      const items = dolls
        .filter((d) => d.category === category.id && store.totalOut(d.id))
        .sort(byName)
        .map((d) => ({
          doll: d,
          count: store.count(d.id),
          gwanmul: store.gwanmulCount(d.id),
          total: store.totalOut(d.id),
        }));
      if (items.length) result.push({ category, items });
    }
    return result;
  },

  changedCount() {
    return dolls.filter((d) => store.totalOut(d.id)).length;
  },

  clearCounts() {
    counts = {};
    gwanmul = {};
    saveCounts();
    saveGwanmul();
  },

  price(id) {
    const doll = store.doll(id);
    return doll ? asPrice(doll.price) : 0;
  },

  setPrice(id, value) {
    const doll = store.doll(id);
    if (!doll) return;
    doll.price = asPrice(value);
    saveDolls();
  },

  // 오늘 관물대에 넣은 인형만
  gwanmulDolls() {
    const result = [];
    for (const category of CATEGORIES) {
      const items = dolls
        .filter((d) => d.category === category.id && store.gwanmulCount(d.id))
        .sort(byName)
        .map((d) => {
          const qty = store.gwanmulCount(d.id);
          const price = store.price(d.id);
          return { doll: d, qty, price, amount: qty * price };
        });
      if (items.length) result.push({ category, items });
    }
    return result;
  },

  gwanmulSpendTotal() {
    return store.gwanmulDolls().reduce((sum, group) => (
      sum + group.items.reduce((inner, item) => inner + item.amount, 0)
    ), 0);
  },

  // 오늘 진열대로 올린 개수(관물대 제외)로 대형/중형 지출을 계산한다.
  displaySpendDolls(categoryId) {
    return dolls
      .filter((d) => d.category === categoryId && store.count(d.id))
      .sort(byName)
      .map((d) => {
        const qty = store.count(d.id);
        const price = store.price(d.id);
        return { doll: d, qty, price, amount: qty * price };
      });
  },

  displaySpendTotal(categoryId) {
    return store.displaySpendDolls(categoryId).reduce((sum, item) => sum + item.amount, 0);
  },

  /* 메모: 퇴근해도 지우지 않는다 */

  memo() {
    return raw.get(KEY.memo) || '';
  },

  setMemo(text) {
    try { raw.set(KEY.memo, text); } catch { /* 무시 */ }
  },

  /* 사진 */

  image(id) {
    return imageCache.get(id) || raw.get(KEY.image(id));
  },

  async setImage(id, dataUrl) {
    imageCache.set(id, dataUrl);
    await idbPut(id, dataUrl);
    raw.remove(KEY.image(id));
  },

  seenManual() {
    return raw.get(KEY.seenManual) === '1';
  },

  markManualSeen() {
    try { raw.set(KEY.seenManual, '1'); } catch { /* 무시 */ }
  },

  /* 보기 방식 */

  viewMode() {
    return raw.get(KEY.viewMode) === 'album' ? 'album' : 'list';
  },

  setViewMode(mode) {
    try { raw.set(KEY.viewMode, mode); } catch { /* 무시 */ }
  },
};

store.ready = (async () => {
  try {
    await idbLoadAll();
    await migrateLocalImages();
  } catch (error) {
    console.warn('사진 저장소 준비 실패', error);
  }
})();
