// BIGDREAM Financial Dashboard – App shell, sidebar nav, routing, tweaks integration.
// Globals: React, ReactDOM, all dashboards & pages, WTPData

const { useState: aState, useEffect: aEffect, useMemo: aMemo } = React;

// ─── One-time stale-projects cache reset (2026-06-15) ───────────────────────
// อาการ: บางเครื่อง cache projects ค้างจำนวนเก่า (เช่น 319) < ชีตจริง (648) →
//   anti-wedge เด้งวนไม่หยุด (ข้อมูลไม่หาย เพราะระบบยึดชีต แต่ log รก + เครื่องหน่วง).
// แก้: ล้าง "เฉพาะ projects" ใน cache รอบเดียว — คง users ไว้ให้ยังล็อกอินได้ —
//   + ทิ้ง snapshot 120-คอลัมน์เก่า → บังคับ re-sync projects จากชีต (648) แล้วค้างนิ่ง.
// flag กันรันซ้ำ. ปลอดภัย: anti-empty-push + server base-reconcile กันดัน [] ทับชีต.
(function () {
  try {
    if (localStorage.getItem('bdh-proj-resync-v1') === '1') return;
    var raw = localStorage.getItem('bdh-fin-data-v8');
    if (raw) {
      var c = JSON.parse(raw);
      if (c && Array.isArray(c.projects)) { c.projects = []; localStorage.setItem('bdh-fin-data-v8', JSON.stringify(c)); }
    }
    localStorage.removeItem('bdh-proj-control-v2'); // ทิ้ง snapshot เก่า → ใช้ data.projects (synced 648) แทน
    localStorage.setItem('bdh-proj-resync-v1', '1');
  } catch (_) {}
})();

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "themeMode": "green",
  "accentHue": 150,
  "fontPair": "plex",
  "density": "regular",
  "showAnimations": true,
  "sidebarStyle": "filled"
}/*EDITMODE-END*/;

// ─── Page catalog — แหล่งความจริงเดียวของ "หน้าทั้งหมด + กลุ่มในเมนู" ─────────
// ใช้ร่วมกัน 3 ที่: (ก) เมนู sidebar (ข) ตัวช้อยส์ "เลือกหน้าที่เข้าถึงได้" รายคน
// ในหน้า Users (ค) ลำดับ fallback ตอน redirect. เพิ่มหน้าใหม่ → เพิ่มที่นี่ที่เดียว
// (แล้วต่อ route + case ใน App ตามปกติ) ไม่งั้นหน้าใหม่จะไม่โผล่ในตัวเลือกสิทธิ์.
// ★ BIGDREAM = 12 หน้า (BIO มี 30+ · ที่เหลือถูกตัดออกทั้งไฟล์ ดู index.html)
//   `data_bank` (DATA BANK · บัญชีธนาคาร) ไม่อยู่ในเมนูแล้ว — ย้ายไปเป็น "แท็บ"
//   ในหน้า `daily_balance` (บันทึกยอดธนาคาร) ตามที่ตกลงไว้
const PAGE_GROUPS = [
  // กลุ่ม "งบการเงิน" (2026-11-26 · แบบ Water POG / BIOAXEL) — BIGDREAM มีงบเดียวคืองบกระแสเงินสด
  //   (ชื่อเมนูเดิม "Executive Cash Flow" · key 'dash' คงไว้ = สถานะพับเมนูของแต่ละคนไม่หาย)
  { key: 'dash', label: 'งบการเงิน', items: [
    ['cashflow_present', 'งบกระแสเงินสด',         'chart'],
  ] },
  { key: 'reports', label: 'รายงาน / วิเคราะห์', items: [
    ['bank_diary',        'Bank Daily',           'bank'],
    ['receipts',          'ประวัติรับเงิน',        'receivables'],
    ['cf_coding',         'งบกระทบยอดกระแสเงินสด', 'chart'],
  ] },
  { key: 'manage', label: 'จัดการข้อมูล', items: [
    ['invoices',      'ลูกหนี้คงค้าง',           'invoice'],
    // 2026-12-15 ยกกลับจาก BIO — Bank Daily โชว์ประมาณการเฉพาะวันนี้เป็นต้นไป รายการที่วันผ่านไปแล้วไม่มีที่ให้ลบ
    ['data_forecast', 'ประมาณการรายจ่าย',        'forecast'],
    ['data_pv',       'ใบสำคัญจ่าย',             'money'],
    ['data_payable',  'เจ้าหนี้คงค้าง',           'arrow_up'],
    ['daily_balance', 'บันทึกยอดธนาคาร',         'bank'],
  ] },
  // ระบบ — manager เท่านั้น (บังคับใน canViewPage — เลือกให้ role อื่นไม่ได้)
  { key: 'system', label: 'ระบบ', managerOnly: true, items: [
    ['audit_log', 'Audit Log',            'settings'],
    ['backup',    'สำรอง / กู้คืนข้อมูล', 'settings'],
    ['users',     'จัดการผู้ใช้',         'settings'],
  ] },
];
const PAGE_ORDER   = PAGE_GROUPS.reduce((a, g) => a.concat(g.items.map(it => it[0])), []);
const PAGE_KEY_SET = new Set(PAGE_ORDER);
const PAGE_LABEL   = {};
PAGE_GROUPS.forEach(g => g.items.forEach(([k, label]) => { PAGE_LABEL[k] = label; }));
const MANAGER_ONLY_PAGES = new Set(PAGE_GROUPS
  .filter(g => g.managerOnly)
  .reduce((a, g) => a.concat(g.items.map(it => it[0])), []));

// ─── "หน้าที่เลือกเอง" รายคน ────────────────────────────────────────────────
// เก็บเป็น CSV string ในฟิลด์ `pages` ของแถว users (สตริงล้วน → sync ผ่าน jsonb
// ได้เหมือนฟิลด์อื่น เช่น active:'true'). ว่าง = ไม่กำหนดเอง → ใช้ตาม role.
// รับทั้ง array และ string เผื่อ backend คืนคนละรูป.
function wtpParsePages(raw) {
  const arr = Array.isArray(raw) ? raw : String(raw == null ? '' : raw).split(',');
  return arr.map(s => String(s).trim()).filter(s => PAGE_KEY_SET.has(s));
}
function wtpPagesToStr(raw) { return wtpParsePages(raw).join(','); }

// ─── Role-based permission system ──────────────────────────────────────────
//
// Routes accessible per role + action flags. Read via window.WTPAuth.* helpers
// from any page. Role is set at login (in handleLogin) and persists in the
// session object in localStorage; it never changes mid-session so a simple
// global-object pattern is enough (no Context / re-render churn needed).
//
// ★ role = ค่าตั้งต้นของ "หน้าที่เห็น" + เป็นตัวคุม "สิทธิ์แก้ไข" (canEdit/canDelete/…)
//   เสมอ. ถ้า manager ตั้ง `pages` (เลือกเอง) ให้ user คนไหน → รายการนั้นชนะเฉพาะ
//   เรื่อง "หน้าที่เห็น" ส่วนสิทธิ์แก้ไขยังอิง role เดิม.
const ROLE_PERMS = {
  // ผู้บริหาร — เห็นเฉพาะ Executive Cash Flow Dashboard
  viewer: {
    pages: new Set(['cashflow_present']),
    canEdit: false, canDelete: false, canApprove: false, canManageUsers: false,
  },
  // ฝ่ายการเงิน — ทำงานปกติ เพิ่ม/แก้ได้ แต่ลบไม่ได้ + ไม่เห็น audit + users
  staff: {
    pages: '*', excludePages: new Set(['users', 'audit_log', 'backup']),
    canEdit: true, canDelete: false, canApprove: true, canManageUsers: false,
  },
  // หัวหน้า — ทำได้ทุกอย่าง รวมจัดการ users + ดู audit log
  manager: {
    pages: '*',
    canEdit: true, canDelete: true, canApprove: true, canManageUsers: true,
  },
  // เจ้าของ — ดูได้ทุกหน้า แต่แก้/ลบไม่ได้ + ไม่เห็น audit + users + บันทึกยอดธนาคาร
  owner: {
    pages: '*', excludePages: new Set(['users', 'audit_log', 'backup', 'daily_balance', 'bank_diary']),
    canEdit: false, canDelete: false, canApprove: false, canManageUsers: false,
  },
  // ผู้นำเสนอ (2026-11-26 · แบบ Water POG / BIOAXEL) — บัญชีกลางสำหรับพรีเซนต์ เห็นแค่กลุ่ม "งบการเงิน"
  //   (BIGDREAM = งบกระแสเงินสดหน้าเดียว) ดูอย่างเดียว · RLS: role นี้เขียนได้แค่ตาราง execNotes (โน้ตบทวิเคราะห์)
  //   เข้าได้ 2 ทาง: ชื่อผู้ใช้ของบัญชีนี้ (WTP_CONFIG.PRESENTER_USERNAME) + รหัส หรือชื่อผู้ใช้ของคนที่ถูกติ๊ก
  //   "🎤 เข้าบัญชีผู้นำเสนอได้" (users.canPresent='true') + รหัสของบัญชีนี้ — ดู LoginPage / authSignInPresenterAlias
  presenter: {
    pages: new Set(['cashflow_present']),
    canEdit: false, canDelete: false, canApprove: false, canManageUsers: false,
  },
};
function _getSession() {
  try { return JSON.parse(localStorage.getItem('bdh-session') || 'null'); } catch { return null; }
}
function _getRole() {
  const s = _getSession();
  return (s && s.role) || 'viewer';
}
function _getPerms(role) { return ROLE_PERMS[role] || ROLE_PERMS.viewer; }
// หน้าที่ manager เลือกไว้ให้ user คนนี้ — null = ไม่ได้กำหนด → ใช้ตาม role
// (session.pages ถูกเติมจากแถว users ตอน sync — ดู effect ใน App)
function _getCustomPages() {
  const list = wtpParsePages((_getSession() || {}).pages);
  return list.length ? new Set(list) : null;
}
window.WTPAuth = {
  role() { return _getRole(); },
  can(action) { return _getPerms(_getRole())[action] === true; },
  // หน้าที่ role นี้เห็นตามค่าตั้งต้น (ยังไม่คิดรายการที่เลือกเอง) — หน้า Users ใช้ตั้งค่าเริ่มต้นให้ช่องติ๊ก
  rolePages(role) {
    const p = _getPerms(role || _getRole());
    if (p.pages === '*') return PAGE_ORDER.filter(k => !(p.excludePages && p.excludePages.has(k)));
    return PAGE_ORDER.filter(k => p.pages.has(k));
  },
  hasCustomPages() { return !!_getCustomPages(); },
  canViewPage(route) {
    // ★ หน้าที่ไม่มีอยู่จริง (ถูกตัดออกตอน fork จาก BIO · ลิงก์/บุ๊กมาร์กเก่า #checks #budget …) = เข้าไม่ได้
    //   ไม่งั้น role ที่ pages:'*' (manager/staff/owner) ผ่านด่านนี้ → route guard ไม่พาออก → ค้างอยู่หน้าที่ไม่มีจริง
    //   (เคยจอขาวทั้งแอป เพราะ Topbar หา routes.daily ไม่เจอ · รีเฟรชก็ไม่หาย เพราะ hash ยังค้าง)
    if (!PAGE_KEY_SET.has(route)) return false;
    const p = _getPerms(_getRole());
    // ★ พื้นบังคับ: หน้ากลุ่ม "ระบบ" ต้องเป็น manager เสมอ — รายการที่เลือกเองข้ามข้อนี้ไม่ได้
    if (MANAGER_ONLY_PAGES.has(route) && p.canManageUsers !== true) return false;
    const custom = _getCustomPages();
    if (custom) return custom.has(route);
    if (p.pages === '*') return !p.excludePages || !p.excludePages.has(route);
    return p.pages.has(route);
  },
  // First page this user is allowed to see — used for redirecting after login
  firstAllowedPage(allRoutes) {
    return (allRoutes || PAGE_ORDER).find(r => this.canViewPage(r)) || 'cashflow_present';
  },
};
Object.assign(window, { WTP_PAGE_GROUPS: PAGE_GROUPS, WTP_PAGE_LABEL: PAGE_LABEL, wtpParsePages, wtpPagesToStr });

// ★ Loading state กลางจอ — โชว์ระหว่างดึงข้อมูลจาก server รอบแรก (แทนหน้าว่าง/ศูนย์)
function DataLoadingState() {
  return (
    <div className="wtp-loading">
      <div className="wtp-loading-spin" aria-hidden="true" />
      <div className="wtp-loading-text">กำลังโหลดข้อมูล…</div>
      <div className="wtp-loading-sub">ดึงข้อมูลล่าสุดจากเซิร์ฟเวอร์</div>
    </div>
  );
}


// ── rcpHasReceipt(receipts, iv) — "ใบ IV นี้มี receipt อยู่แล้วหรือยัง" ─────────────
// ★ คีย์หลัก = iv.id (เก็บใน receipt เป็น field `ivId`) ไม่ใช่ ivNo — "เลขที่ IV ไม่ unique"
//   (ใบคนละงานออกเลขเดียวกันได้) ⇒ เช็คด้วย ivNo จะมองว่าใบที่ 2 "มีแล้ว" แล้วข้ามทิ้ง =
//   ยอดรับเงินหายเงียบ ๆ. ใบที่ไม่มี id เลยค่อย fallback invoiceNo
function rcpHasReceipt(list, iv) {
  if (!iv) return false;
  const ivId = iv.id == null ? '' : String(iv.id);
  // ★ ใบที่มี id → ถือว่า "มีแล้ว" เฉพาะเมื่อเจอ receipt ที่ ivId ตรง เท่านั้น. ไม่ fallback
  //   invoiceNo ตรงนี้โดยตั้งใจ — ปล่อยให้ ensureReceiptForPaidInvoice (idempotent) เป็นคน
  //   ตัดสิน: มันจะ "อัปเดต + ผูก ivId" ให้ receipt เก่าที่ import มา แทนที่จะสร้างซ้ำ ⇒ แถวเก่า
  //   ค่อย ๆ ได้ ivId เอง (self-heal) แล้วรอบถัดไปถึงถูกกรองออก. ถ้า fallback ที่นี่ด้วย แถวเก่า
  //   จะไม่มีวันได้ ivId และใบที่ 2 ที่ "เลขที่ IV ซ้ำ" จะถูกมองว่ามีแล้ว → ตกหล่นถาวร
  return (list || []).some(r => r && (ivId
    ? String(r.ivId || '') === ivId
    : r.invoiceNo === iv.ivNo));
}

function App() {
  const [isLoggedIn, setIsLoggedIn] = aState(() => {
    try {
      const s = JSON.parse(localStorage.getItem('bdh-session') || 'null');
      if (!s) return false;
      const ttl = (window.WTP_CONFIG && window.WTP_CONFIG.SESSION_TTL_MS) || 0;
      if (ttl > 0 && Date.now() - s.time > ttl) { localStorage.removeItem('bdh-session'); return false; }
      // บังคับ re-login: session ที่สร้างก่อน FORCE_LOGOUT_BEFORE → เด้งออกทันทีที่โหลดโค้ดใหม่
      const flb = (window.WTP_CONFIG && window.WTP_CONFIG.FORCE_LOGOUT_BEFORE) || 0;
      if (flb > 0 && s.time && s.time < flb) { localStorage.removeItem('bdh-session'); return false; }
      return true;
    } catch { return false; }
  });
  const [currentUser, setCurrentUser] = aState(() => {
    try {
      const s = JSON.parse(localStorage.getItem('bdh-session') || 'null');
      return s || null;
    } catch { return null; }
  });

  const handleLogin = (userObj) => {
    const session = { ...userObj, time: Date.now() };
    localStorage.setItem('bdh-session', JSON.stringify(session));
    setCurrentUser(session);
    setIsLoggedIn(true);
    const summary = session.presentedBy
      ? 'เข้าสู่ระบบ (บัญชีผู้นำเสนอ · เข้าโดย ' + session.presentedBy + (session.presentedByUser ? ' / ' + session.presentedByUser : '') + ')'
      : 'เข้าสู่ระบบ';
    try { WTPData.logEvent && WTPData.logEvent('login', { actor: session, summary }); } catch (_) {}
    // ทุกคนที่ login เข้ามาต้องเจอหน้า Executive Cash Flow ก่อนเสมอ (ไม่ว่า hash เดิมจะค้างหน้าไหน)
    try { window.location.hash = '#cashflow_present'; } catch (_) {}
    setRoute('cashflow_present');
  };
  const handleLogout = () => {
    try { WTPData.logEvent && WTPData.logEvent('logout', { actor: currentUser, summary: 'ออกจากระบบ' }); } catch (_) {}
    try { if (WTPData.authSignOut) WTPData.authSignOut(); } catch (_) {}   // Phase 4: เคลียร์ Supabase session ด้วย
    localStorage.removeItem('bdh-session');
    setIsLoggedIn(false);
    setCurrentUser(null);
  };

  const [route, setRoute] = aState(() => {
    const h = window.location.hash.replace(/^#/, '');
    return h || 'cashflow_present';
  });
  const [data, setData] = aState(() => WTPData.load());
  const [tweaks, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const { push: pushToast, node: toastNode } = useToasts();
  const [syncInfo, setSyncInfo] = aState(() => WTPData.getSyncStatus ? WTPData.getSyncStatus() : { status: 'offline', time: null });
  // ★ Loading state: true เมื่อข้อมูลจริงจาก server มาถึงครั้งแรกแล้ว (subscribe callback แรก)
  //   ใช้โชว์ "กำลังโหลด…" แทนหน้าว่าง/ศูนย์ ตอน fetch รอบแรก (เฉพาะตอน cache ยังว่าง)
  const [firstLoadDone, setFirstLoadDone] = aState(false);

  // Persist data on change + expose globally for debugging in DevTools console
  // + expose setData for WTPOverride (cloud-shared manual overrides)
  aEffect(() => {
    WTPData.save(data);
    window.__wtpData = data;
    window.__wtpSetData = setData;
    if (WTPData.buildLookups) {
      try { window.__wtpLookups = WTPData.buildLookups(data); } catch (_) {}
    }
  }, [data]);

  // Fire wtp-override-change เฉพาะเมื่อ data.manualOverrides เปลี่ยน
  // → EditableNumber/useOverrideSub re-render เมื่อ cloud sync ดึงค่าใหม่จาก user อื่น
  aEffect(() => {
    window.dispatchEvent(new CustomEvent('wtp-override-change', { detail: { key: '*' } }));
  }, [data.manualOverrides]);

  // ── ติด class role-<role> ที่ <body> เพื่อให้ CSS ซ่อน ✏️ ของ owner ได้ทุกตำแหน่ง
  aEffect(() => {
    const role = (currentUser && currentUser.role) || 'viewer';
    // ลบ class เก่าก่อน
    document.body.className = document.body.className.replace(/\brole-[a-z]+\b/g, '').trim();
    document.body.classList.add(`role-${role}`);
  }, [currentUser]);

  // ── One-time migration: ดัน localStorage overrides ขึ้น cloud (รอบเดียวต่อ user)
  // ทุก user ที่เคยกรอกค่ามือไว้ใน localStorage จะถูก push ขึ้น Sheet อัตโนมัติ
  // เพื่อให้คนอื่น (ผู้บริหาร) มองเห็นค่าเดียวกัน
  const migratedRef = React.useRef(false);
  aEffect(() => {
    if (migratedRef.current) return;
    // รอจน manualOverrides โหลดจาก server เสร็จ (จะเป็น array แม้ว่าง)
    if (!Array.isArray(data.manualOverrides)) return;
    if (localStorage.getItem('bdh-override-migrated-v1') === '1') {
      migratedRef.current = true;
      return;
    }
    try {
      const local = JSON.parse(localStorage.getItem('bdh-manual-overrides') || '{}');
      const localKeys = Object.keys(local);
      if (localKeys.length === 0) {
        localStorage.setItem('bdh-override-migrated-v1', '1');
        migratedRef.current = true;
        return;
      }
      const existingKeys = new Set(data.manualOverrides.map(r => r && r.key).filter(Boolean));
      const toAdd = localKeys.filter(k => !existingKeys.has(k));
      if (toAdd.length === 0) {
        localStorage.setItem('bdh-override-migrated-v1', '1');
        migratedRef.current = true;
        return;
      }
      let updatedBy = '';
      try { updatedBy = (JSON.parse(localStorage.getItem('bdh-session') || 'null') || {}).username || ''; } catch (_) {}
      const updatedAt = new Date().toISOString();
      const newRows = toAdd.map(key => ({
        id: `ov_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}_${key.slice(0, 8)}`,
        key, value: Number(local[key]), updatedBy, updatedAt,
      }));
      setData(d => ({ ...d, manualOverrides: [...(d.manualOverrides || []), ...newRows] }));
      localStorage.setItem('bdh-override-migrated-v1', '1');
      migratedRef.current = true;
      pushToast && pushToast(`อัปโหลดค่า manual override ${newRows.length} รายการขึ้นระบบกลาง — ผู้ใช้คนอื่นจะเห็นแล้ว`);
    } catch (_) { /* non-fatal */ }
  }, [data.manualOverrides]);

  // Subscribe to server data updates (from data_sync.js / data_supabase.js)
  aEffect(() => {
    if (!WTPData.subscribe) { setFirstLoadDone(true); return; }
    const unsub = WTPData.subscribe(serverData => {
      setData(serverData);
      setFirstLoadDone(true);   // ★ ข้อมูลจริงจาก server มาถึงแล้ว → เลิกโชว์ loading
    });
    const onStatus = e => setSyncInfo(e.detail);
    window.addEventListener('wtpSyncStatus', onStatus);
    // ★ ตาข่ายกันแถบสถานะค้าง: event อาจยิงไปแล้วก่อน listener นี้จะติด (sync จบเร็วกว่า React mount)
    //   → poll เบา ๆ ทุก 30 วิ แล้ว setState เฉพาะตอนค่าเปลี่ยนจริง (ไม่ re-render ฟรี ๆ)
    const pollStatus = setInterval(() => {
      if (!WTPData.getSyncStatus) return;
      const s = WTPData.getSyncStatus();
      setSyncInfo(prev => (
        prev && prev.status === s.status
        && String(prev.time || '') === String(s.time || '')
        && prev.lastError === s.lastError
      ) ? prev : s);
    }, 30000);
    // กันค้าง: ถ้า server โหลดไม่สำเร็จ/ไม่ยิง callback ใน 12 วิ → เลิกโชว์ loading (โชว์หน้าตามจริง)
    const failSafe = setTimeout(() => setFirstLoadDone(true), 12000);
    return () => { unsub(); clearTimeout(failSafe); clearInterval(pollStatus); window.removeEventListener('wtpSyncStatus', onStatus); };
  }, []);

  // ── แจ้งเตือนผู้ใช้เมื่อ sync ถูกบล็อก/รีซิงค์ (เดิมขึ้นแค่ใน console ผู้ใช้ไม่เห็น
  //    เลยนึกว่า "เพิ่มแล้วไม่ติด" → ทำซ้ำหลายรอบ). data_sync.js dispatch event เหล่านี้.
  aEffect(() => {
    // throttle: กัน toast เด้งรัวตอน wedge วน (โชว์ได้ไม่เกิน 1 ครั้ง/12 วิ)
    let lastGuardToast = 0;
    const guardThrottled = () => {
      const now = Date.now();
      if (now - lastGuardToast < 12000) return false;
      lastGuardToast = now; return true;
    };
    // toast sync ทั้งหมดปิดเงียบ (ผู้ใช้ขอ 2026-06-14 — เด้งบ่อยรำคาญ)
    //   onBlocked (guard กันข้อมูลหาย) / onRecovered / onConfirmed
    //   การบันทึก·ดึงข้อมูล·guard ยังทำงานปกติทุกอย่าง — แค่ "ไม่เด้ง popup"
    //   onBlocked ยัง log ลง console ไว้ debug (guardThrottled กัน log รัว)
    const onBlocked = (e) => {
      if (!guardThrottled()) return;
      const list = ((e.detail && e.detail.blocked) || [])
        .map(b => `${b.entity} (${b.prev}→${b.now})`).join(', ');
      console.warn('[WTP Sync] guard บล็อกการเปลี่ยนแปลงผิดปกติ' + (list ? ' (' + list + ')' : '') + ' · ดึงข้อมูลจริงจากชีตแทน');
    };
    const onRecovered = () => {};
    const onConfirmed = () => {};
    window.addEventListener('wtpSyncBlocked', onBlocked);
    window.addEventListener('wtpSyncRecovered', onRecovered);
    window.addEventListener('wtpSyncConfirmed', onConfirmed);
    return () => {
      window.removeEventListener('wtpSyncBlocked', onBlocked);
      window.removeEventListener('wtpSyncRecovered', onRecovered);
      window.removeEventListener('wtpSyncConfirmed', onConfirmed);
    };
  }, []);

  // ── Auto-logout เมื่อไม่ได้ใช้งานเกินกำหนด (idle timeout) ──────────────────
  // เครื่องที่เปิดเว็บค้างไว้เฉยๆ จะถูกเด้งกลับหน้า LOGIN อัตโนมัติ เพื่อ:
  //   (1) ไม่ให้ sync ดีดข้อมูลขึ้นชีตในนามคนที่ไม่ได้ใช้งาน (audit log ขึ้นชื่อผิด)
  //       — คู่กับ guard "ไม่ล็อกอิน = ไม่ push" ใน data_sync.js
  //   (2) ความปลอดภัย (เครื่องวางทิ้งไว้)
  // วัด activity จาก mouse/keyboard/scroll/touch แล้วเช็คทุก 30 วิ. นอกจากนี้
  // ยังเช็ค session หมดอายุ (SESSION_TTL_MS) ขณะเปิดแท็บค้าง — เดิมเช็คแค่ตอนโหลดหน้า
  const lastActivityRef = React.useRef(Date.now());
  aEffect(() => {
    if (!isLoggedIn) return;
    const IDLE_MS = (window.WTP_CONFIG && window.WTP_CONFIG.IDLE_LOGOUT_MS) || 0;
    const TTL_MS  = (window.WTP_CONFIG && window.WTP_CONFIG.SESSION_TTL_MS) || 0;
    if (IDLE_MS <= 0 && TTL_MS <= 0) return;  // ปิดทั้งคู่ → ไม่ต้องทำอะไร
    lastActivityRef.current = Date.now();
    let lastBump = 0;
    const bump = () => {
      const now = Date.now();
      if (now - lastBump < 5000) return;   // throttle: อัปเดตทุก ~5 วิพอ (กันยิงรัวตอนขยับเมาส์)
      lastBump = now;
      lastActivityRef.current = now;
    };
    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
    events.forEach(ev => window.addEventListener(ev, bump, { passive: true }));
    const doLogout = (reason) => {
      handleLogout();
      try {
        pushToast && pushToast(
          reason === 'ttl'  ? 'ออกจากระบบอัตโนมัติ (เซสชันหมดอายุ) — กรุณาเข้าสู่ระบบใหม่'
        : reason === 'kick' ? 'ระบบบังคับออกจากระบบ (ผู้ดูแลสั่งรีเซ็ต) — กรุณาเข้าสู่ระบบใหม่'
        :                     'ออกจากระบบอัตโนมัติ (ไม่ได้ใช้งานเกิน 30 นาที) — กรุณาเข้าสู่ระบบใหม่');
      } catch (_) {}
    };
    const checkIdle = () => {
      const now = Date.now();
      let sessTime = 0;
      try { sessTime = (JSON.parse(localStorage.getItem('bdh-session') || 'null') || {}).time || 0; } catch (_) {}
      // บังคับออก (admin สั่งผ่าน override `system.forceLogoutBefore` หรือ config FORCE_LOGOUT_BEFORE)
      if (sessTime > 0 && sessTime < forceLogoutThreshold()) { doLogout('kick'); return; }
      if (TTL_MS > 0 && sessTime > 0 && (now - sessTime) > TTL_MS) { doLogout('ttl'); return; }
      if (IDLE_MS > 0 && (now - lastActivityRef.current) > IDLE_MS) { doLogout('idle'); return; }
    };
    const timer = setInterval(checkIdle, 30000);   // เช็คทุก 30 วิ
    const onVis = () => { if (!document.hidden) checkIdle(); };  // กลับมาที่แท็บ → เช็คทันที
    document.addEventListener('visibilitychange', onVis);
    return () => {
      events.forEach(ev => window.removeEventListener(ev, bump));
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [isLoggedIn]);

  // เส้นตายบังคับ logout = ค่ามากสุดระหว่าง config (deploy นี้) กับ override ที่ admin สั่งสด
  // session ใดที่ "สร้างก่อน" ค่านี้ → ถูกเด้งออก. ใช้ใน checkIdle + effect ด้านล่าง
  const forceLogoutThreshold = () => {
    let t = (window.WTP_CONFIG && window.WTP_CONFIG.FORCE_LOGOUT_BEFORE) || 0;
    try {
      const ov = Number(window.WTPOverride && WTPOverride.get('system.forceLogoutBefore'));
      if (ov && ov > t) t = ov;
    } catch (_) {}
    return t;
  };

  // เมื่อ poll ดึง manualOverrides ใหม่มา (admin กดปุ่ม "บังคับทุกคนออกจากระบบ") → เช็คทันที
  // (ไม่ต้องรอ interval 30 วิ) ให้เด้งออกเร็วที่สุดเท่าที่ข้อมูลมาถึง
  aEffect(() => {
    if (!isLoggedIn) return;
    let sessTime = 0;
    try { sessTime = (JSON.parse(localStorage.getItem('bdh-session') || 'null') || {}).time || 0; } catch (_) {}
    if (sessTime > 0 && sessTime < forceLogoutThreshold()) {
      handleLogout();
      try { pushToast && pushToast('ระบบบังคับออกจากระบบ (ผู้ดูแลสั่งรีเซ็ต) — กรุณาเข้าสู่ระบบใหม่'); } catch (_) {}
    }
  }, [data.manualOverrides, isLoggedIn]);

  // ── Presence heartbeat: บอกระบบว่า "ฉันออนไลน์อยู่" (เห็นได้ในหน้า Users) ──────
  // เขียนผ่าน WTPData.pushPresence (POST เดี่ยว ไม่ผ่าน syncDiff, ไม่ลง audit).
  // เขียนเฉพาะเมื่อ: ล็อกอินอยู่ + แท็บกำลังถูกมอง (visible) + ยัง active (ภายใน 1 ช่วง
  // heartbeat) → คนที่เปิดค้างแล้ว idle (ใกล้โดน auto-logout) จะหยุด heartbeat เอง
  aEffect(() => {
    if (!isLoggedIn) return;
    const HB = (window.WTP_CONFIG && window.WTP_CONFIG.PRESENCE_HEARTBEAT_MS) || 0;
    if (HB <= 0 || !WTPData.pushPresence) return;
    const beat = () => {
      if (document.hidden) return;
      if ((Date.now() - lastActivityRef.current) > HB) return;   // idle → ข้าม
      let s = null; try { s = JSON.parse(localStorage.getItem('bdh-session') || 'null'); } catch (_) {}
      if (!s || !s.username) return;
      WTPData.pushPresence({
        id: s.username, username: s.username,
        displayName: s.displayName || s.username, role: s.role || '',
        lastSeen: Date.now(),
      });
    };
    beat();                                  // ครั้งแรกทันทีตอนล็อกอิน/โหลด
    const t = setInterval(beat, HB);
    return () => clearInterval(t);
  }, [isLoggedIn]);

  // ── Global auto-backfill: paid IV ที่ยังไม่มี receipt → สร้างให้ ─────────
  // CRITICAL: ต้องอ่าน d.receipts ใน updater (ไม่ใช่ closure) — closure อาจ
  // stale ถ้า server data update มาระหว่าง effect run กับ setData fire →
  // ทำให้ updatedData มี receipts snapshot เก่าทับ server data ใหม่ → ชีตหาย
  aEffect(() => {
    if (!data || !data.invoices || !data.invoices.length) return;
    if (!WTPData.ensureReceiptForPaidInvoice) return;
    // Quick check: any paid IV without a matching receipt? — ใช้ closure ได้
    // เพราะแค่เช็ค "ต้อง backfill ไหม" ไม่ใช่ใช้ค่าจริง
    const closureReceipts = data.receipts || [];
    const paidNeedingBackfill = data.invoices.filter(iv =>
      iv.status === 'paid' && iv.actualReceive && iv.actualReceive.date &&
      iv.ivNo && !rcpHasReceipt(closureReceipts, iv));
    if (paidNeedingBackfill.length === 0) return;
    // Real work: setData with updater so we use the LATEST d.receipts
    let updatedData;
    setData(d => {
      // SAFETY: receipts ว่าง = อาจเป็น "server ยังโหลดไม่เสร็จ" (ห้าม backfill — เดี๋ยวเขียนทับ)
      // ★ 2026-08-28: เดิมเช็คแค่ length===0 → แยกไม่ออกจาก "ตารางว่างจริง" ⇒ ตาราง receipts
      //   ที่ว่างตั้งแต่แรก (BIO ไม่เคยนำเข้าประวัติรับเงิน) จะ "ไม่มีวัน" ได้แถวแรก ต่อให้มีใบ
      //   IV paid รออยู่ → War Room §01 / "รับแล้ว" ว่างถาวร. ตอนนี้เช็ค serverDataLoaded
      //   (มีเฉพาะ backend supabase; undefined = ยึดพฤติกรรมเดิม = ข้าม) → โหลดเสร็จแล้วค่อยเติม
      if (!d.receipts || d.receipts.length === 0) {
        let srvLoaded = false;
        try { srvLoaded = !!(WTPData._autoPushInfo && WTPData._autoPushInfo().serverDataLoaded); } catch (_) {}
        if (!srvLoaded) {
          console.warn('[WTP] skip backfill — d.receipts empty (server may not have loaded yet)');
          return d;
        }
        console.info('[WTP] receipts ว่างจริง (server โหลดเสร็จแล้ว) → สร้างแถวแรกจากใบ IV ที่รับเงินแล้ว');
      }
      let receipts = [...d.receipts];
      let added = 0, touched = false;
      paidNeedingBackfill.forEach(iv => {
        // ปล่อยให้ ensureReceiptForPaidInvoice ตัดสินเอง (idempotent: match → อัปเดต, ไม่ match
        // → insert) — ไม่เช็ค ivNo ซ้ำเองในลูป เพราะ "เลขที่ IV ไม่ unique" ใบที่ 2 ที่เลขซ้ำกับ
        // ใบแรกจะถูกข้ามทิ้ง = ยอดรับเงินหายเงียบ ๆ
        const prev = receipts;
        const next = WTPData.ensureReceiptForPaidInvoice(prev, iv);
        if (next === prev) return;                       // ไม่เข้าเงื่อนไข (ไม่ paid / ไม่มีวันรับ)
        touched = true;
        if (next.length > prev.length) added++;          // นับเฉพาะที่ "สร้างใหม่"
        receipts = next;
      });
      if (!touched) return d;
      console.info('[WTP] backfill receipts — สร้างใหม่ ' + added + ' ใบ จากใบ IV ที่รับเงินแล้ว (อัปเดตแถวเดิมด้วยถ้ามี)');
      updatedData = { ...d, receipts };
      return updatedData;
    });
    if (updatedData && WTPData.forceSyncNow) {
      setTimeout(() => WTPData.forceSyncNow(updatedData), 0);
    }
  }, [data.invoices]);

  // ── Global auto-backfill (ทางกลับ): มี receipt แล้ว → flip ใบ IV เป็น paid ────────
  // receipt = เงินเข้าจริง = ความจริงหลัก. เดิม backfill ทางเดียว (IV paid → สร้าง receipt)
  // แต่ "มี receipt แต่ใบ IV ยัง tracking" ไม่ถูกเติม → หน้า Daily (อ่าน receipts) โชว์
  // "รับเงินวันนี้" แต่ IV report (อ่าน invoices.status=paid) ไม่โชว์ = ขัดกัน (เคส IV2604-025).
  // เติมให้ตรงกัน + แก้ใบ paid ที่ actualReceive.date ว่างด้วย. CRITICAL: อ่าน d.invoices/
  // d.receipts ใน updater (ไม่ใช่ closure) — กัน snapshot เก่าทับ server data ใหม่ → ชีตหาย.
  aEffect(() => {
    if (!data || !data.receipts || !data.receipts.length) return;
    if (!data.invoices || !data.invoices.length) return;
    if (!WTPData.markInvoicesPaidFromReceipts) return;
    // เช็คเร็วด้วย closure (แค่ตัดสินว่า "ต้องทำไหม")
    const probe = WTPData.markInvoicesPaidFromReceipts(data.invoices, data.receipts);
    if (!probe.changed) return;
    let updatedData;
    setData(d => {
      // SAFETY: invoices/receipts ว่าง = server อาจยังไม่โหลด → ข้ามรอบนี้ กันเขียน [] ทับชีต
      if (!d.invoices || !d.invoices.length || !d.receipts || !d.receipts.length) return d;
      const res = WTPData.markInvoicesPaidFromReceipts(d.invoices, d.receipts);
      if (!res.changed) return d;
      console.info('[WTP] auto-marked ' + res.changed + ' invoice(s) as paid from existing receipts (receipt→IV backfill)');
      updatedData = { ...d, invoices: res.invoices };
      return updatedData;
    });
    if (updatedData && WTPData.forceSyncNow) {
      setTimeout(() => WTPData.forceSyncNow(updatedData), 0);
    }
  }, [data.receipts, data.invoices]);

  aEffect(() => {
    const onHash = () => setRoute(window.location.hash.replace(/^#/, '') || 'cashflow_present');   // BIGDREAM ไม่มีหน้า 'daily'
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Mobile sidebar drawer state — true = open
  const [sbOpen, setSbOpen] = aState(false);
  const closeSb = () => setSbOpen(false);
  const openSb  = () => setSbOpen(true);

  // Desktop sidebar collapse state — true = ย่อเหลือเฉพาะไอคอน (persist ใน localStorage)
  const [sbCollapsed, setSbCollapsed] = aState(() => {
    try { return localStorage.getItem('bdh-sb-collapsed') === '1'; } catch (_) { return false; }
  });
  const toggleCollapse = () => setSbCollapsed(c => {
    const next = !c;
    try { localStorage.setItem('bdh-sb-collapsed', next ? '1' : '0'); } catch (_) {}
    return next;
  });

  // Auto-close drawer when route changes (after tapping a nav item)
  aEffect(() => { setSbOpen(false); }, [route]);

  // Lock body scroll while drawer is open on mobile
  aEffect(() => {
    document.body.style.overflow = sbOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [sbOpen]);

  const go = (r) => {
    if (window.WTPAuth && !window.WTPAuth.canViewPage(r)) return;   // block forbidden routes
    window.location.hash = '#' + r;
    setRoute(r);
  };

  // ── เติม "หน้าที่เลือกเอง" + ตั้งค่าเตือน จากแถว users เข้า session ──────────
  // Supabase Auth (Phase 4) คืนแค่ username/displayName/role จาก JWT — ฟิลด์ที่ manager
  // ตั้งในหน้า Users (pages, notifyDailyBalance) อยู่ในตาราง `users` เท่านั้น → ต้อง
  // merge เข้ามาเองหลังข้อมูล sync ถึง WTPAuth.canViewPage (อ่าน session) จะเห็น.
  // ★ ห้ามทับ `role` — role จาก JWT คือตัวจริงที่ RLS ใช้; ถ้าแถวในตารางไม่ตรงจะกลาย
  //   เป็น UI โชว์สิทธิ์ที่ server ไม่ให้ → กดแล้ว error งงๆ.
  // ผลพลอยได้: manager แก้สิทธิ์ → เครื่องปลายทางเห็นผลใน ~2 นาที (รอบ sync) ไม่ต้อง re-login.
  aEffect(() => {
    if (!isLoggedIn || !currentUser) return;
    const uname = String(currentUser.username || '').trim().toLowerCase();
    if (!uname) return;
    const row = (data.users || []).find(u => String((u && u.username) || '').trim().toLowerCase() === uname);
    if (!row) return;   // ไม่มีแถวในตาราง (เช่น bootstrap config user) → คงสิทธิ์ตาม role
    const nextPages  = wtpPagesToStr(row.pages);
    const nextNotify = String(row.notifyDailyBalance || '');
    if (nextPages === wtpPagesToStr(currentUser.pages) &&
        nextNotify === String(currentUser.notifyDailyBalance || '')) return;   // เหมือนเดิม → เลิก (กัน loop)
    const merged = { ...currentUser, pages: nextPages, notifyDailyBalance: nextNotify };
    try { localStorage.setItem('bdh-session', JSON.stringify(merged)); } catch (_) {}
    setCurrentUser(merged);
  }, [data.users, isLoggedIn, currentUser]);

  // Route guard — if user can't view current route, redirect to first allowed page
  aEffect(() => {
    if (!isLoggedIn || !window.WTPAuth) return;
    if (!window.WTPAuth.canViewPage(route)) {
      const allowed = window.WTPAuth.firstAllowedPage(PAGE_ORDER);
      if (allowed !== route) {
        window.location.hash = '#' + allowed;
        setRoute(allowed);
      }
    }
  }, [route, isLoggedIn, currentUser]);

  // Apply tweaks to CSS vars
  aEffect(() => {
    const root = document.documentElement;
    // Theme palette
    const themes = {
      // ★ BIGDREAM: เขียว hue เดียวกับ BIO แต่ไล่เฉด "อ่อนขึ้น ~1.5 เฉด" ทั้งชุด
      //   (BIO เดิม: 500 #2e8b4a · 600 #21703a · 700 #1a592f · 400 #47a566 · 100 #d5edda · 50 #eef7f1)
      //   ปุ่มหลักชดเชยด้วยการไล่ 500→700 ใน .btn-primary — ดู styles.css
      green:   { 500: '#3ea45f', 600: '#2d8b4d', 700: '#22703c', 800: '#1a5730', 400: '#62bd85', 300: '#94d4aa', 200: '#bfe6cc', 100: '#e0f4e7', 50: '#f3faf5' }, blue:    { 500: '#2a6fdb', 600: '#1f56b8', 700: '#1a4490', 800: '#16356f', 400: '#5b94f7', 300: '#8db8ff', 200: '#b9d4ff', 100: '#dceaff', 50: '#f0f6ff' },
      teal:    { 500: '#0d9488', 600: '#0f766e', 700: '#115e59', 800: '#134e4a', 400: '#2dd4bf', 300: '#5eead4', 200: '#99f6e4', 100: '#ccfbf1', 50: '#f0fdfa' },
      indigo:  { 500: '#4f46e5', 600: '#4338ca', 700: '#3730a3', 800: '#312e81', 400: '#818cf8', 300: '#a5b4fc', 200: '#c7d2fe', 100: '#e0e7ff', 50: '#eef2ff' },
      slate:   { 500: '#475569', 600: '#334155', 700: '#1e293b', 800: '#0f172a', 400: '#94a3b8', 300: '#cbd5e1', 200: '#e2e8f0', 100: '#f1f5f9', 50: '#f8fafc' },
    };
    const t = themes[tweaks.themeMode] || themes.blue;
    Object.entries(t).forEach(([k, v]) => root.style.setProperty(`--brand-${k}`, v));
    // Density class
    document.body.classList.toggle('dense', tweaks.density === 'compact');
    // Fonts
    const fonts = {
      plex:    '"IBM Plex Sans Thai", "IBM Plex Sans", ui-sans-serif, system-ui, -apple-system, sans-serif',
      sarabun: '"Sarabun", "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif',
      noto:    '"Noto Sans Thai Looped", "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif',
      kanit:   '"Kanit", "Inter", ui-sans-serif, system-ui, -apple-system, sans-serif',
    };
    document.body.style.fontFamily = fonts[tweaks.fontPair] || fonts.plex;
    // Animations
    document.body.style.setProperty('--anim-toggle', tweaks.showAnimations ? '1' : '0');
    root.classList.toggle('no-anim', !tweaks.showAnimations);
  }, [tweaks]);

  const resetDemo = () => {
    if (!confirm('รีเซ็ตข้อมูลกลับเป็นค่าตั้งต้น?')) return;
    setData(WTPData.reset());
    pushToast('รีเซ็ตข้อมูลเรียบร้อย');
  };

  // ── Render
  if (!isLoggedIn) return <LoginPage onLogin={handleLogin} />;

  const routes = {
    cashflow_present: { label: 'งบกระแสเงินสด', title: 'Cash Flow Statement', icon: 'chart' },
    bank_diary:    { label: 'Bank Daily',            title: 'Bank Daily',       icon: 'bank' },
    receipts:      { label: 'ประวัติรับเงิน',         title: 'Receipts History', icon: 'receivables' },
    cf_coding:     { label: 'งบกระทบยอดกระแสเงินสด', title: 'Cash Flow Reconciliation', icon: 'chart' },
    invoices:      { label: 'ลูกหนี้คงค้าง',          title: 'Invoices',         icon: 'invoice' },
    data_forecast: { label: 'ประมาณการรายจ่าย',      title: 'Forecast Entries', icon: 'forecast' },
    data_pv:       { label: 'ใบสำคัญจ่าย',            title: 'Payment Vouchers', icon: 'money' },
    data_payable:  { label: 'เจ้าหนี้คงค้าง',          title: 'เจ้าหนี้คงค้าง · AP Outstanding', icon: 'invoice' },
    daily_balance: { label: 'บันทึกยอดธนาคาร',       title: 'บันทึกยอดธนาคารรายวัน', icon: 'bank' },
    audit_log:     { label: 'Audit Log',             title: 'Audit Log · บันทึกการแก้ไขข้อมูล', icon: 'settings' },
    backup:        { label: 'สำรอง / กู้คืนข้อมูล',  title: 'สำรอง / กู้คืนข้อมูล (Backup)', icon: 'settings' },
    users:         { label: 'จัดการผู้ใช้',           title: 'Users · จัดการผู้ใช้ระบบ', icon: 'settings' },
  };

  let page;
  switch (route) {
    case 'cashflow_present': page = <CashFlowPresentPage data={data} setData={setData} toast={pushToast} />; break;
    case 'bank_diary':     page = <BankDiaryPage data={data} setData={setData} toast={pushToast} />; break;
    case 'receipts':       page = <ReceiptsPage data={data} />; break;
    case 'cf_coding':      page = <CfCodingPage data={data} setData={setData} toast={pushToast} />; break;
    case 'invoices':       page = <InvoicesPage data={data} setData={setData} toast={pushToast} />; break;
    case 'data_forecast':  page = <ForecastEntriesPage data={data} setData={setData} toast={pushToast} />; break;
    case 'data_pv':        page = <DataPVPage data={data} setData={setData} toast={pushToast} />; break;
    case 'data_payable':   page = <DataPayablePage data={data} setData={setData} toast={pushToast} />; break;
    // DATA BANK ไม่มี route ของตัวเองแล้ว — เป็นแท็บใน DailyBalancePage
    case 'daily_balance':  page = <DailyBalancePage data={data} setData={setData} toast={pushToast} />; break;
    case 'audit_log':      page = <AuditLogPage data={data} toast={pushToast} />; break;
    case 'backup':         page = <BackupPage toast={pushToast} />; break;
    case 'users':          page = <UsersPage data={data} setData={setData} toast={pushToast} />; break;
    default:               page = <CashFlowPresentPage data={data} setData={setData} toast={pushToast} />;
  }

  // ★ โชว์ "กำลังโหลดข้อมูล…" แทนหน้าว่าง/ศูนย์ เฉพาะตอน fetch รอบแรก + cache ยังว่าง
  //   (returning user ที่มี cache → coreEmpty=false → เห็นข้อมูลทันที ไม่โดนบัง + sync เบื้องหลัง)
  const coreEmpty = !(
    (data.invoices && data.invoices.length) ||
    (data.bankAccounts && data.bankAccounts.length) ||
    (data.projects && data.projects.length) ||
    (data.payables && data.payables.length)
  );
  const showInitialLoad = !firstLoadDone && coreEmpty;

  return (
    <div className={`app ${sbCollapsed ? 'sb-collapsed' : ''}`}>
      <Sidebar route={route} go={go} routes={routes} data={data} sidebarStyle={tweaks.sidebarStyle} syncInfo={syncInfo} currentUser={currentUser} onLogout={handleLogout} isOpen={sbOpen} onClose={closeSb} collapsed={sbCollapsed} onToggleCollapse={toggleCollapse} />
      <div className={`sb-scrim ${sbOpen ? 'is-open' : ''}`} onClick={closeSb} aria-hidden="true" />
      <div className="main">
        <Topbar route={route} routes={routes} data={data} onReset={resetDemo} onMenuClick={openSb} />
        <div data-screen-label={route}>
          {/* key={route} → boundary รีเซ็ตเมื่อเปลี่ยนหน้า (หน้าอื่นไม่พังตาม) */}
          {showInitialLoad
            ? <DataLoadingState />
            : <ErrorBoundary key={route}>{page}</ErrorBoundary>}
        </div>
      </div>

      <TweaksPanel title="Tweaks">
        <TweakSection label="ธีมสี" />
        <TweakRadio label="ชุดสี" value={tweaks.themeMode} options={[
          { value: 'blue', label: 'น้ำเงิน' },
          { value: 'teal', label: 'เขียวน้ำ' },
          { value: 'indigo', label: 'คราม' },
          { value: 'slate', label: 'ทึบ' },
        ]} onChange={(v)=>setTweak('themeMode', v)} />

        <TweakSection label="ตัวอักษร / ความหนาแน่น" />
        <TweakRadio label="ฟอนต์ไทย" value={tweaks.fontPair} options={[
          { value: 'plex', label: 'Plex Thai' },
          { value: 'sarabun', label: 'Sarabun' },
          { value: 'noto', label: 'Noto Looped' },
          { value: 'kanit', label: 'Kanit' },
        ]} onChange={(v)=>setTweak('fontPair', v)} />
        <TweakRadio label="ระยะห่าง" value={tweaks.density} options={['compact', 'regular']} onChange={(v)=>setTweak('density', v)} />

        <TweakSection label="แสดงผล" />
        <TweakToggle label="แอนิเมชั่น" value={tweaks.showAnimations} onChange={(v)=>setTweak('showAnimations', v)} />
        <TweakRadio  label="สไตล์ Sidebar" value={tweaks.sidebarStyle} options={[
          { value: 'filled', label: 'เต็มสี' },
          { value: 'minimal', label: 'มินิมอล' },
        ]} onChange={(v)=>setTweak('sidebarStyle', v)} />

        <TweakSection label="ข้อมูลตัวอย่าง" />
        <TweakButton label="รีเซ็ต Mock Data" onClick={resetDemo} />
      </TweaksPanel>

      {toastNode}
    </div>
  );
}

function Sidebar({ route, go, routes, data, sidebarStyle, syncInfo = {}, currentUser, onLogout, isOpen, onClose, collapsed = false, onToggleCollapse }) {
  const [sec, setSec] = aState({ dash: true, reports: true, manage: true, system: true });
  const tog = k => setSec(p => ({ ...p, [k]: !p[k] }));

  // Helper — format "X วินาที/นาทีที่แล้ว"
  const fmtAgo = (ts) => {
    if (!ts) return '';
    const sec = Math.round((Date.now() - ts) / 1000);
    if (sec < 10) return 'เมื่อกี้';
    if (sec < 60) return sec + ' วิ ก่อน';
    const min = Math.round(sec / 60);
    if (min < 60) return min + ' นาทีก่อน';
    const hr = Math.round(min / 60);
    return hr + ' ชม. ก่อน';
  };

  const syncLabel = (() => {
    if (!syncInfo || syncInfo.status === 'offline') return 'Offline — ใช้ข้อมูล Local';
    if (syncInfo.status === 'syncing') return 'กำลัง sync…';
    // ★ error + เคย sync สำเร็จมาก่อน → บอกว่าใช้ข้อมูลเดิมต่อ (ปลอดภัย)
    if (syncInfo.status === 'error' && syncInfo.time) {
      return `ใช้ข้อมูล ${fmtAgo(syncInfo.time)} · จะลองใหม่`;
    }
    // error + ไม่เคยสำเร็จเลย → connection มีปัญหาจริง
    if (syncInfo.status === 'error') return 'เชื่อมต่อไม่ได้ ⚠';
    if (syncInfo.time) return 'Sync ' + fmtAgo(syncInfo.time);
    return 'เชื่อมต่อ Google Sheets';
  })();
  // สี: error+มี cache → amber (เตือนเบาๆ), error+ไม่มี cache → red, ok → green
  const dotStatus = (syncInfo.status === 'error' && syncInfo.time) ? 'stale' : (syncInfo.status || 'offline');
  const syncDot = { offline:'#94a3b8', syncing:'#f59e0b', error:'#ef4444', stale:'#f59e0b', ok:'#22c55e' }[dotStatus];

  // Tooltip — รายละเอียดสำหรับ debug (รายชื่อชีตที่ fail)
  const syncTooltip = (() => {
    const parts = [];
    if (syncInfo.time) parts.push('Sync ล่าสุด: ' + new Date(syncInfo.time).toLocaleTimeString('th-TH'));
    if (syncInfo.lastError) parts.push('Error ล่าสุด: ' + syncInfo.lastError);
    if (syncInfo.failedSheets && syncInfo.failedSheets.length > 0) {
      parts.push('ชีตที่ fail: ' + syncInfo.failedSheets.slice(0, 3).join(', ')
        + (syncInfo.failedSheets.length > 3 ? ` (+${syncInfo.failedSheets.length - 3})` : ''));
    }
    if (syncInfo.currentInterval) parts.push('Refresh ทุก: ' + (syncInfo.currentInterval / 1000) + ' วิ');
    parts.push('คลิก ↻ เพื่อโหลดข้อมูลใหม่ทันที');
    return parts.join('\n');
  })();

  // Manual refresh — เรียก WTPData.refreshFromServer ทันที (ไม่ต้องรอ interval)
  const [refreshing, setRefreshing] = aState(false);
  const handleManualRefresh = () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      if (window.WTPData && WTPData.refreshFromServer) {
        const p = WTPData.refreshFromServer();
        // unblock UI หลัง ~1.5 วินาที (ไม่ว่า sync จะเสร็จหรือไม่)
        setTimeout(() => setRefreshing(false), 1500);
        if (p && typeof p.then === 'function') p.finally(() => setRefreshing(false));
      } else {
        setRefreshing(false);
      }
    } catch (_) { setRefreshing(false); }
  };
  /* eslint-disable no-unused-vars */
  const counts = {
    daily: data.invoices.filter(iv => iv.receivedAt === data.daily.asOfDate).length || null,
    cashflow: null,
    receivables: null,
    projects: data.projects.length,
    invoices: data.invoices.length,
    data_forecast: data.forecastEntries.length,
    data_bank:     data.bankAccounts?.length || 0,
    data_pv:       data.pvVouchers?.length || 0,
    data_payable:  data.payables?.length || 0,
    debt:          data.debtMaster?.filter(r => r.status === 'Active').length || null,
    debt_ledger:   data.debtMaster?.filter(r => r.status === 'Active').length || null,
    iv_report:     data.invoices?.filter(iv => iv.status !== 'paid').length || null,
    receipts:      data.receipts?.length || null,
    bank_diary:    null,
    interest_calc: null,
    checks:        data.checks?.filter(c => c.status === 'pending' || c.status === 'clearing').length || null,
    daily_balance: (() => {
      // Number of MAIN bank accounts that don't have today's snapshot yet.
      // Only shows for users who opted into daily-balance reminders.
      if (!currentUser || !currentUser.notifyDailyBalance) return null;
      const today = new Date().toISOString().slice(0, 10);
      const mains = (data.bankAccounts || []).filter(a => {
        const t = (a.accountType || 'main').toLowerCase();
        return t !== 'closed' && t !== 'dormant';
      });
      const snapped = new Set((data.cashflowSnapshots || [])
        .filter(s => s.date === today)
        .map(s => s.bankAc));
      const missing = mains.filter(a => !snapped.has(a.Bank_AC)).length;
      return missing > 0 ? missing : null;
    })(),
  };

  const secHdrStyle = {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    cursor: 'pointer', userSelect: 'none', WebkitUserSelect: 'none',
  };
  const chevron = (open) => (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
      style={{ transform: open ? 'rotate(0deg)' : 'rotate(-90deg)', transition: 'transform 180ms ease', flexShrink: 0, color: 'var(--ink-400)' }}>
      <polyline points="6 9 12 15 18 9"/>
    </svg>
  );

  // Filter nav items by role — viewer/owner see fewer
  const navItems = (items) => items
    .filter(([key]) => window.WTPAuth ? window.WTPAuth.canViewPage(key) : true)
    .map(([key, label, icon]) => (
      <button key={key} className={`sb-link ${route === key ? 'active' : ''}`} onClick={() => go(key)} title={collapsed ? label : undefined}>
        <Icon name={icon} className="sb-icon" />
        <span className="sb-link-label">{label}</span>
        {counts[key] != null && <span className="sb-pill">{counts[key]}</span>}
      </button>
    ));

  return (
    <aside className={`sb ${isOpen ? 'is-open' : ''} ${collapsed ? 'is-collapsed' : ''}`}>
      <div className="sb-brand" style={{ position: 'relative' }}>
        {/* โลโก้เต็ม (เมนูกาง) ↔ สัญลักษณ์จัตุรัส (เมนูย่อ) — สลับด้วย CSS ใน .sb.is-collapsed */}
        <img src="bigdream_logo.png" alt="BIG DREAM HOLDINGS" className="sb-logo-img" />
        <img src="bigdream_mark.png" alt="BIG DREAM HOLDINGS" className="sb-logo-mark" />
        <div className="sb-brand-sub" style={{ marginTop: 2 }}>Financial Console</div>

        {/* Collapse toggle — desktop only (hidden on mobile drawer via CSS) */}
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'ขยายเมนู' : 'ย่อเมนู'}
            title={collapsed ? 'ขยายเมนู' : 'ย่อเมนู'}
            className="sb-collapse-btn">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
              style={{ transform: collapsed ? 'rotate(180deg)' : 'none', transition: 'transform 200ms ease' }}>
              <polyline points="15 18 9 12 15 6"/>
            </svg>
          </button>
        )}
        {/* Close button — only visible on mobile drawer */}
        {onClose && (
          <button
            onClick={onClose}
            aria-label="ปิดเมนู"
            className="sb-close-btn"
            style={{
              position: 'absolute', top: -4, right: -4,
              width: 32, height: 32, borderRadius: 8,
              border: 0, background: 'transparent',
              color: 'var(--ink-500)', cursor: 'pointer',
              display: 'none', alignItems: 'center', justifyContent: 'center',
            }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        )}
      </div>

      {/* ── Scrollable nav area — สร้างจาก PAGE_GROUPS (แหล่งความจริงเดียวกับตัวเลือกสิทธิ์ในหน้า Users) ── */}
      <nav style={{ flex: 1, overflowY: 'auto', minHeight: 0, paddingBottom: 6 }}>
        {PAGE_GROUPS.map(g => {
          if (g.managerOnly && !(window.WTPAuth && window.WTPAuth.can('canManageUsers'))) return null;
          const links = navItems(g.items);
          if (!links.length) return null;   // ทุกหน้าในกลุ่มถูกซ่อน → ไม่ต้องโชว์หัวข้อกลุ่มลอยๆ
          const open = sec[g.key] !== false;
          return (
            <div key={g.key}>
              <div className="sb-section" style={secHdrStyle} onClick={() => tog(g.key)}>
                <span>{g.label}</span>{chevron(open)}
              </div>
              {(open || collapsed) && links}
            </div>
          );
        })}
      </nav>

      {/* ── Pinned user / logout ── */}
      <div className="sb-user">
        <div className="sb-avatar">{currentUser ? currentUser.displayName.slice(0,2) : 'FA'}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-800)' }}>{currentUser ? currentUser.displayName : 'ฝ่ายการเงิน'}</div>
          {currentUser && currentUser.presentedBy && (
            <div style={{ fontSize: 10.5, color: 'var(--ink-500)' }} title="เข้าบัญชีผู้นำเสนอด้วยชื่อผู้ใช้ของคนนี้">🎤 เข้าโดย {currentUser.presentedBy}</div>
          )}
          <div style={{ fontSize: 10.5, color: 'var(--ink-400)', display:'flex', alignItems:'center', gap:4 }}>
            <span style={{ width:5, height:5, borderRadius:'50%', background: syncDot, flexShrink:0 }} />
            <span>{syncLabel}</span>
            <button
              type="button"
              onClick={handleManualRefresh}
              title={syncTooltip}
              /* ★ ห้าม disable ตาม syncInfo.status: ถ้าสถานะค้างที่ 'syncing' (เน็ตค้าง/ไม่มีคนยิง event)
                    ปุ่มจะกดไม่ได้ถาวร = ผู้ใช้หมดทางโหลดใหม่เอง. refreshing ปลดล็อกเองใน 1.5 วิ */
              disabled={refreshing}
              style={{
                marginLeft: 2, padding: '1px 4px', borderRadius: 4,
                border: '1px solid var(--ink-100)', background: 'transparent',
                color: 'var(--ink-500)', cursor: refreshing ? 'wait' : 'pointer',
                fontSize: 10, lineHeight: 1, display: 'inline-flex', alignItems: 'center',
                transition: 'all .15s', opacity: refreshing ? 0.5 : 1,
              }}
              onMouseEnter={e => { e.currentTarget.style.background = 'var(--ink-50)'; e.currentTarget.style.color = 'var(--brand-600)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--ink-500)'; }}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                   style={{ animation: (refreshing || syncInfo.status === 'syncing') ? 'spin 0.9s linear infinite' : 'none' }}>
                <polyline points="23 4 23 10 17 10"/>
                <polyline points="1 20 1 14 7 14"/>
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
              </svg>
            </button>
          </div>
        </div>
        <button onClick={onLogout} title="ออกจากระบบ" style={{ background:'none', border:'none', cursor:'pointer', color:'var(--ink-300)', padding:4, borderRadius:5, display:'flex', alignItems:'center', transition:'color 160ms' }}
          onMouseEnter={e => e.currentTarget.style.color='var(--bad)'}
          onMouseLeave={e => e.currentTarget.style.color='var(--ink-300)'}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
            <polyline points="16 17 21 12 16 7"/>
            <line x1="21" y1="12" x2="9" y2="12"/>
          </svg>
        </button>
      </div>
    </aside>
  );
}

// Present Mode — กดแล้วเข้าเต็มจอ + ซ่อน sidebar/แถบรก + spotlight + การ์ดมน
// จัดการ class บน <body>, fullscreen API, จำสถานะใน localStorage (ใช้ได้ข้ามหน้า)
function PresentModeToggle() {
  const [on, setOn] = aState(() => { try { return localStorage.getItem('bdh-present-mode') === '1'; } catch (_) { return false; } });

  // สไตล์ + persist ตามสถานะ on
  aEffect(() => {
    document.body.classList.toggle('present-mode', on);
    try { localStorage.setItem('bdh-present-mode', on ? '1' : '0'); } catch (_) {}
  }, [on]);

  // ถ้าผู้ใช้กด Esc / ออกจากเต็มจอเอง → ปิดโหมดให้สอดคล้องกัน
  aEffect(() => {
    const sync = () => {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (!fsEl) setOn(false);
    };
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  const toggle = async () => {
    const next = !on;
    setOn(next);
    try {
      const el = document.documentElement;
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (next && !fsEl) {
        await (el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen && el.webkitRequestFullscreen());
      } else if (!next && fsEl) {
        await (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen && document.webkitExitFullscreen());
      }
    } catch (_) { /* บาง browser/iframe บล็อก fullscreen — สไตล์โหมดนำเสนอยังทำงานปกติ */ }
  };

  return (
    <button type="button" className={`present-toggle${on ? ' is-on' : ''}`} onClick={toggle}
      title={on ? 'โหมดนำเสนอ: เปิด — เต็มจอ + ชี้การ์ด/แถวเพื่อไฮไลต์ (คลิกหรือ Esc เพื่อออก)' : 'เปิดโหมดนำเสนอ — เต็มจอ ซ่อนเมนู จัดหน้าให้สะอาด + ชี้แล้วเด่น เหมาะตอนพรีเซนต์'}>
      <span className="dot" />
      <span className="lbl">{on ? 'ออกจากโหมดนำเสนอ' : 'โหมดนำเสนอ'}</span>
    </button>
  );
}

function Topbar({ route, routes, data, onReset, onMenuClick }) {
  const r = routes[route] || routes.cashflow_present;   // ★ BIGDREAM ไม่มี routes.daily → r.label พังทั้งแอป (จอขาว)
  const today = new Date().toLocaleDateString('th-TH-u-ca-gregory', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  const isPresentation = ['daily', 'warroom1', 'warroom2', 'cashflow', 'cashflow_present', 'pnl', 'balance_sheet', 'projects', 'budget', 'investor'].includes(route);
  return (
    <div className="topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
        {/* Hamburger — only visible on tablet/phone via CSS */}
        <button className="menu-btn" onClick={onMenuClick} aria-label="เปิดเมนู">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <line x1="3" y1="6" x2="21" y2="6"/>
            <line x1="3" y1="12" x2="21" y2="12"/>
            <line x1="3" y1="18" x2="21" y2="18"/>
          </svg>
        </button>
        <div className="crumbs">
          <span>BIGDREAM</span><span className="sep">/</span>
          <span>{isPresentation ? 'นำเสนอ' : 'จัดการข้อมูล'}</span>
          <span className="sep">/</span>
          <span className="now">{r.label}</span>
        </div>
      </div>
      <div className="tb-actions">
        {isPresentation && <PresentModeToggle />}
        <div className="tb-search">
          <Icon name="search" size={14} />
          <input placeholder="ค้นหาโครงการ / IV…" />
        </div>
        <div className="tb-date">
          <Icon name="daily" size={13} />
          <span>{today}</span>
        </div>
      </div>
    </div>
  );
}

function LoginPage({ onLogin }) {
  const [username, setUsername] = aState('');
  const [password, setPassword] = aState('');
  const [error, setError]       = aState('');
  const [loading, setLoading]   = aState(false);
  const [showPw, setShowPw]     = aState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    // ── Phase 4: login ผ่าน Supabase Auth (เมื่อเปิด flag) — รหัส hash ฝั่ง server, role จาก app_metadata
    if ((window.WTP_CONFIG && window.WTP_CONFIG.USE_SUPABASE_AUTH) && WTPData.authSignIn) {
      const badPw = () => { setLoading(false); setError('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง'); };
      // เน็ตหลุด/เซิร์ฟเวอร์ไม่ตอบ ≠ รหัสผิด — แยกข้อความให้ผู้ใช้รู้ว่าต้องลองใหม่ ไม่ใช่เปลี่ยนรหัส
      const isNetErr = (err) => !!err && (err.name === 'AuthRetryableFetchError' || err.status === 0 ||
        /failed to fetch|networkerror|load failed/i.test(String(err.message || '')));
      WTPData.authSignIn(username, password)
        .then(userObj => { setLoading(false); onLogin(userObj); })
        .catch(err => {
          if (isNetErr(err)) { setLoading(false); setError('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ — ตรวจอินเทอร์เน็ตแล้วลองใหม่'); return; }
          // ★ บัญชีผู้นำเสนอ (2026-11-26): รหัสของตัวเองไม่ผ่าน → ลอง "ชื่อตัวเอง + รหัสของบัญชีผู้นำเสนอ"
          //   (คนนั้นต้องถูกติ๊ก 🎤 ในหน้าจัดการผู้ใช้) · ไม่ผ่าน/ไม่ได้ติ๊ก = ข้อความเดียวกับรหัสผิด (ไม่บอกว่ารหัสถูกครึ่งทาง)
          if (!WTPData.authSignInPresenterAlias) { badPw(); return; }
          WTPData.authSignInPresenterAlias(username, password)
            .then(userObj => { setLoading(false); onLogin(userObj); })
            .catch(badPw);
        });
      return;
    }
    const uIn = String(username || '').trim().toLowerCase();
    const norm = (n) => String(n || '').trim().toLowerCase();
    const isActive = (u) => {
      const a = String(u.active == null ? 'true' : u.active).toLowerCase().trim();
      return a !== 'false' && a !== 'no' && a !== '0' && a !== 'inactive' && a !== 'disabled';
    };
    const configUsers = (window.WTP_CONFIG && window.WTP_CONFIG.USERS) || [];

    // รวมรายชื่อ + ตัดสินผล (username = ไม่สนพิมพ์ใหญ่-เล็ก/ช่องว่าง · password ตรงเป๊ะ)
    const finish = (sheetUsers) => {
      const users = (Array.isArray(sheetUsers) ? sheetUsers : []).filter(isActive);
      const known = new Set(users.map(u => norm(u.username)));
      configUsers.forEach(u => { if (!known.has(norm(u.username))) users.push(u); });
      const match = users.find(u => norm(u.username) === uIn && u.password === password);
      setLoading(false);
      if (match) onLogin(match);
      else setError('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
    };
    const cachedUsers = () => { try { const c = JSON.parse(localStorage.getItem('bdh-fin-data-v8') || 'null'); return (c && Array.isArray(c.users)) ? c.users : []; } catch (_) { return []; } };

    // ★ ดึงรายชื่อจาก "ชีตสด" ก่อน → user ที่อยู่ในชีต (เช่น baikao) ล็อกอินได้แม้ cache ในเครื่องว่าง
    //   (gviz อ่านสาธารณะ ไม่ต้อง auth) · fail/ช้า/ว่าง → fallback cache + config (พฤติกรรมเดิม)
    let done = false;
    const fallback = () => { if (done) return; done = true; finish(cachedUsers()); };
    try {
      if (WTPData.fetchSheetRows) {
        const to = setTimeout(fallback, 7000);  // กัน fetch ค้าง
        WTPData.fetchSheetRows('users')
          .then(rows => { if (done) return; done = true; clearTimeout(to); finish((Array.isArray(rows) && rows.length) ? rows : cachedUsers()); })
          .catch(() => { clearTimeout(to); fallback(); });
      } else { fallback(); }
    } catch (_) { fallback(); }
  };

  const inputStyle = {
    width: '100%', padding: '11px 14px', boxSizing: 'border-box',
    border: '1.5px solid #e2e8f0', borderRadius: 10,
    fontSize: 14, color: '#1a2236', outline: 'none',
    fontFamily: 'inherit', transition: 'border-color 0.15s',
  };

  return (
    <div style={{
      position: 'fixed', inset: 0,
      // เดิมเป็นฟ้าที่ตกทอดมาจาก Water POG → เปลี่ยนเป็นเขียวอ่อนชุด BIGDREAM
      background: 'linear-gradient(145deg, #e3f3e9 0%, #f5faf6 55%, #e9f6ee 100%)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: '"IBM Plex Sans Thai", "IBM Plex Sans", system-ui, sans-serif',
    }}>
      <div style={{
        background: '#fff', borderRadius: 20, padding: '48px 40px',
        width: '100%', maxWidth: 400,
        boxShadow: '0 24px 64px rgba(45,139,77,0.13), 0 4px 16px rgba(0,0,0,0.06)',
        border: '1px solid rgba(45,139,77,0.10)',
      }}>
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          {/* โลโก้แนวนอน 4:1 → คุมด้วยความกว้าง (คุมด้วย height 88 จะกว้างเกินการ์ด) */}
          <img src="bigdream_logo.png" alt="BIG DREAM HOLDINGS"
            style={{ width: 250, maxWidth: '86%', height: 'auto', objectFit: 'contain', margin: '0 auto 10px', display: 'block' }} />
          <div style={{ fontSize: 13, color: '#7b8ca6', marginTop: 3 }}>Financial Console</div>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 7 }}>ชื่อผู้ใช้</label>
            <input
              type="text" value={username} required autoFocus
              onChange={e => setUsername(e.target.value)}
              placeholder="กรอกชื่อผู้ใช้"
              style={inputStyle}
              onFocus={e => e.target.style.borderColor = '#3ea45f'}
              onBlur={e  => e.target.style.borderColor = '#e2e8f0'}
            />
          </div>
          <div style={{ marginBottom: 24 }}>
            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 7 }}>รหัสผ่าน</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPw ? 'text' : 'password'} value={password} required
                onChange={e => setPassword(e.target.value)}
                placeholder="กรอกรหัสผ่าน"
                style={{ ...inputStyle, paddingRight: 42 }}
                onFocus={e => e.target.style.borderColor = '#3ea45f'}
                onBlur={e  => e.target.style.borderColor = '#e2e8f0'}
              />
              <button type="button" onClick={() => setShowPw(v => !v)}
                style={{
                  position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: '#94a3b8', padding: 4, display: 'flex', alignItems: 'center',
                }}>
                {showPw ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                    <circle cx="12" cy="12" r="3"/>
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                    <line x1="1" y1="1" x2="23" y2="23"/>
                  </svg>
                )}
              </button>
            </div>
          </div>

          {error && (
            <div style={{
              background: '#fef2f2', border: '1px solid #fecaca',
              borderRadius: 9, padding: '10px 14px',
              fontSize: 13, color: '#dc2626', marginBottom: 18,
            }}>{error}</div>
          )}

          <button type="submit" disabled={loading} style={{
            width: '100%', padding: '13px',
            // สีชุด BIGDREAM (อ่อนกว่า BIO ~1.5 เฉด) — hardcode เพราะหน้า login เรนเดอร์
            // ก่อน effect ที่เซ็ต --brand-* จะทำงาน ⇒ ใช้ตัวแปรไม่ได้ ต้องแก้ที่นี่ด้วยถ้าเปลี่ยนธีม
            background: loading ? '#a9dcb9' : 'linear-gradient(135deg, #3ea45f, #22703c)',
            color: '#fff', border: 'none', borderRadius: 11,
            fontSize: 15, fontWeight: 600,
            cursor: loading ? 'not-allowed' : 'pointer',
            boxShadow: loading ? 'none' : '0 4px 16px rgba(34,112,60,0.32)',
            fontFamily: 'inherit', transition: 'opacity 0.15s',
          }}>
            {loading ? 'กำลังตรวจสอบ…' : 'เข้าสู่ระบบ'}
          </button>
        </form>
      </div>
    </div>
  );
}

Object.assign(window, { App });

// Mount
const rootEl = document.getElementById('root');
ReactDOM.createRoot(rootEl).render(<App />);
