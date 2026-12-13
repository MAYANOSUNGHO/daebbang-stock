const content = document.getElementById('content');
const topbar = document.getElementById('topbar');
const bottombar = document.getElementById('bottombar');
const backBtn = document.getElementById('backBtn');
const searchBtn = document.getElementById('searchBtn');
const copyBtn = document.getElementById('copyBtn');
const finishBtn = document.getElementById('finishBtn');
const homeBtn = document.getElementById('homeBtn');
const fab = document.getElementById('fab');
const helpBtn = document.getElementById('helpBtn');
const imagePicker = document.getElementById('imagePicker');
const cameraPicker = document.getElementById('cameraPicker');
const photoSheet = document.getElementById('photoSheet');
const photoCamera = document.getElementById('photoCamera');
const photoAlbum = document.getElementById('photoAlbum');
const photoCancel = document.getElementById('photoCancel');
const modal = document.getElementById('modal');
const modalText = document.getElementById('modalText');
const modalYes = document.getElementById('modalYes');
const modalNo = document.getElementById('modalNo');
const guide = document.getElementById('guide');
const guideStep = document.getElementById('guideStep');
const guideTitle = document.getElementById('guideTitle');
const guideBody = document.getElementById('guideBody');
const guideSkip = document.getElementById('guideSkip');
const guideNext = document.getElementById('guideNext');
const indexRail = document.getElementById('indexRail');
const indexBubble = document.getElementById('indexBubble');

const state = {
  screen: 'home',   // home | categories | dolls | doll | search | checkout | spend | gwanmulSpend | settings | addDoll | editDoll | memo
  param: null,      // 카테고리 id 또는 인형 id
  dollFrom: 'list', // 인형 상세로 들어온 곳: list | search
  viewMode: store.viewMode(),
  query: '',
  searchFrom: 'list',
  settingsQuery: '',
};

/* ---------- 화면 이동 (file:// 에서도 되도록 주소 해시 사용) ---------- */

const scrollMemory = Object.create(null);

function scrollKey() {
  if (state.screen === 'dolls' && state.param) return 'dolls:' + state.param;
  if (state.screen === 'search') return 'search';
  return '';
}

function saveCurrentScroll() {
  const key = scrollKey();
  if (!key) return;
  scrollMemory[key] = content.scrollTop;
}

function restoreScroll() {
  const key = scrollKey();
  if (!key) return;
  const y = scrollMemory[key];
  if (y == null) return;
  const apply = () => { content.scrollTop = y; };
  apply();
  requestAnimationFrame(apply);
}

function go(path) {
  saveCurrentScroll();
  location.hash = '#/' + path;
}

// 안드로이드 웹뷰는 해시(#) 이동을 히스토리로 안 잡는 경우가 많아서
// 시스템 뒤로가기가 앱을 바로 닫아버린다. 화면 부모를 직접 따라간다.
function parentPath() {
  if (state.screen === 'doll') {
    // 검색 결과에서 들어왔으면 그 결과 화면으로 돌려보낸다.
    if (state.dollFrom === 'search') return 'search';
    const doll = store.doll(state.param);
    return doll ? `dolls/${doll.category}` : 'categories';
  }
  if (state.screen === 'dolls') return 'categories';
  if (state.screen === 'search') return state.searchFrom === 'home' ? '' : 'categories';
  if (state.screen === 'spend' || state.screen === 'gwanmulSpend') return 'checkout';
  if (state.screen === 'addDoll' || state.screen === 'editDoll') return 'settings';
  return '';
}

function goBack() {
  if (!guide.hidden) {
    guideBack();
    return;
  }
  if (!photoSheet.hidden) {
    photoCancel.click();
    return;
  }
  if (!modal.hidden) {
    modalNo.click();
    return;
  }
  if (state.screen === 'home') return;
  go(parentPath());
}

function nativeApp() {
  return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
}

function handleSystemBack() {
  if (!guide.hidden) {
    guideBack();
    return;
  }
  if (state.screen === 'home' && modal.hidden) {
    const App = nativeApp();
    if (App && App.exitApp) App.exitApp();
    return;
  }
  goBack();
}

function applyHash() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  const head = parts[0];
  const param = decodeURIComponent(parts.slice(1).join('/'));

  if (head === 'dolls' && store.categoryName(param)) {
    state.screen = 'dolls';
    state.param = param;
  } else if (head === 'doll' && store.doll(param)) {
    state.screen = 'doll';
    state.param = param;
  } else if (head === 'editDoll' && store.doll(param)) {
    state.screen = 'editDoll';
    state.param = param;
  } else if (head === 'spend' && store.categoryName(param)) {
    state.screen = 'spend';
    state.param = param;
  } else if (['categories', 'search', 'checkout', 'gwanmulSpend', 'settings', 'addDoll', 'memo'].includes(head)) {
    state.screen = head;
    state.param = null;
  } else {
    state.screen = 'home';
    state.param = null;
  }
}

/* ---------- 작은 도구들 ---------- */

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function confirmBox(message) {
  return new Promise((resolve) => {
    modalText.textContent = message;
    modal.hidden = false;
    const close = (answer) => {
      modal.hidden = true;
      modalYes.removeEventListener('click', onYes);
      modalNo.removeEventListener('click', onNo);
      resolve(answer);
    };
    const onYes = () => close(true);
    const onNo = () => close(false);
    modalYes.addEventListener('click', onYes);
    modalNo.addEventListener('click', onNo);
  });
}

/* ---------- 사용 방법 (최초 1회 + 메인 ? 버튼) ---------- */

const GUIDE_PAGES = [
  {
    title: '이 앱은 서랍장입니다',
    body: '진열한 인형 개수를 핸드폰에 적어 두고, 퇴근할 때 시트에 옮겨 적는 용도입니다.\n처음 켤 때만 이 안내가 나옵니다. 나중에 메인 왼쪽 위 ? 로 다시 볼 수 있습니다.',
  },
  {
    title: '개수 세기',
    body: '목록으로 보기 → 점보/빅 플러스/중형/미니 → 인형을 고릅니다.\n위쪽 − / 숫자 / + 로 예비창고에서 진열대로 올린 개수를 적습니다. 누르는 즉시 저장됩니다.\n목록이 길면 오른쪽 가·나·다 막대를 누른 채 위아래로 끌어 보세요. 원하는 분류로 바로 넘어갑니다.',
  },
  {
    title: '관물대와 사진',
    body: '아래쪽 숫자는 관물대에 넣은 개수입니다.\n가운데 사진을 누르면 카메라로 찍거나 앨범에서 고를 수 있습니다. 좌우 화살표로 같은 카테고리의 다음 인형으로 넘어갑니다.',
  },
  {
    title: '진열 목록',
    body: '메인에서 진열 목록을 누르면 오늘 숫자를 적었던 인형만 모아서 보여 줍니다.\n위쪽 지출 보기 버튼들에서 점보·빅 플러스·중형은 진열 개수로, 관물대는 관물대 개수로 금액을 계산합니다.\n오른쪽 위 복사는 인형 이름과 총 나간 수를 한 줄씩 클립보드에 넣습니다. 퇴근을 누르면 일반 진열과 관물대 숫자가 모두 0으로 돌아갑니다. 메모와 사진은 그대로입니다.',
  },
  {
    title: '설정 · 메모 · 도움말',
    body: '오른쪽 아래 ⚙ 에서 인형을 추가·삭제하고, 사진과 단가를 바꿀 수 있습니다.\n메모는 퇴근해도 지워지지 않습니다.\n이 안내는 메인 왼쪽 위 ? 로 언제든 다시 볼 수 있습니다.',
  },
];

let guideIndex = 0;

function paintGuide() {
  const page = GUIDE_PAGES[guideIndex];
  const last = guideIndex === GUIDE_PAGES.length - 1;
  guideStep.textContent = `${guideIndex + 1} / ${GUIDE_PAGES.length}`;
  guideTitle.textContent = page.title;
  guideBody.textContent = page.body;
  guideSkip.textContent = '건너뛰기';
  guideNext.textContent = last ? (store.seenManual() ? '닫기' : '시작하기') : '다음';
  guideSkip.hidden = last;
}

function openGuide() {
  guideIndex = 0;
  paintGuide();
  guide.hidden = false;
}

function closeGuide() {
  guide.hidden = true;
  store.markManualSeen();
}

function guideBack() {
  if (guideIndex > 0) {
    guideIndex -= 1;
    paintGuide();
    return;
  }
  closeGuide();
}

// 사진은 그대로 저장하면 용량이 커서 줄여서 저장한다.
function compressImageSrc(src, maxSize = 640, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('사진을 여는 데 실패했습니다.'));
    img.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.src = src;
  });
}

function readImageFile(file, maxSize = 640, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('사진을 읽지 못했습니다.'));
    reader.onload = () => compressImageSrc(reader.result, maxSize, quality).then(resolve, reject);
    reader.readAsDataURL(file);
  });
}

function isPhotoCancel(error) {
  const text = String((error && (error.message || error.errorMessage)) || error || '');
  return /cancel|cancelled|canceled|user cancelled/i.test(text);
}

function nativeCamera() {
  return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Camera;
}

function choosePhotoSource() {
  return new Promise((resolve) => {
    photoSheet.hidden = false;
    const close = (value) => {
      photoSheet.hidden = true;
      photoCamera.removeEventListener('click', onCamera);
      photoAlbum.removeEventListener('click', onAlbum);
      photoCancel.removeEventListener('click', onCancel);
      resolve(value);
    };
    const onCamera = () => close('camera');
    const onAlbum = () => close('album');
    const onCancel = () => close(null);
    photoCamera.addEventListener('click', onCamera);
    photoAlbum.addEventListener('click', onAlbum);
    photoCancel.addEventListener('click', onCancel);
  });
}

async function saveDollImage(dollId, srcOrFile) {
  try {
    const dataUrl = typeof srcOrFile === 'string'
      ? await compressImageSrc(srcOrFile)
      : await readImageFile(srcOrFile);
    await store.setImage(dollId, dataUrl);
  } catch (error) {
    if (isPhotoCancel(error)) return;
    alert(error && error.name === 'QuotaExceededError'
      ? '앱 사진 저장소가 가득 찼습니다. 설정에서 안 쓰는 인형 사진을 지운 뒤 다시 시도해 주세요.'
      : (error.message || '사진을 저장하지 못했습니다.'));
    return;
  }
  render();
}

function pickFromInput(dollId, input) {
  input.value = '';
  input.onchange = async () => {
    const file = input.files && input.files[0];
    if (!file) return;
    await saveDollImage(dollId, file);
  };
  input.click();
}

async function pickImageFor(dollId) {
  const choice = await choosePhotoSource();
  if (!choice) return;

  const Camera = nativeCamera();
  if (Camera && Camera.getPhoto) {
    try {
      const photo = await Camera.getPhoto({
        quality: 80,
        resultType: 'dataUrl',
        source: choice === 'camera' ? 'CAMERA' : 'PHOTOS',
        width: 1280,
        height: 1280,
        correctOrientation: true,
      });
      if (photo && photo.dataUrl) await saveDollImage(dollId, photo.dataUrl);
    } catch (error) {
      if (isPhotoCancel(error)) return;
      alert(error.message || '사진을 가져오지 못했습니다.');
    }
    return;
  }

  pickFromInput(dollId, choice === 'camera' ? cameraPicker : imagePicker);
}

// 사진이 있으면 사진을, 없으면 회색 네모를 보여준다.
function thumbNode(dollId, className) {
  const src = store.image(dollId);
  if (src) {
    const img = el('img', className);
    img.src = src;
    img.alt = '';
    return img;
  }
  return el('div', className);
}

function groupBy(dolls) {
  const map = new Map();
  for (const doll of dolls) {
    const key = store.groupOf(doll.name);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(doll);
  }
  return [...map.entries()].map(([group, items]) => ({ group, items }));
}

function countLabel(dollId) {
  const total = store.totalOut(dollId);
  if (!total) return '';
  const gwan = store.gwanmulCount(dollId);
  return gwan ? `오늘 ${total}개 · 관물대 ${gwan}` : `오늘 ${total}개`;
}

/* ---------- 메인메뉴 ---------- */

function renderHome() {
  const home = el('div', 'home');
  home.append(el('div', 'bulbs')); // 매장 간판 전구 띠

  const logoWrap = el('div', 'logo-wrap');
  const logo = el('img', 'logo');
  logo.src = 'logo.png';
  logo.alt = '대빵오락실';
  // 아직 로고 파일이 없으면 자리만 잡아 둔다.
  logo.addEventListener('error', () => {
    logo.replaceWith(el('div', 'logo placeholder', '로고'));
  });
  logoWrap.append(logo);
  home.append(logoWrap);

  const bottom = el('div', 'home-bottom');

  const search = el('input', 'home-search');
  search.type = 'search';
  search.placeholder = '빠르게 인형 검색';
  search.autocomplete = 'off';
  search.setAttribute('enterkeyhint', 'search');
  search.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    state.query = search.value;
    state.searchFrom = 'home';
    go('search');
  });
  bottom.append(search);

  const listBtn = el('button', 'home-btn home-list', '목록으로 보기');
  listBtn.addEventListener('click', () => go('categories'));
  bottom.append(listBtn);

  const finish = el('button', 'home-finish', '진열 목록');
  finish.addEventListener('click', () => go('checkout'));
  bottom.append(finish);

  const memo = el('button', 'home-btn home-memo', '메모');
  memo.addEventListener('click', () => go('memo'));
  bottom.append(memo);

  home.append(bottom);
  content.append(home);
}

/* ---------- 카테고리 ---------- */

function renderCategories() {
  content.append(el('h2', 'screen-title', '카테고리'));

  const list = el('div', 'category-list');
  for (const category of CATEGORIES) {
    const card = el('button', 'category-card');
    card.append(el('span', null, category.name));
    card.append(el('span', 'sub', `${store.dollsOf(category.id).length}종`));
    card.addEventListener('click', () => go(`dolls/${category.id}`));
    list.append(card);
  }
  content.append(list);
}

/* ---------- 인형 목록 ---------- */

function renderDolls() {
  const dolls = store.dollsOf(state.param);

  const title = el('h2', 'screen-title', store.categoryName(state.param));
  title.append(el('span', 'count', `${dolls.length}종`));
  content.append(title);

  if (!dolls.length) {
    content.append(el('p', 'empty', '등록된 인형이 없습니다.'));
    return;
  }

  const anchors = [];
  for (const { group, items } of groupBy(dolls)) {
    const header = el('h3', 'group-header gana', group);
    content.append(header);
    anchors.push({ group, header });
    const container = el('div', state.viewMode === 'album' ? 'doll-grid' : 'doll-list');
    for (const doll of items) {
      container.append(state.viewMode === 'album' ? dollCard(doll) : dollRow(doll));
    }
    content.append(container);
  }
  buildIndexRail(anchors);
}

/* ---------- 오른쪽 빠른 이동 (끌면 가·나·다에 붙는다) ---------- */

let railAnchors = [];  // 지금 목록에 있는 분류 글자와 그 제목 위치
let railIndex = -1;    // 마지막으로 붙은 분류
let railDragging = false;
let bubbleTimer = 0;

function clearIndexRail() {
  railAnchors = [];
  railIndex = -1;
  railDragging = false;
  indexRail.hidden = true;
  indexRail.innerHTML = '';
  indexRail.classList.remove('dragging');
  content.classList.remove('has-rail');
  clearTimeout(bubbleTimer);
  indexBubble.classList.remove('on');
  indexBubble.hidden = true;
}

function buildIndexRail(anchors) {
  railAnchors = anchors;
  railIndex = -1;
  indexRail.innerHTML = '';
  for (const { group } of anchors) {
    indexRail.append(el('span', 'index-letter', group));
  }
  // 분류가 하나뿐이면 굳이 보여 줄 필요가 없다.
  indexRail.hidden = anchors.length < 2;
  content.classList.toggle('has-rail', !indexRail.hidden);
}

// 손가락이 닿은 높이에서 가장 가까운 글자를 고른다.
function indexFromY(clientY) {
  let best = -1;
  let bestDistance = Infinity;
  [...indexRail.children].forEach((letter, i) => {
    const box = letter.getBoundingClientRect();
    const distance = Math.abs(box.top + box.height / 2 - clientY);
    if (distance >= bestDistance) return;
    bestDistance = distance;
    best = i;
  });
  return best;
}

function snapToIndex(i) {
  if (i < 0 || i >= railAnchors.length) return;
  [...indexRail.children].forEach((letter, n) => letter.classList.toggle('on', n === i));
  showIndexBubble(railAnchors[i].group);
  if (i === railIndex) return;
  railIndex = i;
  const header = railAnchors[i].header;
  const top = header.getBoundingClientRect().top
    - content.getBoundingClientRect().top
    + content.scrollTop;
  content.scrollTop = Math.max(0, top - 6);
}

function showIndexBubble(text) {
  clearTimeout(bubbleTimer);
  indexBubble.textContent = text;
  indexBubble.hidden = false;
  indexBubble.classList.add('on');
}

function fadeIndexBubble() {
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => indexBubble.classList.remove('on'), 400);
}

indexRail.addEventListener('pointerdown', (event) => {
  if (indexRail.hidden) return;
  event.preventDefault();
  railDragging = true;
  railIndex = -1; // 같은 글자를 다시 눌러도 그 자리로 붙게 한다
  indexRail.classList.add('dragging');
  // 막대 밖으로 손가락이 나가도 계속 따라오게 한다.
  try { indexRail.setPointerCapture(event.pointerId); } catch { /* 안 되면 그냥 진행 */ }
  snapToIndex(indexFromY(event.clientY));
});

indexRail.addEventListener('pointermove', (event) => {
  if (!railDragging) return;
  event.preventDefault();
  snapToIndex(indexFromY(event.clientY));
});

function endRailDrag() {
  if (!railDragging) return;
  railDragging = false;
  indexRail.classList.remove('dragging');
  fadeIndexBubble();
}

indexRail.addEventListener('pointerup', endRailDrag);
indexRail.addEventListener('pointercancel', endRailDrag);

function wonLabel(value) {
  return `${Math.trunc(Number(value) || 0).toLocaleString('ko-KR')}원`;
}

// 인형 상세로 갈 때, 어느 화면에서 눌렀는지 기억해 둔다 (뒤로가기 목적지).
function openDoll(dollId) {
  state.dollFrom = state.screen === 'search' ? 'search' : 'list';
  go(`doll/${dollId}`);
}

function dollRow(doll, subtitle) {
  const row = el('button', 'doll-row');
  row.append(thumbNode(doll.id, 'thumb'));
  const info = el('div', 'info');
  info.append(el('div', 'name', doll.name));
  const label = countLabel(doll.id);
  if (subtitle) info.append(el('div', 'meta', subtitle));
  if (label) info.append(el('div', 'meta today', label));
  row.append(info);
  row.addEventListener('click', () => openDoll(doll.id));
  return row;
}

function dollCard(doll) {
  const card = el('button', 'doll-card');
  card.append(thumbNode(doll.id, 'thumb'));
  card.append(el('div', 'price', wonLabel(store.price(doll.id))));
  card.append(el('div', 'name', doll.name));
  const label = countLabel(doll.id);
  card.append(el('div', 'meta today', label || ' '));
  card.addEventListener('click', () => openDoll(doll.id));
  return card;
}

/* ---------- 검색 ---------- */

function renderSearch() {
  const input = el('input', 'text-input search-input');
  input.type = 'search';
  input.placeholder = '인형 이름 검색';
  input.value = state.query;
  content.append(input);

  const results = el('div', 'search-results');
  content.append(results);

  const update = () => {
    state.query = input.value;
    results.innerHTML = '';

    if (!state.query.trim()) {
      results.append(el('p', 'empty', '찾을 인형 이름을 입력하세요.'));
      return;
    }

    const found = store.search(state.query);
    if (!found.length) {
      results.append(el('p', 'empty', '검색 결과가 없습니다.'));
      return;
    }

    results.append(el('h3', 'group-header', `${found.length}개 찾음`));
    const list = el('div', 'doll-list');
    for (const doll of found) {
      list.append(dollRow(doll, store.categoryName(doll.category)));
    }
    results.append(list);
  };

  input.addEventListener('input', update);
  update();
  // 검색 결과에서 인형을 보고 돌아온 경우에는 자판을 다시 올리지 않는다.
  if (!state.query.trim()) input.focus();
}

/* ---------- 인형 상세 (개수 증감) ---------- */

function showDoll(id) {
  state.param = id;
  // 화살표로 넘길 때는 기록을 쌓지 않아, 뒤로가기를 누르면 목록으로 바로 돌아간다.
  try { history.replaceState(null, '', `#/doll/${id}`); } catch { /* file:// 등에서는 무시 */ }
  render();
}

function renderDoll() {
  const doll = store.doll(state.param);
  if (!doll) return;

  content.append(el('h2', 'screen-title', doll.name));

  const stage = el('div', 'photo-stage');

  const previous = store.neighbour(doll.id, -1);
  const next = store.neighbour(doll.id, 1);

  const leftArrow = el('button', 'nav-arrow', '‹');
  leftArrow.disabled = !previous;
  leftArrow.addEventListener('click', () => previous && showDoll(previous.id));

  const photo = el('button', 'photo-box');
  photo.append(thumbNode(doll.id, 'photo'));
  photo.append(el('span', 'photo-hint', store.image(doll.id) ? '사진 변경' : '사진 등록'));
  photo.addEventListener('click', () => pickImageFor(doll.id));

  const rightArrow = el('button', 'nav-arrow', '›');
  rightArrow.disabled = !next;
  rightArrow.addEventListener('click', () => next && showDoll(next.id));

  stage.append(leftArrow, photo, rightArrow);
  content.append(stage);
  content.append(el('p', 'price-under-photo', wonLabel(store.price(doll.id))));

  content.append(makeCounter(doll.id, 'normal', '오늘 예비창고에서 진열대로 올린 개수'));
  content.append(makeCounter(doll.id, 'gwanmul', '관물대에 넣은 개수'));
}

function makeCounter(dollId, kind, note) {
  const wrap = el('div', 'counter-wrap');
  const counter = el('div', 'counter');

  const getter = kind === 'gwanmul' ? store.gwanmulCount : store.count;
  const setter = kind === 'gwanmul' ? store.setGwanmulCount : store.setCount;

  const minus = el('button', 'counter-btn', '−');
  const input = el('input', 'counter-input');
  input.type = 'number';
  input.inputMode = 'numeric';
  input.value = String(getter(dollId));

  const plus = el('button', 'counter-btn', '+');

  const save = (value) => {
    setter(dollId, value);
    input.value = String(getter(dollId));
  };

  minus.addEventListener('click', () => save(getter(dollId) - 1));
  plus.addEventListener('click', () => save(getter(dollId) + 1));
  input.addEventListener('input', () => setter(dollId, input.value));
  input.addEventListener('blur', () => save(input.value));

  counter.append(minus, input, plus);
  wrap.append(counter);
  wrap.append(el('p', 'counter-note', note));
  return wrap;
}

/* ---------- 퇴근 목록 ---------- */

function renderCheckout() {
  const groups = store.changedDolls();

  content.append(el('h2', 'screen-title', '오늘 진열한 인형'));

  // 미니를 뺀 카테고리마다 지출 보기 버튼을 만든다.
  for (const category of CATEGORIES) {
    if (category.id === 'mini') continue;
    const btn = el('button', 'wide-btn checkout-extra', `${category.name} 지출 보기`);
    btn.addEventListener('click', () => go(`spend/${category.id}`));
    content.append(btn);
  }

  const gwanBtn = el('button', 'wide-btn checkout-extra', '관물대 지출 보기');
  gwanBtn.addEventListener('click', () => go('gwanmulSpend'));
  content.append(gwanBtn);

  if (!groups.length) {
    content.append(el('p', 'empty', '오늘 기록된 인형이 없습니다.'));
    return;
  }

  for (const { category, items } of groups) {
    content.append(el('h3', 'group-header', category.name));
    const list = el('div', 'doll-list');
    for (const { doll, gwanmul, total } of items) {
      const row = el('div', 'doll-row static');
      const info = el('div', 'info');
      info.append(el('div', 'name', doll.name));
      const summary = gwanmul
        ? `총 나간 수 ${total} (관물대 수 : ${gwanmul})`
        : `총 나간 수 ${total}`;
      info.append(el('div', 'meta today', summary));
      row.append(info);
      list.append(row);
    }
    content.append(list);
  }
}

// 진열 목록을 '이름 : 총 나간 수' 한 줄씩으로 만든다. 화면과 같은 순서다.
function checkoutCopyText() {
  const lines = [];
  for (const { items } of store.changedDolls()) {
    for (const { doll, total } of items) {
      lines.push(`${doll.name} : ${total}`);
    }
  }
  return lines.join('\n');
}

function copyWithSelection(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top = '0';
  area.style.left = '0';
  area.style.fontSize = '16px';
  document.body.append(area);
  area.focus();
  area.select();
  area.setSelectionRange(0, area.value.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  area.remove();
  return ok;
}

async function copyCheckout() {
  const text = checkoutCopyText();
  if (!text) {
    alert('오늘 기록된 인형이 없습니다.');
    return;
  }

  const count = text.split('\n').length;
  const done = `${count}개를 복사했습니다.`;
  const nativeClip = window.Capacitor
    && window.Capacitor.Plugins
    && window.Capacitor.Plugins.Clipboard;

  // 안드로이드 앱은 네이티브 복사를 먼저 쓴다. 웹은 브라우저 복사를 쓴다.
  if (nativeClip && nativeClip.write) {
    try {
      await nativeClip.write({ string: text });
      alert(done);
      return;
    } catch { /* 아래 방식으로 다시 시도 */ }
  }

  // 클릭 직후라야 되는 방식이므로, 비동기 복사보다 먼저 시도한다.
  if (copyWithSelection(text)) {
    alert(done);
    return;
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      alert(done);
      return;
    } catch { /* 실패 안내 */ }
  }

  alert('복사에 실패했습니다.');
}

function renderSpendRows(items) {
  const list = el('div', 'doll-list');
  for (const { doll, qty, price, amount } of items) {
    const row = el('div', 'doll-row static');
    const info = el('div', 'info');
    info.append(el('div', 'name', doll.name));
    info.append(el('div', 'meta today', `${qty}개 × ${wonLabel(price)} = ${wonLabel(amount)}`));
    row.append(info);
    list.append(row);
  }
  content.append(list);
}

function renderDisplaySpend() {
  const categoryId = state.param;
  const name = store.categoryName(categoryId);
  const items = store.displaySpendDolls(categoryId);

  content.append(el('h2', 'screen-title', `${name} 지출`));

  if (!items.length) {
    content.append(el('p', 'empty', `오늘 진열한 ${name} 인형이 없습니다.`));
    return;
  }

  renderSpendRows(items);
  content.append(el('p', 'spend-total', `총 ${wonLabel(store.displaySpendTotal(categoryId))}`));
}

function renderGwanmulSpend() {
  const groups = store.gwanmulDolls();

  content.append(el('h2', 'screen-title', '관물대 지출'));

  if (!groups.length) {
    content.append(el('p', 'empty', '오늘 관물대에 넣은 인형이 없습니다.'));
    return;
  }

  for (const { category, items } of groups) {
    content.append(el('h3', 'group-header', category.name));
    const list = el('div', 'doll-list');
    for (const { doll, qty, price, amount } of items) {
      const row = el('div', 'doll-row static');
      const info = el('div', 'info');
      info.append(el('div', 'name', doll.name));
      info.append(el('div', 'meta today', `${qty}개 × ${wonLabel(price)} = ${wonLabel(amount)}`));
      row.append(info);
      list.append(row);
    }
    content.append(list);
  }

  content.append(el('p', 'spend-total', `총 ${wonLabel(store.gwanmulSpendTotal())}`));
}

async function doFinish() {
  const yes = await confirmBox('목록을 초기화 할까요?\n되돌릴 수 없습니다!');
  if (!yes) return;
  store.clearCounts();
  go('');
}

/* ---------- 메모 ---------- */

function renderMemo() {
  content.append(el('h2', 'screen-title', '메모'));
  content.append(el('p', 'counter-note', '퇴근해도 지워지지 않습니다. 적는 즉시 저장됩니다.'));

  const area = el('textarea', 'memo-input');
  area.placeholder = '임시 메모';
  area.value = store.memo();
  area.addEventListener('input', () => store.setMemo(area.value));
  content.append(area);
}

/* ---------- 설정 ---------- */

function renderSettings() {
  content.append(el('h2', 'screen-title', '설정'));

  const search = el('input', 'text-input settings-search');
  search.type = 'search';
  search.placeholder = '인형 이름 검색';
  search.autocomplete = 'off';
  search.value = state.settingsQuery;
  content.append(search);

  const add = el('button', 'wide-btn', '+ 인형 추가');
  add.addEventListener('click', () => go('addDoll'));
  content.append(add);

  content.append(el('p', 'counter-note', '인형을 누르면 이름·카테고리·단가·개수를 고칠 수 있습니다. 오른쪽 칸에서 단가만 바로 바꿀 수도 있고, 삭제로 목록에서 뺄 수 있습니다.'));

  const results = el('div');
  content.append(results);

  const paint = () => {
    results.innerHTML = '';
    const query = state.settingsQuery.trim().toLowerCase();
    let shown = 0;

    for (const category of CATEGORIES) {
      const dolls = store.dollsOf(category.id)
        .filter((doll) => !query || doll.name.toLowerCase().includes(query));
      if (!dolls.length) continue;
      shown += dolls.length;
      results.append(el('h3', 'group-header', `${category.name} (${dolls.length}종)`));

      const list = el('div', 'doll-list');
      for (const doll of dolls) {
        const row = el('div', 'doll-row static');

        const pick = el('button', 'row-main');
        pick.append(thumbNode(doll.id, 'thumb'));
        pick.append(el('div', 'name', doll.name));
        pick.addEventListener('click', () => go(`editDoll/${doll.id}`));

        const priceField = el('label', 'price-field');
        const priceInput = el('input', 'price-input');
        priceInput.type = 'number';
        priceInput.inputMode = 'numeric';
        priceInput.min = '0';
        priceInput.value = String(store.price(doll.id));
        const savePrice = () => {
          store.setPrice(doll.id, priceInput.value);
          priceInput.value = String(store.price(doll.id));
        };
        priceInput.addEventListener('input', () => store.setPrice(doll.id, priceInput.value));
        priceInput.addEventListener('blur', savePrice);
        priceField.append(priceInput, el('span', 'unit', '원'));

        const remove = el('button', 'danger-btn', '삭제');
        remove.addEventListener('click', async () => {
          const yes = await confirmBox(`'${doll.name}'을(를) 목록에서 지울까요?\n되돌릴 수 없습니다!`);
          if (!yes) return;
          store.removeDoll(doll.id);
          render();
        });

        row.append(pick, priceField, remove);
        list.append(row);
      }
      results.append(list);
    }

    if (!shown) {
      results.append(el('p', 'empty', query ? '검색 결과가 없습니다.' : '등록된 인형이 없습니다.'));
    }
  };

  search.addEventListener('input', () => {
    state.settingsQuery = search.value;
    paint();
  });
  paint();
}

function numberField(value) {
  const input = el('input', 'text-input');
  input.type = 'number';
  input.inputMode = 'numeric';
  input.min = '0';
  input.value = String(value);
  input.placeholder = '0';
  return input;
}

function categorySelect(selectedId) {
  const select = el('select', 'text-input');
  for (const category of CATEGORIES) {
    const option = el('option', null, category.name);
    option.value = category.id;
    if (category.id === selectedId) option.selected = true;
    select.append(option);
  }
  return select;
}

function renderAddDoll() {
  content.append(el('h2', 'screen-title', '인형 추가'));

  const form = el('div', 'form');

  form.append(el('label', 'field-label', '이름'));
  const nameInput = el('input', 'text-input');
  nameInput.type = 'text';
  nameInput.placeholder = '예) 맥그로우 점보';
  form.append(nameInput);

  form.append(el('label', 'field-label', '카테고리'));
  const select = categorySelect(null);
  form.append(select);

  form.append(el('label', 'field-label', '단가'));
  const priceInput = numberField(0);
  form.append(priceInput);

  const submit = el('button', 'wide-btn primary', '추가하기');
  submit.addEventListener('click', () => {
    const name = nameInput.value.trim();
    if (!name) {
      alert('이름을 입력해 주세요.');
      nameInput.focus();
      return;
    }
    if (store.nameTaken(name, select.value)) {
      alert('그 카테고리에 같은 이름의 인형이 이미 있습니다.');
      nameInput.focus();
      return;
    }
    store.addDoll(name, select.value, priceInput.value);
    goBack();
  });
  form.append(submit);

  content.append(form);
}

function renderEditDoll() {
  const doll = store.doll(state.param);
  if (!doll) return;

  content.append(el('h2', 'screen-title', '인형 수정'));

  const photo = el('button', 'wide-btn edit-photo');
  photo.append(thumbNode(doll.id, 'thumb'));
  photo.append(el('span', null, store.image(doll.id) ? '사진 변경' : '사진 등록'));
  photo.addEventListener('click', () => pickImageFor(doll.id));
  content.append(photo);
  content.append(el('p', 'counter-note', '사진은 고르는 즉시 저장됩니다. 아래 칸은 저장하기를 눌러야 바뀝니다.'));

  const form = el('div', 'form');

  form.append(el('label', 'field-label', '이름'));
  const nameInput = el('input', 'text-input');
  nameInput.type = 'text';
  nameInput.value = doll.name;
  form.append(nameInput);

  form.append(el('label', 'field-label', '카테고리'));
  const select = categorySelect(doll.category);
  form.append(select);

  form.append(el('label', 'field-label', '단가'));
  const priceInput = numberField(store.price(doll.id));
  form.append(priceInput);

  form.append(el('label', 'field-label', '오늘 진열대로 올린 개수'));
  const countInput = numberField(store.count(doll.id));
  form.append(countInput);

  form.append(el('label', 'field-label', '관물대에 넣은 개수'));
  const gwanInput = numberField(store.gwanmulCount(doll.id));
  form.append(gwanInput);

  const submit = el('button', 'wide-btn primary', '저장하기');
  submit.addEventListener('click', () => {
    const name = nameInput.value.trim();
    if (!name) {
      alert('이름을 입력해 주세요.');
      nameInput.focus();
      return;
    }
    if (store.nameTaken(name, select.value, doll.id)) {
      alert('그 카테고리에 같은 이름의 인형이 이미 있습니다.');
      nameInput.focus();
      return;
    }
    store.updateDoll(doll.id, { name, category: select.value, price: priceInput.value });
    store.setCount(doll.id, countInput.value);
    store.setGwanmulCount(doll.id, gwanInput.value);
    goBack();
  });
  form.append(submit);

  const remove = el('button', 'wide-btn danger', '이 인형 삭제');
  remove.addEventListener('click', async () => {
    const yes = await confirmBox(`'${doll.name}'을(를) 목록에서 지울까요?\n되돌릴 수 없습니다!`);
    if (!yes) return;
    store.removeDoll(doll.id);
    goBack();
  });
  form.append(remove);

  content.append(form);
}

/* ---------- 렌더 ---------- */

function render() {
  content.innerHTML = '';
  content.scrollTop = 0;
  clearIndexRail();

  const isHome = state.screen === 'home';

  // 메인메뉴에는 위아래 바가 없고, 그 안쪽 화면에서만 나온다.
  topbar.hidden = isHome;
  bottombar.hidden = isHome;
  helpBtn.hidden = !isHome;
  content.classList.toggle('home-content', isHome);

  searchBtn.hidden = !['categories', 'dolls', 'doll'].includes(state.screen);
  copyBtn.hidden = state.screen !== 'checkout';
  finishBtn.hidden = state.screen !== 'checkout';

  // 우측 하단 버튼: 메인메뉴에서는 설정, 인형 목록에서는 보기 방식 전환
  if (isHome) {
    fab.hidden = false;
    fab.className = 'fab at-home';
    fab.textContent = '⚙';
    fab.setAttribute('aria-label', '설정');
  } else if (state.screen === 'dolls') {
    fab.hidden = false;
    fab.className = 'fab wide';
    fab.textContent = state.viewMode === 'album' ? '목록형' : '앨범형';
    fab.setAttribute('aria-label', '보기 방식 변경');
  } else {
    fab.hidden = true;
  }

  if (state.screen === 'categories') renderCategories();
  else if (state.screen === 'dolls') renderDolls();
  else if (state.screen === 'doll') renderDoll();
  else if (state.screen === 'search') renderSearch();
  else if (state.screen === 'checkout') renderCheckout();
  else if (state.screen === 'spend') renderDisplaySpend();
  else if (state.screen === 'gwanmulSpend') renderGwanmulSpend();
  else if (state.screen === 'memo') renderMemo();
  else if (state.screen === 'settings') renderSettings();
  else if (state.screen === 'addDoll') renderAddDoll();
  else if (state.screen === 'editDoll') renderEditDoll();
  else renderHome();

  restoreScroll();
}

/* ---------- 이벤트 ---------- */

backBtn.addEventListener('click', goBack);
homeBtn.addEventListener('click', () => go(''));
searchBtn.addEventListener('click', () => {
  state.searchFrom = 'list';
  go('search');
});
copyBtn.addEventListener('click', copyCheckout);
finishBtn.addEventListener('click', doFinish);

fab.addEventListener('click', () => {
  if (state.screen === 'home') {
    go('settings');
    return;
  }
  delete scrollMemory['dolls:' + state.param];
  state.viewMode = state.viewMode === 'album' ? 'list' : 'album';
  store.setViewMode(state.viewMode);
  render();
});

helpBtn.addEventListener('click', openGuide);
guideSkip.addEventListener('click', closeGuide);
guideNext.addEventListener('click', () => {
  if (guideIndex >= GUIDE_PAGES.length - 1) {
    closeGuide();
    return;
  }
  guideIndex += 1;
  paintGuide();
});

photoSheet.addEventListener('click', (event) => {
  if (event.target === photoSheet) photoCancel.click();
});

window.addEventListener('hashchange', () => {
  applyHash();
  render();
});

async function boot() {
  await store.ready;
  applyHash();
  render();
  if (!store.seenManual()) openGuide();
}

boot();

// 핸드폰 자체 뒤로가기 = 앱 안 뒤로가기. 메인에서만 앱을 종료한다.
const App = nativeApp();
if (App && App.addListener) {
  App.addListener('backButton', handleSystemBack);
}
