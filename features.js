(function () {
  'use strict';

  // ---------- state əlavələri ----------
  state.incomingRequests = state.incomingRequests || [];
  state.outgoingRequests = state.outgoingRequests || [];
  state.notifications = state.notifications || [];
  state.groups = state.groups || [];
  state.activeGroupId = state.activeGroupId || null;
  state.currentActivity = state.currentActivity || 'Saytda';
  state._notifLoaded = false;

  let chatUnsubFeat = null;
  let notifUnsub = null;
  let groupsUnsub = null;
  let myDocUnsub = null;
  let presenceTimer = null;
  let lastPresenceUid = null;
  let fbWhere = null;
  let myUidFeat = null;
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
    .notif-badge {
      position:absolute; top:-6px; right:-6px; min-width:18px; height:18px; padding:0 5px;
      background:#ef4444; color:#fff; border-radius:999px; font-size:11px; font-weight:800;
      display:flex; align-items:center; justify-content:center; border:2px solid var(--bg-main);
      box-shadow:0 2px 6px rgba(0,0,0,.25);
    }
    .notif-dropdown {
      position:fixed; top:74px; right:22px; width:min(360px, calc(100vw - 24px));
      max-height:min(480px, calc(100vh - 120px)); overflow-y:auto;
      background:var(--bg-main); border:2px solid var(--border-color);
      border-radius:16px; box-shadow:var(--fluffy-shadow); padding:12px; z-index:2500;
      display:none;
    }
    .notif-dropdown.open { display:block; }
    .notif-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:8px; gap:8px; }
    .notif-item {
      background:var(--bg-card); border:1.5px solid var(--border-color); border-radius:12px;
      padding:8px 10px; margin-bottom:6px; font-size:12.5px; display:flex; gap:8px;
      align-items:flex-start; cursor:pointer;
    }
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
  `;
  document.head.appendChild(styleEl);

  function removeLessonCopyButtons() {
    document.querySelectorAll('#view-lessons .info-card .copy-mini-btn').forEach(b => b.remove());
  }
  removeLessonCopyButtons();

  // ---------- köməkçilər ----------
  function toDateSafe(v) {
    if (!v) return null;
    if (typeof v.toDate === 'function') return v.toDate();
    if (v instanceof Date) return v;
    if (typeof v === 'number') return new Date(v);
    if (typeof v === 'string') { const d = new Date(v); return isNaN(d) ? null : d; }
    return null;
  }
  function formatLastSeen(v) {
    const d = toDateSafe(v);
    if (!d) return '';
    const diff = Math.max(0, Date.now() - d.getTime());
    const m = Math.floor(diff / 60000);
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

  // ---------- presence ----------
  async function updatePresence(online, activity, uidOverride) {
    const uid = uidOverride || state.userUid || myUidFeat;
    if (!uid) return;
    const f = await fbReady;
    if (!f || !f.db) return;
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
      if ((state.isLoggedIn || myUidFeat) && document.visibilityState === 'visible') {
        updatePresence(true, state.currentActivity);
      }
    }, 45000);
  }
  function stopPresenceHeartbeat() {
    if (presenceTimer) { clearInterval(presenceTimer); presenceTimer = null; }
  }
  document.addEventListener('visibilitychange', () => {
    if (!(state.isLoggedIn || myUidFeat)) return;
    updatePresence(document.visibilityState === 'visible', state.currentActivity);
  });
  window.addEventListener('beforeunload', () => {
    if (myUidFeat) updatePresence(false, 'Oflayn', myUidFeat);
  });

  // ---------- bildiriş UI ----------
  function ensureNotifUI() {
    const headerRight = document.querySelector('.header-right');
    if (!headerRight) return;
    if (!document.getElementById('notifBtn')) {
      const btn = document.createElement('button');
      btn.className = 'icon-circle';
      btn.id = 'notifBtn';
      btn.title = 'Bildirişlər';
      btn.innerHTML = '🔔<span id="notifBadge" class="notif-badge" style="display:none;">0</span>';
      btn.addEventListener('click', e => { e.stopPropagation(); toggleNotifications(); });
      headerRight.insertBefore(btn, headerRight.firstChild);
    }
    if (!document.getElementById('notifDropdown')) {
      const dd = document.createElement('div');
      dd.id = 'notifDropdown';
      dd.className = 'notif-dropdown';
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
    const dd = document.getElementById('notifDropdown');
    if (!dd) return;
    dd.classList.toggle('open');
    if (dd.classList.contains('open')) renderNotifications();
  }

  function renderNotifications() {
    ensureNotifUI();
    const badge = document.getElementById('notifBadge');
    const list = document.getElementById('notifList');
    if (!list) return;

    const reqs = (state.incomingRequests || []).filter(uid => uid && uid !== state.userUid);
    const unreadOthers = (state.notifications || []).filter(n => !n.read && n.type !== 'friend_request');
    const total = reqs.length + unreadOthers.length;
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
              </div>
            </div>
          </div>`;
      });
    }

    const items = (state.notifications || []).filter(n => n.type !== 'friend_request');
    if (items.length) {
      html += `<div style="font-size:11.5px;font-weight:800;color:var(--accent-pink);margin:10px 0 6px;">🔔 Son bildirişlər</div>`;
      items.slice(0, 40).forEach(n => {
        const u = findUser(n.fromUid);
        const icon = n.type === 'message' ? '💬' : n.type === 'group_message' ? '👥' : n.type === 'friend_accept' ? '✅' : '🔔';
        const title = n.type === 'message'
          ? `Mesaj: ${escapeHtml(n.fromName || userName(u))}`
          : n.type === 'group_message'
            ? `Qrup: ${escapeHtml(n.groupName || 'Qrup')} · ${escapeHtml(n.fromName || userName(u))}`
            : n.type === 'friend_accept'
              ? `${escapeHtml(n.fromName || userName(u))} dostluq sorğunuzu qəbul etdi`
              : 'Bildiriş';
        const sub = n.text ? escapeHtml(String(n.text).slice(0, 120)) : '';
        const dt = toDateSafe(n.createdAt);
        const timeStr = dt ? dt.toLocaleTimeString('az-AZ', { hour: '2-digit', minute: '2-digit' }) : '';
        html += `
          <div class="notif-item ${n.read ? '' : 'unread'}" onclick="openNotification('${n.id}')">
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

  async function markNotificationRead(id) {
    const n = state.notifications.find(x => x.id === id);
    if (!n) return;
    if (!n.read) {
      n.read = true;
      const f = await fbReady;
      if (f && f.db && myUidFeat) {
        try { await f.updateDoc(f.doc(f.db, 'notifications', myUidFeat, 'items', id), { read: true }); } catch (e) {}
      }
      renderNotifications();
    }
  }

  async function markAllNotificationsRead() {
    const unread = state.notifications.filter(n => !n.read);
    if (!unread.length) return;
    const f = await fbReady;
    unread.forEach(n => n.read = true);
    if (f && f.db && myUidFeat) {
      await Promise.all(unread.map(n =>
        f.updateDoc(f.doc(f.db, 'notifications', myUidFeat, 'items', n.id), { read: true }).catch(() => {})
      ));
    }
    renderNotifications();
  }

  async function markRelatedNotifications(filterFn) {
    const targets = state.notifications.filter(n => !n.read && filterFn(n));
    if (!targets.length) return;
    targets.forEach(n => n.read = true);
    const f = await fbReady;
    if (f && f.db && myUidFeat) {
      await Promise.all(targets.map(n =>
        f.updateDoc(f.doc(f.db, 'notifications', myUidFeat, 'items', n.id), { read: true }).catch(() => {})
      ));
    }
    renderNotifications();
  }

  async function openNotification(id) {
    const n = state.notifications.find(x => x.id === id);
    if (!n) return;
    await markNotificationRead(id);
    const dd = document.getElementById('notifDropdown');
    if (dd) dd.classList.remove('open');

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

  // ---------- dostluq sorğuları ----------
  async function sendFriendRequest(targetUid) {
    if (!state.isLoggedIn || !state.userUid) {
      showToast('⚠️ Əvvəlcə hesaba giriş edin');
      openAuthModal('register');
      return;
    }
    if (!targetUid || targetUid === state.userUid) return;
    if (state.friends.includes(targetUid)) return;
    if (state.outgoingRequests.includes(targetUid)) return showToast('⏳ Sorğu artıq göndərilib');

    const f = await fbReady;
    if (!f || !f.db) return;

    try {
      await Promise.all([
        f.updateDoc(f.doc(f.db, 'users', state.userUid), { outgoingRequests: f.arrayUnion(targetUid) }),
        f.updateDoc(f.doc(f.db, 'users', targetUid), { incomingRequests: f.arrayUnion(state.userUid) })
      ]);
      if (!state.outgoingRequests.includes(targetUid)) state.outgoingRequests.push(targetUid);

      await f.addDoc(f.collection(f.db, 'notifications', targetUid, 'items'), {
        type: 'friend_request',
        fromUid: state.userUid,
        fromName: state.nickname || getDisplayNameFromState(),
        read: false,
        createdAt: f.serverTimestamp()
      }).catch(() => {});

      showToast('👋 Dostluq sorğusu göndərildi');
      renderCommunity();
    } catch (e) {
      console.warn(e);
      showToast('❌ Sorğu göndərilmədi');
    }
  }

  async function cancelFriendRequest(targetUid) {
    const f = await fbReady;
    if (!f || !f.db || !state.userUid) return;
    try {
      await Promise.all([
        f.updateDoc(f.doc(f.db, 'users', state.userUid), { outgoingRequests: f.arrayRemove(targetUid) }),
        f.updateDoc(f.doc(f.db, 'users', targetUid), { incomingRequests: f.arrayRemove(state.userUid) })
      ]);
      state.outgoingRequests = state.outgoingRequests.filter(x => x !== targetUid);
      showToast('Sorğu ləğv edildi');
      renderCommunity();
    } catch (e) {}
  }

  async function acceptFriendRequest(fromUid) {
    if (!state.isLoggedIn || !state.userUid) return;
    if (!fromUid || fromUid === state.userUid) return;
    const f = await fbReady;
    if (!f || !f.db) return;

    try {
      await Promise.all([
        f.updateDoc(f.doc(f.db, 'users', state.userUid), {
          friends: f.arrayUnion(fromUid),
          incomingRequests: f.arrayRemove(fromUid)
        }),
        f.updateDoc(f.doc(f.db, 'users', fromUid), {
          friends: f.arrayUnion(state.userUid),
          outgoingRequests: f.arrayRemove(state.userUid)
        })
      ]);
      if (!state.friends.includes(fromUid)) state.friends.push(fromUid);
      state.incomingRequests = state.incomingRequests.filter(x => x !== fromUid);

      await markRelatedNotifications(n => n.type === 'friend_request' && n.fromUid === fromUid);

      await f.addDoc(f.collection(f.db, 'notifications', fromUid, 'items'), {
        type: 'friend_accept',
        fromUid: state.userUid,
        fromName: state.nickname || getDisplayNameFromState(),
        read: false,
        createdAt: f.serverTimestamp()
      }).catch(() => {});

      addXP(5, 'Yeni dost əlavə edildi');
      showToast('✅ Dostluq qəbul edildi');
      renderCommunity();
    } catch (e) {
      console.warn(e);
      showToast('❌ Qəbul edilmədi');
    }
  }

  async function rejectFriendRequest(fromUid) {
    const f = await fbReady;
    if (!f || !f.db || !state.userUid) return;
    try {
      await Promise.all([
        f.updateDoc(f.doc(f.db, 'users', state.userUid), { incomingRequests: f.arrayRemove(fromUid) }),
        f.updateDoc(f.doc(f.db, 'users', fromUid), { outgoingRequests: f.arrayRemove(state.userUid) })
      ]);
      state.incomingRequests = state.incomingRequests.filter(x => x !== fromUid);
      await markRelatedNotifications(n => n.type === 'friend_request' && n.fromUid === fromUid);
      showToast('❌ Sorğu rədd edildi');
      renderCommunity();
    } catch (e) {}
  }

  async function removeFriend(uid) {
    const f = await fbReady;
    if (!f || !f.db || !state.userUid) return;
    try {
      await Promise.all([
        f.updateDoc(f.doc(f.db, 'users', state.userUid), { friends: f.arrayRemove(uid) }),
        f.updateDoc(f.doc(f.db, 'users', uid), { friends: f.arrayRemove(state.userUid) })
      ]);
      state.friends = state.friends.filter(x => x !== uid);
      showToast('Dostluqdan çıxarıldı');
      renderCommunity();
    } catch (e) {}
  }

  function toggleFriend(uid) {
    if (!state.isLoggedIn) {
      showToast('Əvvəlcə person ikonundan qeydiyyatdan keçin');
      openAuthModal('register');
      return;
    }
    if (state.friends.includes(uid)) {
      if (confirm('Dostluqdan çıxarmaq istəyirsiniz?')) removeFriend(uid);
    } else if (state.outgoingRequests.includes(uid)) {
      cancelFriendRequest(uid);
    } else if (state.incomingRequests.includes(uid)) {
      acceptFriendRequest(uid);
    } else {
      sendFriendRequest(uid);
    }
  }

  // ---------- qruplar ----------
  function ensureGroupsPanel() {
    const friendsSection = document.getElementById('communityFriends');
    if (!friendsSection) return null;
    let panel = document.getElementById('groupsPanel');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'groupsPanel';
      panel.className = 'group-panel';
      friendsSection.insertBefore(panel, friendsSection.firstChild);
    }
    return panel;
  }

  function renderGroupsPanel() {
    const panel = ensureGroupsPanel();
    if (!panel) return;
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
    div.className = 'modal-overlay';
    div.id = 'createGroupModal';
    div.innerHTML = `
      <div class="modal-box">
        <h3>👥 Yeni Qrup Yarat</h3>
        <input type="text" id="newGroupName" placeholder="Qrup adı (məs: Koreya Dostları)">
        <div style="font-size:12px;font-weight:700;color:var(--text-muted);">Dostları seçin:</div>
        <div id="groupMembersPick" style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow-y:auto;"></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button class="btn-soft" onclick="closeModal('createGroupModal')">Ləğv et</button>
          <button class="btn-primary" onclick="createGroupFromModal()">Yarat</button>
        </div>
      </div>`;
    document.body.appendChild(div);
  }

  function openCreateGroupModal() {
    if (!state.isLoggedIn || !state.userUid) {
      showToast('⚠️ Qrup yaratmaq üçün giriş edin');
      openAuthModal('login');
      return;
    }
    ensureGroupModal();
    const pick = document.getElementById('groupMembersPick');
    const friends = (state.friends || []).map(uid => findUser(uid)).filter(Boolean);
    if (!friends.length) {
      pick.innerHTML = `<div class="letter-sub">Hələ dostunuz yoxdur. Əvvəlcə dost əlavə edin.</div>`;
    } else {
      pick.innerHTML = friends.map(u => `
        <label class="group-check-row">
          <input type="checkbox" name="groupMember" value="${u.id}">
          <span>${userAvatar(u)} ${escapeHtml(userName(u))}</span>
          <span class="presence-line">${isOnline(u) ? '<span class="online-dot"></span> Aktiv' : '<span class="offline-dot"></span> Aktiv deyil'}</span>
        </label>`).join('');
    }
    document.getElementById('newGroupName').value = '';
    document.getElementById('createGroupModal').classList.add('open');
  }

  async function createGroupFromModal() {
    const name = (document.getElementById('newGroupName').value || '').trim();
    const checked = [...document.querySelectorAll('#groupMembersPick input[name="groupMember"]:checked')].map(i => i.value);
    if (!name) return showToast('Qrup adını yazın!');
    if (!checked.length) return showToast('Ən azı 1 dost seçin!');

    const f = await fbReady;
    if (!f || !f.db || !state.userUid) return;

    try {
      const members = [state.userUid, ...checked];
      const ref = await f.addDoc(f.collection(f.db, 'groups'), {
        name, members, createdBy: state.userUid,
        createdAt: f.serverTimestamp()
      });

      // dərhal yerli siyahıya əlavə et
      state.groups.push({ id: ref.id, name, members, createdBy: state.userUid });
      renderGroupsPanel();
      closeModal('createGroupModal');
      showToast('👥 Qrup yaradıldı!');

      await Promise.all(checked.map(uid =>
        f.addDoc(f.collection(f.db, 'notifications', uid, 'items'), {
          type: 'group_message',
          groupId: ref.id,
          groupName: name,
          fromUid: state.userUid,
          fromName: state.nickname || getDisplayNameFromState(),
          text: 'Sizi qrupa əlavə etdi',
          read: false,
          createdAt: f.serverTimestamp()
        }).catch(() => {})
      ));

      setTimeout(() => {
        switchMainTab('community');
        if (typeof setCommunityTab === 'function') setCommunityTab('friends');
        openGroupChat(ref.id);
      }, 400);
    } catch (e) {
      console.warn(e);
      showToast('❌ Qrup yaradılmadı');
    }
  }

  // ---------- çat ----------
  function stopChatListener() {
    if (chatUnsubFeat) { try { chatUnsubFeat(); } catch (e) {} chatUnsubFeat = null; }
  }

  async function openChatWith(userId) {
    if (!state.isLoggedIn) {
      showToast('💬 Mesaj üçün person ikonundan hesaba giriş edin');
      openAuthModal('login');
      return;
    }
    state.activeGroupId = null;
    state.activeChatUserId = userId;
    currentChatMsgs = [];
    currentChatMeta = { type: 'dm', otherUid: userId };
    stopChatListener();
    markRelatedNotifications(n => n.type === 'message' && n.fromUid === userId);
    renderChatBox();

    const f = await fbReady;
    if (f && f.db && state.userUid && userId) {
      const roomId = [state.userUid, userId].sort().join('_');
      currentChatMeta = { type: 'dm', otherUid: userId, roomId };
      const q = f.query(f.collection(f.db, 'chats', roomId, 'messages'), f.orderBy('createdAt', 'asc'));
      chatUnsubFeat = f.onSnapshot(q, snap => {
        const msgs = [];
        const toMark = [];
        snap.forEach(d => {
          const m = d.data();
          const item = {
            id: d.id, from: m.from, to: m.to, fromName: m.fromName,
            text: m.text, readBy: m.readBy || [], createdAt: m.createdAt
          };
          msgs.push(item);
          if (m.from !== state.userUid && !(item.readBy || []).includes(state.userUid)) toMark.push(d.id);
        });
        currentChatMsgs = msgs;
        currentChatMeta = { type: 'dm', otherUid: userId, roomId };
        renderChatBox(msgs, currentChatMeta);
        if (toMark.length) {
          toMark.forEach(mid =>
            f.updateDoc(f.doc(f.db, 'chats', roomId, 'messages', mid), { readBy: f.arrayUnion(state.userUid) }).catch(() => {})
          );
        }
      });
    }
  }

  async function openGroupChat(groupId) {
    if (!state.isLoggedIn) {
      showToast('💬 Qrup mesajları üçün giriş edin');
      openAuthModal('login');
      return;
    }
    state.activeGroupId = groupId;
    state.activeChatUserId = null;
    currentChatMsgs = [];
    currentChatMeta = { type: 'group', groupId };
    stopChatListener();
    markRelatedNotifications(n => (n.type === 'group_message' || n.type === 'message') && n.groupId === groupId);
    renderChatBox();

    const f = await fbReady;
    if (f && f.db && state.userUid && groupId) {
      const q = f.query(f.collection(f.db, 'chats', groupId, 'messages'), f.orderBy('createdAt', 'asc'));
      chatUnsubFeat = f.onSnapshot(q, snap => {
        const msgs = [];
        const toMark = [];
        snap.forEach(d => {
          const m = d.data();
          const item = {
            id: d.id, from: m.from, fromName: m.fromName,
            text: m.text, readBy: m.readBy || [], createdAt: m.createdAt
          };
          msgs.push(item);
          if (m.from !== state.userUid && !(item.readBy || []).includes(state.userUid)) toMark.push(d.id);
        });
        currentChatMsgs = msgs;
        currentChatMeta = { type: 'group', groupId };
        renderChatBox(msgs, currentChatMeta);
        if (toMark.length) {
          toMark.forEach(mid =>
            f.updateDoc(f.doc(f.db, 'chats', groupId, 'messages', mid), { readBy: f.arrayUnion(state.userUid) }).catch(() => {})
          );
        }
      });
    }
  }

  function renderChatBox(liveMsgs, meta) {
    if (liveMsgs !== undefined) {
      currentChatMsgs = Array.isArray(liveMsgs) ? liveMsgs : [];
      if (meta) currentChatMeta = meta;
    }

    const box = document.getElementById('chatMessagesBox');
    const title = document.getElementById('chatWithTitle');
    if (!box || !title) return;

    const myUid = state.userUid || state.userEmail || 'me';
    const isGroupMode = !!state.activeGroupId;
    const group = isGroupMode ? (state.groups || []).find(g => g.id === state.activeGroupId) : null;

    if (isGroupMode) {
      if (group) {
        const members = Array.isArray(group.members) ? group.members : [];
        const onlineCount = members.filter(uid => isOnline(findUser(uid))).length;
        title.innerHTML = `<span data-emoji="chat">${state.icons.chat}</span> 👥 ${escapeHtml(group.name || 'Qrup')} <span class="chat-status-line">${onlineCount}/${members.length} onlayn</span>`;
      } else {
        title.innerHTML = `<span data-emoji="chat">${state.icons.chat}</span> 👥 Qrup yüklənir...`;
      }
    } else {
      const target = state.users.find(u => u.id === state.activeChatUserId) || state.users.find(u => u.id !== myUid) || null;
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
    const others = isGroupMode
      ? members.filter(uid => uid !== myUid)
      : (state.activeChatUserId ? [state.activeChatUserId] : []);
    const onlineOthers = others.filter(uid => isOnline(findUser(uid))).length;

    msgs.forEach(m => {
      const mine = (m.from === myUid) || (m.from === state.userEmail && !state.userUid);
      const wrap = document.createElement('div');
      wrap.style.cssText = `display:flex; flex-direction:column; align-self:${mine ? 'flex-end' : 'flex-start'}; max-width:86%;`;

      if (isGroupMode && !mine) {
        const sender = document.createElement('div');
        sender.style.cssText = 'font-size:10.5px;font-weight:700;opacity:.8;margin-bottom:2px;';
        sender.textContent = m.fromName || userName(findUser(m.from));
        wrap.appendChild(sender);
      }

      const bubble = document.createElement('div');
      bubble.style.cssText = `
        padding: 7px 11px; border-radius: 12px; font-size: 13px;
        background: ${mine ? 'var(--accent-pink)' : 'var(--bg-card)'};
        color: ${mine ? '#fff' : 'var(--text-main)'};
        border: 1px solid var(--border-color);
        word-break: break-word;
      `;
      bubble.textContent = m.text;
      wrap.appendChild(bubble);

      if (mine) {
        const readBy = m.readBy || [];
        const readCount = others.filter(uid => readBy.includes(uid)).length;
        let status = '🕓 Göndərildi';
        if (others.length && readCount >= others.length) status = isGroupMode ? '✅✅ Oxundu' : '✅ Oxundu';
        else if (readCount > 0) status = `✅ Oxundu (${readCount}/${others.length})`;
        else if (onlineOthers > 0) status = isGroupMode ? `📨 Çatdı (${onlineOthers} onlayn, oxunmayıb)` : '📨 Çatdı, oxunmayıb';
        else status = '🕓 Göndərildi (qarşı tərəf oflayn)';

        const st = document.createElement('div');
        st.className = 'msg-status';
        st.textContent = status;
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
      showToast('💬 Mesaj üçün person ikonundan hesaba giriş edin');
      openAuthModal('login');
      return;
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
          from: state.userUid,
          fromName,
          text,
          readBy: [state.userUid],
          createdAt: f.serverTimestamp()
        });

        const members = (group && Array.isArray(group.members)) ? group.members : [];
        await Promise.all(members.filter(uid => uid !== state.userUid).map(uid =>
          f.addDoc(f.collection(f.db, 'notifications', uid, 'items'), {
            type: 'group_message',
            groupId,
            groupName: group ? group.name : 'Qrup',
            fromUid: state.userUid,
            fromName,
            text,
            read: false,
            createdAt: f.serverTimestamp()
          }).catch(() => {})
        ));
      } else {
        const targetUid = state.activeChatUserId;
        if (!targetUid) return;
        const roomId = [state.userUid, targetUid].sort().join('_');

        await f.addDoc(f.collection(f.db, 'chats', roomId, 'messages'), {
          from: state.userUid,
          to: targetUid,
          fromName,
          text,
          readBy: [state.userUid],
          createdAt: f.serverTimestamp()
        });

        await f.addDoc(f.collection(f.db, 'notifications', targetUid, 'items'), {
          type: 'message',
          fromUid: state.userUid,
          fromName,
          text,
          roomId,
          read: false,
          createdAt: f.serverTimestamp()
        }).catch(() => {});
      }
    } catch (e) {
      console.warn(e);
      showToast('❌ Mesaj göndərilmədi');
    }
  }

  // ---------- renderCommunity override ----------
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
        const isMe = state.userUid && u.id === state.userUid;
        const row = document.createElement('div');
        row.className = 'dict-word-card';
        const onlineDot = isOnline(u) ? '<span class="online-dot"></span>' : '<span class="offline-dot"></span>';
        row.innerHTML = `
          <div style="display:flex; align-items:center; gap:10px;">
            <span style="font-size:20px; font-weight:700;">${medals[idx] || (idx + 1) + '.'}</span>
            <div class="avatar-btn" style="width:36px;height:36px;font-size:16px;">${u.avatar || state.icons.avatar}</div>
            <div>
              <div class="dict-word-title">${escapeHtml(u.nickname || u.name || 'Üzv')} ${isMe ? '(Siz)' : ''}</div>
              <div class="letter-sub">${onlineDot} ${state.icons.streak} ${u.streak || 1} gün • ${escapeHtml(u.email || '')}</div>
            </div>
          </div>
          <div style="font-weight:700; color:var(--accent-pink); font-size:15px;">${state.icons.xpStat} ${u.xp || 0} XP</div>`;
        board.appendChild(row);
      });
    }

    renderGroupsPanel();

    const usersList = document.getElementById('usersFriendList');
    if (usersList) {
      usersList.innerHTML = '';
      if (!state.isLoggedIn) {
        usersList.innerHTML = `<div class="letter-sub" style="text-align:center;">Dost əlavə etmək üçün person ikonundan qeydiyyatdan keçin ✨</div>`;
      } else {
        state.users.forEach(u => {
          if (!u || !u.id) return;
          if (state.userUid && u.id === state.userUid) return;

          const isFriend = state.friends.includes(u.id);
          const isOut = state.outgoingRequests.includes(u.id);
          const isIn = state.incomingRequests.includes(u.id);
          const online = isOnline(u);
          const presence = online
            ? `<span class="online-dot"></span> Aktiv${u.activity ? ' • ' + escapeHtml(u.activity) : ''}`
            : `<span class="offline-dot"></span> Aktiv deyil${u.lastSeen ? ' • son: ' + formatLastSeen(u.lastSeen) : ''}`;

          const div = document.createElement('div');
          div.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; background:var(--bg-main); padding:8px 10px; border-radius:10px; border:1px solid var(--border-color); flex-wrap:wrap;';

          let actionBtns = '';
          if (isFriend) {
            actionBtns = `<button class="btn-soft" style="padding:4px 10px;font-size:12px;" onclick="toggleFriend('${u.id}')">✅ Dost</button>`;
          } else if (isOut) {
            actionBtns = `<button class="btn-soft" style="padding:4px 10px;font-size:12px;" onclick="cancelFriendRequest('${u.id}')">⏳ Gözlənilir (ləğv et)</button>`;
          } else if (isIn) {
            actionBtns = `
              <button class="btn-primary" style="padding:4px 10px;font-size:12px;" onclick="acceptFriendRequest('${u.id}')">✅ Qəbul et</button>
              <button class="btn-soft" style="padding:4px 10px;font-size:12px;" onclick="rejectFriendRequest('${u.id}')">❌ Rədd et</button>`;
          } else {
            actionBtns = `<button class="btn-soft" style="padding:4px 10px;font-size:12px;" onclick="sendFriendRequest('${u.id}')">+ Dost sorğusu</button>`;
          }

          div.innerHTML = `
            <div style="min-width:140px; flex:1;">
              <b>${userAvatar(u)} ${escapeHtml(userName(u))}</b>
              <div class="letter-sub">${state.icons.xpStat} ${u.xp || 0} XP</div>
              <div class="presence-line">${presence}</div>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              ${actionBtns}
              <button class="btn-primary" style="padding:4px 10px;font-size:12px;" onclick="openChatWith('${u.id}')">${state.icons.chat} Mesaj</button>
            </div>`;
          usersList.appendChild(div);
        });
      }
    }

    renderChatBox();
    renderNotifications();
  }

  // ---------- override-lar ----------
  window.switchMainTab = function (tab) {
    origSwitchMainTab(tab);
    const map = { lessons: '📖 Dərslər', dictionary: '📚 Lüğət', stories: '📖 Hekayələr', test: '📝 Test', community: '👥 Dostlar', profile: '👤 Profil' };
    setActivity(map[tab] || 'Saytda');
    if (tab === 'community') renderCommunity();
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

  // ---------- Firestore listener-lər ----------
  function listenMyDoc(uid) {
    const f = fb;
    if (!f || !f.db) return;
    if (myDocUnsub) { try { myDocUnsub(); } catch (e) {} myDocUnsub = null; }
    myDocUnsub = f.onSnapshot(f.doc(f.db, 'users', uid), snap => {
      if (!snap.exists()) return;
      const d = snap.data();
      let changed = false;

      const inc = Array.isArray(d.incomingRequests) ? d.incomingRequests : [];
      const out = Array.isArray(d.outgoingRequests) ? d.outgoingRequests : [];
      const fr = Array.isArray(d.friends) ? d.friends : [];

      if (JSON.stringify(inc) !== JSON.stringify(state.incomingRequests)) { state.incomingRequests = inc; changed = true; }
      if (JSON.stringify(out) !== JSON.stringify(state.outgoingRequests)) { state.outgoingRequests = out; changed = true; }
      if (JSON.stringify(fr) !== JSON.stringify(state.friends)) { state.friends = fr; changed = true; }

      if (typeof d.xp === 'number' && d.xp !== state.xp) { state.xp = d.xp; changed = true; }
      if (typeof d.streak === 'number' && d.streak !== state.streak) { state.streak = d.streak; changed = true; }
      if (typeof d.tasksDone === 'number' && d.tasksDone !== state.tasksDone) { state.tasksDone = d.tasksDone; changed = true; }
      if (d.avatar && d.avatar !== state.avatar) { state.avatar = d.avatar; renderAvatar(state.avatar); changed = true; }
      if (d.nickname && d.nickname !== state.nickname) { state.nickname = d.nickname; changed = true; }

      if (d.online !== true) updatePresence(true, state.currentActivity, uid).catch(() => {});
      if (changed) {
        updateHeaderXP();
        renderCommunity();
        renderNotifications();
      }
    });
  }

  function listenNotifications(uid) {
    const f = fb;
    if (!f || !f.db) return;
    if (notifUnsub) { try { notifUnsub(); } catch (e) {} notifUnsub = null; }
    notifUnsub = f.onSnapshot(f.collection(f.db, 'notifications', uid, 'items'), snap => {
      const arr = [];
      snap.forEach(d => arr.push({ id: d.id, ...d.data() }));
      arr.sort((a, b) => {
        const da = toDateSafe(a.createdAt);
        const db = toDateSafe(b.createdAt);
        return (db ? db.getTime() : 0) - (da ? da.getTime() : 0);
      });
      const oldIds = new Set((state.notifications || []).map(n => n.id));
      const first = !state._notifLoaded;
      state.notifications = arr;
      state._notifLoaded = true;
      renderNotifications();

      if (!first) {
        arr.forEach(n => {
          if (!oldIds.has(n.id) && !n.read) {
            if (n.type === 'friend_request') showToast(`👋 ${n.fromName || 'İstifadəçi'} dostluq sorğusu göndərdi`);
            else if (n.type === 'message') showToast(`💬 ${n.fromName || 'İstifadəçi'}: ${String(n.text || '').slice(0, 40)}`);
            else if (n.type === 'group_message') showToast(`👥 ${n.groupName || 'Qrup'}: ${String(n.text || '').slice(0, 40)}`);
            else if (n.type === 'friend_accept') showToast(`✅ ${n.fromName || 'İstifadəçi'} sorğunuzu qəbul etdi`);
          }
        });
      }
    });
  }

  function listenGroups(uid) {
    const f = fb;
    if (!f || !f.db) return;
    if (groupsUnsub) { try { groupsUnsub(); } catch (e) {} groupsUnsub = null; }
    if (!fbWhere) return;
    try {
      const q = f.query(f.collection(f.db, 'groups'), fbWhere('members', 'array-contains', uid));
      groupsUnsub = f.onSnapshot(q, snap => {
        const arr = [];
        snap.forEach(d => arr.push({ id: d.id, ...d.data() }));
        state.groups = arr;
        renderCommunity();
      });
    } catch (e) {
      console.warn('groups listener xətası:', e);
    }
  }

  function startUserFeatures(user) {
    if (!user) return;
    myUidFeat = user.uid;
    lastPresenceUid = user.uid;
    state.userUid = state.userUid || user.uid;
    state._notifLoaded = false;
    listenMyDoc(user.uid);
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
    if (myDocUnsub) { try { myDocUnsub(); } catch (e) {} myDocUnsub = null; }
    if (notifUnsub) { try { notifUnsub(); } catch (e) {} notifUnsub = null; }
    if (groupsUnsub) { try { groupsUnsub(); } catch (e) {} groupsUnsub = null; }
    stopPresenceHeartbeat();
    if (lastPresenceUid) updatePresence(false, 'Oflayn', lastPresenceUid);
    lastPresenceUid = null;
    myUidFeat = null;
    state._notifLoaded = false;
    state.notifications = [];
    state.groups = [];
    state.incomingRequests = [];
    state.outgoingRequests = [];
    currentChatMsgs = [];
    renderNotifications();
    renderCommunity();
  }

  // ---------- init ----------
  async function setupFirebaseExtras() {
    const f = await fbReady;
    if (!f) return;

    try {
      const mod = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");
      if (mod.where) { f.where = mod.where; fbWhere = mod.where; }
      if (mod.writeBatch) f.writeBatch = mod.writeBatch;
    } catch (e) {
      console.warn('Firestore extra import xətası:', e);
    }

    f.onAuthStateChanged(f.auth, user => {
      if (user) startUserFeatures(user);
      else stopUserFeatures();
    });
  }

  ensureNotifUI();
  renderNotifications();
  renderCommunity();
  setupFirebaseExtras();
})();