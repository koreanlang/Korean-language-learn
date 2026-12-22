(function () {
  'use strict';

  // ---------- state ----------
  state.incomingRequests = state.incomingRequests || [];
  state.outgoingRequests = state.outgoingRequests || [];
  state.notifications = state.notifications || [];
  state.groups = state.groups || [];
  state.activeGroupId = state.activeGroupId || null;
  state.currentActivity = state.currentActivity || 'Saytda';

  let myUidFeat = null;
  let chatUnsubFeat = null;
  let reqInUnsub = null, reqOutUnsub = null;
  let friendUnsub = null, notifUnsub = null, groupsUnsub = null;
  let myDocUnsub = null;
  let presenceTimer = null;
  let lastPresenceUid = null;
  let fbWhere = null;

  let currentChatMsgs = [];
  let currentChatMeta = null;

  const origSwitchMainTab = window.switchMainTab;
  const origRenderLesson = window.renderLesson;

  // ---------- CSS ----------
  const styleEl = document.createElement('style');
  styleEl.textContent = `
    .info-card .copy-mini-btn { display:none !important; }
    .info-card .info-text { padding-right: 0 !important; }
    #notifBtn { position: relative; }
    .notif-badge { position:absolute; top:-6px; right:-6px; min-width:18px; height:18px; padding:0 5px;
      background:#ef4444; color:#fff; border-radius:999px; font-size:11px; font-weight:800;
      display:flex; align-items:center; justify-content:center; border:2px solid var(--bg-main);
      box-shadow:0 2px 6px rgba(0,0,0,.25); }
    .notif-dropdown { position:fixed; top:74px; right:22px; width:min(360px, calc(100vw - 24px));
      max-height:min(480px, calc(100vh - 120px)); overflow-y:auto;
      background:var(--bg-main); border:2px solid var(--border-color);
      border-radius:16px; box-shadow:var(--fluffy-shadow); padding:12px; z-index:2500; display:none; }
    .notif-dropdown.open { display:block; }
    .notif-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:8px; gap:8px; }
    .notif-item { background:var(--bg-card); border:1.5px solid var(--border-color); border-radius:12px;
      padding:8px 10px; margin-bottom:6px; font-size:12.5px; display:flex; gap:8px;
      align-items:flex-start; cursor:pointer; }
    .notif-item.unread { border-color:var(--accent-pink); background:var(--bg-panel); }
    .notif-item .notif-main { flex:1; min-width:0; }
    .notif-item .notif-sub { font-size:11px; color:var(--text-muted); font-weight:600; }
    .notif-actions { display:flex; gap:6px; margin-top:6px; flex-wrap:wrap; }
    .notif-actions button { padding:4px 9px; font-size:11.5px; border-radius:9px; }
    .presence-line { font-size:11px; color:var(--text-muted); font-weight:600; display:flex; gap:6px; align-items:center; flex-wrap:wrap; }
    .online-dot { width:8px; height:8px; border-radius:50%; background:#22c55e; display:inline-block; box-shadow:0 0 6px rgba(34,197,94,.7); }
    .offline-dot { width:8px; height:8px; border-radius:50%; background:#94a3b8; display:inline-block; }
    .msg-status { font-size:10.5px; opacity:.85; margin-top:3px; text-align:right; font-weight:700; }
    .group-panel { background:var(--bg-card); border:1.5px solid var(--border-color); border-radius:14px; padding:12px; margin-bottom:12px; display:flex; flex-direction:column; gap:8px; }
    .group-head { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; }
    .group-item { background:var(--bg-main); border:1px solid var(--border-color); border-radius:10px; padding:8px 10px; display:flex; justify-content:space-between; align-items:center; gap:8px; }
    .group-check-row { display:flex; align-items:center; gap:8px; background:var(--bg-card); border:1px solid var(--border-color); border-radius:10px; padding:7px 9px; font-size:12.5px; font-weight:600; }
    .group-check-row input { width:auto; }
    .chat-status-line { font-size:11.5px; font-weight:600; color:var(--text-muted); margin-left:6px; }
    .user-row-click { cursor:pointer; flex:1; min-width:140px; padding:4px; border-radius:8px; transition:background .15s; }
    .user-row-click:hover { background:var(--bg-card-hover); }
  `;
  document.head.appendChild(styleEl);

  document.querySelectorAll('#view-lessons .info-card .copy-mini-btn').forEach(b => b.remove());

  // ---------- helpers ----------
  function toDateSafe(v) {
    if (!v) return null;
    if (typeof v.toDate === 'function') return v.toDate();
    if (v instanceof Date) return v;
    if (typeof v === 'number') return new Date(v);
    if (typeof v === 'string') { const d = new Date(v); return isNaN(d) ? null : d; }
    return null;
  }
  function formatLastSeen(v) {
    const d = toDateSafe(v); if (!d) return '';
    const m = Math.floor(Math.max(0, Date.now() - d.getTime()) / 60000);
    if (m < 1) return 'indicə';
    if (m < 60) return m + ' dəq əvvəl';
    const h = Math.floor(m / 60);
    if (h < 24) return h + ' saat əvvəl';
    return Math.floor(h / 24) + ' gün əvvəl';
  }
  function findUser(uid) { return (state.users || []).find(u => u.id === uid); }
  function userName(u) { return (u && (u.nickname || u.name)) || 'İstifadəçi'; }
  function userAvatar(u) { return (u && u.avatar) || state.icons.avatar || '👤'; }
  function isOnline(u) { return !!(u && u.online); }

  // ---------- notification read state (localStorage) ----------
  function getReadIds() {
    const uid = state.userUid || myUidFeat || 'guest';
    try { return new Set(JSON.parse(localStorage.getItem('dilcate_notif_read_' + uid) || '[]')); }
    catch (e) { return new Set(); }
  }
  function saveReadIds(set) {
    const uid = state.userUid || myUidFeat || 'guest';
    try { localStorage.setItem('dilcate_notif_read_' + uid, JSON.stringify([...set])); } catch (e) {}
  }
  function markNotificationRead(id) {
    const s = getReadIds(); s.add(id); saveReadIds(s); renderNotifications();
  }
  function markAllNotificationsRead() {
    const s = getReadIds();
    (state.notifications || []).forEach(n => s.add(n.id));
    saveReadIds(s); renderNotifications();
  }

  // ---------- presence ----------
  async function updatePresence(online, activity, uidOverride) {
    const uid = uidOverride || state.userUid || myUidFeat;
    if (!uid) return;
    const f = await fbReady; if (!f || !f.db) return;
    try {
      await f.updateDoc(f.doc(f.db, 'users', uid), {
        online: !!online,
        activity: activity || state.currentActivity || 'Saytda',
        lastSeen: f.serverTimestamp()
      });
    } catch (e) {}
  }
  function setActivity(text) {
    state.currentActivity = text || 'Saytda';
    if (state.isLoggedIn || myUidFeat) updatePresence(true, state.currentActivity);
  }
  function startPresenceHeartbeat() {
    if (presenceTimer) clearInterval(presenceTimer);
    presenceTimer = setInterval(() => {
      if ((state.isLoggedIn || myUidFeat) && document.visibilityState === 'visible')
        updatePresence(true, state.currentActivity);
    }, 45000);
  }
  function stopPresenceHeartbeat() { if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null; } }

  document.addEventListener('visibilitychange', () => {
    if (!(state.isLoggedIn || myUidFeat)) return;
    updatePresence(document.visibilityState === 'visible', state.currentActivity);
  });
  window.addEventListener('beforeunload', () => {
    if (myUidFeat) updatePresence(false, 'Oflayn', myUidFeat);
  });

  // ---------- notifications UI ----------
  function ensureNotifUI() {
    const hr = document.querySelector('.header-right'); if (!hr) return;
    if (!document.getElementById('notifBtn')) {
      const btn = document.createElement('button');
      btn.className = 'icon-circle'; btn.id = 'notifBtn'; btn.title = 'Bildirişlər';
      btn.innerHTML = '🔔<span id="notifBadge" class="notif-badge" style="display:none;">0</span>';
      btn.addEventListener('click', e => { e.stopPropagation(); toggleNotifications(); });
      hr.insertBefore(btn, hr.firstChild);
    }
    if (!document.getElementById('notifDropdown')) {
      const dd = document.createElement('div');
      dd.id = 'notifDropdown'; dd.className = 'notif-dropdown';
      dd.innerHTML = `
        <div class="notif-head">
          <b>🔔 Bildirişlər</b>
          <button class="btn-soft" style="padding:3px 8px;font-size:11px;" onclick="markAllNotificationsRead()">Hamısını oxu</button>
        </div>
        <div id="notifList"></div>`;
      document.body.appendChild(dd);
      document.addEventListener('click', e => {
        if (!dd.classList.contains('open')) return;
        if (e.target.closest('#notifDropdown') || e.target.closest('#notifBtn')) return;
        dd.classList.remove('open');
      });
    }
  }
  function toggleNotifications() {
    const dd = document.getElementById('notifDropdown'); if (!dd) return;
    dd.classList.toggle('open');
    if (dd.classList.contains('open')) renderNotifications();
  }

  function renderNotifications() {
    ensureNotifUI();
    const badge = document.getElementById('notifBadge');
    const list = document.getElementById('notifList');
    if (!list) return;

    const readSet = getReadIds();
    const reqs = (state.incomingRequests || []).filter(uid =>
      uid && uid !== state.userUid && !(state.friends || []).includes(uid)
    );
    const items = (state.notifications || []).filter(n => n.type !== 'friend_request');
    const unreadCount = items.filter(n => !readSet.has(n.id)).length;
    const total = reqs.length + unreadCount;

    if (badge) {
      badge.textContent = total > 99 ? '99+' : String(total);
      badge.style.display = total > 0 ? 'flex' : 'none';
    }

    let html = '';
    if (reqs.length) {
      html += `<div style="font-size:11.5px;font-weight:800;color:var(--accent-pink);margin:4px 0 6px;">👋 Dostluq sorğuları</div>`;
      reqs.forEach(uid => {
        const u = findUser(uid);
        html += `
          <div class="notif-item unread">
            <div style="font-size:18px;">${userAvatar(u)}</div>
            <div class="notif-main">
              <b>${escapeHtml(userName(u))}</b> sizə dostluq sorğusu göndərdi.
              <div class="notif-actions">
                <button class="btn-primary" onclick="acceptFriendRequest('${uid}')">✅ Qəbul et</button>
                <button class="btn-soft" onclick="rejectFriendRequest('${uid}')">❌ Rədd et</button>
                <button class="btn-soft" onclick="openUserProfileModal('${uid}')">👤 Profil</button>
              </div>
            </div>
          </div>`;
      });
    }

    if (items.length) {
      html += `<div style="font-size:11.5px;font-weight:800;color:var(--accent-pink);margin:10px 0 6px;">🔔 Son bildirişlər</div>`;
      items.slice(0, 40).forEach(n => {
        const u = findUser(n.fromUid);
        const isRead = readSet.has(n.id);
        const icon = n.type === 'message' ? '💬' : n.type === 'group_message' ? '👥' : n.type === 'friend_accept' ? '✅' : '🔔';
        const title = n.type === 'message'
          ? `Mesaj: ${escapeHtml(n.fromName || userName(u))}`
          : n.type === 'group_message'
            ? `Qrup: ${escapeHtml(n.groupName || 'Qrup')} · ${escapeHtml(n.fromName || userName(u))}`
            : n.type === 'friend_accept'
              ? `${escapeHtml(n.fromName || userName(u))} sorğunuzu qəbul etdi`
              : 'Bildiriş';
        const sub = n.text ? escapeHtml(String(n.text).slice(0, 120)) : '';
        const dt = toDateSafe(n.createdAt);
        const timeStr = dt ? dt.toLocaleTimeString('az-AZ', { hour: '2-digit', minute: '2-digit' }) : '';
        html += `
          <div class="notif-item ${isRead ? '' : 'unread'}" onclick="openNotification('${n.id}')">
            <div style="font-size:18px;">${icon}</div>
            <div class="notif-main">
              <div><b>${title}</b></div>
              ${sub ? `<div class="notif-sub">${sub}</div>` : ''}
              <div class="notif-sub">${timeStr}</div>
            </div>
          </div>`;
      });
    }
    list.innerHTML = html || `<div class="letter-sub" style="text-align:center;padding:14px;">Bildiriş yoxdur ✨</div>`;
  }

  async function openNotification(id) {
    const n = (state.notifications || []).find(x => x.id === id);
    if (!n) return;
    markNotificationRead(id);
    const dd = document.getElementById('notifDropdown'); if (dd) dd.classList.remove('open');
    if (n.type === 'message' && n.fromUid) {
      switchMainTab('community');
      if (typeof setCommunityTab === 'function') setCommunityTab('friends');
      openChatWith(n.fromUid);
    } else if (n.type === 'group_message' && n.groupId) {
      switchMainTab('community');
      if (typeof setCommunityTab === 'function') setCommunityTab('friends');
      openGroupChat(n.groupId);
    } else if (n.type === 'friend_accept') {
      switchMainTab('community');
      if (typeof setCommunityTab === 'function') setCommunityTab('friends');
    }
  }

  // ---------- FRIEND REQUESTS (top-level collection: friendRequests) ----------
  async function sendFriendRequest(targetUid) {
    if (!state.isLoggedIn || !state.userUid) {
      showToast('⚠️ Əvvəlcə hesaba giriş edin'); openAuthModal('register'); return;
    }
    if (!targetUid || targetUid === state.userUid) return;
    if ((state.friends || []).includes(targetUid)) return;
    if ((state.outgoingRequests || []).includes(targetUid)) return showToast('⏳ Sorğu artıq göndərilib');

    const f = await fbReady;
    if (!f || !f.db) return showToast('❌ Firebase hazır deyil');

    try {
      await f.addDoc(f.collection(f.db, 'friendRequests'), {
        fromUid: state.userUid,
        toUid: targetUid,
        fromName: state.nickname || getDisplayNameFromState(),
        fromAvatar: state.avatar || GUEST_AVATAR,
        createdAt: f.serverTimestamp()
      });
      showToast('👋 Dostluq sorğusu göndərildi');
    } catch (e) {
      console.warn('sendFriendRequest:', e);
      showToast('❌ Sorğu göndərilmədi: ' + (e.code || e.message || 'xəta'));
    }
  }

  async function cancelFriendRequest(targetUid) {
    const f = await fbReady;
    if (!f || !f.db || !state.userUid) return;
    try {
      // tap fromUid==me & toUid==target
      const mod = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");
      const q = f.query(f.collection(f.db, 'friendRequests'),
        mod.where('fromUid', '==', state.userUid),
        mod.where('toUid', '==', targetUid));
      const snap = await mod.getDocs(q);
      const jobs = [];
      snap.forEach(d => jobs.push(f.deleteDoc(f.doc(f.db, 'friendRequests', d.id))));
      await Promise.all(jobs);
      state.outgoingRequests = (state.outgoingRequests || []).filter(x => x !== targetUid);
      showToast('Sorğu ləğv edildi');
      renderCommunity();
    } catch (e) {
      console.warn(e); showToast('❌ Ləğv edilmədi');
    }
  }

  async function acceptFriendRequest(fromUid) {
    if (!state.isLoggedIn || !state.userUid) return;
    if (!fromUid || fromUid === state.userUid) return;
    const f = await fbReady;
    if (!f || !f.db) return;

    const pairId = [state.userUid, fromUid].sort().join('__');

    try {
      // 1) create friendship doc (idempotent)
      await f.setDoc(f.doc(f.db, 'friendships', pairId), {
        members: [state.userUid, fromUid],
        createdAt: f.serverTimestamp()
      });

      // 2) delete the pending request (best effort)
      try {
        const mod = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");
        const q = f.query(f.collection(f.db, 'friendRequests'),
          mod.where('fromUid', '==', fromUid),
          mod.where('toUid', '==', state.userUid));
        const snap = await mod.getDocs(q);
        await Promise.all([...snap.docs].map(d => f.deleteDoc(f.doc(f.db, 'friendRequests', d.id)).catch(() => {})));
      } catch (e) {}

      // 3) notify sender
      await f.addDoc(f.collection(f.db, 'notifications'), {
        toUid: fromUid,
        fromUid: state.userUid,
        fromName: state.nickname || getDisplayNameFromState(),
        type: 'friend_accept',
        read: false,
        createdAt: f.serverTimestamp()
      }).catch(() => {});

      if (!(state.friends || []).includes(fromUid)) state.friends.push(fromUid);
      state.incomingRequests = (state.incomingRequests || []).filter(x => x !== fromUid);
      addXP(5, 'Yeni dost əlavə edildi');
      showToast('✅ Dostluq qəbul edildi');
      renderCommunity();
    } catch (e) {
      console.warn('acceptFriendRequest:', e);
      showToast('❌ Qəbul edilmədi: ' + (e.code || e.message || 'xəta'));
    }
  }

  async function rejectFriendRequest(fromUid) {
    const f = await fbReady;
    if (!f || !f.db || !state.userUid) return;
    try {
      const mod = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");
      const q = f.query(f.collection(f.db, 'friendRequests'),
        mod.where('fromUid', '==', fromUid),
        mod.where('toUid', '==', state.userUid));
      const snap = await mod.getDocs(q);
      await Promise.all([...snap.docs].map(d => f.deleteDoc(f.doc(f.db, 'friendRequests', d.id)).catch(() => {})));
      state.incomingRequests = (state.incomingRequests || []).filter(x => x !== fromUid);
      showToast('❌ Sorğu rədd edildi');
      renderCommunity();
    } catch (e) { console.warn(e); }
  }

  async function removeFriend(uid) {
    const f = await fbReady;
    if (!f || !f.db || !state.userUid) return;
    const pairId = [state.userUid, uid].sort().join('__');
    try {
      await f.deleteDoc(f.doc(f.db, 'friendships', pairId)).catch(() => {});
      state.friends = (state.friends || []).filter(x => x !== uid);
      showToast('Dostluqdan çıxarıldı');
      renderCommunity();
    } catch (e) { console.warn(e); }
  }

  function toggleFriend(uid) {
    if (!state.isLoggedIn) { showToast('Əvvəlcə person ikonundan qeydiyyatdan keçin'); openAuthModal('register'); return; }
    if ((state.friends || []).includes(uid)) {
      if (confirm('Dostluqdan çıxarmaq istəyirsiniz?')) removeFriend(uid);
    } else if ((state.outgoingRequests || []).includes(uid)) cancelFriendRequest(uid);
    else if ((state.incomingRequests || []).includes(uid)) acceptFriendRequest(uid);
    else sendFriendRequest(uid);
  }

  // ---------- groups ----------
  function ensureGroupsPanel() {
    const fs = document.getElementById('communityFriends'); if (!fs) return null;
    let p = document.getElementById('groupsPanel');
    if (!p) {
      p = document.createElement('div'); p.id = 'groupsPanel'; p.className = 'group-panel';
      fs.insertBefore(p, fs.firstChild);
    }
    return p;
  }
  function renderGroupsPanel() {
    const panel = ensureGroupsPanel(); if (!panel) return;
    const groups = state.groups || [];
    const rows = groups.map(g => {
      const members = Array.isArray(g.members) ? g.members : [];
      const onlineCount = members.filter(uid => isOnline(findUser(uid))).length;
      return `
        <div class="group-item">
          <div>
            <b>👥 ${escapeHtml(g.name || 'Qrup')}</b>
            <div class="letter-sub">${members.length} üzv • ${onlineCount} onlayn</div>
          </div>
          <button class="btn-primary" style="padding:5px 12px;font-size:12px;" onclick="openGroupChat('${g.id}')">${state.icons.chat} Aç</button>
        </div>`;
    }).join('');
    panel.innerHTML = `
      <div class="group-head">
        <h4 style="margin:0;"><span data-emoji="friends">${state.icons.friends}</span> Qruplar</h4>
        <button class="btn-primary" style="padding:6px 12px;font-size:12px;" onclick="openCreateGroupModal()">+ Qrup Yarat</button>
      </div>
      <div id="groupsList" style="display:flex;flex-direction:column;gap:8px;">
        ${rows || `<div class="letter-sub" style="text-align:center;">Hələ qrup yoxdur. Dostlarınızla qrup yaradın! ✨</div>`}
      </div>`;
  }

  function ensureGroupModal() {
    if (document.getElementById('createGroupModal')) return;
    const div = document.createElement('div');
    div.className = 'modal-overlay'; div.id = 'createGroupModal';
    div.innerHTML = `
      <div class="modal-box">
        <h3>👥 Yeni Qrup Yarat</h3>
        <input type="text" id="newGroupName" placeholder="Qrup adı (məs: Koreya Dostları)">
        <div style="font-size:12px;font-weight:700;color:var(--text-muted);">Üzvləri seçin (dostlar yuxarıda):</div>
        <div id="groupMembersPick" style="display:flex;flex-direction:column;gap:6px;max-height:240px;overflow-y:auto;"></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button class="btn-soft" onclick="closeModal('createGroupModal')">Ləğv et</button>
          <button class="btn-primary" onclick="createGroupFromModal()">Yarat</button>
        </div>
      </div>`;
    document.body.appendChild(div);
  }

  function openCreateGroupModal() {
    if (!state.isLoggedIn || !state.userUid) {
      showToast('⚠️ Qrup yaratmaq üçün giriş edin'); openAuthModal('login'); return;
    }
    ensureGroupModal();
    const pick = document.getElementById('groupMembersPick');
    const friendsSet = new Set(state.friends || []);
    // Dostlar + digər istifadəçilər (dostlar yuxarıda)
    const all = (state.users || []).filter(u => u && u.id && u.id !== state.userUid);
    all.sort((a, b) => {
      const fa = friendsSet.has(a.id) ? 0 : 1;
      const fb2 = friendsSet.has(b.id) ? 0 : 1;
      if (fa !== fb2) return fa - fb2;
      return (b.xp || 0) - (a.xp || 0);
    });

    if (!all.length) {
      pick.innerHTML = `<div class="letter-sub">Başqa istifadəçi yoxdur.</div>`;
    } else {
      pick.innerHTML = all.map(u => {
        const isFr = friendsSet.has(u.id);
        const online = isOnline(u);
        return `
          <label class="group-check-row">
            <input type="checkbox" name="groupMember" value="${u.id}">
            <span>${userAvatar(u)} ${escapeHtml(userName(u))} ${isFr ? '<span style="color:var(--accent-pink);font-size:11px;font-weight:800;">· DOST</span>' : ''}</span>
            <span class="presence-line">${online ? '<span class="online-dot"></span> Aktiv' : '<span class="offline-dot"></span> Aktiv deyil'}</span>
          </label>`;
      }).join('');
    }
    document.getElementById('newGroupName').value = '';
    document.getElementById('createGroupModal').classList.add('open');
  }

  async function createGroupFromModal() {
    const name = (document.getElementById('newGroupName').value || '').trim();
    const checked = [...document.querySelectorAll('#groupMembersPick input[name="groupMember"]:checked')].map(i => i.value);
    if (!name) return showToast('Qrup adını yazın!');
    if (!checked.length) return showToast('Ən azı 1 üzv seçin!');

    const f = await fbReady;
    if (!f || !f.db || !state.userUid) return showToast('❌ Firebase hazır deyil');

    try {
      const members = [state.userUid, ...checked];
      const ref = await f.addDoc(f.collection(f.db, 'groups'), {
        name, members,
        createdBy: state.userUid,
        createdAt: f.serverTimestamp()
      });

      // optimistik əlavə
      state.groups = [...(state.groups || []), { id: ref.id, name, members, createdBy: state.userUid }];
      renderGroupsPanel();
      closeModal('createGroupModal');
      showToast('👥 Qrup yaradıldı!');

      // qalan üzvlərə bildiriş (best effort)
      await Promise.all(checked.map(uid =>
        f.addDoc(f.collection(f.db, 'notifications'), {
          toUid: uid,
          fromUid: state.userUid,
          fromName: state.nickname || getDisplayNameFromState(),
          type: 'group_message',
          groupId: ref.id,
          groupName: name,
          text: 'Sizi qrupa əlavə etdi',
          read: false,
          createdAt: f.serverTimestamp()
        }).catch(() => {})
      ));

      setTimeout(() => {
        switchMainTab('community');
        if (typeof setCommunityTab === 'function') setCommunityTab('friends');
        openGroupChat(ref.id);
      }, 350);
    } catch (e) {
      console.warn('createGroupFromModal:', e);
      showToast('❌ Qrup yaradılmadı: ' + (e.code || e.message || 'xəta'));
    }
  }

  // ---------- chat ----------
  function stopChatListener() {
    if (chatUnsubFeat) { try { chatUnsubFeat(); } catch (e) {} chatUnsubFeat = null; }
  }

  async function openChatWith(userId) {
    if (!state.isLoggedIn) {
      showToast('💬 Mesaj üçün person ikonundan hesaba giriş edin'); openAuthModal('login'); return;
    }
    state.activeGroupId = null;
    state.activeChatUserId = userId;
    currentChatMsgs = []; currentChatMeta = { type: 'dm', otherUid: userId };
    stopChatListener();
    renderChatBox();

    const f = await fbReady;
    if (f && f.db && state.userUid && userId) {
      const roomId = [state.userUid, userId].sort().join('_');
      currentChatMeta = { type: 'dm', otherUid: userId, roomId };
      const q = f.query(f.collection(f.db, 'chats', roomId, 'messages'), f.orderBy('createdAt', 'asc'));
      chatUnsubFeat = f.onSnapshot(q, snap => {
        const msgs = []; const toMark = [];
        snap.forEach(d => {
          const m = d.data();
          const item = { id: d.id, from: m.from, to: m.to, fromName: m.fromName, text: m.text, readBy: m.readBy || [], createdAt: m.createdAt };
          msgs.push(item);
          if (m.from !== state.userUid && !(item.readBy || []).includes(state.userUid)) toMark.push(d.id);
        });
        currentChatMsgs = msgs;
        currentChatMeta = { type: 'dm', otherUid: userId, roomId };
        renderChatBox(msgs, currentChatMeta);
        toMark.forEach(mid =>
          f.updateDoc(f.doc(f.db, 'chats', roomId, 'messages', mid), { readBy: f.arrayUnion(state.userUid) }).catch(() => {})
        );
      });
    }
  }

  async function openGroupChat(groupId) {
    if (!state.isLoggedIn) {
      showToast('💬 Qrup mesajları üçün giriş edin'); openAuthModal('login'); return;
    }
    state.activeGroupId = groupId;
    state.activeChatUserId = null;
    currentChatMsgs = []; currentChatMeta = { type: 'group', groupId };
    stopChatListener();
    renderChatBox();

    const f = await fbReady;
    if (f && f.db && state.userUid && groupId) {
      const q = f.query(f.collection(f.db, 'chats', groupId, 'messages'), f.orderBy('createdAt', 'asc'));
      chatUnsubFeat = f.onSnapshot(q, snap => {
        const msgs = []; const toMark = [];
        snap.forEach(d => {
          const m = d.data();
          const item = { id: d.id, from: m.from, fromName: m.fromName, text: m.text, readBy: m.readBy || [], createdAt: m.createdAt };
          msgs.push(item);
          if (m.from !== state.userUid && !(item.readBy || []).includes(state.userUid)) toMark.push(d.id);
        });
        currentChatMsgs = msgs;
        currentChatMeta = { type: 'group', groupId };
        renderChatBox(msgs, currentChatMeta);
        toMark.forEach(mid =>
          f.updateDoc(f.doc(f.db, 'chats', groupId, 'messages', mid), { readBy: f.arrayUnion(state.userUid) }).catch(() => {})
        );
      });
    }
  }

  function renderChatBox(liveMsgs, meta) {
    if (liveMsgs !== undefined) { currentChatMsgs = Array.isArray(liveMsgs) ? liveMsgs : []; if (meta) currentChatMeta = meta; }
    const box = document.getElementById('chatMessagesBox');
    const title = document.getElementById('chatWithTitle');
    if (!box || !title) return;
    const myUid = state.userUid || state.userEmail || 'me';
    const isGroup = !!state.activeGroupId;
    const group = isGroup ? (state.groups || []).find(g => g.id === state.activeGroupId) : null;

    if (isGroup) {
      if (group) {
        const members = Array.isArray(group.members) ? group.members : [];
        const online = members.filter(uid => isOnline(findUser(uid))).length;
        title.innerHTML = `<span data-emoji="chat">${state.icons.chat}</span> 👥 ${escapeHtml(group.name || 'Qrup')} <span class="chat-status-line">${online}/${members.length} onlayn</span>`;
      } else {
        title.innerHTML = `<span data-emoji="chat">${state.icons.chat}</span> 👥 Qrup yüklənir...`;
      }
    } else {
      const target = state.users.find(u => u.id === state.activeChatUserId) || null;
      if (!target) {
        title.innerHTML = `<span data-emoji="chat">${state.icons.chat}</span> Mesajlar`;
        box.innerHTML = `<div class="letter-sub" style="text-align:center;margin:auto;">İstifadəçi seçin</div>`;
        return;
      }
      const online = isOnline(target);
      const act = online && target.activity ? ` • ${escapeHtml(target.activity)}` : '';
      const last = !online && target.lastSeen ? ` • son: ${formatLastSeen(target.lastSeen)}` : '';
      const statusHtml = online
        ? `<span class="online-dot"></span> Aktiv${act}`
        : `<span class="offline-dot"></span> Aktiv deyil${last}`;
      title.innerHTML = `<span data-emoji="chat">${state.icons.chat}</span> ${userAvatar(target)} ${escapeHtml(userName(target))} <span class="chat-status-line">${statusHtml}</span>`;
    }

    const msgs = currentChatMsgs || [];
    box.innerHTML = '';
    if (!msgs.length) {
      box.innerHTML = `<div class="letter-sub" style="text-align:center;margin:auto;">Hələ mesaj yoxdur. İlk mesajı yazın! ✨</div>`;
      return;
    }

    const members = group ? (Array.isArray(group.members) ? group.members : []) : [];
    const others = isGroup ? members.filter(uid => uid !== myUid) : (state.activeChatUserId ? [state.activeChatUserId] : []);
    const onlineOthers = others.filter(uid => isOnline(findUser(uid))).length;

    msgs.forEach(m => {
      const mine = (m.from === myUid) || (m.from === state.userEmail && !state.userUid);
      const wrap = document.createElement('div');
      wrap.style.cssText = `display:flex; flex-direction:column; align-self:${mine ? 'flex-end' : 'flex-start'}; max-width:86%;`;
      if (isGroup && !mine) {
        const s = document.createElement('div');
        s.style.cssText = 'font-size:10.5px;font-weight:700;opacity:.8;margin-bottom:2px;';
        s.textContent = m.fromName || userName(findUser(m.from));
        wrap.appendChild(s);
      }
      const bubble = document.createElement('div');
      bubble.style.cssText = `padding:7px 11px; border-radius:12px; font-size:13px;
        background:${mine ? 'var(--accent-pink)' : 'var(--bg-card)'};
        color:${mine ? '#fff' : 'var(--text-main)'};
        border:1px solid var(--border-color); word-break:break-word;`;
      bubble.textContent = m.text;
      wrap.appendChild(bubble);

      if (mine) {
        const readBy = m.readBy || [];
        const readCount = others.filter(uid => readBy.includes(uid)).length;
        let status = '🕓 Göndərildi';
        if (others.length && readCount >= others.length) status = isGroup ? '✅✅ Oxundu' : '✅ Oxundu';
        else if (readCount > 0) status = `✅ Oxundu (${readCount}/${others.length})`;
        else if (onlineOthers > 0) status = isGroup ? `📨 Çatdı (${onlineOthers} onlayn, oxunmayıb)` : '📨 Çatdı, oxunmayıb';
        else status = '🕓 Göndərildi (qarşı tərəf oflayn)';
        const st = document.createElement('div'); st.className = 'msg-status'; st.textContent = status;
        wrap.appendChild(st);
      }
      box.appendChild(wrap);
    });
    box.scrollTop = box.scrollHeight;
  }

  async function sendChatMessage() {
    const input = document.getElementById('chatInput');
    const text = input ? input.value.trim() : '';
    if (!text) return;
    if (!state.isLoggedIn || !state.userUid) {
      showToast('💬 Mesaj üçün person ikonundan hesaba giriş edin'); openAuthModal('login'); return;
    }
    const f = await fbReady;
    if (!f || !f.db) return;
    const fromName = state.nickname || getDisplayNameFromState();
    input.value = '';

    try {
      if (state.activeGroupId) {
        const group = (state.groups || []).find(g => g.id === state.activeGroupId);
        const groupId = state.activeGroupId;
        await f.addDoc(f.collection(f.db, 'chats', groupId, 'messages'), {
          from: state.userUid, fromName, text, readBy: [state.userUid], createdAt: f.serverTimestamp()
        });
        const members = (group && Array.isArray(group.members)) ? group.members : [];
        await Promise.all(members.filter(uid => uid !== state.userUid).map(uid =>
          f.addDoc(f.collection(f.db, 'notifications'), {
            toUid: uid, fromUid: state.userUid, fromName,
            type: 'group_message', groupId,
            groupName: group ? group.name : 'Qrup', text, read: false, createdAt: f.serverTimestamp()
          }).catch(() => {})
        ));
      } else {
        const targetUid = state.activeChatUserId; if (!targetUid) return;
        const roomId = [state.userUid, targetUid].sort().join('_');
        await f.addDoc(f.collection(f.db, 'chats', roomId, 'messages'), {
          from: state.userUid, to: targetUid, fromName, text,
          readBy: [state.userUid], createdAt: f.serverTimestamp()
        });
        await f.addDoc(f.collection(f.db, 'notifications'), {
          toUid: targetUid, fromUid: state.userUid, fromName,
          type: 'message', text, roomId, read: false, createdAt: f.serverTimestamp()
        }).catch(() => {});
      }
    } catch (e) { console.warn('sendChatMessage:', e); showToast('❌ Mesaj göndərilmədi'); }
  }

  // ---------- PROFILE VIEW MODAL ----------
  function ensureProfileViewModal() {
    if (document.getElementById('userProfileViewModal')) return;
    const div = document.createElement('div');
    div.className = 'modal-overlay'; div.id = 'userProfileViewModal';
    div.innerHTML = `
      <div class="modal-box" style="max-width:440px;">
        <div id="userProfileViewContent"></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button class="btn-soft" onclick="closeModal('userProfileViewModal')">Bağla</button>
        </div>
      </div>`;
    document.body.appendChild(div);
  }

  function openUserProfileModal(uid) {
    const u = findUser(uid);
    if (!u) return showToast('İstifadəçi tapılmadı');
    ensureProfileViewModal();
    const online = isOnline(u);
    const isMe = state.userUid === u.id;
    const isFriend = (state.friends || []).includes(u.id);
    const isOut = (state.outgoingRequests || []).includes(u.id);
    const isIn = (state.incomingRequests || []).includes(u.id) && !isFriend;

    let friendBtn = '';
    if (!isMe) {
      if (isFriend) friendBtn = `<button class="btn-soft" onclick="toggleFriend('${u.id}'); openUserProfileModal('${u.id}');">✅ Dostluqdan çıxar</button>`;
      else if (isOut) friendBtn = `<button class="btn-soft" onclick="cancelFriendRequest('${u.id}'); closeModal('userProfileViewModal');">⏳ Sorğunu ləğv et</button>`;
      else if (isIn) friendBtn = `
        <button class="btn-primary" onclick="acceptFriendRequest('${u.id}'); closeModal('userProfileViewModal');">✅ Qəbul et</button>
        <button class="btn-soft" onclick="rejectFriendRequest('${u.id}'); closeModal('userProfileViewModal');">❌ Rədd et</button>`;
      else friendBtn = `<button class="btn-soft" onclick="sendFriendRequest('${u.id}'); closeModal('userProfileViewModal');">+ Dost sorğusu</button>`;
    }

    const content = document.getElementById('userProfileViewContent');
    content.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;">
        <div class="avatar-btn" style="width:88px;height:88px;font-size:42px;">${userAvatar(u)}</div>
        <h3 style="margin:0;">${escapeHtml(userName(u))} ${isMe ? '<span style="font-size:12px;color:var(--text-muted);">(Siz)</span>' : ''}</h3>
        <div class="presence-line" style="justify-content:center;">
          ${online
            ? `<span class="online-dot"></span> Aktiv${u.activity ? ' • ' + escapeHtml(u.activity) : ''}`
            : `<span class="offline-dot"></span> Aktiv deyil${u.lastSeen ? ' • son: ' + formatLastSeen(u.lastSeen) : ''}`}
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px;">
        <div class="letter-box" style="cursor:default;padding:10px;text-align:center;">
          <div style="font-size:11.5px;font-weight:700;">${state.icons.xpStat} XP</div>
          <b style="font-size:16px;">${u.xp || 0}</b>
        </div>
        <div class="letter-box" style="cursor:default;padding:10px;text-align:center;">
          <div style="font-size:11.5px;font-weight:700;">${state.icons.streak} Seriya</div>
          <b style="font-size:16px;">${u.streak || 1} gün</b>
        </div>
        <div class="letter-box" style="cursor:default;padding:10px;text-align:center;">
          <div style="font-size:11.5px;font-weight:700;">${state.icons.tasks} Tapşırıq</div>
          <b style="font-size:16px;">${u.tasksDone || 0}</b>
        </div>
      </div>
      ${!isMe ? `
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:14px;">
          <button class="btn-primary" onclick="openChatWith('${u.id}'); closeModal('userProfileViewModal'); switchMainTab('community'); if(typeof setCommunityTab==='function') setCommunityTab('friends');">${state.icons.chat} Mesaj göndər</button>
          ${friendBtn}
        </div>` : `<div class="letter-sub" style="text-align:center;margin-top:10px;">Bu sizin profilinizdir. Tam redaktə üçün Profil bölməsinə keçin.</div>`}
    `;
    document.getElementById('userProfileViewModal').classList.add('open');
  }

  // ---------- renderCommunity override ----------
  function renderCommunity() {
    const board = document.getElementById('leaderboardList');
    if (board) {
      board.innerHTML = '';
      const sorted = [...state.users].sort((a, b) => (b.xp || 0) - (a.xp || 0));
      const medals = ['🥇', '🥈', '🥉'];
      if (!sorted.length) board.innerHTML = `<div class="letter-sub" style="text-align:center;">Hələ qeydiyyatlı istifadəçi yoxdur ✨</div>`;
      sorted.slice(0, 50).forEach((u, idx) => {
        const isMe = state.userUid && u.id === state.userUid;
        const row = document.createElement('div');
        row.className = 'dict-word-card';
        row.style.cursor = 'pointer';
        const dot = isOnline(u) ? '<span class="online-dot"></span>' : '<span class="offline-dot"></span>';
        row.innerHTML = `
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="font-size:20px;font-weight:700;">${medals[idx] || (idx + 1) + '.'}</span>
            <div class="avatar-btn" style="width:36px;height:36px;font-size:16px;">${u.avatar || state.icons.avatar}</div>
            <div>
              <div class="dict-word-title">${escapeHtml(u.nickname || u.name || 'Üzv')} ${isMe ? '(Siz)' : ''}</div>
              <div class="letter-sub">${dot} ${state.icons.streak} ${u.streak || 1} gün • ${escapeHtml(u.email || '')}</div>
            </div>
          </div>
          <div style="font-weight:700;color:var(--accent-pink);font-size:15px;">${state.icons.xpStat} ${u.xp || 0} XP</div>`;
        row.onclick = (e) => {
          if (e.target.closest('button')) return;
          openUserProfileModal(u.id);
        };
        board.appendChild(row);
      });
    }

    renderGroupsPanel();

    const ul = document.getElementById('usersFriendList');
    if (ul) {
      ul.innerHTML = '';
      if (!state.isLoggedIn) {
        ul.innerHTML = `<div class="letter-sub" style="text-align:center;">Dost əlavə etmək üçün person ikonundan qeydiyyatdan keçin ✨</div>`;
      } else {
        state.users.forEach(u => {
          if (!u || !u.id) return;
          if (state.userUid && u.id === state.userUid) return;

          const isFriend = (state.friends || []).includes(u.id);
          const isOut = (state.outgoingRequests || []).includes(u.id);
          const isIn = (state.incomingRequests || []).includes(u.id) && !isFriend;
          const online = isOnline(u);
          const presence = online
            ? `<span class="online-dot"></span> Aktiv${u.activity ? ' • ' + escapeHtml(u.activity) : ''}`
            : `<span class="offline-dot"></span> Aktiv deyil${u.lastSeen ? ' • son: ' + formatLastSeen(u.lastSeen) : ''}`;

          let actionBtns = '';
          if (isFriend) actionBtns = `<button class="btn-soft" style="padding:4px 10px;font-size:12px;" onclick="event.stopPropagation(); toggleFriend('${u.id}')">✅ Dost</button>`;
          else if (isOut) actionBtns = `<button class="btn-soft" style="padding:4px 10px;font-size:12px;" onclick="event.stopPropagation(); cancelFriendRequest('${u.id}')">⏳ Gözlənilir</button>`;
          else if (isIn) actionBtns = `
            <button class="btn-primary" style="padding:4px 10px;font-size:12px;" onclick="event.stopPropagation(); acceptFriendRequest('${u.id}')">✅ Qəbul et</button>
            <button class="btn-soft" style="padding:4px 10px;font-size:12px;" onclick="event.stopPropagation(); rejectFriendRequest('${u.id}')">❌ Rədd et</button>`;
          else actionBtns = `<button class="btn-soft" style="padding:4px 10px;font-size:12px;" onclick="event.stopPropagation(); sendFriendRequest('${u.id}')">+ Dost sorğusu</button>`;

          const div = document.createElement('div');
          div.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; background:var(--bg-main); padding:8px 10px; border-radius:10px; border:1px solid var(--border-color); flex-wrap:wrap;';
          div.innerHTML = `
            <div class="user-row-click" onclick="openUserProfileModal('${u.id}')">
              <b>${userAvatar(u)} ${escapeHtml(userName(u))}</b>
              <div class="letter-sub">${state.icons.xpStat} ${u.xp || 0} XP</div>
              <div class="presence-line">${presence}</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${actionBtns}
              <button class="btn-primary" style="padding:4px 10px;font-size:12px;" onclick="event.stopPropagation(); openChatWith('${u.id}')">${state.icons.chat} Mesaj</button>
            </div>`;
          ul.appendChild(div);
        });
      }
    }

    renderChatBox();
    renderNotifications();
  }

  // ---------- overrides ----------
  window.switchMainTab = function (tab) {
    origSwitchMainTab(tab);
    const map = { lessons: '📖 Dərslər', dictionary: '📚 Lüğət', stories: '📖 Hekayələr', test: '📝 Test', community: '👥 Dostlar', profile: '👤 Profil' };
    setActivity(map[tab] || 'Saytda');
  };
  window.renderLesson = function () {
    origRenderLesson();
    try {
      const lesson = state.lessons.find(l => l.id === state.currentLessonId) || state.lessons[0];
      if (state.isLoggedIn && lesson) setActivity('📖 Dərs: ' + (lesson.title || 'Dərs'));
    } catch (e) {}
  };

  window.toggleFriend = toggleFriend;
  window.openChatWith = openChatWith;
  window.openGroupChat = openGroupChat;
  window.sendChatMessage = sendChatMessage;
  window.renderChatBox = renderChatBox;
  window.renderCommunity = renderCommunity;
  window.sendFriendRequest = sendFriendRequest;
  window.cancelFriendRequest = cancelFriendRequest;
  window.acceptFriendRequest = acceptFriendRequest;
  window.rejectFriendRequest = rejectFriendRequest;
  window.removeFriend = removeFriend;
  window.openCreateGroupModal = openCreateGroupModal;
  window.createGroupFromModal = createGroupFromModal;
  window.openNotification = openNotification;
  window.markAllNotificationsRead = markAllNotificationsRead;
  window.toggleNotifications = toggleNotifications;
  window.openUserProfileModal = openUserProfileModal;

  // ---------- Firestore listeners ----------
  function listenMyDoc(uid) {
    const f = fb; if (!f || !f.db) return;
    if (myDocUnsub) { try { myDocUnsub(); } catch (e) {} myDocUnsub = null; }
    myDocUnsub = f.onSnapshot(f.doc(f.db, 'users', uid), snap => {
      if (!snap.exists()) return;
      const d = snap.data();
      let changed = false;
      if (typeof d.xp === 'number' && d.xp !== state.xp) { state.xp = d.xp; changed = true; }
      if (typeof d.streak === 'number' && d.streak !== state.streak) { state.streak = d.streak; changed = true; }
      if (typeof d.tasksDone === 'number' && d.tasksDone !== state.tasksDone) { state.tasksDone = d.tasksDone; changed = true; }
      if (d.avatar && d.avatar !== state.avatar) { state.avatar = d.avatar; renderAvatar(state.avatar); changed = true; }
      if (d.nickname && d.nickname !== state.nickname) { state.nickname = d.nickname; changed = true; }
      if (d.online !== true) updatePresence(true, state.currentActivity, uid).catch(() => {});
      if (changed) { updateHeaderXP(); renderCommunity(); renderNotifications(); }
    });
  }

  function listenIncomingRequests(uid) {
    const f = fb; if (!f || !f.db || !fbWhere) return;
    if (reqInUnsub) { try { reqInUnsub(); } catch (e) {} reqInUnsub = null; }
    const q = f.query(f.collection(f.db, 'friendRequests'), fbWhere('toUid', '==', uid));
    reqInUnsub = f.onSnapshot(q, snap => {
      const arr = [];
      snap.forEach(d => { const m = d.data(); if (m && m.fromUid) arr.push(m.fromUid); });
      const oldSet = new Set(state.incomingRequests || []);
      state.incomingRequests = arr;
      arr.forEach(fuid => {
        if (!oldSet.has(fuid)) {
          const u = findUser(fuid);
          showToast(`👋 ${userName(u)} dostluq sorğusu göndərdi`);
        }
      });
      renderCommunity(); renderNotifications();
    });
  }

  function listenOutgoingRequests(uid) {
    const f = fb; if (!f || !f.db || !fbWhere) return;
    if (reqOutUnsub) { try { reqOutUnsub(); } catch (e) {} reqOutUnsub = null; }
    const q = f.query(f.collection(f.db, 'friendRequests'), fbWhere('fromUid', '==', uid));
    reqOutUnsub = f.onSnapshot(q, snap => {
      const arr = [];
      snap.forEach(d => { const m = d.data(); if (m && m.toUid) arr.push(m.toUid); });
      state.outgoingRequests = arr;
      renderCommunity(); renderNotifications();
    });
  }

  function listenFriendships(uid) {
    const f = fb; if (!f || !f.db || !fbWhere) return;
    if (friendUnsub) { try { friendUnsub(); } catch (e) {} friendUnsub = null; }
    const q = f.query(f.collection(f.db, 'friendships'), fbWhere('members', 'array-contains', uid));
    friendUnsub = f.onSnapshot(q, snap => {
      const arr = [];
      snap.forEach(d => {
        const m = d.data();
        const members = Array.isArray(m.members) ? m.members : [];
        const other = members.find(x => x !== uid);
        if (other) arr.push(other);
      });
      state.friends = arr;
      renderCommunity(); renderNotifications();
    });
  }

  function listenNotifications(uid) {
    const f = fb; if (!f || !f.db || !fbWhere) return;
    if (notifUnsub) { try { notifUnsub(); } catch (e) {} notifUnsub = null; }
    const q = f.query(f.collection(f.db, 'notifications'), fbWhere('toUid', '==', uid));
    const oldIds = new Set();
    let first = true;
    notifUnsub = f.onSnapshot(q, snap => {
      const arr = [];
      snap.forEach(d => arr.push({ id: d.id, ...d.data() }));
      arr.sort((a, b) => (toDateSafe(b.createdAt)?.getTime() || 0) - (toDateSafe(a.createdAt)?.getTime() || 0));
      if (!first) {
        arr.forEach(n => {
          if (!oldIds.has(n.id)) {
            const readSet = getReadIds();
            if (readSet.has(n.id)) return;
            if (n.type === 'message') showToast(`💬 ${n.fromName || 'İstifadəçi'}: ${String(n.text || '').slice(0, 40)}`);
            else if (n.type === 'group_message') showToast(`👥 ${n.groupName || 'Qrup'}: ${String(n.text || '').slice(0, 40)}`);
            else if (n.type === 'friend_accept') showToast(`✅ ${n.fromName || 'İstifadəçi'} sorğunuzu qəbul etdi`);
          }
        });
      }
      arr.forEach(n => oldIds.add(n.id));
      first = false;
      state.notifications = arr;
      renderNotifications();
    });
  }

  function listenGroups(uid) {
    const f = fb; if (!f || !f.db || !fbWhere) return;
    if (groupsUnsub) { try { groupsUnsub(); } catch (e) {} groupsUnsub = null; }
    try {
      const q = f.query(f.collection(f.db, 'groups'), fbWhere('members', 'array-contains', uid));
      groupsUnsub = f.onSnapshot(q, snap => {
        const arr = [];
        snap.forEach(d => arr.push({ id: d.id, ...d.data() }));
        state.groups = arr;
        renderCommunity();
      });
    } catch (e) { console.warn('groups listener:', e); }
  }

  function startUserFeatures(user) {
    if (!user) return;
    myUidFeat = user.uid;
    lastPresenceUid = user.uid;
    state.userUid = state.userUid || user.uid;
    listenMyDoc(user.uid);
    listenIncomingRequests(user.uid);
    listenOutgoingRequests(user.uid);
    listenFriendships(user.uid);
    listenNotifications(user.uid);
    listenGroups(user.uid);
    updatePresence(true, state.currentActivity || 'Saytda', user.uid);
    setTimeout(() => updatePresence(true, state.currentActivity || 'Saytda', user.uid), 1500);
    startPresenceHeartbeat();
    renderCommunity();
    renderNotifications();
  }

  function stopUserFeatures() {
    stopChatListener();
    [myDocUnsub, reqInUnsub, reqOutUnsub, friendUnsub, notifUnsub, groupsUnsub].forEach(u => { try { u && u(); } catch (e) {} });
    myDocUnsub = reqInUnsub = reqOutUnsub = friendUnsub = notifUnsub = groupsUnsub = null;
    stopPresenceHeartbeat();
    if (lastPresenceUid) updatePresence(false, 'Oflayn', lastPresenceUid);
    lastPresenceUid = null; myUidFeat = null;
    state.notifications = []; state.groups = [];
    state.incomingRequests = []; state.outgoingRequests = []; state.friends = [];
    currentChatMsgs = [];
    renderNotifications(); renderCommunity();
  }

  async function setupFirebaseExtras() {
    const f = await fbReady; if (!f) return;
    try {
      const mod = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");
      if (mod.where) { f.where = mod.where; fbWhere = mod.where; }
    } catch (e) { console.warn('Firestore extra import:', e); }

    f.onAuthStateChanged(f.auth, user => {
      if (user) startUserFeatures(user);
      else stopUserFeatures();
    });
  }

  ensureNotifUI();
  ensureProfileViewModal();
  renderNotifications();
  renderCommunity();
  setupFirebaseExtras();
})();