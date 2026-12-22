// ================= FIREBASE KONFİQURASİYASI =================
const firebaseConfig = {
  apiKey: "AIzaSyB9MDyfWS9c6G9kdVLvgSmp-zMwSxQdafk",
  authDomain: "dilcate-57cda.firebaseapp.com",
  projectId: "dilcate-57cda",
  storageBucket: "dilcate-57cda.firebasestorage.app",
  messagingSenderId: "999069826800",
  appId: "1:999069826800:web:ca82b4fae58fe2c1e70c35",
  measurementId: "G-VDRCSFCG1K"
};

// EmailJS — 6 rəqəmli kodun real e-poçtla göndərilməsi üçün (istəyə bağlı)
const EMAILJS_CONFIG = {
  serviceId: "",
  templateId: "",
  publicKey: ""
};

const ADMIN_AVATAR = '🦝';
const GUEST_AVATAR = '👤';

const baseIcons = (typeof siteThemeConfig !== 'undefined' && siteThemeConfig.icons)
  ? { ...siteThemeConfig.icons }
  : {
      xp: '🔥', community: '🏆', streak: '🔥', xpStat: '⭐',
      learned: '📚', tasks: '📝', lock: '🔒', crown: '👑',
      friends: '👥', chat: '💬', sound: '🔊', avatar: GUEST_AVATAR
    };

let state = {
  theme: 'day',
  isLoggedIn: false,
  isAdmin: false,
  emailVerified: false,
  userUid: null,
  // Qeydiyyat məlumatları
  firstName: '',
  lastName: '',
  birthDate: '',
  nickname: '',
  userName: '',
  userEmail: '',
  xp: 0,
  streak: 1,
  tasksDone: 0,
  avatar: GUEST_AVATAR,
  _prevAvatar: GUEST_AVATAR,
  logoDayData: '',
  logoNightData: '',
  logoDayPath: (typeof siteThemeConfig !== 'undefined' ? siteThemeConfig.logoDayFile : 'logo-day.png'),
  logoNightPath: (typeof siteThemeConfig !== 'undefined' ? siteThemeConfig.logoNightFile : 'logo-night.png'),
  icons: { ...baseIcons },
  siteTitle: 'dilcate',
  customDayBg: '#ffeaf4',
  customNightBg: '#13203f',
  lastLoginDate: new Date().toDateString(),
  activityLog: [],
  lessons: [],
  deletedLessonIds: JSON.parse(localStorage.getItem('dilcate_deleted_lessons')) || [],
  words: JSON.parse(localStorage.getItem('dilcate_words')) || defaultWords,
  stories: [],
  users: JSON.parse(localStorage.getItem('dilcate_users')) || [],
  friends: JSON.parse(localStorage.getItem('dilcate_friends')) || [],
  messages: JSON.parse(localStorage.getItem('dilcate_messages')) || [],
  sharedImages: JSON.parse(localStorage.getItem('dilcate_shared_images')) || [],
  guestbook: JSON.parse(localStorage.getItem('dilcate_guestbook')) || [
    { id: 'gb1', name: 'Mochi 🐱', text: '안녕! dilcate saytına xoş gəlmisən! 🎀', time: 'Demo' }
  ],
  answeredTestIds: JSON.parse(localStorage.getItem('dilcate_answered_tests')) || [],
  currentLessonId: 'elifba',
  currentStoryId: null,
  footerPanel: 'about',
  dictMode: 'grid',
  dictFilter: 'all',
  flashcardIndex: 0,
  activeChatUserId: null,
  communityTab: 'board',
  testTransitioning: false
};

let editingLessonId = null;
let activeWordEl = null;
let avatarClickCount = 0;
let avatarClickTimer = null;

// ================= FIREBASE BAŞLATMA =================
let fb = null;
let fbReadyResolve;
const fbReady = new Promise(r => { fbReadyResolve = r; });

async function initFirebase() {
  try {
    const { initializeApp } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js");
    const {
      getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut,
      createUserWithEmailAndPassword, signInWithEmailAndPassword,
      sendEmailVerification, sendPasswordResetEmail, updateProfile, reload
    } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
    const {
      getFirestore, doc, getDoc, setDoc, updateDoc, collection, addDoc,
      onSnapshot, query, orderBy, serverTimestamp, increment, arrayUnion, arrayRemove
    } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");

    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const db = getFirestore(app);
    const provider = new GoogleAuthProvider();

    fb = {
      app, auth, db, provider,
      signInWithPopup, onAuthStateChanged, signOut,
      createUserWithEmailAndPassword, signInWithEmailAndPassword,
      sendEmailVerification, sendPasswordResetEmail, updateProfile, reload,
      doc, getDoc, setDoc, updateDoc, collection, addDoc,
      onSnapshot, query, orderBy, serverTimestamp, increment, arrayUnion, arrayRemove
    };
    fbReadyResolve(fb);

    onAuthStateChanged(auth, handleFirebaseUser);
    listenGlobalState();
    listenUsers();
  } catch (err) {
    console.error("Firebase init xətası:", err);
    fbReadyResolve(null);
  }
}

function getDisplayNameFromState() {
  if (state.nickname) return state.nickname;
  const full = `${state.firstName || ''} ${state.lastName || ''}`.trim();
  if (full) return full;
  if (state.userEmail) return state.userEmail.split('@')[0];
  return 'İstifadəçi';
}

async function handleFirebaseUser(user) {
  if (!user) {
    state.isLoggedIn = false;
    state.userUid = null;
    state.emailVerified = false;
    state.firstName = '';
    state.lastName = '';
    state.birthDate = '';
    state.nickname = '';
    state.userName = '';
    state.userEmail = '';
    state.xp = 0;
    state.streak = 1;
    state.tasksDone = 0;
    state.avatar = GUEST_AVATAR;
    renderAvatar(state.avatar);
    renderProfile();
    renderCommunity();
    updateHeaderXP();
    return;
  }

  state.isLoggedIn = true;
  state.userUid = user.uid;
  state.userEmail = user.email || '';

  let appEmailVerified = false;

  try {
    const uRef = fb.doc(fb.db, 'users', user.uid);
    const snap = await fb.getDoc(uRef);
    const today = new Date().toDateString();
    const nowStr = 'Bugün ' + new Date().toLocaleTimeString('az-AZ', { hour: '2-digit', minute: '2-digit' });

    if (!snap.exists()) {
      const googleName = user.displayName || '';
      const parts = googleName.split(' ');
      state.firstName = parts[0] || '';
      state.lastName = parts.slice(1).join(' ') || '';
      state.nickname = googleName || (user.email ? user.email.split('@')[0] : 'İstifadəçi');
      state.birthDate = '';
      state.userName = state.nickname;

      const newDoc = {
        uid: user.uid,
        firstName: state.firstName,
        lastName: state.lastName,
        birthDate: state.birthDate,
        nickname: state.nickname,
        name: state.nickname,
        email: state.userEmail,
        avatar: user.photoURL || GUEST_AVATAR,
        xp: state.xp || 0,
        streak: state.streak || 1,
        tasksDone: 0,
        lastLoginDate: today,
        lastLogin: nowStr,
        friends: [],
        answeredTestIds: state.answeredTestIds || [],
        emailCodeVerified: false,
        createdAt: fb.serverTimestamp()
      };
      await fb.setDoc(uRef, newDoc);
      state.avatar = newDoc.avatar;
    } else {
      const d = snap.data();
      state.firstName = d.firstName || '';
      state.lastName = d.lastName || '';
      state.birthDate = d.birthDate || '';
      state.nickname = d.nickname || d.name || (user.email ? user.email.split('@')[0] : 'İstifadəçi');
      state.userName = state.nickname;
      state.xp = d.xp ?? state.xp;
      state.streak = d.streak ?? state.streak;
      state.tasksDone = d.tasksDone ?? state.tasksDone;
      state.avatar = d.avatar || user.photoURL || GUEST_AVATAR;
      state.friends = Array.isArray(d.friends) ? d.friends : [];
      state.answeredTestIds = Array.isArray(d.answeredTestIds) ? d.answeredTestIds : state.answeredTestIds;
      appEmailVerified = !!d.emailCodeVerified;

      if (d.lastLoginDate !== today) {
        state.streak = (d.streak || 1) + 1;
        state.xp = (d.xp || 0) + 10;
        state.lastLoginDate = today;
        state.activityLog.unshift(`${today} — Gündəlik giriş bonusu (+10 XP)`);
        await fb.updateDoc(uRef, {
          streak: state.streak,
          xp: fb.increment(10),
          lastLoginDate: today,
          lastLogin: nowStr,
          name: state.userName,
          avatar: state.avatar
        });
      } else {
        await fb.updateDoc(uRef, { lastLogin: nowStr });
      }
    }
  } catch (e) {
    console.warn("Firestore user oxunmadı:", e);
  }

  const isGoogle = user.providerData && user.providerData.some(p => p.providerId === 'google.com');
  const isVerified = isGoogle || user.emailVerified || appEmailVerified;
  state.emailVerified = isVerified;

  renderAvatar(state.avatar);
  renderProfile();
  renderCommunity();
  updateHeaderXP();
  saveState(false);

  if (!isVerified) {
    document.getElementById('authModal').classList.add('open');
    showVerifyPanel(user.email);
    setAuthMsg('📧 E-poçtunuzu təsdiqləyin. Linkə klikləyin və ya kodu daxil edin.', '#b45309');
  } else {
    closeModal('authModal');
    showToast(`👋 Xoş gəldiniz, ${state.nickname || state.userName}!`);
  }
}

function listenGlobalState() {
  if (!fb || !fb.db) return;
  fb.onSnapshot(fb.doc(fb.db, 'globalState', 'main'), (snap) => {
    if (snap.exists()) {
      applyRemoteData(snap.data());
      const el = document.getElementById('cloudSyncStatus');
      if (el) el.textContent = 'Firestore Canlı ✅';
    }
  });
}

function listenUsers() {
  if (!fb || !fb.db) return;
  fb.onSnapshot(fb.collection(fb.db, 'users'), (snap) => {
    const arr = [];
    snap.forEach(docSnap => {
      const d = docSnap.data();
      arr.push({ id: docSnap.id, ...d });
    });
    if (arr.length > 0) {
      state.users = arr;
      renderCommunity();
      renderProfile();
      if (state.footerPanel === 'projects') renderFooterPanel();
    }
  });
}

// ================= KOPYALAMA =================
function copyTextSafe(text, label) {
  const str = String(text || '');
  if (!str) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(str).then(() => {
      showToast(`📋 Kopyalandı: ${label || str.slice(0, 30)}`);
    }).catch(() => fallbackCopy(str, label));
  } else {
    fallbackCopy(str, label);
  }
}

function fallbackCopy(str, label) {
  const ta = document.createElement('textarea');
  ta.value = str;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast(`📋 Kopyalandı: ${label || str.slice(0, 30)}`);
  } catch (e) {
    showToast('❌ Kopyalanmadı');
  }
  ta.remove();
}

function copyLessonInfo() {
  const lesson = state.lessons.find(l => l.id === state.currentLessonId) || state.lessons[0];
  if (!lesson) return;
  const text = `${lesson.title} (${lesson.koTitle || ''})\n${lesson.desc}\n\n${lesson.cards.join(', ')}`;
  copyTextSafe(text, lesson.title);
}

// ================= SEHRLİ TOZ =================
let dustParticles = [];
let dustCtx = null;
let dustCanvas = null;
let dustAnimId = null;

function initMagicDust() {
  dustCanvas = document.getElementById('magicDustCanvas');
  if (!dustCanvas) return;
  dustCtx = dustCanvas.getContext('2d');
  resizeDustCanvas();
  window.addEventListener('resize', resizeDustCanvas);

  const count = 28;
  dustParticles = [];
  for (let i = 0; i < count; i++) {
    dustParticles.push({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 0.9 + Math.random() * 1.2,
      vx: (Math.random() - 0.5) * 0.08,
      vy: -(0.03 + Math.random() * 0.12),
      phase: Math.random() * Math.PI * 2,
      speed: 0.004 + Math.random() * 0.008,
      waveAmp: 0.15 + Math.random() * 0.35,
      star: Math.random() < 0.22
    });
  }
  animateDust();
}

function resizeDustCanvas() {
  if (!dustCanvas) return;
  dustCanvas.width = window.innerWidth;
  dustCanvas.height = window.innerHeight;
}

function animateDust() {
  if (!dustCtx || !dustCanvas) return;
  const w = dustCanvas.width;
  const h = dustCanvas.height;
  dustCtx.clearRect(0, 0, w, h);
  const isDark = document.body.classList.contains('dark-mode');
  const t = performance.now();

  for (let layer = 0; layer < 2; layer++) {
    const baseY = h * (0.28 + layer * 0.34);
    dustCtx.beginPath();
    for (let x = 0; x <= w; x += 34) {
      const y = baseY
        + Math.sin(x * 0.0032 + t * 0.00038 + layer * 1.8) * 34
        + Math.cos(x * 0.0016 + t * 0.00025 + layer) * 16;
      if (x === 0) dustCtx.moveTo(x, y);
      else dustCtx.lineTo(x, y);
    }
    dustCtx.lineWidth = 18 + layer * 6;
    dustCtx.strokeStyle = isDark
      ? `rgba(160, 130, 255, ${0.05 + layer * 0.015})`
      : `rgba(220, 180, 255, ${0.09 + layer * 0.015})`;
    dustCtx.shadowColor = isDark ? 'rgba(192,132,252,0.28)' : 'rgba(220,190,255,0.4)';
    dustCtx.shadowBlur = 14;
    dustCtx.stroke();
  }

  const baseRgb = isDark ? '210, 200, 255' : '255, 245, 255';
  dustParticles.forEach(p => {
    p.phase += p.speed;
    p.x += p.vx + Math.sin(p.phase) * p.waveAmp * 0.3;
    p.y += p.vy;
    if (p.y < -24) { p.y = h + 24; p.x = Math.random() * w; }
    if (p.x < -24) p.x = w + 24;
    if (p.x > w + 24) p.x = -24;

    const twinkle = 0.12 + 0.30 * (0.5 + 0.5 * Math.sin(p.phase * 1.2));
    dustCtx.beginPath();
    dustCtx.fillStyle = `rgba(${baseRgb}, ${twinkle.toFixed(2)})`;
    dustCtx.shadowColor = isDark
      ? `rgba(192,132,252,${(twinkle * 0.7).toFixed(2)})`
      : `rgba(255,255,255,${(twinkle * 0.65).toFixed(2)})`;
    dustCtx.shadowBlur = p.star ? 7 : 4;

    if (p.star) {
      const s = p.r * 2.2;
      dustCtx.moveTo(p.x, p.y - s);
      dustCtx.lineTo(p.x + s * 0.3, p.y - s * 0.3);
      dustCtx.lineTo(p.x + s, p.y);
      dustCtx.lineTo(p.x + s * 0.3, p.y + s * 0.3);
      dustCtx.lineTo(p.x, p.y + s);
      dustCtx.lineTo(p.x - s * 0.3, p.y + s * 0.3);
      dustCtx.lineTo(p.x - s, p.y);
      dustCtx.lineTo(p.x - s * 0.3, p.y - s * 0.3);
      dustCtx.closePath();
      dustCtx.fill();
    } else {
      dustCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      dustCtx.fill();
    }
  });
  dustAnimId = requestAnimationFrame(animateDust);
}

// ================= KÖMƏKÇİLƏR =================
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
}
function escapeAttr(str) { return escapeHtml(str).replace(/\n/g, ' '); }

function compressImageFile(file, maxDim, cb) {
  const reader = new FileReader();
  reader.onload = ev => {
    const img = new Image();
    img.onload = () => {
      let w = img.width, h = img.height;
      if (w > maxDim || h > maxDim) {
        const ratio = Math.min(maxDim / w, maxDim / h);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      cb(canvas.toDataURL('image/png'));
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function buildMergedLessons(staticLessons, savedLessons, deletedIds) {
  const delSet = new Set(deletedIds || []);
  const savedMap = new Map((savedLessons || []).map(l => [l.id, l]));
  const merged = [];
  staticLessons.forEach(sl => {
    if (delSet.has(sl.id)) return;
    if (savedMap.has(sl.id) && savedMap.get(sl.id).updatedInUi) {
      merged.push(savedMap.get(sl.id));
      savedMap.delete(sl.id);
    } else merged.push(sl);
  });
  savedMap.forEach((val, key) => {
    if (delSet.has(key)) return;
    if (!merged.find(m => m.id === key)) merged.push(val);
  });
  (savedLessons || []).forEach(sl => {
    if (delSet.has(sl.id)) return;
    const idx = merged.findIndex(m => m.id === sl.id);
    if (idx !== -1 && sl.updatedInUi) merged[idx] = sl;
    else if (idx === -1) merged.push(sl);
  });
  return merged.length ? merged : staticLessons;
}

function mergeStaticLessons() {
  const saved = JSON.parse(localStorage.getItem('dilcate_lessons')) || [];
  state.lessons = buildMergedLessons(defaultLessons, saved, state.deletedLessonIds);
}

function mergeStaticStories() {
  const saved = JSON.parse(localStorage.getItem('dilcate_stories')) || [];
  const valid = saved.filter(s =>
    s && s.title && String(s.title).trim().toLowerCase() !== 'b' &&
    s.content && String(s.content).trim() !== 'b' && String(s.content).trim() !== ''
  );
  state.stories = valid.length ? valid : (typeof defaultStories !== 'undefined' ? defaultStories : []);
  if (!state.stories.find(s => s.id === state.currentStoryId)) {
    state.currentStoryId = state.stories[0]?.id || null;
  }
}

function applyLogoForTheme() {
  const img = document.getElementById('themeLogoImg');
  const fallback = document.getElementById('logoArtFallback');
  if (!img || !fallback) return;
  const isDark = state.theme === 'dark';
  const source = isDark
    ? (state.logoNightData || state.logoNightPath || 'logo-night.png')
    : (state.logoDayData || state.logoDayPath || 'logo-day.png');
  img.onload = () => { img.style.display = 'block'; fallback.style.display = 'none'; };
  img.onerror = () => { img.style.display = 'none'; fallback.style.display = 'block'; };
  img.src = source;
}

function handleLogoError() {
  const img = document.getElementById('themeLogoImg');
  const fallback = document.getElementById('logoArtFallback');
  if (img) img.style.display = 'none';
  if (fallback) fallback.style.display = 'block';
}

function applyIcons() {
  document.querySelectorAll('[data-emoji]').forEach(el => {
    const key = el.dataset.emoji;
    if (state.icons && state.icons[key]) el.textContent = state.icons[key];
  });
}

// ================= ALT FOOTER =================
function openFooterPanel(name) {
  state.footerPanel = name;
  document.querySelectorAll('.star-item').forEach(li => {
    li.classList.toggle('active', li.dataset.footerPanel === name);
  });
  renderFooterPanel();
}

function renderFooterPanel() {
  const box = document.getElementById('footerContentPanel');
  if (!box) return;
  const panel = state.footerPanel || 'about';

  if (panel === 'about') {
    box.innerHTML = `
      <div class="footer-section-title">🎀 Haqqında — dilcate</div>
      <div class="footer-text">
        <b>dilcate</b> Koreya dilini (한글) əyləncəli və 3D çevrilən kartlarla öyrənmək üçün platformadır.
      </div>
      <div class="footer-badges">
        <span class="footer-badge">🇰🇷 Hangul & TOPIK</span>
        <span class="footer-badge">🎀 Kawaii dizayn</span>
        <span class="footer-badge">☁️ Firebase sinxron</span>
        <span class="footer-badge">✨ 3D Flip Kartlar</span>
      </div>
    `;
  } else if (panel === 'contact') {
    box.innerHTML = `
      <div class="footer-section-title">✦ Əlaqə</div>
      <div class="contact-grid">
        <div class="contact-card">
          <b>📧 E-poçt</b>
          <span>koreanlang@github.io</span>
          <button class="btn-soft" onclick="copyTextSafe('koreanlang@github.io', 'E-poçt')">📋 Kopyala</button>
        </div>
        <div class="contact-card">
          <b>🐙 GitHub</b>
          <span>github.com/koreanlang/Korean-language-learn</span>
          <button class="btn-soft" onclick="copyTextSafe('https://github.com/koreanlang/Korean-language-learn', 'GitHub')">📋 Kopyala</button>
        </div>
      </div>
    `;
  } else if (panel === 'links') {
    box.innerHTML = `
      <div class="footer-section-title">✦ Faydalı Linklər</div>
      <div class="links-grid">
        <div class="link-card"><b>📚 TOPIK</b><span>topik.go.kr</span><a href="https://www.topik.go.kr" target="_blank" rel="noopener"><button class="btn-primary">Aç ↗</button></a></div>
        <div class="link-card"><b>🔤 Naver Lüğət</b><span>dict.naver.com</span><a href="https://dict.naver.com" target="_blank" rel="noopener"><button class="btn-primary">Aç ↗</button></a></div>
        <div class="link-card"><b>🤖 Papago</b><span>papago.naver.com</span><a href="https://papago.naver.com" target="_blank" rel="noopener"><button class="btn-primary">Aç ↗</button></a></div>
      </div>
    `;
  } else if (panel === 'projects') {
    const onlineUsers = state.users.length || 0;
    const knownWords = state.words.filter(w => w.status === 'known').length;
    const now = new Date().toLocaleTimeString('az-AZ', { hour: '2-digit', minute: '2-digit' });
    box.innerHTML = `
      <div class="footer-section-title">★ Layihələr & Live Status</div>
      <div class="links-grid">
        <div class="link-card"><b>📡 Live Status</b><span>Vaxt: ${now}</span><span class="letter-sub">İstifadəçi: ${onlineUsers}</span></div>
        <div class="link-card"><b>📖 Sözlər</b><span>${knownWords} / ${state.words.length} mənimsənilib</span><span class="letter-sub">Dərslər: ${state.lessons.length}</span></div>
        <div class="link-card"><b>🚀 Layihələr</b><span>• dilcate PWA</span><span>• 3D Kart & Lilac Rəf</span></div>
      </div>
    `;
  } else if (panel === 'guestbook') {
    const items = (state.guestbook || []).slice(0, 20).map(g => `
      <div class="guestbook-item">
        <b>${escapeHtml(g.name || 'Qonaq')}</b> <span class="letter-sub">(${escapeHtml(g.time || '')})</span><br>
        ${escapeHtml(g.text || '')}
      </div>
    `).join('');
    box.innerHTML = `
      <div class="footer-section-title">✦ Qonaq Dəftəri</div>
      <div class="guestbook-form">
        <input type="text" id="guestbookName" placeholder="Adınız" style="max-width:160px;">
        <input type="text" id="guestbookText" placeholder="Mesajınız..." style="flex:1; min-width:160px;">
        <button class="btn-primary" onclick="addGuestbookEntry()">Göndər</button>
      </div>
      <div class="guestbook-list">${items || '<div class="letter-sub">Hələ qeyd yoxdur ✨</div>'}</div>
    `;
  }
}

function addGuestbookEntry() {
  const nameInput = document.getElementById('guestbookName');
  const textInput = document.getElementById('guestbookText');
  const text = textInput ? textInput.value.trim() : '';
  if (!text) return showToast('Mesaj yazın!');
  const name = (nameInput && nameInput.value.trim()) || state.nickname || state.firstName || 'Qonaq';

  const entry = {
    id: 'gb_' + Date.now(),
    name, text,
    time: new Date().toLocaleTimeString('az-AZ', { hour: '2-digit', minute: '2-digit' })
  };
  state.guestbook.unshift(entry);
  if (state.guestbook.length > 30) state.guestbook = state.guestbook.slice(0, 30);
  saveState(true);
  renderFooterPanel();
}

// ================= BAŞLATMA =================
function initApp() {
  // Köhnə "Qonaq" və köhnə "A" dərs məlumatlarını təmizlə
  const savedOld = JSON.parse(localStorage.getItem('dilcate_user') || 'null');
  if (savedOld && (savedOld.userName === 'Qonaq' || !savedOld.firstName)) {
    localStorage.removeItem('dilcate_user');
  }
  const savedLessonsCheck = JSON.parse(localStorage.getItem('dilcate_lessons') || '[]');
  const hasOldA = savedLessonsCheck.some(l => Array.isArray(l.cards) && l.cards.some(c => String(c).trim() === 'A'));
  if (hasOldA || localStorage.getItem('dilcate_migrated_v9') !== 'yes') {
    localStorage.removeItem('dilcate_lessons');
    localStorage.removeItem('dilcate_deleted_lessons');
    localStorage.setItem('dilcate_migrated_v9', 'yes');
  }

  const saved = JSON.parse(localStorage.getItem('dilcate_user'));
  if (saved) {
    // Yalnız tema/loqo/emojiləri bərpa et, istifadəçi kimliyini Firebase idarə edir
    state.theme = saved.theme || state.theme;
    state.customDayBg = saved.customDayBg || state.customDayBg;
    state.customNightBg = saved.customNightBg || state.customNightBg;
    state.icons = { ...baseIcons, ...(saved.icons || {}) };
    state.logoDayData = saved.logoDayData || '';
    state.logoNightData = saved.logoNightData || '';
    state.logoDayPath = saved.logoDayPath || state.logoDayPath;
    state.logoNightPath = saved.logoNightPath || state.logoNightPath;
    state.siteTitle = saved.siteTitle || state.siteTitle;
  }

  state.isLoggedIn = false;
  state.userUid = null;
  state.emailVerified = false;
  state.firstName = '';
  state.lastName = '';
  state.birthDate = '';
  state.nickname = '';
  state.userName = '';
  state.userEmail = '';
  state.xp = 0;
  state.streak = 1;
  state.tasksDone = 0;
  state.avatar = GUEST_AVATAR;
  state.isAdmin = false;
  document.body.classList.remove('admin-mode');

  mergeStaticLessons();
  mergeStaticStories();
  initWordTooltip();
  initMagicDust();
  initFirebase();

  renderAvatar(state.avatar);

  if (state.siteTitle) document.getElementById('siteTitleText').textContent = state.siteTitle;
  if (state.customDayBg) document.documentElement.style.setProperty('--bg-main', state.customDayBg);
  if (state.theme === 'dark') {
    document.body.classList.add('dark-mode');
    document.getElementById('themeToggleBtn').textContent = '🌙';
    if (state.customNightBg) document.documentElement.style.setProperty('--bg-main', state.customNightBg);
  }

  applyIcons();
  applyLogoForTheme();
  renderSidebar('lessons');
  renderLesson();
  renderDictionary();
  renderStories();
  loadTestQuestion();
  renderProfile();
  renderCommunity();
  renderGallery();
  renderFooterPanel();
  updateHeaderXP();

  window.addEventListener('scroll', hideWordTooltip, true);
  window.addEventListener('resize', hideWordTooltip);
  window.addEventListener('keydown', e => {
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') openAdminPinModal();
  });
}

function saveState(syncCloud = true) {
  const safeToSave = {
    ...state, isAdmin: false, isLoggedIn: false, userUid: null,
    avatar: (!state.isAdmin && state.avatar === ADMIN_AVATAR) ? GUEST_AVATAR : state.avatar
  };
  localStorage.setItem('dilcate_user', JSON.stringify(safeToSave));
  localStorage.setItem('dilcate_lessons', JSON.stringify(state.lessons));
  localStorage.setItem('dilcate_deleted_lessons', JSON.stringify(state.deletedLessonIds));
  localStorage.setItem('dilcate_words', JSON.stringify(state.words));
  localStorage.setItem('dilcate_stories', JSON.stringify(state.stories));
  localStorage.setItem('dilcate_users', JSON.stringify(state.users));
  localStorage.setItem('dilcate_friends', JSON.stringify(state.friends));
  localStorage.setItem('dilcate_messages', JSON.stringify(state.messages));
  localStorage.setItem('dilcate_shared_images', JSON.stringify(state.sharedImages));
  localStorage.setItem('dilcate_guestbook', JSON.stringify(state.guestbook));
  localStorage.setItem('dilcate_answered_tests', JSON.stringify(state.answeredTestIds));

  if (syncCloud && state.isAdmin) syncToCloud();
}

// ================= FIRESTORE SİNXRON =================
async function syncToCloud() {
  const payload = {
    lessons: state.lessons,
    deletedLessonIds: state.deletedLessonIds,
    words: state.words,
    stories: state.stories,
    sharedImages: state.sharedImages,
    guestbook: state.guestbook,
    logoDayData: state.logoDayData,
    logoNightData: state.logoNightData,
    logoDayPath: state.logoDayPath,
    logoNightPath: state.logoNightPath,
    icons: state.icons,
    siteTitle: state.siteTitle,
    customDayBg: state.customDayBg,
    customNightBg: state.customNightBg,
    updatedAt: Date.now()
  };
  const f = await fbReady;
  if (f && f.db) {
    try {
      await f.setDoc(f.doc(f.db, 'globalState', 'main'), payload);
      const el = document.getElementById('cloudSyncStatus');
      if (el) el.textContent = 'Firestore yazıldı ✅';
    } catch (err) {
      console.warn('Firestore sync xətası:', err);
    }
  }
}

function manualCloudSync() {
  if (!state.isAdmin) return;
  syncToCloud().then(() => showToast('☁️ Dəyişikliklər Firestore-a yazıldı!'));
}

function applyRemoteData(data) {
  if (!data || typeof data !== 'object') return;
  if (Array.isArray(data.deletedLessonIds)) state.deletedLessonIds = data.deletedLessonIds;
  if (Array.isArray(data.lessons)) {
    state.lessons = buildMergedLessons(defaultLessons, data.lessons, state.deletedLessonIds);
  }
  if (Array.isArray(data.words) && data.words.length > 0) state.words = data.words;
  if (Array.isArray(data.stories) && data.stories.length > 0) {
    state.stories = data.stories;
    if (!state.stories.find(s => s.id === state.currentStoryId)) {
      state.currentStoryId = state.stories[0]?.id || null;
    }
  }
  if (Array.isArray(data.sharedImages)) {
    state.sharedImages = data.sharedImages;
    renderGallery();
  }
  if (Array.isArray(data.guestbook)) {
    state.guestbook = data.guestbook;
    if (state.footerPanel === 'guestbook') renderFooterPanel();
  }
  if (data.logoDayData) state.logoDayData = data.logoDayData;
  if (data.logoNightData) state.logoNightData = data.logoNightData;
  if (data.logoDayPath) state.logoDayPath = data.logoDayPath;
  if (data.logoNightPath) state.logoNightPath = data.logoNightPath;
  if (data.icons) state.icons = { ...state.icons, ...data.icons };
  if (data.siteTitle) {
    state.siteTitle = data.siteTitle;
    const st = document.getElementById('siteTitleText');
    if (st) st.textContent = data.siteTitle;
  }
  applyIcons();
  applyLogoForTheme();

  if (!state.lessons.find(l => l.id === state.currentLessonId)) {
    state.currentLessonId = state.lessons[0]?.id || 'elifba';
  }
  localStorage.setItem('dilcate_lessons', JSON.stringify(state.lessons));
  localStorage.setItem('dilcate_words', JSON.stringify(state.words));
  localStorage.setItem('dilcate_stories', JSON.stringify(state.stories));
  localStorage.setItem('dilcate_shared_images', JSON.stringify(state.sharedImages));
  localStorage.setItem('dilcate_guestbook', JSON.stringify(state.guestbook));

  renderSidebar('lessons');
  renderLesson();
  renderDictionary();
  renderStories();
}

function generateLessonsJsContent() {
  return `// Avtomatik yaradılmış lessons.js (${new Date().toLocaleString('az-AZ')})

const siteThemeConfig = {
  title: ${JSON.stringify(state.siteTitle || 'dilcate')},
  font: "Inspiration",
  logoDayFile: ${JSON.stringify(state.logoDayPath || 'logo-day.png')},
  logoNightFile: ${JSON.stringify(state.logoNightPath || 'logo-night.png')},
  icons: ${JSON.stringify(state.icons, null, 2)}
};

const defaultLessons = ${JSON.stringify(state.lessons, null, 2)};
const defaultWords = ${JSON.stringify(state.words, null, 2)};
const defaultStories = ${JSON.stringify(state.stories, null, 2)};
const storyGlossary = ${JSON.stringify(typeof storyGlossary !== 'undefined' ? storyGlossary : {}, null, 2)};
`;
}

function copyLessonsJsCode() {
  if (!state.isAdmin) return;
  navigator.clipboard.writeText(generateLessonsJsContent()).then(() => {
    showToast('📋 lessons.js kodu kopyalandı!');
  }).catch(() => showToast('Kopyalamaq alınmadı, "Yüklə" düyməsini istifadə edin.'));
}

function downloadLessonsJsFile() {
  if (!state.isAdmin) return;
  const blob = new Blob([generateLessonsJsContent()], { type: 'text/javascript;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'lessons.js';
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('💾 Yenilənmiş lessons.js yükləndi!');
}

// ================= TOOLTIP =================
function initWordTooltip() {
  if (document.getElementById('wordTooltip')) return;
  const el = document.createElement('div');
  el.id = 'wordTooltip';
  el.className = 'word-tooltip';
  document.body.appendChild(el);
}

function getTranslation(word) {
  const raw = String(word || '').trim();
  if (!raw) return '';
  const key = raw.toLowerCase();
  const glossary = typeof storyGlossary !== 'undefined' ? storyGlossary : {};
  if (glossary[raw]) return glossary[raw];
  if (glossary[key]) return glossary[key];
  for (const w of state.words) {
    if (!w || !w.word) continue;
    if (w.word.toLowerCase() === key) return w.meaning || w.word;
  }
  return '';
}

function buildStoryHtml(text) {
  const str = String(text || '');
  const parts = [];
  const regex = /([\p{L}\p{N}]+)/gu;
  let lastIndex = 0;
  let m;
  while ((m = regex.exec(str)) !== null) {
    if (m.index > lastIndex) parts.push(escapeHtml(str.slice(lastIndex, m.index)));
    const word = m[0];
    const trans = getTranslation(word);
    const cls = trans ? 'story-word has-trans' : 'story-word';
    const tip = trans || 'Tərcümə tapılmadı';
    parts.push(`<span class="${cls}" data-word="${escapeAttr(word)}" data-tooltip="${escapeAttr(tip)}">${escapeHtml(word)}</span>`);
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < str.length) parts.push(escapeHtml(str.slice(lastIndex)));
  return parts.join('');
}

function showWordTooltip(el) {
  const tipEl = document.getElementById('wordTooltip');
  if (!tipEl || !el) return;
  const text = el.dataset.tooltip || '';
  if (!text) return;
  tipEl.textContent = text;
  const rect = el.getBoundingClientRect();
  tipEl.style.left = (rect.left + rect.width / 2) + 'px';
  tipEl.style.top = (rect.top - 10) + 'px';
  tipEl.classList.add('show');
  activeWordEl = el;
}

function hideWordTooltip() {
  const tipEl = document.getElementById('wordTooltip');
  if (tipEl) tipEl.classList.remove('show');
  activeWordEl = null;
}

// ================= UI KÖMƏKÇİ =================
function showToast(msg) {
  const t = document.getElementById('toastBox');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2600);
}

function addXP(amount, reason) {
  if (!state.isLoggedIn) {
    showToast('⚠️ XP qazanmaq üçün qeydiyyatdan keçin!');
    openAuthModal('register');
    return;
  }
  state.xp += amount;
  state.tasksDone += 1;
  const now = new Date().toLocaleTimeString('az-AZ', { hour: '2-digit', minute: '2-digit' });
  state.activityLog.unshift(`${new Date().toDateString()} ${now} — ${reason}`);
  updateHeaderXP();
  renderProfile();
  renderCommunity();
  saveState(false);

  if (fb && fb.db && state.userUid) {
    fb.updateDoc(fb.doc(fb.db, 'users', state.userUid), {
      xp: fb.increment(amount),
      tasksDone: fb.increment(1)
    }).catch(console.warn);
  }
  showToast(`✨ +${amount} XP qazandınız! (${reason})`);
}

function updateHeaderXP() {
  document.getElementById('xpDisplay').textContent = state.xp;
}

// ================= AVATAR =================
function handleHeaderAvatarClick(e) {
  e.stopPropagation();
  if (!state.isLoggedIn) { openAuthModal('register'); return; }
  if (state.isAdmin) { switchMainTab('profile'); return; }
  avatarClickCount++;
  clearTimeout(avatarClickTimer);
  if (avatarClickCount >= 5) {
    avatarClickCount = 0;
    openAdminPinModal();
    return;
  }
  avatarClickTimer = setTimeout(() => {
    avatarClickCount = 0;
    switchMainTab('profile');
  }, 450);
}

function handleProfileAvatarClick(e) {
  e.stopPropagation();
  if (state.isAdmin) return;
  avatarClickCount++;
  clearTimeout(avatarClickTimer);
  if (avatarClickCount >= 5) {
    avatarClickCount = 0;
    openAdminPinModal();
  } else {
    avatarClickTimer = setTimeout(() => { avatarClickCount = 0; }, 450);
  }
}

// ================= NAVİQASİYA =================
function switchMainTab(tab) {
  document.querySelectorAll('.nav-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === tab);
  });
  const views = {
    lessons: 'view-lessons', dictionary: 'view-dictionary', stories: 'view-stories',
    test: 'view-test', community: 'view-community', profile: 'view-profile'
  };
  document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
  document.getElementById(views[tab]).classList.add('active');
  hideWordTooltip();

  const sidebar = document.getElementById('sidebar');
  if (tab === 'test' || tab === 'profile' || tab === 'community') {
    sidebar.style.display = 'none';
    document.getElementById('workspaceGrid').style.gridTemplateColumns = '1fr';
  } else {
    sidebar.style.display = 'flex';
    document.getElementById('workspaceGrid').style.gridTemplateColumns = '240px 1fr';
    if (tab === 'lessons') {
      document.getElementById('sidebarTitle').textContent = 'Dərslər · 수업';
      renderSidebar('lessons');
    } else if (tab === 'dictionary') {
      document.getElementById('sidebarTitle').textContent = 'Mövzular · 주제';
      renderSidebar('dictionary');
    } else if (tab === 'stories') {
      document.getElementById('sidebarTitle').textContent = 'Hekayələr · 이야기';
      renderSidebar('stories');
      renderStories();
    }
  }
  if (tab === 'profile') renderProfile();
  if (tab === 'community') renderCommunity();
}

function renderSidebar(mode = 'lessons') {
  const list = document.getElementById('sidebarList');
  list.innerHTML = '';
  if (mode === 'lessons') {
    state.lessons.forEach(l => {
      const btn = document.createElement('button');
      btn.className = 'side-item' + (l.id === state.currentLessonId ? ' active' : '');
      btn.textContent = `${l.icon ? l.icon + ' ' : ''}${l.title}${l.koTitle ? ' · ' + l.koTitle : ''}`;
      btn.onclick = () => {
        state.currentLessonId = l.id;
        renderSidebar('lessons');
        renderLesson();
      };
      list.appendChild(btn);
    });
  } else if (mode === 'dictionary') {
    const topics = [...new Set(state.words.map(w => w.topic || 'Mövzu 1'))];
    topics.forEach((tp, i) => {
      const btn = document.createElement('button');
      btn.className = 'side-item' + (i === 0 ? ' active' : '');
      btn.textContent = tp;
      btn.onclick = () => { state.flashcardIndex = 0; renderFlashcard(); };
      list.appendChild(btn);
    });
  } else if (mode === 'stories') {
    state.stories.forEach((s) => {
      const btn = document.createElement('button');
      btn.className = 'side-item' + (s.id === state.currentStoryId ? ' active' : '');
      btn.textContent = s.title || 'Hekayə';
      btn.onclick = () => {
        state.currentStoryId = s.id;
        renderSidebar('stories');
        renderStories();
      };
      list.appendChild(btn);
    });
  }
}

// ================= DƏRSLƏR =================
function renderLessonShelf() {
  const track = document.getElementById('lessonShelf');
  if (!track) return;
  track.innerHTML = '';
  const activeIdx = Math.max(0, state.lessons.findIndex(l => l.id === state.currentLessonId));

  state.lessons.forEach((l, idx) => {
    const card = document.createElement('div');
    card.className = 'shelf-card';
    const diff = idx - activeIdx;

    if (diff === 0) card.classList.add('active');
    else if (diff === -1) card.classList.add('offset-left-1');
    else if (diff === 1) card.classList.add('offset-right-1');
    else if (diff === -2) card.classList.add('offset-left-2');
    else if (diff === 2) card.classList.add('offset-right-2');
    else card.classList.add('hidden-shelf');

    card.innerHTML = `
      ${l.image ? `<img class="shelf-img" src="${l.image}" alt="">` : `<div class="shelf-icon">${l.icon || '📚'}</div>`}
      <div class="shelf-title">${escapeHtml(l.title)}</div>
      <div class="shelf-ko">${escapeHtml(l.koTitle || '')}</div>
    `;
    card.onclick = () => {
      state.currentLessonId = l.id;
      renderSidebar('lessons');
      renderLesson();
    };
    track.appendChild(card);
  });
}

function renderLesson() {
  const idx = state.lessons.findIndex(l => l.id === state.currentLessonId);
  const lesson = state.lessons[idx !== -1 ? idx : 0];
  if (!lesson) return;

  renderLessonShelf();
  const pillText = lesson.koTitle ? `${lesson.title} · ${lesson.koTitle}` : lesson.title;
  document.getElementById('lessonTitlePill').textContent = pillText;
  document.getElementById('lessonDescription').textContent = lesson.desc;

  const grid = document.getElementById('lessonGrid');
  grid.innerHTML = '';

  lesson.cards.forEach(cardRaw => {
    const [frontRaw, backRaw] = String(cardRaw).split('|');
    const front = (frontRaw || '').trim();
    const back = (backRaw || '').trim() || 'Səsləndir 🔊';

    const scene = document.createElement('div');
    scene.className = 'mini-flip-scene';
    scene.innerHTML = `
      <button class="mini-copy-btn" title="Kopyala">📋</button>
      <div class="mini-flip-card">
        <div class="mini-flip-face mini-flip-front">
          <span>${escapeHtml(front)}</span>
          <span class="letter-sub">🔄 Çevir</span>
        </div>
        <div class="mini-flip-face mini-flip-back">
          <span>${escapeHtml(back)}</span>
          <span class="letter-sub">🔊 Tələffüz</span>
        </div>
      </div>
    `;
    const copyBtn = scene.querySelector('.mini-copy-btn');
    copyBtn.onclick = (e) => {
      e.stopPropagation();
      copyTextSafe(front + (back && back !== 'Səsləndir 🔊' ? ' — ' + back : ''), front);
    };
    scene.onclick = () => {
      scene.classList.toggle('flipped');
      speakText(front);
      addXP(2, `"${front}" hərfi təkrarlandı`);
    };
    grid.appendChild(scene);
  });

  const ind = document.getElementById('lessonPageIndicator');
  if (ind) ind.textContent = `${lesson.title} · ${lesson.koTitle || ''} ${(idx !== -1 ? idx : 0) + 1} / ${state.lessons.length}`;
}

function flipLesson(direction) {
  let idx = state.lessons.findIndex(l => l.id === state.currentLessonId);
  if (idx === -1) idx = 0;
  idx = (idx + direction + state.lessons.length) % state.lessons.length;
  state.currentLessonId = state.lessons[idx].id;
  renderSidebar('lessons');
  renderLesson();
}

// ================= LÜĞƏT =================
function setDictMode(mode) {
  state.dictMode = mode;
  document.getElementById('btnDictGrid').classList.toggle('active', mode === 'grid');
  document.getElementById('btnDictCards').classList.toggle('active', mode === 'cards');
  document.getElementById('dictGridContainer').style.display = mode === 'grid' ? 'grid' : 'none';
  document.getElementById('dictFlashcardContainer').style.display = mode === 'cards' ? 'flex' : 'none';
  if (mode === 'cards') renderFlashcard();
}

function setDictFilter(filter, btnEl) {
  state.dictFilter = filter;
  document.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
  btnEl.classList.add('active');
  renderDictionary();
  renderFlashcard();
}

function markWordFromList(wordId, status) {
  const w = state.words.find(x => x.id === wordId);
  if (!w) return;
  w.status = status;
  saveState(true);

  if (status === 'known') {
    addXP(5, `"${w.word}" sözü öyrənildi`);
  } else {
    showToast(`🔁 "${w.word}" təkrar siyahısına salındı`);
  }

  if (state.words.length > 1) {
    const curIdxAll = state.words.findIndex(x => x.id === wordId);
    state.flashcardIndex = (curIdxAll + 1) % state.words.length;
  }

  renderDictionary();
  renderFlashcard();

  setTimeout(() => {
    const nextWord = state.words[state.flashcardIndex];
    if (nextWord) {
      const scenes = document.querySelectorAll('.dict-word-flip-scene');
      scenes.forEach(sc => {
        if (sc.dataset.wordId == nextWord.id) {
          sc.classList.add('flipped');
          sc.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    }
  }, 120);
}

function renderDictionary() {
  const container = document.getElementById('dictGridContainer');
  container.innerHTML = '';
  const filtered = state.words.filter(w => state.dictFilter === 'all' ? true : w.status === state.dictFilter);

  filtered.forEach(w => {
    const scene = document.createElement('div');
    scene.className = 'dict-word-flip-scene';
    scene.dataset.wordId = w.id;
    scene.innerHTML = `
      <button class="mini-copy-btn" title="Sözü kopyala">📋</button>
      <div class="dict-word-flip-card">
        <div class="dict-word-face front">
          <div class="dict-word-left">
            <div class="dict-word-title">🎀 ${escapeHtml(w.word)}</div>
            <div class="letter-sub">${escapeHtml(w.topic || 'Mövzu 1')} • 🔄 Çevir</div>
          </div>
          <div class="sound-wave"><span></span><span></span><span></span><span></span><span></span></div>
        </div>
        <div class="dict-word-face back">
          <div class="dict-word-left" style="align-items:center; text-align:center;">
            <div class="dict-word-title">${escapeHtml(w.meaning)}</div>
            <div class="letter-sub">${w.status === 'known' ? '✅ Öyrənildi' : '🔁 Təkrar'}</div>
          </div>
          <div class="dict-word-actions">
            <button class="dict-action-btn known" onclick="event.stopPropagation(); markWordFromList(${w.id}, 'known')">✅ Öyrəndim</button>
            <button class="dict-action-btn repeat" onclick="event.stopPropagation(); markWordFromList(${w.id}, 'repeat')">🔁 Təkrar</button>
          </div>
        </div>
      </div>
    `;
    scene.querySelector('.mini-copy-btn').onclick = (e) => {
      e.stopPropagation();
      copyTextSafe(`${w.word} — ${w.meaning}`, w.word);
    };
    scene.onclick = () => {
      scene.classList.toggle('flipped');
      speakText(w.word);
    };
    container.appendChild(scene);
  });

  if (state.dictMode === 'cards') renderFlashcard();
}

function renderFlashcard() {
  const list = state.words.filter(w => state.dictFilter === 'all' || w.status === state.dictFilter);
  const card = document.getElementById('bigFlashcard');
  if (card) card.classList.remove('flipped');

  if (list.length === 0) {
    document.getElementById('fcWord').textContent = 'Söz yoxdur';
    document.getElementById('fcMeaning').textContent = '—';
    return;
  }
  if (state.flashcardIndex >= list.length) state.flashcardIndex = 0;
  const current = list[state.flashcardIndex];
  document.getElementById('fcTopic').textContent = current.topic || 'Mövzu 1';
  document.getElementById('fcWord').textContent = current.word;
  document.getElementById('fcBackTopic').textContent = current.topic || 'Tərcümə';
  document.getElementById('fcMeaning').textContent = current.meaning || 'İzahsız';
}

function toggleBigFlashcardFlip() {
  const card = document.getElementById('bigFlashcard');
  if (card) card.classList.toggle('flipped');
}

function speakCurrentCard() {
  speakText(document.getElementById('fcWord').textContent);
}

function nextFlashcard() {
  state.flashcardIndex += 1;
  renderFlashcard();
}

function markFlashcard(status) {
  const list = state.words.filter(w => state.dictFilter === 'all' || w.status === state.dictFilter);
  if (list.length === 0) return;
  const current = list[state.flashcardIndex % list.length];
  current.status = status;
  saveState(false);
  if (status === 'known') {
    addXP(5, `"${current.word}" sözü öyrənildi`);
  } else {
    showToast(`🔁 "${current.word}" təkrar siyahısına salındı`);
  }
  nextFlashcard();
}

// ================= HEKAYƏLƏR =================
function renderStories() {
  const container = document.getElementById('storiesContainer');
  if (!container) return;
  if (!state.stories.length) {
    container.innerHTML = `<div class="story-card story-single"><div class="story-text">Hekayə yoxdur</div></div>`;
    return;
  }
  if (!state.currentStoryId || !state.stories.find(s => s.id === state.currentStoryId)) {
    state.currentStoryId = state.stories[0].id;
  }
  const st = state.stories.find(s => s.id === state.currentStoryId) || state.stories[0];
  const storyHtml = buildStoryHtml(st.content);
  container.innerHTML = `
    <div class="story-card story-single">
      <div class="story-pill">🎀 ${escapeHtml(st.title)}</div>
      <button class="copy-mini-btn" onclick="copyTextSafe(${JSON.stringify(st.content).replace(/"/g, '&quot;')}, 'Hekayə')">📋 Kopyala</button>
      <div class="story-text">${storyHtml}</div>
    </div>
  `;
  container.querySelectorAll('.story-word').forEach(span => {
    span.addEventListener('mouseenter', () => showWordTooltip(span));
    span.addEventListener('mouseleave', hideWordTooltip);
    span.addEventListener('click', (e) => {
      e.stopPropagation();
      showWordTooltip(span);
      speakText(span.dataset.word || span.textContent);
      addXP(2, `"${span.textContent}" sözü təkrarlandı`);
      clearTimeout(span._hideTimer);
      span._hideTimer = setTimeout(hideWordTooltip, 2500);
    });
  });
}

// ================= TEST =================
function loadTestQuestion() {
  state.testTransitioning = false;
  const pool = [
    { id: 'q1', q: 'Koreya əlifbası (한글) hansı ildə yaradılıb?', correct: '1443', opts: ['1443', '1550', '1890', '1923'] },
    { id: 'q2', q: 'Hangul əlifbasında cəmi neçə əsas hərf var?', correct: '24', opts: ['24', '40', '21', '19'] },
    { id: 'q3', q: '"안녕" sözü nə deməkdir?', correct: 'Salam', opts: ['Salam', 'Sağ ol', 'Məktəb', 'Sevgi'] },
    { id: 'q4', q: 'Hangul əlifbasını hansı kral yaradıb?', correct: 'Kral Böyük Seconq', opts: ['Kral Böyük Seconq', 'Kral Sejong 2', 'Kral Tanqun', 'Kral Munmu'] },
    { id: 'q5', q: 'Samitlərin (자음) neçəsi qoşa samitdir?', correct: '5', opts: ['5', '4', '6', '3'] }
  ];
  const item = pool[Math.floor(Math.random() * pool.length)];
  const correctAnswer = item.correct;
  document.getElementById('testQuestion').textContent = item.q;
  document.getElementById('testFeedback').textContent = '';

  const optsBox = document.getElementById('testOptions');
  optsBox.innerHTML = '';
  item.opts.slice().sort(() => Math.random() - 0.5).forEach(opt => {
    const b = document.createElement('button');
    b.className = 'btn-soft';
    b.textContent = opt;
    b.onclick = () => {
      if (state.testTransitioning) return;
      state.testTransitioning = true;
      const fbEl = document.getElementById('testFeedback');
      const alreadyAnswered = state.answeredTestIds.includes(item.id);
      const isCorrect = opt === correctAnswer;

      if (isCorrect) {
        fbEl.style.color = '#16a34a';
        if (alreadyAnswered) {
          fbEl.textContent = '✅ Doğru (əvvəl cavablanıb, təkrar XP yoxdur)';
        } else {
          fbEl.textContent = '✅ Doğru cavab! +15 XP';
          state.answeredTestIds.push(item.id);
          saveState(false);
          addXP(15, `Test sualı (${item.id}) düzgün cavablandırıldı`);
          if (fb && state.userUid) {
            fb.updateDoc(fb.doc(fb.db, 'users', state.userUid), {
              answeredTestIds: fb.arrayUnion(item.id)
            }).catch(console.warn);
          }
        }
      } else {
        fbEl.style.color = '#dc2626';
        fbEl.textContent = '❌ Səhv cavab!';
      }
      setTimeout(() => loadTestQuestion(), 1100);
    };
    optsBox.appendChild(b);
  });
}

// ================= YARIŞMA & QALEREYA =================
function setCommunityTab(tab) {
  state.communityTab = tab;
  document.getElementById('btnBoardTab').classList.toggle('active', tab === 'board');
  document.getElementById('btnFriendsTab').classList.toggle('active', tab === 'friends');
  document.getElementById('btnGalleryTab').classList.toggle('active', tab === 'gallery');

  document.getElementById('communityBoard').style.display = tab === 'board' ? 'block' : 'none';
  document.getElementById('communityFriends').style.display = tab === 'friends' ? 'flex' : 'none';
  document.getElementById('communityGallery').style.display = tab === 'gallery' ? 'flex' : 'none';
  renderCommunity();
  if (tab === 'gallery') renderGallery();
}

function renderGallery() {
  const grid = document.getElementById('galleryGrid');
  if (!grid) return;
  if (!state.sharedImages.length) {
    grid.innerHTML = `<div class="letter-sub" style="grid-column:1/-1; text-align:center;">Hələ şəkil yoxdur. İlk şəkli paylaş! 🎀</div>`;
    return;
  }
  grid.innerHTML = '';
  state.sharedImages.slice(0, 24).forEach(img => {
    const item = document.createElement('div');
    item.className = 'gallery-item';
    item.innerHTML = `
      <img src="${img.dataUrl}" alt="${escapeAttr(img.caption || '')}">
      <div class="gallery-meta">
        <b>${escapeHtml(img.caption || 'Şəkil')}</b>
        <span class="letter-sub">${escapeHtml(img.author || 'Üzv')}</span>
        <div style="display:flex; gap:4px; flex-wrap:wrap;">
          <button class="btn-soft" style="padding:3px 7px; font-size:11px;" onclick="useGalleryAsAvatar('${img.id}')">👤 Avatar</button>
        </div>
      </div>
    `;
    grid.appendChild(item);
  });
}

function uploadGalleryImage() {
  const fileInput = document.getElementById('galleryFileInput');
  const captionInput = document.getElementById('galleryCaption');
  const file = fileInput.files && fileInput.files[0];
  if (!file) return showToast('Şəkil seçin!');

  compressImageFile(file, 320, dataUrl => {
    const newItem = {
      id: 'img_' + Date.now(),
      dataUrl,
      caption: captionInput.value.trim() || 'Cici şəkil 🎀',
      author: state.nickname || getDisplayNameFromState() || 'Üzv'
    };
    state.sharedImages.unshift(newItem);
    if (state.sharedImages.length > 20) state.sharedImages = state.sharedImages.slice(0, 20);
    fileInput.value = '';
    captionInput.value = '';
    saveState(true);
    renderGallery();
    addXP(5, 'Yeni şəkil paylaşıldı');
  });
}

function useGalleryAsAvatar(imgId) {
  const img = state.sharedImages.find(i => i.id === imgId);
  if (!img) return;
  state.avatar = img.dataUrl;
  renderAvatar(state.avatar);
  saveState(false);
  showToast('👤 Şəkil avatar edildi!');
}

function renderCommunity() {
  const board = document.getElementById('leaderboardList');
  if (board) {
    board.innerHTML = '';
    const sorted = [...state.users].sort((a, b) => (b.xp || 0) - (a.xp || 0));
    const medals = ['🥇', '🥈', '🥉'];
    if (sorted.length === 0) {
      board.innerHTML = `<div class="letter-sub" style="text-align:center;">Hələ qeydiyyatlı istifadəçi yoxdur ✨</div>`;
    }
    sorted.slice(0, 50).forEach((u, idx) => {
      const isMe = (state.userUid && u.id === state.userUid);
      const row = document.createElement('div');
      row.className = 'dict-word-card';
      row.innerHTML = `
        <div style="display:flex; align-items:center; gap:10px;">
          <span style="font-size:20px; font-weight:700;">${medals[idx] || (idx + 1) + '.'}</span>
          <div class="avatar-btn" style="width:36px; height:36px; font-size:16px;">${u.avatar || state.icons.avatar}</div>
          <div>
            <div class="dict-word-title">${escapeHtml(u.nickname || u.name || 'Üzv')} ${isMe ? '(Siz)' : ''}</div>
            <div class="letter-sub">${state.icons.streak} ${u.streak || 1} gün • ${escapeHtml(u.email || '')}</div>
          </div>
        </div>
        <div style="font-weight:700; color:var(--accent-pink); font-size:15px;">${state.icons.xpStat} ${u.xp || 0} XP</div>
      `;
      board.appendChild(row);
    });
  }

  const usersList = document.getElementById('usersFriendList');
  if (usersList) {
    usersList.innerHTML = '';
    if (!state.isLoggedIn) {
      usersList.innerHTML = `<div class="letter-sub" style="text-align:center;">Dost əlavə etmək üçün qeydiyyatdan keçin ✨</div>`;
    }
    state.users.forEach(u => {
      const isMe = (state.userUid && u.id === state.userUid);
      if (isMe) return;
      const isFriend = state.friends.includes(u.id);
      const div = document.createElement('div');
      div.style.cssText = 'display:flex; justify-content:space-between; align-items:center; background:var(--bg-main); padding:8px 10px; border-radius:10px; border:1px solid var(--border-color);';
      div.innerHTML = `
        <div>
          <b>${u.avatar || state.icons.avatar} ${escapeHtml(u.nickname || u.name || 'Üzv')}</b>
          <div class="letter-sub">${state.icons.xpStat} ${u.xp || 0} XP</div>
        </div>
        <div style="display:flex; gap:6px;">
          <button class="btn-soft" style="padding:4px 10px; font-size:12px;" onclick="toggleFriend('${u.id}')">
            ${isFriend ? '✅ Dost' : '+ Dost'}
          </button>
          <button class="btn-primary" style="padding:4px 10px; font-size:12px;" onclick="openChatWith('${u.id}')">
            ${state.icons.chat} Mesaj
          </button>
        </div>
      `;
      usersList.appendChild(div);
    });
  }
  renderChatBox();
}

function toggleFriend(userId) {
  if (!state.isLoggedIn) return showToast('Əvvəlcə qeydiyyatdan keçin');
  if (state.friends.includes(userId)) {
    state.friends = state.friends.filter(id => id !== userId);
    showToast('Dostluqdan çıxarıldı');
    if (fb && state.userUid) fb.updateDoc(fb.doc(fb.db, 'users', state.userUid), { friends: fb.arrayRemove(userId) }).catch(console.warn);
  } else {
    state.friends.push(userId);
    addXP(5, 'Yeni dost əlavə edildi');
    if (fb && state.userUid) fb.updateDoc(fb.doc(fb.db, 'users', state.userUid), { friends: fb.arrayUnion(userId) }).catch(console.warn);
  }
  saveState(false);
  renderCommunity();
}

let chatUnsub = null;
function openChatWith(userId) {
  state.activeChatUserId = userId;
  if (chatUnsub) { chatUnsub(); chatUnsub = null; }
  const f = fb;
  if (f && f.db && state.userUid && userId) {
    const roomId = [state.userUid, userId].sort().join('_');
    const q = f.query(f.collection(f.db, 'chats', roomId, 'messages'), f.orderBy('createdAt', 'asc'));
    chatUnsub = f.onSnapshot(q, (snap) => {
      const msgs = [];
      snap.forEach(d => {
        const m = d.data();
        msgs.push({ id: d.id, from: m.from, to: m.to, text: m.text });
      });
      renderChatBox(msgs);
    });
  } else {
    renderChatBox();
  }
}

function renderChatBox(liveMsgs) {
  const box = document.getElementById('chatMessagesBox');
  const title = document.getElementById('chatWithTitle');
  if (!box || !title) return;
  const target = state.users.find(u => u.id === state.activeChatUserId) || state.users[0];
  if (!target) {
    title.innerHTML = `<span data-emoji="chat">${state.icons.chat}</span> Mesajlar`;
    box.innerHTML = `<div class="letter-sub" style="text-align:center; margin:auto;">İstifadəçi seçin</div>`;
    return;
  }
  title.innerHTML = `<span data-emoji="chat">${state.icons.chat}</span> Mesajlaşma: ${target.avatar || state.icons.avatar} ${escapeHtml(target.nickname || target.name || 'Üzv')}`;
  box.innerHTML = '';

  const msgs = liveMsgs || state.messages.filter(m =>
    (m.from === (state.userUid || state.userEmail) && m.to === target.id) ||
    (m.from === target.id && m.to === (state.userUid || state.userEmail))
  );
  if (msgs.length === 0) {
    box.innerHTML = `<div class="letter-sub" style="text-align:center; margin:auto;">Hələ mesaj yoxdur. İlk mesajı yazın! ✨</div>`;
    return;
  }
  const myId = state.userUid || state.userEmail || 'me';
  msgs.forEach(m => {
    const mine = m.from === myId;
    const bubble = document.createElement('div');
    bubble.style.cssText = `
      max-width: 82%; padding: 7px 11px; border-radius: 12px; font-size: 13px;
      align-self: ${mine ? 'flex-end' : 'flex-start'};
      background: ${mine ? 'var(--accent-pink)' : 'var(--bg-card)'};
      color: ${mine ? '#fff' : 'var(--text-main)'};
      border: 1px solid var(--border-color);
    `;
    bubble.textContent = m.text;
    box.appendChild(bubble);
  });
  box.scrollTop = box.scrollHeight;
}

async function sendChatMessage() {
  const input = document.getElementById('chatInput');
  const text = input.value.trim();
  if (!text || !state.activeChatUserId) return;
  input.value = '';
  const f = fb;
  if (f && f.db && state.userUid) {
    const roomId = [state.userUid, state.activeChatUserId].sort().join('_');
    try {
      await f.addDoc(f.collection(f.db, 'chats', roomId, 'messages'), {
        from: state.userUid, to: state.activeChatUserId,
        fromName: state.nickname || state.userName, text, createdAt: f.serverTimestamp()
      });
    } catch (e) {
      showToast('❌ Mesaj göndərilmədi (hesaba giriş lazımdır)');
    }
  } else {
    showToast('💬 Mesaj üçün hesaba giriş edin');
  }
}

// ================= PROFİL & ADMIN =================
function renderProfile() {
  const logged = state.isLoggedIn;

  document.getElementById('profileGreeting').textContent =
    logged
      ? `Şəxsi Kabinet · 내 정보 — ${state.nickname || getDisplayNameFromState()}`
      : 'Şəxsi Kabinet · 내 정보';

  document.getElementById('streakStat').textContent = `${state.streak} gün`;
  document.getElementById('xpStat').textContent = `${state.xp} XP`;
  document.getElementById('learnedStat').textContent = `${state.words.filter(w => w.status === 'known').length} söz`;
  document.getElementById('tasksStat').textContent = `${state.tasksDone} tapşırıq`;

  const headerReg = document.getElementById('headerRegisterBtn');
  if (headerReg) headerReg.style.display = logged ? 'none' : 'inline-block';

  const inlineAuthCard = document.getElementById('profileAuthCard');
  const inlineVerifyCard = document.getElementById('inlineVerifyCard');
  const detailsCard = document.getElementById('profileDetailsCard');

  if (logged) {
    if (inlineAuthCard) inlineAuthCard.style.display = 'none';
    if (inlineVerifyCard) inlineVerifyCard.style.display = state.emailVerified ? 'none' : 'block';
    if (detailsCard) detailsCard.style.display = 'flex';
    if (inlineVerifyCard && !state.emailVerified) {
      const t = document.getElementById('inlineVerifyText');
      if (t && !t.innerHTML.trim()) {
        t.innerHTML = `<b>${escapeHtml(state.userEmail)}</b> ünvanına təsdiq linki göndərildi. E-poçtunuzu açıb linkə klikləyin.`;
      }
    }
  } else {
    if (inlineAuthCard) inlineAuthCard.style.display = 'flex';
    if (inlineVerifyCard) inlineVerifyCard.style.display = 'none';
    if (detailsCard) detailsCard.style.display = 'none';
  }

  if (logged) {
    document.getElementById('profFirstName').value = state.firstName || '';
    document.getElementById('profLastName').value = state.lastName || '';
    document.getElementById('profBirthDate').value = state.birthDate || '';
    document.getElementById('profNickname').value = state.nickname || '';
    document.getElementById('profEmail').value = state.userEmail || '';
  }

  const authBtn = document.getElementById('authToggleBtn');
  if (authBtn) {
    if (logged) {
      authBtn.textContent = `🚪 Çıxış (${state.userEmail})`;
      authBtn.onclick = logoutGoogle;
    } else {
      authBtn.textContent = '📝 Qeydiyyat / Giriş';
      authBtn.onclick = () => openAuthModal('register');
    }
  }

  const logBox = document.getElementById('activityLogList');
  logBox.innerHTML = state.activityLog.slice(0, 12).map(line => `<div>• ${line}</div>`).join('');

  const table = document.getElementById('adminUsersTable');
  if (table) {
    table.innerHTML = state.users.map(u => `
      <div style="display:flex; justify-content:space-between; border-bottom:1px dashed var(--border-color); padding:4px 0;">
        <span><b>${u.avatar || state.icons.avatar} ${escapeHtml(u.nickname || u.name || 'Üzv')}</b> (${escapeHtml(u.email || '')})</span>
        <span>${state.icons.xpStat} ${u.xp || 0} XP</span>
      </div>
    `).join('');
  }
}

let logoClicks = 0;
let logoTimer = null;

function handleLogoClick(e) {
  if (state.isAdmin) { openThemeCustomizer(); return; }
  e.stopPropagation();
  logoClicks++;
  clearTimeout(logoTimer);
  if (logoClicks >= 5) {
    logoClicks = 0;
    openAdminPinModal();
  } else {
    logoTimer = setTimeout(() => { logoClicks = 0; }, 1200);
  }
}

function openAdminPinModal() { document.getElementById('adminPinModal').classList.add('open'); }

function verifyAdminPin() {
  const pin = document.getElementById('adminPinInput').value.trim();
  if (pin === '2026' || pin === 'admin') {
    state.isAdmin = true;
    document.body.classList.add('admin-mode');
    state._prevAvatar = state.avatar;
    state.avatar = ADMIN_AVATAR;
    closeModal('adminPinModal');
    document.getElementById('adminPinInput').value = '';
    renderAvatar(ADMIN_AVATAR);
    renderProfile();
    renderLesson();
    renderStories();
    switchMainTab('profile');
    showToast('👑 Admin paneli açıldı! Avatar: 🦝');
  } else {
    showToast('❌ Yanlış şifrə!');
  }
}

function exitAdminMode() {
  state.isAdmin = false;
  document.body.classList.remove('admin-mode');
  state.avatar = state._prevAvatar || GUEST_AVATAR;
  renderAvatar(state.avatar);
  renderProfile();
  renderLesson();
  renderStories();
  saveState(false);
  showToast('Admin rejimindən çıxıldı');
}

function handleAvatarUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  compressImageFile(file, 180, dataUrl => {
    state.avatar = dataUrl;
    renderAvatar(state.avatar);
    if (fb && state.userUid) fb.updateDoc(fb.doc(fb.db, 'users', state.userUid), { avatar: dataUrl }).catch(console.warn);
    saveState(false);
    showToast('🖼️ Profil şəkli yeniləndi!');
  });
}

function cycleCuteAvatar() {
  const list = state.isAdmin
    ? [ADMIN_AVATAR, '👤', '🐰', '🐱', '🐻', '🦊', '🐼', '🐨', '🌸', '🌙']
    : ['👤', '🐰', '🐱', '🐻', '🦊', '🐼', '🐨', '🌸', '🌙'];
  const cur = list.indexOf(state.avatar);
  const next = list[(cur + 1) % list.length] || GUEST_AVATAR;
  state.avatar = next;
  renderAvatar(next);
  if (fb && state.userUid) fb.updateDoc(fb.doc(fb.db, 'users', state.userUid), { avatar: next }).catch(console.warn);
  saveState(false);
  showToast(`✨ Yeni avatar: ${next}`);
}

function renderAvatar(val) {
  const html = val.startsWith('data:image') ? `<img src="${val}" alt="avatar">` : val;
  document.getElementById('headerAvatar').innerHTML = html;
  document.getElementById('profileBigAvatar').innerHTML = html;
}

async function saveProfileDetails() {
  const fn = document.getElementById('profFirstName').value.trim();
  const ln = document.getElementById('profLastName').value.trim();
  const bd = document.getElementById('profBirthDate').value;
  const nick = document.getElementById('profNickname').value.trim();
  const em = document.getElementById('profEmail').value.trim();

  if (!fn || !ln || !bd || !nick || !em) {
    return showToast('⚠️ Ad, Soyad, Təvəllüd, Ləqəb və Gmail boş ola bilməz!');
  }

  state.firstName = fn;
  state.lastName = ln;
  state.birthDate = bd;
  state.nickname = nick;
  state.userName = nick;
  state.userEmail = em;

  if (fb && state.userUid) {
    try {
      await fb.updateDoc(fb.doc(fb.db, 'users', state.userUid), {
        firstName: fn,
        lastName: ln,
        birthDate: bd,
        nickname: nick,
        name: nick,
        email: em
      });
    } catch (e) {
      console.warn(e);
    }
  }
  saveState(false);
  renderProfile();
  renderCommunity();
  showToast('✅ Şəxsi məlumatlar yadda saxlanıldı!');
}

// ================= GİRİŞ / QEYDİYYAT =================
function openAuthModal(defaultTab = 'login') {
  document.getElementById('authModal').classList.add('open');
  switchAuthTab(defaultTab);
  setAuthMsg('');
}
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

function setAuthMsg(text, color) {
  const el = document.getElementById('authMsg');
  if (!el) return;
  el.textContent = text || '';
  el.style.color = color || 'var(--text-main)';
}

function switchAuthTab(tab) {
  ['login', 'register', 'reset'].forEach(t => {
    const cap = t.charAt(0).toUpperCase() + t.slice(1);
    const tabBtn = document.getElementById('tab' + cap);
    const box = document.getElementById('auth' + cap + 'Box');
    if (tabBtn) tabBtn.classList.toggle('active', t === tab);
    if (box) box.classList.toggle('active', t === tab);
  });
  setAuthMsg('');
}

function showVerifyPanel(email) {
  const panel = document.getElementById('verifyPanel');
  const txt = document.getElementById('verifyText');
  if (panel) panel.style.display = 'block';
  if (txt) {
    txt.innerHTML = `<b>${escapeHtml(email || '')}</b> ünvanına təsdiq linki göndərildi. E-poçtunuzu açıb linkə klikləyin. Əgər EmailJS qurulubsa, 6 rəqəmli kod da göndərilib.`;
  }
  const inlineCard = document.getElementById('inlineVerifyCard');
  const inlineTxt = document.getElementById('inlineVerifyText');
  if (inlineCard && state.isLoggedIn) {
    inlineCard.style.display = 'block';
    if (inlineTxt) {
      inlineTxt.innerHTML = `<b>${escapeHtml(email || '')}</b> ünvanına təsdiq linki göndərildi. E-poçtunuzu açıb linkə klikləyin.`;
    }
  }
}

async function loginWithGoogle() {
  const f = await fbReady;
  if (!f) return setAuthMsg('❌ Firebase yüklənmədi', '#dc2626');
  try {
    await f.signInWithPopup(f.auth, f.provider);
  } catch (err) {
    if (err.code === 'auth/popup-closed-by-user') setAuthMsg('Giriş pəncərəsi bağlandı', '#b45309');
    else if (err.code === 'auth/unauthorized-domain') {
      setAuthMsg('❌ Domen icazəli deyil! Firebase Auth → Authorized domains-ə koreanlang.github.io əlavə edin.', '#dc2626');
    } else {
      setAuthMsg('❌ Google xətası: ' + (err.code || err.message), '#dc2626');
    }
  }
}

async function logoutGoogle() {
  const f = await fbReady;
  if (f) { try { await f.signOut(f.auth); } catch (e) {} }
  state.isLoggedIn = false;
  state.userUid = null;
  state.emailVerified = false;
  state.userEmail = '';
  state.firstName = '';
  state.lastName = '';
  state.birthDate = '';
  state.nickname = '';
  state.userName = '';
  state.avatar = GUEST_AVATAR;
  state.xp = 0;
  state.streak = 1;
  state.tasksDone = 0;
  renderAvatar(state.avatar);
  renderProfile();
  renderCommunity();
  updateHeaderXP();
  saveState(false);
  showToast('🚪 Hesabdan çıxıldı');
}

async function registerWithEmail() {
  const f = await fbReady;
  if (!f) return setAuthMsg('❌ Firebase yüklənmədi', '#dc2626');

  const firstName = document.getElementById('regFirstName').value.trim();
  const lastName = document.getElementById('regLastName').value.trim();
  const birthDate = document.getElementById('regBirthDate').value;
  const nickname = document.getElementById('regNickname').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const pass = document.getElementById('regPassword').value;
  const pass2 = document.getElementById('regPassword2').value;

  if (!firstName) return setAuthMsg('Adınızı yazın', '#dc2626');
  if (!lastName) return setAuthMsg('Soyadınızı yazın', '#dc2626');
  if (!birthDate) return setAuthMsg('Təvəllüd tarixini seçin', '#dc2626');
  if (!nickname) return setAuthMsg('Ləqəb yazın', '#dc2626');
  if (!email) return setAuthMsg('Gmail / E-poçt yazın', '#dc2626');
  if (pass.length < 6) return setAuthMsg('Şifrə ən azı 6 simvol olmalıdır', '#dc2626');
  if (pass !== pass2) return setAuthMsg('Şifrələr uyğun deyil', '#dc2626');

  try {
    setAuthMsg('⏳ Hesab yaradılır...', '#7d4b5d');
    const cred = await f.createUserWithEmailAndPassword(f.auth, email, pass);
    const user = cred.user;

    await f.updateProfile(user, { displayName: nickname });

    state.firstName = firstName;
    state.lastName = lastName;
    state.birthDate = birthDate;
    state.nickname = nickname;
    state.userName = nickname;
    state.userEmail = email;

    await f.setDoc(f.doc(f.db, 'users', user.uid), {
      uid: user.uid,
      firstName,
      lastName,
      birthDate,
      nickname,
      name: nickname,
      email,
      avatar: GUEST_AVATAR,
      xp: 0,
      streak: 1,
      tasksDone: 0,
      lastLoginDate: new Date().toDateString(),
      lastLogin: 'İndi',
      friends: [],
      answeredTestIds: [],
      emailCodeVerified: false,
      createdAt: f.serverTimestamp()
    }, { merge: true }).catch(() => {});

    await f.sendEmailVerification(user);
    await generateAndSendEmailCode(user.uid, email, nickname);

    showVerifyPanel(email);
    setAuthMsg('✅ Qeydiyyat alındı! E-poçtunuzu təsdiqləyin.', '#16a34a');
  } catch (err) {
    console.error(err);
    if (err.code === 'auth/email-already-in-use') setAuthMsg('❌ Bu e-poçt artıq qeydiyyatdadır', '#dc2626');
    else if (err.code === 'auth/invalid-email') setAuthMsg('❌ Gmail / E-poçt formatı yanlışdır', '#dc2626');
    else if (err.code === 'auth/weak-password') setAuthMsg('❌ Şifrə çox zəifdir', '#dc2626');
    else setAuthMsg('❌ Xəta: ' + (err.code || err.message), '#dc2626');
  }
}

async function registerFromInline() {
  const f = await fbReady;
  const msgEl = document.getElementById('inlineAuthMsg');
  const setMsg = (t, c) => { if (msgEl) { msgEl.textContent = t; msgEl.style.color = c || 'var(--text-main)'; } };
  if (!f) return setMsg('❌ Firebase yüklənmədi', '#dc2626');

  const firstName = document.getElementById('inlineRegFirstName').value.trim();
  const lastName = document.getElementById('inlineRegLastName').value.trim();
  const birthDate = document.getElementById('inlineRegBirthDate').value;
  const nickname = document.getElementById('inlineRegNickname').value.trim();
  const email = document.getElementById('inlineRegEmail').value.trim();
  const pass = document.getElementById('inlineRegPassword').value;
  const pass2 = document.getElementById('inlineRegPassword2').value;

  if (!firstName) return setMsg('Adınızı yazın', '#dc2626');
  if (!lastName) return setMsg('Soyadınızı yazın', '#dc2626');
  if (!birthDate) return setMsg('Təvəllüd tarixini seçin', '#dc2626');
  if (!nickname) return setMsg('Ləqəb yazın', '#dc2626');
  if (!email) return setMsg('Gmail / E-poçt yazın', '#dc2626');
  if (pass.length < 6) return setMsg('Şifrə ən azı 6 simvol olmalıdır', '#dc2626');
  if (pass !== pass2) return setMsg('Şifrələr uyğun deyil', '#dc2626');

  try {
    setMsg('⏳ Hesab yaradılır...', '#7d4b5d');
    const cred = await f.createUserWithEmailAndPassword(f.auth, email, pass);
    const user = cred.user;

    await f.updateProfile(user, { displayName: nickname });

    state.firstName = firstName;
    state.lastName = lastName;
    state.birthDate = birthDate;
    state.nickname = nickname;
    state.userName = nickname;
    state.userEmail = email;

    await f.setDoc(f.doc(f.db, 'users', user.uid), {
      uid: user.uid,
      firstName,
      lastName,
      birthDate,
      nickname,
      name: nickname,
      email,
      avatar: GUEST_AVATAR,
      xp: 0,
      streak: 1,
      tasksDone: 0,
      lastLoginDate: new Date().toDateString(),
      lastLogin: 'İndi',
      friends: [],
      answeredTestIds: [],
      emailCodeVerified: false,
      createdAt: f.serverTimestamp()
    }, { merge: true }).catch(() => {});

    await f.sendEmailVerification(user);
    await generateAndSendEmailCode(user.uid, email, nickname);

    showVerifyPanel(email);
    setMsg('✅ Qeydiyyat alındı! E-poçtunuzu təsdiqləyin.', '#16a34a');
    showToast('✅ Qeydiyyat uğurlu! E-poçtu təsdiqləyin.');
  } catch (err) {
    console.error(err);
    if (err.code === 'auth/email-already-in-use') setMsg('❌ Bu e-poçt artıq qeydiyyatdadır', '#dc2626');
    else if (err.code === 'auth/invalid-email') setMsg('❌ Gmail / E-poçt formatı yanlışdır', '#dc2626');
    else if (err.code === 'auth/weak-password') setMsg('❌ Şifrə çox zəifdir', '#dc2626');
    else setMsg('❌ Xəta: ' + (err.code || err.message), '#dc2626');
  }
}

async function loginWithEmailPassword() {
  const f = await fbReady;
  if (!f) return setAuthMsg('❌ Firebase yüklənmədi', '#dc2626');

  const email = document.getElementById('loginEmail').value.trim();
  const pass = document.getElementById('loginPassword').value;
  if (!email || !pass) return setAuthMsg('Gmail və şifrəni yazın', '#dc2626');

  try {
    setAuthMsg('⏳ Giriş edilir...', '#7d4b5d');
    const cred = await f.signInWithEmailAndPassword(f.auth, email, pass);
    await f.reload(cred.user);
    if (!cred.user.emailVerified) {
      try {
        const snap = await f.getDoc(f.doc(f.db, 'users', cred.user.uid));
        if (snap.exists() && snap.data().emailCodeVerified) {
          closeModal('authModal');
          showToast('👋 Xoş gəldiniz!');
          return;
        }
      } catch (e) {}
      showVerifyPanel(email);
      setAuthMsg('📧 E-poçtunuz hələ təsdiqlənməyib. Linkə klikləyin və ya kodu daxil edin.', '#b45309');
      return;
    }
    closeModal('authModal');
    showToast('👋 Xoş gəldiniz!');
  } catch (err) {
    console.error(err);
    if (err.code === 'auth/user-not-found') setAuthMsg('❌ Bu e-poçtla hesab tapılmadı', '#dc2626');
    else if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') setAuthMsg('❌ E-poçt və ya şifrə səhvdir', '#dc2626');
    else setAuthMsg('❌ Xəta: ' + (err.code || err.message), '#dc2626');
  }
}

async function sendPasswordReset() {
  const f = await fbReady;
  if (!f) return setAuthMsg('❌ Firebase yüklənmədi', '#dc2626');
  const email = document.getElementById('resetEmail').value.trim();
  if (!email) return setAuthMsg('Gmail yazın', '#dc2626');
  try {
    await f.sendPasswordResetEmail(f.auth, email);
    setAuthMsg('✅ Şifrə bərpası linki e-poçtunuza göndərildi.', '#16a34a');
  } catch (err) {
    if (err.code === 'auth/user-not-found') setAuthMsg('❌ Bu e-poçtla hesab tapılmadı', '#dc2626');
    else setAuthMsg('❌ Xəta: ' + (err.code || err.message), '#dc2626');
  }
}

async function resendVerificationEmail() {
  const f = await fbReady;
  if (!f) return;
  const user = f.auth.currentUser;
  if (!user) return setAuthMsg('Əvvəlcə giriş edin', '#dc2626');
  try {
    await f.sendEmailVerification(user);
    await generateAndSendEmailCode(user.uid, user.email, state.nickname || state.firstName);
    setAuthMsg('📨 Təsdiq linki və kod yenidən göndərildi.', '#16a34a');
    showToast('📨 Təsdiq linki yenidən göndərildi.');
  } catch (err) {
    setAuthMsg('❌ Göndərilmədi: ' + (err.code || err.message), '#dc2626');
  }
}

async function refreshAuthState() {
  const f = await fbReady;
  if (!f) return;
  const user = f.auth.currentUser;
  if (!user) return setAuthMsg('Əvvəlcə giriş edin', '#dc2626');
  try {
    await f.reload(user);
    if (user.emailVerified) {
      await f.updateDoc(f.doc(f.db, 'users', user.uid), { emailCodeVerified: true }).catch(() => {});
      state.emailVerified = true;
      setAuthMsg('✅ E-poçt təsdiqləndi!', '#16a34a');
      closeModal('authModal');
      renderProfile();
      showToast('🎉 E-poçt təsdiqləndi!');
    } else {
      setAuthMsg('⏳ Hələ təsdiqlənməyib. E-poçtunuzdakı linkə klikləyin.', '#b45309');
    }
  } catch (err) {
    setAuthMsg('❌ Yoxlama alınmadı', '#dc2626');
  }
}

async function generateAndSendEmailCode(uid, email, name) {
  const f = await fbReady;
  if (!f) return;
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const expiresAt = Date.now() + 10 * 60 * 1000;

  try {
    await f.setDoc(f.doc(f.db, 'emailCodes', uid), {
      code,
      email,
      expiresAt,
      createdAt: f.serverTimestamp()
    });
  } catch (e) {
    console.warn('Kod Firestore-a yazılmadı:', e);
  }

  if (EMAILJS_CONFIG.serviceId && EMAILJS_CONFIG.templateId && EMAILJS_CONFIG.publicKey && window.emailjs) {
    try {
      await window.emailjs.send(
        EMAILJS_CONFIG.serviceId,
        EMAILJS_CONFIG.templateId,
        { to_email: email, to_name: name, verification_code: code, app_name: 'dilcate' },
        EMAILJS_CONFIG.publicKey
      );
    } catch (err) {
      console.warn('EmailJS göndərmə xətası:', err);
    }
  } else {
    console.log('EmailJS qurulmayıb. Test kodu:', code);
  }
}

async function verifyEmailCode() {
  const f = await fbReady;
  if (!f) return;
  const user = f.auth.currentUser;
  if (!user) return setAuthMsg('Əvvəlcə giriş edin', '#dc2626');

  const inputEl = document.getElementById('verifyCodeInput');
  const inlineInputEl = document.getElementById('inlineVerifyCodeInput');
  const input = ((inputEl && inputEl.value) || (inlineInputEl && inlineInputEl.value) || '').trim();
  if (!input) return setAuthMsg('6 rəqəmli kodu daxil edin', '#dc2626');

  try {
    const snap = await f.getDoc(f.doc(f.db, 'emailCodes', user.uid));
    if (!snap.exists()) return setAuthMsg('❌ Kod tapılmadı. Təkrar göndərin.', '#dc2626');
    const d = snap.data();
    if (Date.now() > d.expiresAt) return setAuthMsg('❌ Kodun vaxtı bitib. Təkrar göndərin.', '#dc2626');
    if (String(d.code) !== input) return setAuthMsg('❌ Kod səhvdir', '#dc2626');

    await f.updateDoc(f.doc(f.db, 'users', user.uid), { emailCodeVerified: true });
    state.emailVerified = true;
    setAuthMsg('✅ E-poçt kodu təsdiqləndi!', '#16a34a');
    closeModal('authModal');
    renderProfile();
    showToast('🎉 E-poçt təsdiqləndi!');
  } catch (err) {
    console.error(err);
    setAuthMsg('❌ Yoxlama xətası', '#dc2626');
  }
}

// ================= MODAL ƏMƏLİYYATLARI =================
function openAddWordModal() { document.getElementById('addWordModal').classList.add('open'); }

function saveNewWord() {
  const word = document.getElementById('newWordKo').value.trim();
  const meaning = document.getElementById('newWordAz').value.trim();
  const topic = document.getElementById('newWordTopic').value.trim() || 'Mövzu 1';
  if (!word) return showToast('Söz yazın!');
  state.words.unshift({ id: Date.now(), word, meaning: meaning || 'İzahsız', topic, status: 'repeat' });
  saveState(true);
  renderDictionary();
  closeModal('addWordModal');
  addXP(5, `Lüğətə "${word}" sözü əlavə edildi`);
}

function openAddLessonModal() {
  if (!state.isAdmin) return;
  editingLessonId = null;
  document.getElementById('lessonModalHeading').textContent = '📚 Yeni Dərs Əlavə Et';
  document.getElementById('newLessonTitle').value = '';
  document.getElementById('newLessonDesc').value = '';
  document.getElementById('newLessonCards').value = '';
  document.getElementById('newLessonImage').value = '';
  document.getElementById('addLessonModal').classList.add('open');
}

function openEditCurrentLessonModal() {
  if (!state.isAdmin) return;
  const lesson = state.lessons.find(l => l.id === state.currentLessonId);
  if (!lesson) return;
  editingLessonId = lesson.id;
  document.getElementById('lessonModalHeading').textContent = `✎ Dərsi Redaktə Et: ${lesson.title}`;
  document.getElementById('newLessonTitle').value = lesson.title;
  document.getElementById('newLessonDesc').value = lesson.desc;
  document.getElementById('newLessonCards').value = lesson.cards.join(', ');
  document.getElementById('addLessonModal').classList.add('open');
}

function saveNewLesson() {
  if (!state.isAdmin) return;
  const title = document.getElementById('newLessonTitle').value.trim();
  const desc = document.getElementById('newLessonDesc').value.trim();
  const cardsRaw = document.getElementById('newLessonCards').value.trim();
  if (!title) return showToast('Dərsin başlığını yazın!');
  const cards = cardsRaw ? cardsRaw.split(',').map(s => s.trim()).filter(Boolean) : ['가|ga', '나|na', '다|da'];
  const imageFile = document.getElementById('newLessonImage').files[0];

  const finalize = (imgData) => {
    if (editingLessonId) {
      const idx = state.lessons.findIndex(l => l.id === editingLessonId);
      if (idx !== -1) {
        state.lessons[idx] = {
          ...state.lessons[idx], title, desc: desc || 'Yenilənmiş dərs.',
          cards, image: imgData || state.lessons[idx].image || '', updatedInUi: true
        };
        showToast(`✎ "${title}" redaktə edildi!`);
        editingLessonId = null;
      }
    } else {
      const newLesson = {
        id: 'lesson_' + Date.now(), title, koTitle: '수업', icon: '📚',
        desc: desc || 'Yeni dərs.', cards, image: imgData || '', updatedInUi: true
      };
      state.lessons.push(newLesson);
      state.currentLessonId = newLesson.id;
      addXP(15, `Yeni dərs yaradıldı: ${title}`);
    }
    saveState(true);
    renderSidebar('lessons');
    renderLesson();
    closeModal('addLessonModal');
  };

  if (imageFile) compressImageFile(imageFile, 260, finalize);
  else finalize('');
}

function deleteCurrentLesson() {
  if (!state.isAdmin) return;
  if (state.lessons.length <= 1) return showToast('Ən azı 1 dərs qalmalıdır!');
  const lesson = state.lessons.find(l => l.id === state.currentLessonId);
  if (!lesson) return;
  if (!state.deletedLessonIds.includes(lesson.id)) state.deletedLessonIds.push(lesson.id);
  state.lessons = state.lessons.filter(l => l.id !== state.currentLessonId);
  state.currentLessonId = state.lessons[0].id;
  saveState(true);
  renderSidebar('lessons');
  renderLesson();
  showToast(`🗑️ "${lesson.title}" silindi!`);
}

function openAddStoryModal() {
  if (!state.isAdmin) return;
  document.getElementById('addStoryModal').classList.add('open');
}

function saveNewStory() {
  if (!state.isAdmin) return;
  const title = document.getElementById('newStoryTitle').value.trim() || 'Yeni Hekayə';
  const content = document.getElementById('newStoryContent').value.trim() || 'Hekayə mətni...';
  const newStory = { id: Date.now(), title, content };
  state.stories.push(newStory);
  state.currentStoryId = newStory.id;
  saveState(true);
  renderSidebar('stories');
  renderStories();
  closeModal('addStoryModal');
  addXP(10, `Yeni hekayə əlavə edildi: ${title}`);
}

// ================= TEMA / LOQO =================
function toggleTheme() {
  state.theme = state.theme === 'day' ? 'dark' : 'day';
  document.body.classList.toggle('dark-mode', state.theme === 'dark');
  document.getElementById('themeToggleBtn').textContent = state.theme === 'day' ? '☀️' : '🌙';
  if (state.theme === 'dark') {
    document.documentElement.style.setProperty('--bg-main', state.customNightBg || '#13203f');
  } else {
    document.documentElement.style.setProperty('--bg-main', state.customDayBg || '#ffeaf4');
  }
  applyLogoForTheme();
  saveState(false);
  showToast(state.theme === 'day' ? '🌸 Gündüz rejimi' : '🌙 Gecə rejimi');
}

function openThemeCustomizer() {
  if (!state.isAdmin) return;
  document.getElementById('customSiteTitle').value = state.siteTitle || 'dilcate';
  document.getElementById('customDayBg').value = state.customDayBg || '#ffeaf4';
  document.getElementById('customNightBg').value = state.customNightBg || '#13203f';
  document.getElementById('logoDayPath').value = state.logoDayPath || 'logo-day.png';
  document.getElementById('logoNightPath').value = state.logoNightPath || 'logo-night.png';
  Object.keys(baseIcons).forEach(k => {
    const inp = document.getElementById('emoji_' + k);
    if (inp) inp.value = state.icons[k] || baseIcons[k];
  });
  document.getElementById('themeModal').classList.add('open');
}

function handleThemeLogoUpload(e, mode) {
  const file = e.target.files[0];
  if (!file) return;
  compressImageFile(file, 240, dataUrl => {
    if (mode === 'day') state.logoDayData = dataUrl;
    else state.logoNightData = dataUrl;
    applyLogoForTheme();
    saveState(true);
    showToast(mode === 'day' ? '☀️ Gündüz loqosu yükləndi!' : '🌙 Gecə loqosu yükləndi!');
  });
}

function applyCustomTheme() {
  const title = document.getElementById('customSiteTitle').value.trim() || 'dilcate';
  const dayBg = document.getElementById('customDayBg').value;
  const nightBg = document.getElementById('customNightBg').value;
  const dayPath = document.getElementById('logoDayPath').value.trim() || 'logo-day.png';
  const nightPath = document.getElementById('logoNightPath').value.trim() || 'logo-night.png';

  state.siteTitle = title;
  state.customDayBg = dayBg;
  state.customNightBg = nightBg;
  state.logoDayPath = dayPath;
  state.logoNightPath = nightPath;

  Object.keys(baseIcons).forEach(k => {
    const inp = document.getElementById('emoji_' + k);
    if (inp && inp.value.trim()) state.icons[k] = inp.value.trim();
  });
  if (state.icons.avatar === ADMIN_AVATAR) state.icons.avatar = GUEST_AVATAR;

  document.getElementById('siteTitleText').textContent = state.siteTitle;
  if (state.theme === 'dark') {
    document.documentElement.style.setProperty('--bg-main', nightBg);
  } else {
    document.documentElement.style.setProperty('--bg-main', dayBg);
  }
  applyIcons();
  applyLogoForTheme();
  renderProfile();
  renderLesson();
  renderCommunity();
  saveState(true);
  closeModal('themeModal');
  showToast('🎨 Loqo, rənglər və emojilər yadda saxlanıldı!');
}

// ================= SƏS =================
function speakText(text) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = 'ko-KR';
  utter.rate = 0.9;
  window.speechSynthesis.speak(utter);
}

// Başlat
initApp();

// PWA Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
  });
}