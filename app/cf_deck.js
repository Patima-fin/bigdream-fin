/* =====================================================================
   สไลด์นำเสนองบกระแสเงินสด (Deck) — app/cf_deck.js · prefix fdk* (ทั้งหมดอยู่ใน IIFE · ออก global ชื่อเดียว window.CfDeck)
   ---------------------------------------------------------------------
   ★ BIGDREAM: ไฟล์เดียวกับ cf_deck.js ของ Water POG (ผู้ใช้ 2026-12-17 "ทำให้ BIO และบิ๊กดรีมด้วย") — ต่างกันแค่
     ชื่อบริษัท/โลโก้ (FDK_CO) · สีแบรนด์ (FDK_THEME) · คำว่า "กลุ่มรหัส" → "กลุ่ม": เว็บนี้ไม่มีเลขรหัสแบบ POG
     จึงจับกลุ่มตาม "กลุ่มในงบ" ของผังหมวด (หน้า #cf_coding) เรียงตามลำดับในผัง (ผู้ใช้เลือก 2026-12-17)
     ⚠️ แก้หน้าตา/การทำงาน → แก้ของ POG ก่อน แล้วสร้างไฟล์นี้ใหม่ (สคริปต์ make_site_deck.cjs) ให้ 3 เว็บตรงกัน
     หมายเหตุ "★ POG:" ด้านล่าง = จุดที่ POG ต่างจาก Benya (ใช้กับเว็บนี้เหมือนกัน)
   ---------------------------------------------------------------------
   ผู้ใช้ขอ 2026-12-17 "พรีเซ็นงบกระแสเงินสดทำเหมือนของ BENYA" — ยกจาก modules/fin-deck.js ของเว็บ Benya
   (fin.benyamedical.com · เพิ่ม 2026-12-16) เฉพาะชุดงบกระแสเงินสด (execdash) + โครงสไลด์ / หน้าต่างรายละเอียด / PDF / CSS
   แบบคำต่อคำ แก้เฉพาะจุด ★ POG:
     - ปุ่ม "สไลด์นำเสนอ" ในหน้างบกระแสเงินสด (page_cashflow_present.jsx) → CfDeck.open()
       (ชื่อปุ่มไม่ใช้ "โหมดนำเสนอ" เพราะแถบบนของ POG มีปุ่ม "โหมดนำเสนอ" = เต็มจอ + ไฮไลต์ อยู่แล้ว)
     - ตัวเลขทุกตัวมาจากฟังก์ชันของหน้า (window.CfpEd: edAgg · edStmtModel · edAnomalyData · edUsableSummary …)
       ช่วงเวลา = ที่เลือกไว้บนหน้า (ทั้งปี / ไตรมาส / เดือน) — ไฟล์นี้ไม่มีสูตรเงินของตัวเอง แค่จัดวาง
     - สี/โลโก้/ชื่อบริษัท = POG · ไอคอนฝังเป็น SVG (POG ไม่มี lucide) · เลขบัญชีแบบสั้น ···1234 แบบหน้า POG
     - จับกลุ่มตาม "กลุ่มรหัส" 5 หลัก ชุดเดียวกับแท็บงบกระแสเงินสด (ผู้ใช้ขอ 2026-12-17 · ไม่แตกรายบริษัท) — งบเรียงตามเลขรหัส
       สไลด์เงินรับ/จ่ายตามกลุ่ม = K อันดับแรก + แถว "อื่น ๆ อีก N กลุ่ม" (คลิกดูครบ) · ชิ้นโค้ดอยู่ fold_snippets.txt
     - เพิ่มสไลด์ "เงินสดใช้ได้จริง" (การ์ดของหน้า POG ที่ Benya ไม่มี) + 1 ข้อในหน้าสรุป — เฉพาะเมื่อแยกประเภทบัญชีไว้แล้ว
     - ตอนเปิดสไลด์ ซ่อนปุ่ม/แผงของโน้ตผู้นำเสนอ (exec_notes.js) และแคสหน้าจอ (present_sync.js) แบบเดียวกับ Benya
   หน้าตา: แผงซ้าย = สรุปยอดหลัก + รายการหัวข้อ (กดไปหน้านั้น) + ก่อนหน้า/ถัดไป + ปุ่ม
           ขวา = สไลด์ทีละหน้า เริ่มหน้าปก จบหน้าสรุป · ← → / PageUp / PageDown / Space / Home / End · Esc ออก
           คลิกตัวเลขหรือแท่งกราฟ = รายละเอียดเด้งขึ้นมา (Esc ปิด)
   ★ ขนาดตัวอักษรอิงจอ (1em = 1/100 ของความกว้างจอ 16:9) · ตารางยาวเกินหน้า = วัดความสูงจริงแล้วต่อหน้าถัดไปเอง
   ★ บันทึกเป็น PDF = วาดทุกสไลด์ใหม่ที่ 1600×900 px นอกจอ แบ่งหน้าใหม่ที่ขนาดนั้น แล้วพิมพ์ 1 สไลด์ต่อ 1 หน้า
   ★ กันพัง: สร้างหัวข้อไหนไม่ได้ = หน้านั้นขึ้นข้อความแทน · วาดสไลด์ไหนไม่ได้ = เสียเฉพาะสไลด์นั้น
   ★ แก้หน้าตา → เทียบกับ fin-deck.js ของ Benya ก่อน (ชื่อฟังก์ชันเหมือนกันทุกตัว)
   ===================================================================== */
(function(){
/* ---------------------------------------------------------------- ★ POG: ค่าที่โค้ด Benya อ่านจากเว็บของตัวเอง */
const FDK_CO = { id: "bdh", name: "BIGDREAM", fullName: "บริษัท บิ๊กดรีม โฮลดิ้ง จำกัด", logo: "bigdream_logo.png" };   // ★ BIGDREAM
function esc(v){ return (v == null ? "" : String(v)).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
/* ตัวเลขเงินแบบเต็ม — เหมือน fopFmt ของ Benya / edFmt ของหน้า POG (ติดลบใส่วงเล็บ · 2 ตำแหน่ง) */
function fopFmt(n){
  if(n==null || isNaN(n)) return "—";
  const v = Number(n);
  const s = Math.abs(v).toLocaleString("th-TH",{minimumFractionDigits:2,maximumFractionDigits:2});
  return v < 0 ? "(" + s + ")" : s;
}
function fdkNoShort(no){ const dg = String(no || "").replace(/\D/g, ""); return dg ? "···" + dg.slice(-4) : String(no || ""); }
/* ส่วนที่ติดภาระในข้อสรุป "เงินสดใช้ได้จริง" (★ POG) */
function rest0(U){
  const r = U.types.filter(t => t.key !== "usable" && Math.abs(t.amount) >= 1);
  return r.length ? " · อีก " + esc(fopFmt(U.restricted)) + " บาทอยู่ในบัญชี" + r.map(t => esc(t.short)).join(" / ") : "";
}
/* ไอคอน (เส้น SVG ชุดเดียวกับ lucide 0.474.0 ที่เว็บ Benya ใช้) */
const FDK_ICONS = {
  "alert-circle": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><line x1=\"12\" x2=\"12\" y1=\"8\" y2=\"12\"/><line x1=\"12\" x2=\"12.01\" y1=\"16\" y2=\"16\"/>",
  "alert-triangle": "<path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\"/><path d=\"M12 9v4\"/><path d=\"M12 17h.01\"/>",
  "arrow-down-left": "<path d=\"M17 7 7 17\"/><path d=\"M17 17H7V7\"/>",
  "arrow-right": "<path d=\"M5 12h14\"/><path d=\"m12 5 7 7-7 7\"/>",
  "arrow-up-right": "<path d=\"M7 7h10v10\"/><path d=\"M7 17 17 7\"/>",
  "briefcase": "<path d=\"M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16\"/><rect width=\"20\" height=\"14\" x=\"2\" y=\"6\" rx=\"2\"/>",
  "calendar-days": "<path d=\"M8 2v4\"/><path d=\"M16 2v4\"/><rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\"/><path d=\"M3 10h18\"/><path d=\"M8 14h.01\"/><path d=\"M12 14h.01\"/><path d=\"M16 14h.01\"/><path d=\"M8 18h.01\"/><path d=\"M12 18h.01\"/><path d=\"M16 18h.01\"/>",
  "check-circle-2": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m9 12 2 2 4-4\"/>",
  "circle": "<circle cx=\"12\" cy=\"12\" r=\"10\"/>",
  "download": "<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><polyline points=\"7 10 12 15 17 10\"/><line x1=\"12\" x2=\"12\" y1=\"15\" y2=\"3\"/>",
  "factory": "<path d=\"M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z\"/><path d=\"M17 18h1\"/><path d=\"M12 18h1\"/><path d=\"M7 18h1\"/>",
  "landmark": "<line x1=\"3\" x2=\"21\" y1=\"22\" y2=\"22\"/><line x1=\"6\" x2=\"6\" y1=\"18\" y2=\"11\"/><line x1=\"10\" x2=\"10\" y1=\"18\" y2=\"11\"/><line x1=\"14\" x2=\"14\" y1=\"18\" y2=\"11\"/><line x1=\"18\" x2=\"18\" y1=\"18\" y2=\"11\"/><polygon points=\"12 2 20 7 4 7\"/>",
  "lightbulb": "<path d=\"M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5\"/><path d=\"M9 18h6\"/><path d=\"M10 22h4\"/>",
  "log-out": "<path d=\"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4\"/><polyline points=\"16 17 21 12 16 7\"/><line x1=\"21\" x2=\"9\" y1=\"12\" y2=\"12\"/>",
  "maximize-2": "<polyline points=\"15 3 21 3 21 9\"/><polyline points=\"9 21 3 21 3 15\"/><line x1=\"21\" x2=\"14\" y1=\"3\" y2=\"10\"/><line x1=\"3\" x2=\"10\" y1=\"21\" y2=\"14\"/>",
  "minimize-2": "<polyline points=\"4 14 10 14 10 20\"/><polyline points=\"20 10 14 10 14 4\"/><line x1=\"14\" x2=\"21\" y1=\"10\" y2=\"3\"/><line x1=\"3\" x2=\"10\" y1=\"21\" y2=\"14\"/>",
  "presentation": "<path d=\"M2 3h20\"/><path d=\"M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3\"/><path d=\"m7 21 5-5 5 5\"/>",
  "trending-down": "<polyline points=\"22 17 13.5 8.5 8.5 13.5 2 7\"/><polyline points=\"16 17 22 17 22 11\"/>",
  "trending-up": "<polyline points=\"22 7 13.5 15.5 8.5 10.5 2 17\"/><polyline points=\"16 7 22 7 22 13\"/>",
  "wallet": "<path d=\"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1\"/><path d=\"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4\"/>",
};
function fdkIco(n){
  return '<svg class="lucide" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (FDK_ICONS[n] || FDK_ICONS.circle) + '</svg>';
}

// ★ POG: มีชุดเดียว = งบกระแสเงินสด (หน้า P&L / งบฐานะของ POG ยังเป็นหน้าแบบเดิม ไม่ใช่โครงของ Benya)
const FDK_DECKS = [
  { kind:"execdash",   tool:"execdash",   label:"งบกระแสเงินสด" },
];
const FDK_HINT = "กด ← → เพื่อเปลี่ยนหน้า · คลิกตัวเลขหรือแท่งกราฟเพื่อดูรายละเอียด";
let _fdk = null;          // สถานะของสไลด์ชุดที่เปิดอยู่
let _fdkResizeT = 0;
let _fdkGid = 0;          // รหัสไล่สีของ SVG ต้องไม่ซ้ำ (หน้าบนจอถูกซ่อนตอนพิมพ์ ถ้ารหัสซ้ำ หน้า PDF จะหาไล่สีไม่เจอ)

/* ---------------------------------------------------------------- ตัวช่วยทั่วไป */
function fdkCo(){ return FDK_CO; }
/* ชุดสีของโหมดนำเสนอ = สีประจำบริษัท (fk เข้ม · fk2 สว่าง) + สีเน้นโทนอุ่น (acc) สำหรับจุดที่อยากให้สะดุดตา
   ★ POG: น้ำเงินแบรนด์ POG (ไล่สีเดียวกับหัวหน้าเว็บ) + ส้มของกิจกรรมลงทุน — ไม่ใช้สี M Bark / Benya */
const FDK_THEME = { fk: "#2b8a4c", fk2: "#52b371", acc: "#e08a3c" };   // ★ BIGDREAM: เขียวบิ๊กดรีม (อ่อนกว่า BIO ~1.5 เฉด · ชุดเดียวกับหน้างบกระแสเงินสดของบิ๊กดรีม)
function fdkTheme(el){
  const t = FDK_THEME;
  el.style.setProperty("--fk", t.fk); el.style.setProperty("--fk2", t.fk2); el.style.setProperty("--acc", t.acc);
}
/* ตัวเลขตัวใหญ่ (แผงซ้าย / หน้าปก): ตั้งแต่ 1 ล้านขึ้นไป = ล้านบาท 2 ตำแหน่ง (ติดลบใส่วงเล็บ) · ต่ำกว่านั้น = บาทเต็ม
   ยอดเต็มเป็นบาทแสดงอยู่ใต้ตัวเลขเสมอ จึงเทียบกับหน้าปกติได้ตรงทุกหลัก */
function fdkMoney(v){
  const n = Number(v) || 0;
  if(Math.abs(n) >= 1e6){
    const t = (Math.abs(n) / 1e6).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return { v: n < 0 ? "(" + t + ")" : t, u: "ล้านบาท", full: true };
  }
  return { v: fopFmt(n), u: "บาท", full: false };
}
function fdkPct(part, total){ return total ? (part / total * 100).toFixed(1) + "%" : "–"; }
function fdkK(v){
  const n = Number(v) || 0, a = Math.abs(n);
  const s = a >= 1e6 ? String(+(a / 1e6).toFixed(a >= 1e8 ? 0 : 2)) + "M"   // ★ POG: เดิม .replace(/\.?0+$/) ตัดศูนย์ของเลขเต็มด้วย — แกนกราฟ 200M/150M/100M ขึ้นเป็น "2M"/"15M"/"1M"
          : a >= 1e3 ? Math.round(a / 1e3) + "K" : String(Math.round(a));
  return n < 0 ? "(" + s + ")" : s;
}
function fdkNum(v, fmt, cls){ const n = Number(v) || 0; return `<span class="${n < 0 ? "neg" : ""} ${cls || ""}">${esc(fmt(v))}</span>`; }
function fdkDeck(kind){ return FDK_DECKS.find(x => x.kind === kind) || FDK_DECKS[0]; }
function fdkCanSee(kind){ return FDK_DECKS.some(x => x.kind === kind); }   // ★ POG: ปุ่มอยู่ในหน้างบกระแสเงินสดเท่านั้น = เปิดหน้านี้ได้อยู่แล้ว
function fdkNextKind(kind){
  const i = FDK_DECKS.findIndex(x => x.kind === kind);
  for(let j = i + 1; j < FDK_DECKS.length; j++) if(fdkCanSee(FDK_DECKS[j].kind)) return FDK_DECKS[j].kind;
  return null;
}
/* คำนวณส่วนเสริมแบบกันพัง: พัง = เก็บ error ไว้ แล้วไปโยนในหัวข้อที่ใช้ (เสียเฉพาะหัวข้อนั้น ไม่ล้มทั้งชุด) */
function fdkSafe(fn){ try{ return fn(); }catch(e){ console.warn("[fdk] calc", e); return { __err: e }; } }
function fdkNeed(v){ if(v && v.__err) throw v.__err; return v; }
function fdkErrBox(e, what, hint){
  const msg = String((e && e.message) || e || "").slice(0, 300);
  return `<div class="fdk-err" role="alert"><b>${esc(what || "หน้านี้แสดงไม่ได้")}</b>
    <span>${esc(hint || "กด ถัดไป / ก่อนหน้า เพื่อดูหน้าอื่นต่อได้เลย · ถ้าเจอซ้ำ แจ้งผู้ดูแลพร้อมข้อความนี้")}</span><code>${esc(msg)}</code></div>`;
}

/* ---------------------------------------------------------------- เปิด / ปิด */
async function fdkOpen(kind){
  kind = kind || "execdash";
  if(!FDK_DECKS.some(x => x.kind === kind)) kind = "execdash";
  if(_fdk) fdkClose(true);
  fdkInjectCss();
  const root = document.createElement("div");
  root.id = "fdkRoot"; root.className = "fdk"; root.tabIndex = -1;
  root.setAttribute("role", "region"); root.setAttribute("aria-label", "โหมดนำเสนอ");
  root.setAttribute("data-nav-nodirty", "1");
  fdkTheme(root);
  root.innerHTML = `<div class="fdk-wait"><span class="sp"></span>กำลังเตรียมสไลด์…</div>`;
  document.body.appendChild(root);
  document.body.classList.add("fdk-open");
  const S = _fdk = { kind, i: 0, slides: [], acts: [], fsMine: false, model: null };
  /* เต็มจอ — ต้องขอทันทีตอนที่ผู้ใช้เพิ่งกดปุ่ม (ก่อนรอโหลดข้อมูล) */
  try{
    if(document.documentElement.requestFullscreen && !document.fullscreenElement){
      document.documentElement.requestFullscreen().then(() => { if(_fdk === S) S.fsMine = true; fdkSyncFsBtn(); }).catch(() => {});
    }
  }catch(e){}
  root.addEventListener("click", fdkOnClick);
  window.addEventListener("keydown", fdkKey, true);
  window.addEventListener("resize", fdkOnResize);
  document.addEventListener("fullscreenchange", fdkSyncFsBtn);
  try{
    S.model = await fdkModel(kind);
    if(_fdk !== S) return;
    fdkRebuild();
    root.focus({ preventScroll: true });
  }catch(e){
    console.warn("[fdk] open", e);
    if(_fdk !== S) return;
    root.innerHTML = `<div class="fdk-fatal">${fdkErrBox(e, "เปิดโหมดนำเสนอไม่สำเร็จ", "เว็บส่วนอื่นยังใช้ได้ตามปกติ · กดออกแล้วตรวจข้อมูลในหน้านั้น หรือลองใหม่อีกครั้ง")}<button type="button" class="fdk-btn" data-cmd="exit">ออกจากโหมดนำเสนอ</button></div>`;
  }
}
function fdkClose(silent){
  const S = _fdk; _fdk = null;
  const root = document.getElementById("fdkRoot");
  if(root) root.remove();
  document.querySelectorAll(".fdk-print").forEach(x => x.remove());
  document.body.classList.remove("fdk-open", "fdk-printing");
  window.removeEventListener("keydown", fdkKey, true);
  window.removeEventListener("resize", fdkOnResize);
  document.removeEventListener("fullscreenchange", fdkSyncFsBtn);
  clearTimeout(_fdkResizeT);
  if(S && S.fsMine && document.fullscreenElement && document.exitFullscreen){ try{ document.exitFullscreen(); }catch(e){} }
}
async function fdkSwitch(kind){
  const S = _fdk; if(!S || !kind) return;
  const root = document.getElementById("fdkRoot"); if(!root) return;
  fdkToast("กำลังเปิด " + fdkDeck(kind).label + "…");
  try{
    const m = await fdkModel(kind);
    if(_fdk !== S) return;
    S.kind = kind; S.model = m; S.i = 0;
    fdkPopClose();
    fdkRebuild();
    fdkToast("");
  }catch(e){
    console.warn("[fdk] switch", e);
    fdkToast("เปิด " + fdkDeck(kind).label + " ไม่สำเร็จ: " + ((e && e.message) || e), 5000);
  }
}
async function fdkModel(kind){
  if(kind === "execdash") return await fdkModelExec();
  throw new Error("ไม่รู้จักหน้า " + kind);
}

/* ---------------------------------------------------------------- สร้างสไลด์ (วัดความสูงจริง) */
function fdkShellHtml(){
  return `<section class="fdk-l"></section>
  <section class="fdk-r">
    <div class="fdk-head"><div class="c">&nbsp;</div><h1>&nbsp;</h1></div>
    <div class="fdk-body"><div class="fdk-slide"></div><div class="fdk-gauge" aria-hidden="true"></div></div>
    <div class="fdk-foot"><div class="fdk-seg" aria-label="หน้า"></div><span class="pg">&nbsp;</span><span class="hint">${FDK_HINT}</span></div>
  </section>
  <div class="fdk-pophost"></div><div class="fdk-toast" aria-live="polite"></div>`;
}
/* แบ่งแถวเป็นหน้า: จำนวนหน้าน้อยที่สุด แล้วเฉลี่ยให้แต่ละหน้าสูงใกล้กัน (ไม่ให้หน้าสุดท้ายเหลือแถวเดียว) */
function fdkSplitIdx(hs, room, keep){
  keep = keep || [];
  const fill = lim => {
    const out = []; let cur = [], used = 0;
    hs.forEach((h, i) => {
      /* หัวกลุ่ม (keep) ต้องไม่ค้างอยู่ท้ายหน้า — ถ้าแถวถัดไปลงไม่พอ ยกหัวกลุ่มไปหน้าใหม่ด้วย */
      const need = keep[i] && i + 1 < hs.length ? h + hs[i + 1] : h;
      if(cur.length && used + need > lim){ out.push(cur); cur = []; used = 0; }
      cur.push(i); used += h;
    });
    if(cur.length) out.push(cur);
    return out;
  };
  const most = fill(room);
  if(most.length < 2) return most;
  let lo = Math.max(Math.max.apply(null, hs), hs.reduce((a, b) => a + b, 0) / most.length), hi = room;
  if(lo >= hi) return most;
  for(let k = 0; k < 24; k++){ const mid = (lo + hi) / 2; if(fill(mid).length <= most.length) hi = mid; else lo = mid; }
  return fill(hi);
}
/* G = เครื่องมือที่ตัวสร้างสไลด์ของแต่ละหน้าใช้ · body/gauge = กล่องจริงของสไลด์ (จอ หรือหน้า PDF 1600×900) */
function fdkMakeG(body, gauge, acts, print){
  return {
    print: !!print,
    room: body.clientHeight,
    act(fn){ if(typeof fn !== "function") return ""; acts.push(fn); return ` data-act="${acts.length - 1}" role="button" tabindex="0"`; },
    /* wrap(rowsHtml, isLast) → HTML ทั้งสไลด์ · แถวที่จะแบ่งต้องมี data-row */
    split(rows, wrap){
      if(!rows.length) return [[]];
      gauge.innerHTML = wrap(rows.join(""), true);
      const els = Array.from(gauge.querySelectorAll("[data-row]"));
      const hs = els.map(e => e.getBoundingClientRect().height);
      const keep = els.map(e => e.hasAttribute("data-keep"));
      const tot = gauge.getBoundingClientRect().height;
      gauge.innerHTML = "";
      if(els.length !== rows.length) return [rows.map((_, i) => i)];
      const over = tot - hs.reduce((a, b) => a + b, 0);
      return fdkSplitIdx(hs, Math.max(40, this.room - over - 6), keep);
    }
  };
}
function fdkBuildSlides(model, body, gauge, acts, print){
  const G = fdkMakeG(body, gauge, acts, print);
  const out = [];
  model.secs.forEach(sec => {
    let arr;
    try{ arr = sec.build(G) || []; }
    catch(e){ console.warn("[fdk] build " + sec.key, e); arr = [{ title: sec.label, html: fdkErrBox(e, "หัวข้อนี้แสดงไม่ได้") }]; }
    if(!arr.length) return;
    arr.forEach((s, j) => out.push(Object.assign({ sec: sec.key, color: sec.color, part: j + 1, parts: arr.length }, s)));
  });
  return out;
}
function fdkRebuild(){
  const S = _fdk, root = document.getElementById("fdkRoot");
  if(!S || !S.model || !root) return;
  const keep = S.slides[S.i] ? { sec: S.slides[S.i].sec, part: S.slides[S.i].part } : null;
  if(!root.querySelector(".fdk-r")) root.innerHTML = fdkShellHtml();
  /* หัวสไลด์แบบหน้าทั่วไป (ไม่ใช่หน้าปก) ก่อนวัด — พื้นที่เนื้อหาจะเท่ากับตอนแสดงจริง */
  const r = root.querySelector(".fdk-r");
  r.classList.remove("cover");
  fdkPaintSide(S, root);
  const body = root.querySelector(".fdk-body"), gauge = root.querySelector(".fdk-gauge");
  root.querySelector(".fdk-slide").innerHTML = "";
  S.acts = [];
  S.slides = fdkBuildSlides(S.model, body, gauge, S.acts, false);
  if(!S.slides.length) S.slides = [{ sec: "x", title: "ไม่มีข้อมูล", html: `<div class="fdk-empty">ไม่มีข้อมูลสำหรับนำเสนอ</div>` }];
  let idx = Math.min(S.i, S.slides.length - 1);
  if(keep){
    const k = S.slides.findIndex(s => s.sec === keep.sec && s.part === keep.part);
    const k2 = k >= 0 ? k : S.slides.findIndex(s => s.sec === keep.sec);
    if(k2 >= 0) idx = k2;
  }
  S.i = Math.max(0, idx);
  fdkRender();
}
function fdkOnResize(){
  clearTimeout(_fdkResizeT);
  _fdkResizeT = setTimeout(() => { if(_fdk && !document.body.classList.contains("fdk-printing")) fdkRebuild(); }, 180);
}

/* ---------------------------------------------------------------- แสดงสไลด์ */
function fdkHeadHtml(s, model){
  const sec = model.secs.find(x => x.key === s.sec) || {};
  const crumb = (s.crumb || sec.label || "") + (s.parts > 1 && !s.noParts ? " · หน้า " + s.part + "/" + s.parts + (s.part > 1 ? " (ต่อ)" : "") : "");
  const n = model.secs.filter(x => x.nav !== false).findIndex(x => x.key === s.sec) + 1;
  return `<div class="c">${n ? `<b class="no">${String(n).padStart(2, "0")}</b>` : ""}<span data-fit>${esc(crumb)}</span></div><h1 data-fit>${esc(s.title || sec.label || "")}</h1>`;
}
function fdkSideHtml(S, o){
  o = o || {};
  const M = S.model, slides = S.slides || [], idx = o.idx != null ? o.idx : S.i, s = slides[idx] || {};
  const co = fdkCo();
  const nav = M.secs.filter(x => x.nav !== false);
  const navHtml = nav.map(x => {
    const first = slides.findIndex(z => z.sec === x.key), pg = slides.filter(z => z.sec === x.key).length;
    const on = x.key === s.sec;
    const inner = `<span class="no">${String(nav.indexOf(x) + 1).padStart(2, "0")}</span>
      <span class="t">${esc(x.label)}${pg > 1 ? `<span class="p">${pg} หน้า</span>` : ""}</span>
      ${x.a != null && x.a !== "" ? `<span class="a${x.aNeg ? " neg" : ""}">${esc(x.a)}</span>` : "<span></span>"}`;
    return (o.print || o.measure) ? `<span class="fdk-nb${on ? " on" : ""}">${inner}</span>`
      : `<button type="button" class="fdk-nb${on ? " on" : ""}" data-go="${first}">${inner}</button>`;
  }).join("");
  const T = M.side || {};
  const next = fdkNextKind(S.kind);
  const num = typeof T.n === "number";
  const big = num ? fdkMoney(T.n) : { v: T.v != null ? T.v : "–", u: T.u || "" };
  const share = (T.share || []).filter(x => (Number(x.v) || 0) > 0);
  const shareSum = share.reduce((a, x) => a + Number(x.v), 0);
  const tot = `<div class="fdk-tot">
      <div class="k">${esc(T.k || "")}</div>
      <div class="v${(num ? T.n < 0 : T.neg) ? " neg" : ""}" data-fit>${esc(big.v)}</div>
      ${big.u ? `<div class="u">${esc(big.u)}</div>` : ""}
      ${num && big.full ? `<div class="x">${esc(fopFmt(T.n))} บาท</div>` : ""}
      ${(T.s || []).length ? `<div class="s">${T.s.map(x => `<div><span>${esc(x.l)}</span><b class="${x.neg ? "neg" : ""}">${esc(x.v)}</b></div>`).join("")}</div>` : ""}
    </div>
    ${share.length && shareSum > 0 ? `<div class="fdk-split">${esc(T.shareLabel || "")}</div>
    <div class="fdk-share">${share.map(x => `<i style="flex:${(x.v / shareSum).toFixed(4)} 1 0;--c:${x.c}" title="${esc(x.n)} ${esc(fopFmt(x.v))} บาท · ${fdkPct(x.v, shareSum)}"></i>`).join("")}</div>` : ""}`;
  const ctl = (o.print || o.measure)
    ? `<div class="fdk-ctl"><span class="pg">หน้า ${idx + 1} / ${slides.length || 1}</span></div>`
    : `<div class="fdk-ctl">
        <button type="button" data-cmd="prev" ${idx === 0 ? "disabled" : ""} aria-label="หน้าก่อนหน้า">‹ ก่อนหน้า</button>
        <span class="pg">${idx + 1} / ${slides.length}</span>
        <button type="button" data-cmd="next" ${idx >= slides.length - 1 ? "disabled" : ""} aria-label="หน้าถัดไป">ถัดไป ›</button>
      </div>
      <div class="fdk-f">
        <button type="button" data-cmd="pdf" title="บันทึกทุกสไลด์เป็น PDF (1 สไลด์ต่อ 1 หน้า) — ในหน้าต่างพิมพ์เลือก &quot;บันทึกเป็น PDF&quot;">${fdkIco("download")}บันทึกเป็น PDF</button>
        <button type="button" data-cmd="fs" class="fdk-fsb">${fdkIco(document.fullscreenElement ? "minimize-2" : "maximize-2")}${document.fullscreenElement ? "ออกจากเต็มจอ" : "เต็มจอ"}</button>
        ${next ? `<button type="button" data-cmd="nextdeck" class="nx" title="ไปสไลด์ชุดถัดไปโดยไม่ต้องออก">ชุดถัดไป: ${esc(fdkDeck(next).label)} ›</button>` : ""}
        <button type="button" data-cmd="exit">${fdkIco("log-out")}ออกจากโหมดนำเสนอ</button>
      </div>`;
  return `<div class="fdk-id">
      ${co.logo ? `<img src="${esc(co.logo)}" alt="" onerror="this.style.display='none'">` : ""}
      <div class="tx"><div class="k">${esc(co.name || "")}</div><h2>${esc(M.title)}</h2></div>
    </div>
    ${M.period ? `<div class="fdk-per">${fdkIco("calendar-days")}${esc(M.period)}</div>` : ""}
    ${tot}
    <nav class="fdk-nav" aria-label="หัวข้อ">${navHtml}</nav>
    ${ctl}`;
}
function fdkPaintSide(S, root){
  const left = root.querySelector(".fdk-l"); if(!left) return;
  left.classList.toggle("many", S.model.secs.filter(x => x.nav !== false).length > 7);
  left.innerHTML = fdkSideHtml(S);
}
function fdkRender(){
  const S = _fdk, root = document.getElementById("fdkRoot");
  if(!S || !root || !S.slides.length) return;
  const s = S.slides[S.i];
  const right = root.querySelector(".fdk-r");
  fdkPaintSide(S, root);
  right.classList.toggle("cover", !!s.cover);
  right.style.setProperty("--sc", s.color || "var(--fk)");
  right.querySelector(".fdk-head").innerHTML = fdkHeadHtml(s, S.model);
  const body = right.querySelector(".fdk-body"), el = right.querySelector(".fdk-slide");
  el.className = "fdk-slide" + (s.cls ? " " + s.cls : "");
  el.removeAttribute("style");
  try{ el.innerHTML = s.html; }
  catch(e){ el.innerHTML = fdkErrBox(e); }
  body.scrollTop = 0;
  right.querySelector(".fdk-seg").innerHTML = S.slides.map((z, k) =>
    `<button type="button" class="${k === S.i ? "on" : k < S.i ? "done" : ""}" data-go="${k}" aria-label="ไปหน้า ${k + 1}" title="${k + 1}. ${esc(z.title || "")}"></button>`).join("");
  right.querySelector(".fdk-foot .pg").textContent = (S.i + 1) + " / " + S.slides.length;
  if(typeof s.after === "function"){
    try{ const p = s.after(el, { print: false }); if(p && p.catch) p.catch(e => { el.insertAdjacentHTML("beforeend", fdkErrBox(e)); }); }
    catch(e){ el.insertAdjacentHTML("beforeend", fdkErrBox(e)); }
  }
  fdkFitBody(body, el);
  fdkFit(root);
  fdkMotion(root, S);
}
/* ★ POG: ตัวเลขนับขึ้นจาก 0 (ผู้ใช้ขอ 2026-12-17 อยากให้มีอนิเมชั่น) — แก้เฉพาะตัวเลขก้อนแรกในข้อความแรก รูปแบบ (ทศนิยม/คอมมา/วงเล็บ) คงเดิม
   เล่นหลังวัดขนาดตัวอักษร (data-fit) แล้ว · จบที่ข้อความเดิมเป๊ะ · PDF ไม่ผ่านทางนี้ (สร้างหน้าแยก) */
function fdkCountUp(el, ms, delay){
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let tn = null; while(w.nextNode()){ if(/\d/.test(w.currentNode.nodeValue)){ tn = w.currentNode; break; } }
  if(!tn) return;
  const txt = tn.nodeValue, m = /\d[\d,]*(\.\d+)?/.exec(txt); if(!m) return;
  const dec = m[1] ? m[1].length - 1 : 0, target = parseFloat(m[0].replace(/,/g, "")), group = m[0].indexOf(",") >= 0;
  if(!(target > 0)) return;
  const pre = txt.slice(0, m.index), post = txt.slice(m.index + m[0].length);
  const show = v => pre + v.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: group }) + post;
  tn.nodeValue = show(0);
  const t0 = performance.now() + (delay || 0);
  const step = now => {
    if(!tn.isConnected) return;
    const k = Math.max(0, Math.min(1, (now - t0) / ms));
    tn.nodeValue = k >= 1 ? txt : show(target * (1 - Math.pow(1 - k, 3)));
    if(k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function fdkMotion(root, S){
  try{
    if(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const slide = root.querySelector(".fdk-slide");
    if(slide) slide.querySelectorAll(".fdk-ch.dn .ctr b, .fdk-cover .st .v, .fdk-card .v").forEach(e => fdkCountUp(e, 750, 100));
    // แผงซ้าย (การ์ดเงินสดปลายงวด) ไม่นับขึ้น — ผู้ใช้ให้เอาออก 2026-12-17 · เหลือแค่เส้นแสงวิ่ง (CSS fdkShine)
  }catch(e){ console.warn("[fdk] motion", e); }
}
function fdkGo(i){
  const S = _fdk; if(!S || !S.slides.length) return;
  const n = Math.max(0, Math.min(S.slides.length - 1, i));
  if(n === S.i) return;
  S.i = n; fdkPopClose(); fdkRender();
}
/* ย่อตัวอักษรของกล่อง data-fit (บรรทัดเดียว) จนความกว้างไม่ล้น — ดูเฉพาะแนวนอน
   (สระ/วรรณยุกต์ไทยสูงเกินบรรทัดเล็กน้อยเป็นปกติ ถ้าดูแนวตั้งด้วยจะย่อทุกกล่องโดยไม่จำเป็น) */
function fdkFit(root){
  if(!root) return;
  root.querySelectorAll("[data-fit]").forEach(el => {
    el.style.fontSize = "";
    const over = () => el.scrollWidth > el.clientWidth + 1;
    if(!el.clientWidth || !over()) return;
    const base = parseFloat(getComputedStyle(el).fontSize) || 16;
    let s = 1;
    while(s > 0.45 && over()){ s -= 0.04; el.style.fontSize = (base * s).toFixed(2) + "px"; }
  });
}
/* เนื้อหาสไลด์ที่ไม่ได้แบ่งหน้า (การ์ด/สรุป) สูงเกินจอ → ย่อทั้งสไลด์ (ยังไม่พอค่อยเลื่อนดูได้ ไม่ตัดทิ้ง)
   ดูเฉพาะแนวตั้ง — ด้านข้างของแท่ง 3 มิติเอียงเกินขอบไม่กี่ px (overflow-x ซ่อนไว้แล้ว) ไม่นับว่าล้น */
function fdkFitBody(body, el){
  if(!body || !el) return;
  body.classList.remove("scroll");
  if(el.classList.contains("full")) return;
  el.style.fontSize = "";
  const over = () => el.scrollHeight > body.clientHeight + 2;
  if(!over()) return;
  const base = parseFloat(getComputedStyle(el).fontSize) || 16;
  /* จอแนวตั้ง (มือถือ) ตัวอักษรเล็กอยู่แล้ว → ย่อนิดเดียวพอ ที่เหลือให้เลื่อนดู (อ่านออกสำคัญกว่าลงจอเดียว) */
  const minS = !body.closest(".fdk-pg") && window.matchMedia && matchMedia("(max-aspect-ratio: 1/1)").matches ? 0.94 : 0.66;
  let s = 1;
  while(s > minS && over()){ s -= 0.03; el.style.fontSize = (base * s).toFixed(2) + "px"; }
  if(over() && !body.closest(".fdk-pg")) body.classList.add("scroll");   // ย่อสุดแล้วยังไม่พอ → เลื่อนดูได้ (ไม่ตัดทิ้ง)
}

/* ---------------------------------------------------------------- เหตุการณ์ */
function fdkOnClick(e){
  const S = _fdk; if(!S) return;
  const t = e.target;
  const pop = document.querySelector("#fdkRoot .fdk-pop");
  if(pop && t === pop){ fdkPopClose(); return; }
  const cmdEl = t.closest("[data-cmd]");
  if(cmdEl){
    const c = cmdEl.getAttribute("data-cmd");
    if(c === "prev") fdkGo(S.i - 1);
    else if(c === "next") fdkGo(S.i + 1);
    else if(c === "exit") fdkClose();
    else if(c === "pdf") fdkPdf();
    else if(c === "fs") fdkToggleFs();
    else if(c === "nextdeck") fdkSwitch(fdkNextKind(S.kind));
    else if(c === "popx") fdkPopClose();
    else if(c === "start") fdkGo(S.i + 1);
    return;
  }
  const go = t.closest("[data-go]");
  if(go){ fdkGo(Number(go.getAttribute("data-go")) || 0); return; }
  const a = t.closest("[data-act]");
  if(a){
    const fn = S.acts[Number(a.getAttribute("data-act"))];
    if(fn){ try{ fn(); }catch(err){ console.warn("[fdk] detail", err); fdkPop("รายละเอียด", "", fdkErrBox(err, "เปิดรายละเอียดไม่สำเร็จ")); } }
  }
}
function fdkKey(e){
  const S = _fdk; if(!S || document.body.classList.contains("fdk-printing")) return;
  const popOpen = !!document.querySelector("#fdkRoot .fdk-pop");
  if(e.key === "Escape"){
    e.preventDefault(); e.stopPropagation();
    if(popOpen) fdkPopClose();
    else if(!document.fullscreenElement) fdkClose();
    return;
  }
  const t = e.target;
  if(t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
  if(popOpen) return;
  if((e.key === "Enter" || e.key === " ") && t && t.getAttribute && t.getAttribute("data-act") != null){ e.preventDefault(); e.stopPropagation(); t.click(); return; }
  if(t && t.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return;
  let n = null;
  if(e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") n = S.i + 1;
  else if(e.key === "ArrowLeft" || e.key === "PageUp") n = S.i - 1;
  else if(e.key === "Home") n = 0;
  else if(e.key === "End") n = S.slides.length - 1;
  if(n == null) return;
  e.preventDefault(); e.stopPropagation();
  fdkGo(n);
}
function fdkToggleFs(){
  try{
    if(document.fullscreenElement){ if(document.exitFullscreen) document.exitFullscreen(); }
    else if(document.documentElement.requestFullscreen){
      document.documentElement.requestFullscreen().then(() => { if(_fdk) _fdk.fsMine = true; }).catch(() => {});
    }
  }catch(e){}
}
function fdkSyncFsBtn(){
  const b = document.querySelector("#fdkRoot .fdk-fsb"); if(!b) return;
  const on = !!document.fullscreenElement;
  b.innerHTML = `${fdkIco(on ? "minimize-2" : "maximize-2")}${on ? "ออกจากเต็มจอ" : "เต็มจอ"}`;
}
let _fdkToastT = 0;
function fdkToast(msg, ms){
  const el = document.querySelector("#fdkRoot .fdk-toast"); if(!el) return;
  clearTimeout(_fdkToastT);
  el.textContent = msg || ""; el.classList.toggle("on", !!msg);
  if(msg && ms) _fdkToastT = setTimeout(() => el.classList.remove("on"), ms);
}

/* ---------------------------------------------------------------- หน้าต่างรายละเอียด */
function fdkPop(title, sub, html){
  const host = document.querySelector("#fdkRoot .fdk-pophost"); if(!host) return;
  host.innerHTML = `<div class="fdk-pop" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="fdk-pop-c">
      <div class="fdk-pop-h"><div><b>${esc(title)}</b>${sub ? `<small>${sub}</small>` : ""}</div><button type="button" class="x" data-cmd="popx" aria-label="ปิด">✕</button></div>
      <div class="fdk-pop-b">${html}</div>
    </div></div>`;
  const x = host.querySelector(".x"); if(x) x.focus({ preventScroll: true });
}
function fdkPopClose(){
  const host = document.querySelector("#fdkRoot .fdk-pophost");
  if(host && host.innerHTML){ host.innerHTML = ""; const r = document.getElementById("fdkRoot"); if(r) r.focus({ preventScroll: true }); }
}
/* ตารางในหน้าต่างรายละเอียด · rows = [[cell,...]] · cols = [{h, n}] · foot = [cell,...] */
function fdkPopTable(cols, rows, foot, note){
  if(!rows.length) return `<div class="fdk-empty">ไม่มีรายการ</div>`;
  return `<table class="fdk-ptbl"><thead><tr>${cols.map(c => `<th class="${c.n ? "n" : ""}">${c.h}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(r => `<tr${r.cls ? ` class="${r.cls}"` : ""}>${(r.cells || r).map((v, j) => `<td class="${cols[j] && cols[j].n ? "n" : ""}">${v}</td>`).join("")}</tr>`).join("")}</tbody>
    ${foot ? `<tfoot><tr>${foot.map((v, j) => `<td class="${cols[j] && cols[j].n ? "n" : ""}">${v}</td>`).join("")}</tr></tfoot>` : ""}</table>
    ${note ? `<div class="fdk-pnote">${note}</div>` : ""}`;
}
function fdkPopDetail(dt){
  if(!dt) return `<div class="fdk-empty">ไม่มีรายละเอียด</div>`;
  const inputs = (dt.inputs || []).filter(x => x.value != null)
    .map(x => `<tr><td>${esc(x.label)}</td><td class="n">${fdkNum(x.value, fopFmt)}</td></tr>`).join("");
  return `<table class="fdk-ptbl kv"><tbody>
      ${dt.metric ? `<tr><td>ตัวชี้วัด</td><td>${esc(dt.metric)}</td></tr>` : ""}
      <tr><td>สูตร</td><td>${esc(dt.formula || "")}</td></tr>
      ${inputs}
      <tr class="hl"><td>ผลลัพธ์</td><td><b>${esc(dt.result || "")}</b></td></tr>
      ${dt.bands ? `<tr><td>เกณฑ์</td><td>${esc(dt.bands)}</td></tr>` : ""}
      ${dt.cap ? `<tr><td>หมายเหตุ</td><td>${esc(dt.cap)}</td></tr>` : ""}
      ${dt.src ? `<tr><td>ที่มา</td><td>${esc(dt.src)}</td></tr>` : ""}
    </tbody></table>`;
}

/* ---------------------------------------------------------------- ชิ้นส่วนสไลด์ */
/* แท่งนอน 3 มิติ เรียงมาก→น้อย · items = [{name, sub, value, color, act}] (เรียงมาแล้ว) */
function fdkBarRows(G, items, o){
  const max = o.max || Math.max(1e-9, ...items.map(x => Math.abs(Number(x.value) || 0)));
  return items.map((x, i) => {
    const v = Number(x.value) || 0, f = Math.max(0.004, Math.abs(v) / max), neg = v < 0;
    const c = neg ? "#ef4444" : (x.color || o.color || "var(--fk)");
    const pc = x.pct != null ? esc(x.pct) : (o.total ? fdkPct(v, o.total) : "");
    return `<div class="fdk-br${x.act ? " clk" : ""}" data-row${x.act ? G.act(x.act) : ""} title="${esc(x.name)} · ${esc(o.fmt(v))}${x.act ? " · คลิกดูรายละเอียด" : ""}">
      <span class="no">${(o.start || 0) + i + 1}</span>
      <span class="mn"><span class="nm"><b>${esc(x.name)}</b>${x.sub ? `<small>${x.sub}</small>` : ""}</span>
        <span class="tr"><i style="width:${(f * 100).toFixed(2)}%;--c:${c}"></i></span></span>
      <span class="amt${neg ? " neg" : ""}">${esc(o.fmt(v))}</span>
      <span class="pc${x.pct == null && v < 0 ? " neg" : ""}">${pc}</span>
      ${o.cum ? `<span class="cum">${x._cum != null ? Math.round(x._cum) + "%" : ""}</span>` : ""}
    </div>`;
  });
}
/* การ์ดสรุปด้านขวาของตารางแท่ง — คิดจากรายการชุดเดียวกับตาราง (สัดส่วน/สะสม) ไม่มีตัวเลขเงินใหม่ */
function fdkBarInsight(items, o){
  const tot = o.total, top = items[0];
  const upto = k => items.slice(0, k).reduce((a, x) => a + (Number(x.value) || 0), 0);
  let n80 = 0, run = 0;
  for(const x of items){ run += Number(x.value) || 0; n80++; if(run / tot >= 0.8) break; }
  const kv = [[3, "3 อันดับแรกรวมกัน"], [5, "5 อันดับแรกรวมกัน"], [10, "10 อันดับแรกรวมกัน"]]
    .filter(([k], i) => i === 0 || items.length > k).map(([k, l]) => `<span>${l}</span><b>${fdkPct(upto(k), tot)}</b>`).join("");
  return `<div class="fdk-card2 say">${fdkIco("lightbulb")}<div>อันดับ 1 คือ <b>${esc(top.name)}</b><br>${esc(o.fmt(top.value))} บาท คิดเป็น <b>${fdkPct(top.value, tot)}</b> ${esc(o.ofWhat || "ของยอดรวม")}</div></div>
    <div class="fdk-card2"><h3>ยอดกระจุกอยู่ที่รายการไหน</h3><div class="fdk-kv">${kv}
      <span class="tot">จำนวนรายการที่รวมกันได้ 80% ของยอด</span><b class="tot">${n80} จาก ${items.length}</b></div></div>`;
}
function fdkBarSlides(G, o){
  const items = o.items || [];
  if(!items.length) return [{ title: o.title, html: `<div class="fdk-empty">${esc(o.empty || "ไม่มีข้อมูลในช่วงนี้")}</div>` }];
  const cum = o.cum !== false && o.total > 0 && !items.some(x => x.pct != null) && items.every(x => (Number(x.value) || 0) >= 0);
  if(cum){ let run = 0; items.forEach(x => { run += Number(x.value) || 0; x._cum = run / o.total * 100; }); }
  const rows = fdkBarRows(G, items, Object.assign({}, o, { cum }));
  const side = o.side != null ? o.side : (cum && items.length >= 4 ? fdkBarInsight(items, o) : "");
  const pcH = o.pctHead != null ? o.pctHead : (o.total ? "สัดส่วน" : "");
  const wrap = inner => `${o.pre || ""}<div class="fdk-mixg${side ? "" : " one"}">
      <div class="fdk-mix"><div class="fdk-bl${cum ? " cum" : ""}">
        <div class="hd"><span>#</span><span>${esc(o.nameHead || "รายการ")} · ความยาวแท่ง = ยอด</span><span class="n">${esc(o.head || "ยอดเงิน (บาท)")}</span><span class="n">${esc(pcH)}</span>${cum ? `<span class="n">สะสม</span>` : ""}</div>
        ${inner}</div></div>
      ${side ? `<div class="fdk-side">${side}</div>` : ""}
    </div>${o.post || ""}`;
  return G.split(rows, wrap).map(ix => ({ title: o.title, crumb: o.crumb, html: wrap(ix.map(i => rows[i]).join("")) }));
}
/* ตารางยาว ต่อหน้าถัดไปเอง · cols = [{h, n, w}] · rows = [{cls, cells:[html], act}] · foot = แถวท้ายตาราง (หน้าสุดท้าย) */
function fdkTableSlides(G, o){
  const cols = o.cols;
  const cg = `<colgroup>${cols.map(c => `<col${c.w ? ` style="width:${c.w}"` : ""}>`).join("")}</colgroup>`;
  const head = `<thead><tr>${cols.map(c => `<th class="${c.n ? "n" : ""}">${c.h}</th>`).join("")}</tr></thead>`;
  const tr = (r, extra) => `<tr class="${r.cls || ""}${r.act ? " clk" : ""}"${extra || ""}${r.act ? G.act(r.act) : ""}>${r.cells.map((v, j) => `<td class="${cols[j] && cols[j].n ? "n" : ""}${cols[j] && cols[j].nw ? " nw" : ""}${j === (o.indentCol || 0) && r.indent ? " ind" : ""}">${v}</td>`).join("")}</tr>`;
  const rows = o.rows.map(r => tr(r, " data-row" + (r.cls && /\bsec\b/.test(r.cls) ? " data-keep" : "")));
  const foot = (o.foot || []).map(r => tr(r)).join("");
  const wrap = (inner, last) => `${o.pre || ""}<table class="fdk-tbl">${cg}${head}<tbody>${inner}${last ? foot : ""}</tbody></table>${o.post || ""}`;
  if(!rows.length) return [{ title: o.title, html: `<div class="fdk-empty">${esc(o.empty || "ไม่มีข้อมูล")}</div>` }];
  const pages = G.split(rows, wrap);
  return pages.map((ix, p) => ({ title: o.title, crumb: o.crumb, html: wrap(ix.map(i => rows[i]).join(""), p === pages.length - 1) }));
}
/* ---------------------------------------------------------------- กราฟชุดใหม่ — เลือกตามชนิดข้อมูล
   น้ำตก = ยอดตั้งต้น → ส่วนเพิ่ม/ลด → ยอดปลาย · ผีเสื้อ = รับเทียบจ่ายรายกลุ่ม · เส้น/แท่งตามเวลา = รายเดือน
   โดนัท = สัดส่วนไม่กี่ก้อน · ขีดเทียบค่าเฉลี่ย = สูงกว่าปกติ · ตารางสี = รายการ × เดือน
   แท่งซ้อนสองฝั่ง = งบแสดงฐานะ · มาตรวัด = ทำได้กี่ % ของเป้า · เรดาร์ = คะแนนหลายมิติ
   ★ ทุกกราฟใช้แกนเดียว · ตัวเลขทุกตัวมาจากตัวเลขชุดเดียวกับหน้า (ไม่มีสูตรใหม่) */
/* สีแยกประเภทแบบลำดับคงที่ (ผ่านเกณฑ์ตาบอดสีของชุดสีอ้างอิง) — ใช้กับสัดส่วนที่ไม่มีสีประจำของตัวเอง */
const FDK_CAT = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
const FDK_OTHER = "#a3acba";
function fdkNice(lo, hi, n){
  n = n || 4;
  if(!(hi > lo)) hi = lo + 1;
  const raw = (hi - lo) / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
  const st = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
  const a = Math.floor(lo / st + 1e-9) * st, b = Math.ceil(hi / st - 1e-9) * st;
  const ticks = [];
  for(let k = 0, v = a; v <= b + st / 2 && k < 20; k++, v = a + k * st) ticks.push(Math.abs(v) < st / 1e6 ? 0 : v);
  return { lo: a, hi: b, ticks };
}
function fdkLeg(items){
  return items.map(x => `<span${x.act ? " class=\"clk\"" : ""}${x.act || ""}><i class="${x.line ? "ln" : ""}" style="--c:${x.c}"></i>${esc(x.n)}${x.v != null ? ` <b>${esc(x.v)}</b>` : ""}</span>`).join("");
}
/* กรอบกราฟแกนเดียว (แกนตั้งเป็นบาท · แกนนอนเป็นช่อง) — slot(i, pct) วาดของในช่อง · over(pct) วาดเส้นทับ */
function fdkFrame(G, o){
  const R = fdkNice(o.lo, o.hi, 4), span = R.hi - R.lo;
  const pct = v => (v - R.lo) / span * 100;
  const P = v => pct(v).toFixed(3);
  const ya = R.ticks.map(t => `<span style="bottom:${P(t)}%">${esc(fdkK(t))}</span>`).join("");
  const gl = R.ticks.map(t => `<i class="gl${t === 0 ? " z" : ""}" style="bottom:${P(t)}%"></i>`).join("");
  const slots = Array.from({ length: o.n }, (_, i) => `<div class="sl">${o.slot ? o.slot(i, pct) : ""}</div>`).join("");
  const hits = (o.hits || []).map((h, i) => h ? `<div class="hit${h.act ? " clk" : ""}" style="left:${(i / o.n * 100).toFixed(3)}%;width:${(100 / o.n).toFixed(3)}%"${h.act ? G.act(h.act) : ""} title="${esc(h.title || "")}"></div>` : "").join("");
  const xl = (o.xl || []).map(x => `<div><b>${esc(x.t)}</b>${x.sub != null ? `<span class="${x.neg ? "neg" : "pos"}">${esc(x.sub)}</span>` : ""}</div>`).join("");
  return `<div class="fdk-ch xy${o.cls ? " " + o.cls : ""}">
    ${o.head || o.legend ? `<div class="chh">${o.head ? `<h3>${esc(o.head)}</h3>` : ""}${o.legend ? `<div class="fdk-leg">${o.legend}</div>` : ""}</div>` : ""}
    <div class="fdk-xy"><div class="ya">${ya}</div>
      <div class="pa">${gl}<div class="sls">${slots}</div>${o.over ? o.over(pct) : ""}${hits}</div>
      <div class="xl">${xl}</div></div>
    ${o.note ? `<div class="fdk-note">${o.note}</div>` : ""}
  </div>`;
}
/* กราฟตามเวลา: แท่งกลุ่ม หรือ แท่งซ้อน + เส้น (มีพื้นได้) · ทุกชุดเป็นบาท แกนเดียวกัน
   o = { labels, bars:[{name,c,vals}], lines:[{name,c,vals,area,peak}], stack, total, foot:[{t,neg}], act(i), fmt, head, note } */
function fdkXY(G, o){
  const n = o.labels.length, bars = o.bars || [], lines = o.lines || [], stack = !!o.stack, fmt = o.fmt;
  const num = v => Number(v) || 0;
  const vals = [0];
  if(stack){
    for(let i = 0; i < n; i++){ let p = 0, q = 0; bars.forEach(s => { const v = num(s.vals[i]); if(v >= 0) p += v; else q += v; }); vals.push(p, q); }
  } else bars.forEach(s => s.vals.forEach(v => vals.push(num(v))));
  lines.forEach(s => s.vals.forEach(v => vals.push(num(v))));
  const lab = n <= 8;
  const slot = (i, pct) => {
    if(!bars.length) return "";
    const z = pct(0);
    if(stack){
      let up = 0, dn = 0, segs = "";
      bars.forEach(s => {
        const v = num(s.vals[i]); if(Math.abs(v) < 0.005) return;
        const a = v >= 0 ? up : dn, b = a + v;
        if(v >= 0) up = b; else dn = b;
        segs += `<i class="sg${v < 0 ? " ng" : ""}" style="bottom:${pct(Math.min(a, b)).toFixed(3)}%;height:${Math.abs(pct(b) - pct(a)).toFixed(3)}%;--c:${s.c}"></i>`;
      });
      return `<div class="st">${segs}${lab && o.total !== false && (up || dn) ? `<b class="vl" style="bottom:calc(${pct(Math.max(up, 0)).toFixed(3)}% + .3em)">${esc(fdkK(up + dn))}</b>` : ""}</div>`;
    }
    return `<div class="gb">${bars.map(s => {
      const v = num(s.vals[i]), h = Math.max(Math.abs(pct(v) - z), 0.4);
      return `<span class="bw"><i class="br${v < 0 ? " ng" : ""}" style="bottom:${pct(Math.min(0, v)).toFixed(3)}%;height:${h.toFixed(3)}%;--c:${v < 0 ? "#ef4444" : s.c}"></i>${lab ? `<b class="vl" style="bottom:calc(${pct(Math.max(v, 0)).toFixed(3)}% + .3em)">${esc(fdkK(v))}</b>` : ""}</span>`;
    }).join("")}</div>`;
  };
  const over = pct => {
    if(!lines.length) return "";
    const X = i => (i + .5) / n * 1000, Y = v => 1000 - pct(v) * 10;
    let svg = "", pts = "";
    lines.forEach(s => {
      const p = s.vals.map((v, i) => [X(i), Y(num(v))]);
      const d = "M" + p.map(q => q[0].toFixed(1) + " " + q[1].toFixed(1)).join(" L");
      if(s.area && p.length > 1) svg += `<path class="ar" d="${d} L${p[p.length - 1][0].toFixed(1)} ${Y(0).toFixed(1)} L${p[0][0].toFixed(1)} ${Y(0).toFixed(1)} Z" style="fill:${s.c}"/>`;
      svg += `<path d="${d}" style="stroke:${s.c}"/>`;
      s.vals.forEach((v, i) => { pts += `<i class="pt" style="left:${(X(i) / 10).toFixed(3)}%;bottom:${pct(num(v)).toFixed(3)}%;--c:${s.c};--dl:${(.05 + X(i) / 1000 * .7).toFixed(3)}s"></i>`; });
      if(s.peak && s.vals.length){
        let k = 0; s.vals.forEach((v, i) => { if(num(v) > num(s.vals[k])) k = i; });
        pts += `<b class="pk" style="left:${(X(k) / 10).toFixed(3)}%;bottom:calc(${pct(num(s.vals[k])).toFixed(3)}% + .75em)">สูงสุด ${esc(fdkK(s.vals[k]))}</b>`;
      }
    });
    return `<svg class="ln" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">${svg}</svg>${pts}`;
  };
  const series = bars.concat(lines);
  const hits = o.labels.map((l, i) => ({ act: o.act ? () => o.act(i) : null,
    title: l + " · " + series.map(s => s.name + " " + fmt(s.vals[i])).join(" · ") + (o.act ? " · คลิกดูรายละเอียด" : "") }));
  const legend = fdkLeg(bars.map(s => ({ n: s.name, c: s.c })).concat(lines.map(s => ({ n: s.name, c: s.c, line: true }))));
  return fdkFrame(G, { lo: Math.min(...vals), hi: Math.max(...vals), n, slot, over, hits,
    xl: o.labels.map((t, i) => ({ t, sub: o.foot && o.foot[i] ? o.foot[i].t : null, neg: o.foot && o.foot[i] && o.foot[i].neg })),
    head: o.head, legend: (o.legend || "") + (o.noLegend ? "" : legend), note: o.note, cls: o.cls });
}
/* น้ำตก · steps = [{label, v, kind:"start"|"step"|"sub"|"end", act, c}] — start/sub/end วัดจากศูนย์ · step ต่อจากยอดก่อนหน้า */
function fdkWaterfall(G, steps, o){
  let run = 0;
  const rows = steps.map(s => {
    const v = Number(s.v) || 0;
    const a = s.kind === "step" ? run : 0, b = s.kind === "step" ? run + v : v;
    run = b;
    return Object.assign({}, s, { v, a, b });
  });
  const lv = [0]; rows.forEach(r => lv.push(r.a, r.b));
  const n = rows.length, full = n <= 7;
  /* ป้ายตัวเลข: จอกว้าง = ตัวเลขเต็ม · จอแคบ (แนวตั้ง) = ตัวย่อ — สลับด้วย CSS ไม่ให้ป้ายทับกัน */
  const lbl = r => { const v = r.kind === "step" ? r.v : r.b, sg = r.kind === "step" && r.v > 0 ? "+" : "";
    return full ? `<span class="f">${esc(sg + o.fmt(v))}</span><span class="k">${esc(sg + fdkK(v))}</span>` : esc(sg + fdkK(v)); };
  const slot = (i, pct) => {
    const r = rows[i], tot = r.kind !== "step";
    const c = r.c || (tot ? "var(--fk)" : r.v < 0 ? "#fb5e6d" : "#15c486");
    const y0 = pct(Math.min(r.a, r.b)), h = Math.max(Math.abs(pct(r.b) - pct(r.a)), 0.5);
    return `<i class="wb${tot ? " tot" : ""}${r.muted ? " mu" : ""}" style="bottom:${y0.toFixed(3)}%;height:${h.toFixed(3)}%;--c:${c}"></i>
      <b class="wl${(tot ? r.b : r.v) < 0 ? " neg" : ""}" style="bottom:calc(${pct(Math.max(r.a, r.b)).toFixed(3)}% + .35em)">${lbl(r)}</b>
      ${i < n - 1 ? `<i class="cn" style="bottom:${pct(r.b).toFixed(3)}%"></i>` : ""}`;
  };
  const hits = rows.map(r => ({ act: r.act || null, title: r.label + " · " + o.fmt(r.kind === "step" ? r.v : r.b) + (r.act ? " · คลิกดูรายละเอียด" : "") }));
  return fdkFrame(G, { lo: Math.min(...lv), hi: Math.max(...lv), n, slot, hits, cls: "wf" + (o.cls ? " " + o.cls : ""),
    xl: rows.map(r => ({ t: r.label })), head: o.head, note: o.note,
    legend: o.legend != null ? o.legend : fdkLeg([{ n: o.totName || "ยอดรวม", c: "var(--fk)" }, { n: o.upName || "เพิ่มขึ้น", c: "#15c486" }, { n: o.downName || "ลดลง", c: "#fb5e6d" }]) });
}
/* ผีเสื้อ: ซ้าย = เงินเข้า · ขวา = เงินออก · rows = [{name, a, b, net, act}] (เรียงมาก→น้อยมาแล้ว) */
function fdkButterfly(G, rows, o){
  const max = Math.max(1e-9, ...rows.flatMap(r => [Math.abs(r.a), Math.abs(r.b)]));
  const w = v => (Math.abs(v) < 0.005 ? 0 : Math.max(0.6, Math.abs(v) / max * 100)).toFixed(2);
  return `<div class="fdk-ch bf">${o.head ? `<div class="chh"><h3>${esc(o.head)}</h3></div>` : ""}<div class="fdk-bf">
    <div class="hd"><span class="l">${esc(o.aName)} ◀</span><span class="m">${esc(o.nameHead || "")}</span><span>▶ ${esc(o.bName)}</span><span class="n">${esc(o.netName || "สุทธิ")}</span></div>
    ${rows.map(r => `<div class="rw${r.act ? " clk" : ""}"${r.act ? G.act(r.act) : ""} title="${esc(r.name)} · ${esc(o.aName)} ${esc(o.fmt(r.a))} · ${esc(o.bName)} ${esc(o.fmt(r.b))}${r.act ? " · คลิกดูรายละเอียด" : ""}">
      <span class="sd l"><b>${esc(o.fmt(r.a))}</b><span class="tr"><i style="width:${w(r.a)}%;--c:${o.aColor}"></i></span></span>
      <span class="md">${esc(r.name)}</span>
      <span class="sd"><b>${esc(o.fmt(r.b))}</b><span class="tr"><i style="width:${w(r.b)}%;--c:${o.bColor}"></i></span></span>
      <span class="nt${r.net < 0 ? " neg" : ""}">${esc(o.fmt(r.net))}</span>
    </div>`).join("")}
  </div>${o.note ? `<div class="fdk-note">${o.note}</div>` : ""}</div>`;
}
/* โดนัท (มีวงในได้ = ลำดับชั้น) · slices = [{v, c, name, act}] */
function fdkDonutSvg(G, slices, inner){
  const ring = (arr, r, wd) => {
    const T = arr.reduce((a, s) => a + s.v, 0) || 1, gap = arr.length > 1 ? 0.4 : 0;
    let off = 0;
    return arr.map(s => {
      const p = s.v / T * 100, d = Math.max(p - gap, 0.05);
      const out = `<circle r="${r}" cx="100" cy="100" fill="none" style="stroke:${s.c};--d0:${(.1 + off / 100 * .6).toFixed(3)}s;--d1:${Math.max(p / 100 * .6, .03).toFixed(3)}s" stroke-width="${wd}" pathLength="100" stroke-dasharray="${d.toFixed(3)} ${(100 - d).toFixed(3)}" stroke-dashoffset="${(-off).toFixed(3)}"${s.act ? G.act(s.act) : ""}><title>${esc(s.name)}</title></circle>`;
      off += p; return out;
    }).join("");
  };
  return `<svg viewBox="0 0 200 200" aria-hidden="true"><g transform="rotate(-90 100 100)">${ring(slices, 76, 30)}${inner && inner.length ? ring(inner, 48, 13) : ""}</g></svg>`;
}
/* สไลด์โดนัท + รายการ (รายการยาวต่อหน้าถัดไป) · เกิน 8 ก้อน → 7 ก้อนใหญ่ + "อื่น ๆ" (รายการยังแสดงครบ)
   o = { title, items:[{name, value, color, sub, act}] (เรียงมาก→น้อย), total, centerK, inner:[{name, value, c}], donutFoot, fmt, nameHead, pre, post } */
function fdkDonutSlides(G, o){
  const items = (o.items || []).filter(x => (Number(x.value) || 0) > 0);
  if(!items.length) return [{ title: o.title, html: `<div class="fdk-empty">${esc(o.empty || "ไม่มีข้อมูลในช่วงนี้")}</div>` }];
  const K = 7, fold = items.length > 8;
  items.forEach((x, i) => { x._c = fold && i >= K ? FDK_OTHER : (x.color || FDK_CAT[i % FDK_CAT.length]); });
  const sum = items.reduce((a, x) => a + Number(x.value), 0), tot = o.total || sum;
  const slices = (fold ? items.slice(0, K) : items).map(x => ({ v: Number(x.value), c: x._c, name: x.name + " · " + o.fmt(x.value) + " บาท · " + fdkPct(x.value, tot), act: x.act }));
  if(fold){ const rest = items.slice(K).reduce((a, x) => a + Number(x.value), 0); slices.push({ v: rest, c: FDK_OTHER, name: "อื่น ๆ " + (items.length - K) + " รายการ · " + o.fmt(rest) + " บาท · " + fdkPct(rest, tot) }); }
  const m = fdkMoney(tot);
  const donut = `<div class="fdk-ch dn"><div class="dnw">${fdkDonutSvg(G, slices, o.inner)}
      <div class="ctr"><span>${esc(o.centerK || "รวม")}</span><b>${esc(m.v)}</b><small>${esc(m.u)}</small></div></div>
      ${o.donutFoot ? `<div class="df">${o.donutFoot}</div>` : ""}</div>`;
  const rows = items.map(x => `<div class="lr${x.act ? " clk" : ""}" data-row${x.act ? G.act(x.act) : ""} title="${esc(x.name)} · ${esc(o.fmt(x.value))}${x.act ? " · คลิกดูรายละเอียด" : ""}">
      <span class="sw" style="--c:${x._c}"></span><span class="nm"><b>${esc(x.name)}</b>${x.sub ? `<small>${x.sub}</small>` : ""}</span>
      <span class="amt">${esc(o.fmt(x.value))}</span><span class="pc">${fdkPct(x.value, tot)}</span></div>`);
  const wrap = inner => `${o.pre || ""}<div class="fdk-dg">${donut}<div class="fdk-ch lg">
      <div class="lh"><span></span><span>${esc(o.nameHead || "รายการ")}</span><span class="n">ยอดเงิน (บาท)</span><span class="n">สัดส่วน</span></div>${inner}</div></div>${o.post || ""}`;
  return G.split(rows, wrap).map(ix => ({ title: o.title, html: wrap(ix.map(i => rows[i]).join("")) }));
}
/* แท่งเทียบค่าอ้างอิง: แท่ง = ค่าจริง · ขีดตั้ง = ค่าอ้างอิง (เช่น ค่าเฉลี่ย) · items เรียงมาก→น้อยมาแล้ว */
function fdkBulletSlides(G, o){
  const items = o.items || [];
  if(!items.length) return [{ title: o.title, html: `<div class="fdk-empty">ไม่มีข้อมูล</div>` }];
  const max = Math.max(1e-9, ...items.flatMap(x => [Math.abs(x.cur), Math.abs(x.ref)]));
  const rows = items.map((x, i) => `<div class="rw${x.act ? " clk" : ""}" data-row${x.act ? G.act(x.act) : ""} title="${esc(x.name)} · ${esc(o.curName)} ${esc(o.fmt(x.cur))} · ${esc(o.refName)} ${esc(o.fmt(x.ref))}${x.act ? " · คลิกดูรายการ" : ""}">
      <span class="no">${i + 1}</span>
      <span class="mn"><span class="nm"><b>${esc(x.name)}</b>${x.sub ? `<small>${x.sub}</small>` : ""}</span>
        <span class="tr"><i class="bar" style="width:${Math.max(0.6, x.cur / max * 100).toFixed(2)}%;--c:${o.color}"></i><i class="tk" style="left:${(x.ref / max * 100).toFixed(2)}%"></i></span></span>
      <span class="amt">${esc(o.fmt(x.cur))}</span><span class="amt mu${x.refAct ? " lnk" : ""}"${x.refAct ? G.act(x.refAct) + ` title="คลิกดูว่าค่าเฉลี่ยมาจากเดือนไหน"` : ""}>${esc(o.fmt(x.ref))}</span><span class="amt up">+${esc(o.fmt(x.diff != null ? x.diff : x.cur - x.ref))}</span>
      <span class="pc">${esc(x.pct || "")}</span></div>`);
  const wrap = inner => `${o.pre || ""}<div class="fdk-ch bu"><div class="chh"><div class="fdk-leg">${fdkLeg([{ n: o.curName, c: o.color }])}<span><i class="tk"></i>${esc(o.refName)}</span></div></div>
      <div class="fdk-bul"><div class="hd"><span>#</span><span>${esc(o.nameHead || "รายการ")}</span><span class="n">${esc(o.curName)}</span><span class="n">${esc(o.refName)}</span><span class="n">สูงกว่า</span><span class="n">เทียบ</span></div>${inner}</div></div>${o.post || ""}`;
  return G.split(rows, wrap).map(ix => ({ title: o.title, html: wrap(ix.map(i => rows[i]).join("")) }));
}
function fdkCard(o, G){
  return `<div class="fdk-card${o.act ? " clk" : ""}${o.cls ? " " + o.cls : ""}"${o.act ? G.act(o.act) : ""} style="--ac:${o.c || "var(--fk)"}">
    <div class="top">${o.ic ? `<span class="ic">${fdkIco(o.ic)}</span>` : ""}<span class="k">${esc(o.k)}</span></div>
    <div class="v${o.neg ? " neg" : ""}" data-fit>${esc(o.v)}</div>
    ${o.s ? `<div class="s">${o.s}</div>` : ""}
  </div>`;
}
function fdkCoverSlide(G, o){
  const co = fdkCo();
  const today = new Date().toLocaleDateString("th-TH", { day: "numeric", month: "long", year: "numeric" });
  const list = (o.stats || []).slice(0, 4);
  const stats = list.map((x, i) => {
    const num = typeof x.n === "number", m = num ? fdkMoney(x.n) : { v: x.v, u: "" };
    const sub = [num && m.full ? fopFmt(x.n) + " บาท" : "", x.s || ""].filter(Boolean).join(" · ");
    return `<div class="st c${i % 4}${x.act ? " clk" : ""}"${x.act ? G.act(x.act) : ""}>
      <div class="k">${esc(x.k)}</div>
      <div class="v${(num ? x.n < 0 : x.neg) ? " neg" : ""}" data-fit>${esc(m.v)}${m.u ? `<small>${esc(m.u)}</small>` : ""}</div>
      ${sub ? `<div class="s">${esc(sub)}</div>` : ""}</div>`;
  }).join("");
  const ys = String(o.sub || "").match(/(?:25|20)\d{2}/g);
  const hl = o.hl != null ? o.hl : (ys ? ys[ys.length - 1] : "");
  /* ลายพื้นจาง ๆ รูปกราฟแท่ง + เส้น (ภาพประกอบเท่านั้น · ขึ้นลงสลับกัน ไม่ให้ดูเหมือนบอกว่ากำไรพุ่ง) */
  const H = [170, 235, 200, 275, 225, 300, 255, 320, 280], gid = "fdkCvB" + (++_fdkGid);
  const bars = H.map((h, i) => `<rect x="${840 + i * 78}" y="${900 - h}" width="46" height="${h + 20}" rx="14" fill="url(#${gid})" opacity="${(0.13 + i * 0.012).toFixed(3)}"/>`).join("");
  const pts = H.map((h, i) => [863 + i * 78, 900 - h - 46]);
  const line = "M" + pts.map(q => q.join(" ")).join(" L");
  const dots = pts.map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="6" style="fill:#fff;stroke:var(--acc)" stroke-width="3"/>`).join("");
  return [{ cover: true, cls: "full", title: o.title, html: `<div class="fdk-cover" style="--n:${Math.max(1, list.length)}">
      <div class="fdk-cvbg" aria-hidden="true">
        <svg viewBox="0 0 1600 900" preserveAspectRatio="xMaxYMax slice">
          <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--fk2)"/><stop offset="1" style="stop-color:var(--fk);stop-opacity:.25"/></linearGradient></defs>
          <circle cx="1390" cy="170" r="250" style="fill:var(--fk2)" opacity=".07"/>
          <circle cx="1530" cy="60" r="140" style="fill:var(--acc)" opacity=".08"/>
          ${bars}
          <g opacity=".38"><path d="${line}" fill="none" style="stroke:var(--acc)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>${dots}</g>
        </svg>
      </div>
      <div class="top">
        <div class="brand">${co.logo ? `<img src="${esc(co.logo)}" alt="" onerror="this.style.display='none'">` : ""}<span>${esc(co.fullName || co.name || "")}</span></div>
        <div class="kick">${esc(o.kick || "")}</div>
        <h1>${esc(o.title)}${hl ? ` <b>${esc(hl)}</b>` : ""}</h1>
        ${o.sub ? `<div class="sub">${esc(o.sub)}</div>` : ""}
        <div class="date">${fdkIco("presentation")}นำเสนอวันที่ ${esc(today)}</div>
        ${o.extra || ""}
        ${G.print ? "" : `<button type="button" class="go" data-cmd="start">เริ่มนำเสนอ${fdkIco("arrow-right")}</button>`}
      </div>
      ${stats ? `<div class="stats">${stats}</div>` : ""}
    </div>` }];
}
/* หน้าสรุป · bullets = [{t:"good|bad|warn", x:html}] · recs = [html] · figs = [{k, v, neg}] */
function fdkSummarySlide(G, o){
  const ic = { good: "check-circle-2", bad: "alert-circle", warn: "alert-triangle" };
  const bl = (o.bullets || []).map(b => `<div class="fdk-bu ${b.t || "good"}">${fdkIco(ic[b.t] || "circle")}<span>${b.x}</span></div>`).join("");
  const rc = (o.recs || []).map((r, i) => `<div class="fdk-rc"><span class="n">${i + 1}</span><span>${r}</span></div>`).join("");
  const figs = (o.figs || []).map(f => `<div class="fg${f.act ? " clk" : ""}"${f.act ? G.act(f.act) : ""}><span>${esc(f.k)}</span><b class="${f.neg ? "neg" : ""}">${esc(f.v)}</b></div>`).join("");
  const next = !G.print && _fdk && fdkNextKind(_fdk.kind);
  return [{ title: o.title || "สรุป", html: `<div class="fdk-sum">
      <div class="col">
        ${o.lead ? `<div class="lead">${o.lead}</div>` : ""}
        ${bl ? `<div class="fdk-bus">${bl}</div>` : ""}
        ${rc ? `<div class="fdk-rcs"><div class="h">${fdkIco("lightbulb")}ข้อเสนอแนะ</div>${rc}</div>` : ""}
      </div>
      <div class="col side">
        ${figs ? `<div class="fdk-figs"><div class="h">ตัวเลขสำคัญ</div>${figs}</div>` : ""}
        ${next ? `<button type="button" class="fdk-nextdeck" data-cmd="nextdeck">ไปชุดถัดไป: ${esc(fdkDeck(next).label)} ›</button>` : ""}
      </div>
    </div>` }];
}

/* =====================================================================
   1) งบกระแสเงินสด (execdash) — ช่วงเวลา = ที่เลือกไว้ในหน้า (edState().monthFilter)
   ===================================================================== */
async function fdkModelExec(){
  /* ★ POG: ฟังก์ชันคำนวณของหน้างบกระแสเงินสด (page_cashflow_present.jsx → window.CfpEd) — ชุดเดียวกับที่หน้าจอใช้ */
  const E = window.CfpEd;
  if(!E || typeof E.edStmtModel !== "function" || typeof E.edStmtGrpKey !== "function") throw new Error("ยังไม่ได้เปิดหน้างบกระแสเงินสด");
  const { edState, edAgg, edStmtModel, edAnomalyData, edScopeMonthKeys, edPeriodLabel, edThaiMonth, edThaiMonthShort,
    edCatOfTxs, edIsTransfer, edFmt, edUsableSummary, ED_COLORS, ED_STMT_ACT_LABEL, ED_STMT_ACT_SHORT, edStmtGrpKey, edStmtGrpLabel } = E;
  let d = edState();
  const data = d.data;
  if(!data || !data.months || !data.months.length) throw new Error("ยังไม่มีข้อมูลงบกระแสเงินสด — อัปโหลดไฟล์ในหน้างบกระแสเงินสดก่อน");
  let mf = d.monthFilter || "all";
  if(mf !== "all" && !edScopeMonthKeys(data, mf).length) mf = "all";
  const fmt = edFmt;
  const A = edAgg(data, mf, true);           // ตัด "เงินโอนระหว่างบัญชี" — ชุดเดียวกับ Executive Summary / Category
  const Ab = edAgg(data, mf);                 // แท็บ Bank Accounts ใช้ชุดที่รวมเงินโอน
  const M = edStmtModel(data, mf, "all");     // ชุดเดียวกับแท็บงบกระแสเงินสด
  const months = edScopeMonthKeys(data, mf);
  const period = edPeriodLabel(data, mf);
  const C = { in: ED_COLORS.in, out: ED_COLORS.out, op: ED_COLORS.op, inv: ED_COLORS.inv, fin: ED_COLORS.fin };
  const actColor = { operating: C.op, investing: C.inv, financing: C.fin, other: "#94a3b8" };
  const mShort = k => (typeof edThaiMonthShort === "function" ? edThaiMonthShort(k) : k);
  /* ★ POG: จับกลุ่มตาม "กลุ่มรหัส" 5 หลัก (ผู้ใช้ขอ 2026-12-17: งบแตกรายบริษัทผู้รับเหมาเรียงแปลก · พรีเซ็นต้องจับกลุ่ม
     ค่าใช้จ่ายแตกรายการไม่เอา) — กลุ่มชุดเดียวกับแท็บงบกระแสเงินสด (edStmtGrpKey / edStmtGrpLabel ของหน้า)
     byGrp = { "20034 เงินสดจ่ายเกี่ยวกับเงินเดือน…": {in, out, count, key} } แทน A.byCat ของ Benya */
  const GL = k => edStmtGrpLabel(data, k);
  const grpOf = txs => { const o = {}; for(const t of txs){ const k = edStmtGrpKey(t), n = GL(k); const v = o[n] || (o[n] = { in: 0, out: 0, count: 0, key: k }); v.in += t.in; v.out += t.out; v.count++; } return o; };
  const byGrp = grpOf(A.txs);
  /* ★ POG: กลุ่มเยอะ (เงินจ่าย ~45 กลุ่ม) → ผู้ใช้เลือก 2026-12-17 "ย่อให้กระชับ": สไลด์เงินรับ/จ่ายแสดง K อันดับแรก
     + แถว "อื่น ๆ อีก N กลุ่ม" (คลิกดูครบ) · ยอดรวม/สัดส่วนเท่าเดิม (เหลือกลุ่มเดียวก็โชว์กลุ่มนั้นเลย)
     งบกระแสเงินสดไม่ย่อ — แสดงทุกกลุ่มเรียงตามเลขรหัส (จับกลุ่มแล้วสั้นพอ และลำดับรหัสคือสิ่งที่ผู้ใช้ขอ) */
  const FDK_TOP_IN = 7, FDK_TOP_OUT = 12;
  const fold = (list, K, mk, other) => list.length <= K + 1 ? list.map(mk) : list.slice(0, K).map(mk).concat([other(list.slice(K))]);
  const popRest = (rest, dir, total) => {
    const sum = rest.reduce((s, [, v]) => s + v[dir], 0), what = dir === "in" ? "เงินรับ" : "เงินจ่าย";
    fdkPop("กลุ่มอื่น ๆ " + rest.length + " กลุ่ม", `${what} · ${esc(period)} · รวม ${esc(fmt(sum))} บาท (${fdkPct(sum, total)} ของ${what}รวม)`,
      fdkPopTable([{ h: "กลุ่ม" }, { h: "จำนวนเงิน", n: true }, { h: "สัดส่วน", n: true }],
        rest.map(([k, v]) => [esc(k), fdkNum(v[dir], fmt), fdkPct(v[dir], total)]), ["รวม " + rest.length + " กลุ่ม", fdkNum(sum, fmt), fdkPct(sum, total)]));
  };
  const restItem = (rest, dir, total) => ({ name: "อื่น ๆ อีก " + rest.length + " กลุ่ม", value: rest.reduce((s, [, v]) => s + v[dir], 0), color: FDK_OTHER,
    sub: rest.reduce((s, [, v]) => s + v.count, 0) + " รายการ · คลิกดูครบทุกกลุ่ม", act: () => popRest(rest, dir, total) });

  /* --- รายละเอียด (ทุกตัวกรองจาก A.txs / Ab.txs ชุดเดียวกับตัวเลขบนสไลด์) --- */
  /* ★ POG: ตารางรายการในหน้าต่าง (ผู้ใช้ 2026-12-17 "จัดอันนี้ให้ดีหน่อย" — วันที่/เลขที่/บัญชีเคยตัดเป็น 2 บรรทัด
     หมวดย่อยเรียงตามรหัสแทนยอด และรายการไม่บอกว่าอยู่หมวดไหน)
     · วันที่แบบสั้น "5 ม.ค. 69" · วันที่/เลขที่/บัญชีไม่ตัดบรรทัด · หมายเหตุกินที่ที่เหลือ
     · secs = จัดรายการเป็นหัวข้อ [{id, label, n, v, txs}] (หมวดย่อย / เดือน) · มียอดรวมของหัวข้อ · ในหัวข้อเรียงตามวันที่ */
  const TH_MO = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  const dShort = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || "")); return m ? (+m[3]) + " " + TH_MO[+m[2] - 1] + " " + String(+m[1] + 543).slice(-2) : String(iso || ""); };
  const txVal = (t, dir) => dir ? t[dir] : t.in - t.out;
  const byDate = (a, b) => String(a.dateISO).localeCompare(String(b.dateISO)) || String(a.ref || "").localeCompare(String(b.ref || ""));
  const txRow = (t, dir) => `<tr><td class="nw">${esc(dShort(t.dateISO))}</td><td class="nw">${esc(t.ref || "")}</td><td class="nw">${esc((t.bank || "") + " " + fdkNoShort(t.accountNo))}</td><td class="n">${fdkNum(txVal(t, dir), fmt)}</td><td class="fdk-tnote">${esc(t.note || "")}</td></tr>`;
  const subsOf = (txs, dir) => {
    const m = {};
    for(const t of txs){ const k = t.category || "(ไม่ระบุหมวด)"; const x = m[k] || (m[k] = { cat: k, n: 0, v: 0, txs: [] }); x.n++; x.v += txVal(t, dir); x.txs.push(t); }
    return Object.values(m).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  };
  const txTable = (txs, dir, cap, secs) => {
    cap = cap || 400;
    if(!txs.length) return `<div class="fdk-empty">ไม่มีรายการ</div>`;
    const sum = txs.reduce((s, t) => s + txVal(t, dir), 0), subs = (secs || []).filter(s => s.txs.length);
    let shown = 0, body = "";
    const add = t => { if(shown++ < cap) body += txRow(t, dir); };
    if(subs.length > 1) subs.forEach(s => {
      body += `<tr class="fdk-tsec" id="${s.id}"><td colspan="3">${esc(s.label)}<small>${s.txs.length} รายการ</small></td><td class="n">${fdkNum(s.v, fmt)}</td><td></td></tr>`;
      s.txs.slice().sort(byDate).forEach(add);
    });
    else txs.slice().sort(byDate).forEach(add);
    return `<table class="fdk-ptbl fdk-txt"><thead><tr><th>วันที่</th><th>เลขที่</th><th>บัญชี</th><th class="n">${dir === "out" ? "จ่าย" : dir === "in" ? "รับ" : "รับ − จ่าย"}</th><th>หมายเหตุ</th></tr></thead>
      <tbody>${body}</tbody><tfoot><tr><td colspan="3">รวม ${txs.length} รายการ</td><td class="n">${fdkNum(sum, fmt)}</td><td></td></tr></tfoot></table>`
      + (txs.length > cap ? `<div class="fdk-pnote">แสดง ${cap} รายการแรกจาก ${txs.length} รายการ · ยอดรวมนับครบทุกรายการ</div>` : "");
  };
  /* ★ POG: เนื้อหาหน้าต่างของกลุ่มรหัส — มีหลายหมวดย่อย: ตารางหมวดย่อย (ยอดมาก→น้อย · แท่งสัดส่วน · คลิก = เลื่อนไปที่รายการของหมวดนั้น)
     แล้วตามด้วยรายการที่จัดหัวข้อตามหมวดย่อย · หมวดเดียว: รายการอย่างเดียว */
  const grpBody = (txs, dir) => {
    const subs = subsOf(txs, dir);
    if(subs.length < 2) return txTable(txs, dir);
    const total = subs.reduce((s, x) => s + x.v, 0), same = subs.every(x => x.v * total >= 0);
    const mx = Math.max(...subs.map(x => Math.abs(x.v))) || 1;
    return `<h4 class="fdk-ph">หมวดย่อยในกลุ่ม · ${subs.length} หมวด<small>คลิกชื่อหมวดเพื่อไปที่รายการ</small></h4>
      <table class="fdk-ptbl fdk-subt"><thead><tr><th>หมวดย่อย</th><th class="n">รายการ</th><th class="n">${dir === "out" ? "จ่าย" : dir === "in" ? "รับ" : "ยอดสุทธิ"}</th><th class="n">สัดส่วน</th></tr></thead><tbody>${
        subs.map((s, i) => `<tr onclick="var e=this.closest('.fdk-pop-b').querySelector('#fdkSub${i}');if(e)e.scrollIntoView({block:'start',behavior:'smooth'})"><td>${esc(s.cat)}<span class="fdk-sbar"><i style="width:${(Math.abs(s.v) / mx * 100).toFixed(1)}%"></i></span></td><td class="n">${s.n}</td><td class="n">${fdkNum(s.v, fmt)}</td><td class="n">${same ? fdkPct(s.v, total) : ""}</td></tr>`).join("")
      }</tbody><tfoot><tr><td>รวม ${subs.length} หมวด</td><td class="n">${txs.length}</td><td class="n">${fdkNum(total, fmt)}</td><td class="n">${same ? "100.0%" : ""}</td></tr></tfoot></table>
      <h4 class="fdk-ph">รายการ<small>แยกตามหมวดย่อย · เรียงตามวันที่</small></h4>${txTable(txs, dir, 0, subs.map((s, i) => ({ id: "fdkSub" + i, label: s.cat, v: s.v, txs: s.txs })))}`;
  };
  const popCat = (cat, dir) => {   // ★ POG: cat = ป้ายกลุ่มรหัส · หน้าต่างกลุ่มใช้ grpBody เดียวกับงบ
    const g = byGrp[cat], txs = g ? A.txs.filter(t => edStmtGrpKey(t) === g.key && t[dir] > 0) : [];
    fdkPop(cat, `${dir === "in" ? "เงินรับ" : "เงินจ่าย"} · ${esc(period)} · รวม ${esc(fmt(g ? g[dir] : 0))} บาท`, grpBody(txs, dir));
  };
  const catList = (byCat, dir, total, head) => {
    const arr = Object.entries(byCat).filter(([, v]) => v[dir] > 0).sort((a, b) => b[1][dir] - a[1][dir]);
    return fdkPopTable([{ h: head || "กลุ่ม" }, { h: "จำนวนเงิน", n: true }, { h: "สัดส่วน", n: true }],
      arr.map(([k, v]) => [esc(k), fdkNum(v[dir], fmt), fdkPct(v[dir], total)]), ["รวม", fdkNum(total, fmt), total ? "100.0%" : ""]);
  };
  const popDir = dir => fdkPop(dir === "in" ? "เงินรับรวม" : "เงินจ่ายรวม", esc(period) + " · ไม่รวมเงินโอนระหว่างบัญชี · แยกตามกลุ่ม", catList(byGrp, dir, dir === "in" ? A.totalIn : A.totalOut));
  const popAct = act => {
    const sec = M.sections.find(x => x.act === act);
    const v = A.byAct[act] || { in: 0, out: 0 };
    const rows = [];
    if(sec){
      sec.inRows.forEach(r => rows.push({ cells: [esc(r.cat), fdkNum(r.total, fmt)] }));
      rows.push({ cls: "sub", cells: ["รวมเงินสดรับ", fdkNum(sec.inSub.reduce((a, b) => a + b, 0), fmt)] });
      sec.outRows.forEach(r => rows.push({ cells: [esc(r.cat), fdkNum(r.total, fmt)] }));
      rows.push({ cls: "sub", cells: ["รวมเงินสดจ่าย", fdkNum(sec.outSub.reduce((a, b) => a + b, 0), fmt)] });
      rows.push({ cls: "tot", cells: ["กระแสเงินสดสุทธิ", fdkNum(sec.netTotal, fmt)] });
    }
    fdkPop(ED_STMT_ACT_LABEL[act] || act, `${esc(period)} · รับ ${esc(fmt(v.in))} · จ่าย ${esc(fmt(v.out))} (ยอดรายกลุ่มหักกลบรับ–จ่ายในกลุ่มแล้ว เหมือนตารางงบกระแสเงินสด)`,
      fdkPopTable([{ h: "กลุ่ม" }, { h: "ยอดสุทธิ", n: true }], rows));
  };
  const popMonth = mk => {
    const v = A.byMonth[mk] || { in: 0, out: 0 };
    const txs = A.txs.filter(t => t.month === mk);
    const bc = grpOf(txs);
    fdkPop(edThaiMonth(mk), `เงินรับ ${esc(fmt(v.in))} · เงินจ่าย ${esc(fmt(v.out))} · สุทธิ ${esc(fmt(v.in - v.out))}`,
      `<div class="fdk-p2"><div><h4>เงินรับ</h4>${catList(bc, "in", v.in)}</div><div><h4>เงินจ่าย</h4>${catList(bc, "out", v.out)}</div></div>`);
  };
  const popAcct = k => {
    const v = Ab.byAcct[k]; if(!v) return;
    const bc = grpOf(Ab.txs.filter(t => t.accountKey === k));
    fdkPop(`${v.bank} ${v.no}`, `${esc(v.nick || "")} · ${esc(period)} · ${v.count} รายการ · ยอดล่าสุด ${esc(fmt(data.accounts[k] ? data.accounts[k].lastClose : 0))}`,
      `<div class="fdk-p2"><div><h4>เงินรับ</h4>${catList(bc, "in", v.in)}</div><div><h4>เงินจ่าย</h4>${catList(bc, "out", v.out)}</div></div>`);
  };
  const popOC = which => {
    const scope = months, rows = [];
    let sum = 0;
    for(const k in data.accounts){
      const acc = data.accounts[k];
      let v = null;
      if(which === "opening"){ for(const mk of scope){ if(acc.months[mk]){ v = acc.months[mk].opening || 0; break; } } }
      else { for(let i = scope.length - 1; i >= 0; i--){ const mk = scope[i]; if(acc.months[mk]){ v = acc.months[mk].closing || 0; break; } } }
      if(v == null) continue;
      sum += v;
      rows.push([esc(acc.bank || ""), esc(acc.no || ""), esc(acc.nick || ""), fdkNum(v, fmt)]);
    }
    fdkPop(which === "opening" ? "เงินสดต้นงวด แยกตามบัญชี" : "เงินสดปลายงวด แยกตามบัญชี", esc(period),
      fdkPopTable([{ h: "ธนาคาร" }, { h: "เลขบัญชี" }, { h: "ชื่อ" }, { h: "ยอด", n: true }], rows, ["รวม", "", "", fdkNum(sum, fmt)]));
  };
  /* ★ POG: แถวงบ = กลุ่มรหัส (r จาก edStmtModel: key · cat = "รหัส ชื่อกลุ่ม" · subs = หมวดย่อย) */
  const popStmtGrp = (r, act) => {
    const txs = A.txs.filter(t => edStmtGrpKey(t) === r.key && t.activityKey === act);
    fdkPop(r.cat, `${esc(ED_STMT_ACT_LABEL[act] || "")} · ${esc(period)} · ยอดสุทธิ ${esc(fmt(r.total))} บาท`, grpBody(txs, null));
  };

  const op = A.byAct.operating || { in: 0, out: 0 };
  const fin = A.byAct.financing || { in: 0, out: 0 };
  const inArr = Object.entries(byGrp).filter(([, v]) => v.in > 0).sort((a, b) => b[1].in - a[1].in);      // ★ POG: กลุ่มรหัส
  const outArr = Object.entries(byGrp).filter(([, v]) => v.out > 0).sort((a, b) => b[1].out - a[1].out);
  let anomaly = null; try{ anomaly = edAnomalyData(data, mf); }catch(e){}
  const anoRows = anomaly ? anomaly.rows : [];

  const secs = [];
  secs.push({ key: "cover", label: "หน้าปก", color: "var(--fk)", build: G => fdkCoverSlide(G, {
    kick: "รายงานต่อผู้บริหาร · " + (fdkCo().name || ""), title: "งบกระแสเงินสด", sub: period + " · หน่วย: บาท",
    stats: [
      { k: "เงินสดต้นงวด", n: A.opening, act: () => popOC("opening") },
      { k: "เงินรับรวม", n: A.totalIn, act: () => popDir("in") },
      { k: "เงินจ่ายรวม", n: A.totalOut, act: () => popDir("out") },
      { k: "เงินสดปลายงวด", n: A.closing, act: () => popOC("closing") },
    ] }) });

  /* น้ำตกเงินสด: ต้นงวด → สุทธิของแต่ละกิจกรรม → ปลายงวด (ส่วนที่ไม่ลงตัว = แท่ง "ปรับยอดอื่น" ให้เห็นตรง ๆ ไม่ซ่อน) */
  const actKeys = ["operating", "investing", "financing", "other"].filter(k => A.byAct[k] && (A.byAct[k].in || A.byAct[k].out));
  const actNet = k => A.byAct[k].in - A.byAct[k].out;
  const wfSteps = [{ label: "เงินสดต้นงวด", v: A.opening, kind: "start", act: () => popOC("opening") }]
    .concat(actKeys.map(k => ({ label: ED_STMT_ACT_SHORT[k] || k, v: actNet(k), kind: "step", act: () => popAct(k) })));
  const wfGap = A.closing - A.opening - actKeys.reduce((s, k) => s + actNet(k), 0);
  if(Math.abs(wfGap) >= 1) wfSteps.push({ label: "ปรับยอดอื่น", v: wfGap, kind: "step", c: "#94a3b8", muted: true });
  wfSteps.push({ label: "เงินสดปลายงวด", v: A.closing, kind: "end", act: () => popOC("closing") });
  secs.push({ key: "overview", label: "ภาพรวมรับ–จ่าย", color: C.in, a: fmt(A.net), aNeg: A.net < 0, build: G => [{ title: "ภาพรวมเงินรับ – เงินจ่าย", html: `
    <div class="fdk-cards c3 sm">
      ${fdkCard({ k: "เงินรับรวม", v: fmt(A.totalIn), ic: "arrow-down-left", c: C.in, s: "ไม่รวมเงินโอนระหว่างบัญชี · คลิกดูแยกตามหมวด", act: () => popDir("in") }, G)}
      ${fdkCard({ k: "เงินจ่ายรวม", v: fmt(A.totalOut), ic: "arrow-up-right", c: C.out, s: "ไม่รวมเงินโอนระหว่างบัญชี · คลิกดูแยกตามหมวด", act: () => popDir("out") }, G)}
      ${fdkCard({ k: "กระแสเงินสดสุทธิ", v: fmt(A.net), neg: A.net < 0, ic: A.net >= 0 ? "trending-up" : "trending-down", c: A.net >= 0 ? C.in : C.out, s: A.net >= 0 ? "รับมากกว่าจ่าย" : "จ่ายมากกว่ารับ" }, G)}
    </div>
    ${fdkWaterfall(G, wfSteps, { fmt, head: "เงินสดต้นงวด → ปลายงวด แยกตามกิจกรรม", totName: "ยอดเงินสด", upName: "กิจกรรมที่ทำให้เงินสดเพิ่ม", downName: "กิจกรรมที่ทำให้เงินสดลด",
      note: "เงินสดต้นงวด / ปลายงวด = ยอดในบัญชีจากไฟล์ (รวมทุกบัญชี) · แท่งกลาง = รับ − จ่าย ของกิจกรรมนั้น ไม่นับเงินโอนระหว่างบัญชี · คลิกแท่งเพื่อดูรายละเอียด"
        + (Math.abs(wfGap) >= 1 ? ` · ปรับยอดอื่น ${esc(fmt(wfGap))} = ปลายงวด − (ต้นงวด + สุทธิทุกกิจกรรม) มักมาจากเงินโอนระหว่างบัญชีที่อยู่คนละงวด` : "") })}` }] });

  const actRows = actKeys.map(k => ({ name: ED_STMT_ACT_SHORT[k] || k, a: A.byAct[k].in, b: A.byAct[k].out, net: actNet(k), act: () => popAct(k) }))
    .sort((x, y) => Math.max(y.a, y.b) - Math.max(x.a, x.b));
  secs.push({ key: "acts", label: "กระแสเงินสดตามกิจกรรม", color: C.op, a: fmt(op.in - op.out), aNeg: op.in - op.out < 0,
    build: G => [{ title: "เงินรับ – เงินจ่ายของแต่ละกิจกรรม", html: `<div class="fdk-cards c3 sm">${["operating", "investing", "financing"].map(k => { const v = A.byAct[k] || { in: 0, out: 0 }, n = v.in - v.out;
        return fdkCard({ k: ED_STMT_ACT_SHORT[k], v: fmt(n), neg: n < 0, c: actColor[k], ic: k === "operating" ? "briefcase" : k === "investing" ? "factory" : "landmark",
          s: "สุทธิ (รับ − จ่าย) · คลิกดูแยกหมวด", act: () => popAct(k) }, G); }).join("")}</div>
      ${fdkButterfly(G, actRows, { fmt, aName: "เงินรับ", bName: "เงินจ่าย", aColor: C.in, bColor: C.out, nameHead: "กิจกรรม", netName: "สุทธิ (บาท)",
        head: "เทียบเงินรับกับเงินจ่าย · ยาวกว่าฝั่งไหน = เงินไหลทางนั้นมากกว่า",
        note: "เรียงตามขนาดยอด มาก → น้อย · สุทธิติดลบ = ใช้เงินมากกว่าได้รับ · คลิกแถวเพื่อดูแยกหมวด" })}` }] });

  if(months.length >= 2){
    secs.push({ key: "monthly", label: "เงินรับ – จ่ายรายเดือน", color: C.in, a: months.length + " เดือน", build: G => {
      const out = [];
      for(let i = 0; i < months.length; i += 12){
        const chunk = months.slice(i, i + 12);
        const v = mk => A.byMonth[mk] || { in: 0, out: 0 };
        out.push({ title: "เงินรับ – เงินจ่ายรายเดือน", cls: "full", html: fdkXY(G, { fmt, labels: chunk.map(mShort),
          lines: [{ name: "เงินรับ", c: C.in, vals: chunk.map(mk => v(mk).in), area: true, peak: true },
                  { name: "เงินจ่าย", c: C.out, vals: chunk.map(mk => v(mk).out), area: true, peak: true }],
          foot: chunk.map(mk => { const n = v(mk).in - v(mk).out; return { t: "สุทธิ " + fdkK(n), neg: n < 0 }; }),
          act: j => popMonth(chunk[j]), head: "แนวโน้มเงินรับเทียบเงินจ่าย",
          note: "เส้นจ่ายอยู่เหนือเส้นรับ = เดือนนั้นจ่ายมากกว่ารับ · ตัวเลขย่อ (M = ล้าน · K = พัน) ตัวเลขเต็มอยู่หน้าถัดไป · คลิกเดือนเพื่อดูแยกหมวด" }) });
      }
      return out;
    } });
    secs.push({ key: "mtable", label: "ตารางรายเดือน", color: C.in, build: G => fdkTableSlides(G, {
      title: "ตารางเงินรับ – เงินจ่ายรายเดือน",
      cols: [{ h: "เดือน" }, { h: "เงินรับ", n: true, w: "17%" }, { h: "เงินจ่าย", n: true, w: "17%" }, { h: "สุทธิ", n: true, w: "17%" }, { h: "เงินสดปลายงวด", n: true, w: "19%" }],
      rows: months.map((mk, i) => { const v = A.byMonth[mk] || { in: 0, out: 0 };
        return { cells: [esc(edThaiMonth(mk)), fdkNum(v.in, fmt), fdkNum(v.out, fmt), fdkNum(v.in - v.out, fmt, "b"), fdkNum(M.closings[i], fmt)], act: () => popMonth(mk) }; }),
      foot: [{ cls: "tot", cells: ["รวม", fdkNum(A.totalIn, fmt), fdkNum(A.totalOut, fmt), fdkNum(A.net, fmt), fdkNum(A.closing, fmt)] }] }) });
  }

  secs.push({ key: "incat", label: "เงินรับตามกลุ่ม", color: C.in, a: fmt(A.totalIn), build: G => fdkDonutSlides(G, {
    title: "เงินรับมาจากไหน", nameHead: "กลุ่มเงินรับ", fmt, total: A.totalIn, centerK: "เงินรับรวม",
    items: fold(inArr, FDK_TOP_IN, ([k, v]) => ({ name: k, value: v.in, sub: v.count + " รายการในกลุ่ม", act: () => popCat(k, "in") }), rest => restItem(rest, "in", A.totalIn)),
    post: `<div class="fdk-note">จับกลุ่มตามกลุ่มในงบของผังหมวด (ชุดเดียวกับแท็บงบกระแสเงินสด) · สัดส่วน = ต่อเงินรับรวม (ไม่รวมเงินโอนระหว่างบัญชี) · คลิกชิ้นโดนัทหรือรายการเพื่อดูหมวดย่อยและรายการ${inArr.length > FDK_TOP_IN + 1 ? ` · อีก ${inArr.length - FDK_TOP_IN} กลุ่มรวมเป็นแถว "อื่น ๆ" (คลิกดูครบ)` : ""}</div>` }) });
  secs.push({ key: "outcat", label: "เงินจ่ายตามกลุ่ม", color: C.out, a: fmt(A.totalOut), build: G => fdkBarSlides(G, {
    title: "เงินจ่ายตามกลุ่ม", nameHead: "กลุ่มเงินจ่าย", fmt, total: A.totalOut, color: C.out,
    items: fold(outArr, FDK_TOP_OUT, ([k, v]) => ({ name: k, value: v.out, sub: v.count + " รายการในกลุ่ม", act: () => popCat(k, "out") }), rest => restItem(rest, "out", A.totalOut)),
    /* การ์ด "ยอดกระจุกอยู่ที่รายการไหน" คิดจากทุกกลุ่ม ไม่ใช่แถวที่ย่อแล้ว */
    side: outArr.length > FDK_TOP_OUT + 1 ? fdkBarInsight(outArr.map(([k, v]) => ({ name: k, value: v.out })), { total: A.totalOut, fmt }) : undefined,
    post: `<div class="fdk-note">จับกลุ่มตามกลุ่มในงบของผังหมวด (ชุดเดียวกับแท็บงบกระแสเงินสด)${outArr.length > FDK_TOP_OUT + 1 ? ` · แสดง ${FDK_TOP_OUT} กลุ่มที่จ่ายมากที่สุด · อีก ${outArr.length - FDK_TOP_OUT} กลุ่มรวมเป็นแถว "อื่น ๆ" (คลิกดูครบ)` : ""} · สัดส่วน = ต่อเงินจ่ายรวม (ไม่รวมเงินโอนระหว่างบัญชี) · คลิกกลุ่มเพื่อดูหมวดย่อยและรายการ</div>` }) });

  /* ★ POG: ที่มาของค่าเฉลี่ย (ผู้ใช้ 2026-12-17 "อยากกดตรงค่าเฉลี่ยได้ว่าเอามาจากไหนมาหารบ้าง") — สูตรเดียวกับ edAnomalyData ของหน้า:
     ยอดจ่ายของหมวดนี้ในแต่ละเดือนก่อนหน้า (nB เดือน) รวมกัน ÷ nB · เดือนที่ไม่ได้จ่ายนับเป็น 0 แต่ยังหารด้วย nB
     ตารางรายเดือน (คลิกเดือน = เลื่อนไปที่รายการของเดือนนั้น) แล้วตามด้วยรายการที่ใช้คิด จัดหัวข้อตามเดือน */
  const popAvg = (r, tLbl) => {
    const nB = anomaly.nB, prior = anomaly.prior;
    const txAll = data.transactions.filter(t => t.category === r.cat && t.out > 0 && !edIsTransfer(t) && prior.indexOf(t.month) >= 0);
    const per = prior.map((mk, i) => { const tx = txAll.filter(t => t.month === mk); return { id: "fdkAvg" + i, label: edThaiMonth(mk), mk, txs: tx, v: tx.reduce((s, t) => s + t.out, 0) }; });
    const sum = per.reduce((s, p) => s + p.v, 0), avg = sum / nB, zero = per.filter(p => !p.v).length;
    const rng = nB === 1 ? edThaiMonth(prior[0]) : edThaiMonth(prior[0]) + " – " + edThaiMonth(prior[nB - 1]);
    const head = `<div class="fdk-avg">ค่าเฉลี่ย = ยอดจ่ายของหมวดนี้ใน ${nB} เดือนก่อน (${esc(rng)}) รวมกัน <b>${esc(fmt(sum))}</b> ÷ ${nB} เดือน = <b>${esc(fmt(avg))}</b> บาท`
      + (zero ? `<br>มี ${zero} เดือนที่ไม่ได้จ่ายหมวดนี้ — นับเป็น 0 แต่ยังหารด้วย ${nB} เดือน` : "")
      + `<br>เดือน ${esc(tLbl)} จ่าย <b>${esc(fmt(r.cur))}</b> · สูงกว่าค่าเฉลี่ย <b>${esc(fmt(r.diff))}</b>${r.pct != null ? ` (+${r.pct.toFixed(0)}%)` : ""}</div>`;
    const tbl = `<table class="fdk-ptbl fdk-avgt"><thead><tr><th>เดือน</th><th class="n">รายการ</th><th class="n">ยอดจ่าย</th></tr></thead><tbody>${
      per.map(p => `<tr class="${p.v ? "clk" : "z"}"${p.v ? ` onclick="var e=this.closest('.fdk-pop-b').querySelector('#${p.id}');if(e)e.scrollIntoView({block:'start',behavior:'smooth'})"` : ""}><td>${esc(p.label)}${p.v ? "" : " · ไม่ได้จ่าย"}</td><td class="n">${p.txs.length}</td><td class="n">${fdkNum(p.v, fmt)}</td></tr>`).join("")
      }<tr class="sub"><td>รวม ${nB} เดือน</td><td class="n">${txAll.length}</td><td class="n">${fdkNum(sum, fmt)}</td></tr>
      <tr class="avg"><td>÷ ${nB} เดือน = ค่าเฉลี่ย</td><td></td><td class="n">${fdkNum(avg, fmt)}</td></tr></tbody></table>`;
    fdkPop("ค่าเฉลี่ย " + nB + " เดือนก่อน · " + r.cat, `ใช้เทียบกับเดือน ${esc(tLbl)} · ค่าเฉลี่ย ${esc(fmt(avg))} บาท`,
      head + tbl + (txAll.length ? `<h4 class="fdk-ph">รายการที่ใช้คิด<small>แยกตามเดือน · เรียงตามวันที่</small></h4>${txTable(txAll, "out", 0, per)}` : ""));
  };
  if(anoRows.length){
    const tLbl = edThaiMonth(anomaly.target);
    secs.push({ key: "anomaly", label: "ค่าใช้จ่ายสูงกว่าปกติ", color: "#f59e0b", a: anoRows.length + " หมวด", build: G => fdkBulletSlides(G, {
      title: "ค่าใช้จ่ายที่สูงกว่าปกติ · " + tLbl, nameHead: "หมวด · แท่ง = เดือนนี้ · ขีด = ค่าเฉลี่ย", fmt, color: "#f59e0b",
      curName: "เดือนนี้", refName: "ค่าเฉลี่ย " + anomaly.nB + " เดือนก่อน",
      pre: `<div class="fdk-note top">เทียบเดือน ${esc(tLbl)} กับค่าเฉลี่ย ${anomaly.nB} เดือนก่อนหน้า · เกณฑ์เดียวกับแท็บ Category Analysis · เรียงตามส่วนที่สูงกว่า มาก → น้อย · คลิกตัวเลขค่าเฉลี่ยเพื่อดูว่ามาจากเดือนไหน</div>`,
      items: anoRows.map(r => ({ name: r.cat, cur: r.cur, ref: r.avg, diff: r.diff,
        pct: r.kind === "new" ? "ใหม่" : (r.pct != null ? "+" + r.pct.toFixed(0) + "%" : ""),
        sub: r.kind === "irregular" ? `จ่าย ${r.seen}/${r.months} เดือน` : r.kind === "new" ? "ไม่เคยจ่ายใน " + r.months + " เดือนก่อน" : "",
        refAct: () => popAvg(r, tLbl),
        act: () => { const txs = data.transactions.filter(t => t.month === anomaly.target && t.category === r.cat && t.out > 0 && !edIsTransfer(t));
          fdkPop(r.cat, `${esc(tLbl)} · จ่าย ${esc(fmt(r.cur))} · ค่าเฉลี่ย ${esc(fmt(r.avg))}`, txTable(txs, "out")); } })) }) });
  }

  const acctArr = Object.entries(Ab.byAcct).map(([k, v]) => ({ k, v, last: data.accounts[k] ? data.accounts[k].lastClose : null }));
  acctArr.sort((a, b) => (Number(b.last) || 0) - (Number(a.last) || 0));
  const bankNote = `<div class="fdk-note">ยอดล่าสุด = ยอดปลายงวดเดือนล่าสุดในไฟล์ของบัญชีนั้น (เหมือนแท็บ Bank Accounts) · รับ/จ่ายในช่วงที่เลือก รวมเงินโอนระหว่างบัญชี</div>`;
  /* บัญชีไม่กี่บัญชีและยอดเป็นบวกทั้งหมด → แถบสัดส่วนเงินสด + การ์ดรายบัญชี · ไม่เข้าเงื่อนไข → ตารางแท่งแบบเดิม */
  const bankShare = acctArr.length >= 2 && acctArr.length <= 6 && acctArr.every(x => (Number(x.last) || 0) >= 0);
  secs.push({ key: "banks", label: "บัญชีธนาคาร", color: "#6366f1", a: acctArr.length + " บัญชี", build: G => {
    if(!bankShare) return fdkBarSlides(G, { title: "ยอดล่าสุดของแต่ละบัญชี", nameHead: "บัญชี", head: "ยอดล่าสุด (บาท)", fmt, color: "#6366f1",
      items: acctArr.map(x => ({ name: `${x.v.bank} ${x.v.no}`, value: Number(x.last) || 0,
        sub: `${x.v.nick ? esc(x.v.nick) + " · " : ""}รับ ${esc(fmt(x.v.in))} · จ่าย ${esc(fmt(x.v.out))} · สุทธิ ${esc(fmt(x.v.net))}`, act: () => popAcct(x.k) })), post: bankNote });
    const tot = acctArr.reduce((s, x) => s + (Number(x.last) || 0), 0);
    const mx = Math.max(1e-9, ...acctArr.flatMap(x => [x.v.in, x.v.out]));
    const seg = acctArr.map((x, i) => { const v = Number(x.last) || 0, p = tot ? v / tot * 100 : 0;
      return `<i class="clk" style="flex:${Math.max(p, 0.6).toFixed(3)} 1 0;--c:${FDK_CAT[i]}"${G.act(() => popAcct(x.k))} title="${esc(x.v.bank + " " + x.v.no)} · ${esc(fmt(v))} บาท · ${fdkPct(v, tot)}">${p >= 9 ? `<span>${esc(x.v.bank)} ${fdkPct(v, tot)}</span>` : ""}</i>`; }).join("");
    const cards = acctArr.map((x, i) => `<div class="fdk-ac clk"${G.act(() => popAcct(x.k))} style="--c:${FDK_CAT[i]}">
        <div class="h"><span class="sw"></span><b>${esc(x.v.bank)} ${esc(x.v.no)}</b></div>${x.v.nick ? `<div class="nk">${esc(x.v.nick)}</div>` : ""}
        <div class="v" data-fit>${esc(fmt(Number(x.last) || 0))}</div><div class="u">ยอดล่าสุด (บาท) · ${fdkPct(Number(x.last) || 0, tot)} ของทั้งหมด</div>
        <div class="io"><span>รับ</span><span class="tr"><i style="width:${(x.v.in / mx * 100).toFixed(2)}%;--c:${C.in}"></i></span><b>${esc(fmt(x.v.in))}</b>
          <span>จ่าย</span><span class="tr"><i style="width:${(x.v.out / mx * 100).toFixed(2)}%;--c:${C.out}"></i></span><b>${esc(fmt(x.v.out))}</b></div>
      </div>`).join("");
    return [{ title: "เงินสดอยู่ที่บัญชีไหน", html: `<div class="fdk-ch"><div class="chh"><h3>ยอดล่าสุดรวมทุกบัญชี ${esc(fmt(tot))} บาท · แบ่งตามบัญชี</h3></div><div class="fdk-sgb">${seg}</div></div>
      <div class="fdk-acs">${cards}</div>${bankNote}` }];
  } });

  /* ★ POG: "เงินสดนี้ใช้ได้จริงเท่าไร" — ตัวเลขชุดเดียวกับการ์ดในแท็บ Executive Summary (edUsableSummary)
     โผล่เฉพาะเมื่อแยกประเภทบัญชีไว้แล้ว (ยังไม่แยก = ทุกบัญชีนับเป็นใช้ได้ ไม่มีอะไรให้ดูเพิ่ม) */
  let U = null; try{ U = typeof edUsableSummary === "function" ? edUsableSummary(data, mf) : null; }catch(e){ console.warn("[fdk] usable", e); }
  if(U && !U.classified) U = null;
  if(U){
    const popType = t => fdkPop(t.label, `${esc(period)} · ${t.count} บัญชี · ยอดปลายงวดรวม ${esc(fmt(t.amount))} บาท`,
      fdkPopTable([{ h: "ธนาคาร" }, { h: "เลขบัญชี" }, { h: "ยอดปลายงวด", n: true }],
        (t.accts || []).slice().sort((a, b) => b.ending - a.ending).map(a => [esc(a.bank || ""), esc(a.no || ""), fdkNum(a.ending, fmt)]),
        ["รวม " + t.count + " บัญชี", "", fdkNum(t.amount, fmt)]));
    const uT = U.types.find(t => t.key === "usable");
    const rest = U.types.filter(t => t.key !== "usable");
    secs.push({ key: "usable", label: "เงินสดใช้ได้จริง", color: C.in, a: fmt(U.usable), aNeg: U.usable < 0, build: G => fdkBarSlides(G, {
      title: "เงินสดนี้ใช้ได้จริงเท่าไร", nameHead: "ประเภทบัญชี", head: "ยอดปลายงวด (บาท)", pctHead: "สัดส่วน", fmt, total: U.total, cum: false, side: "",
      pre: `<div class="fdk-cards c3 sm">
        ${fdkCard({ k: "เงินสดปลายงวด (ทุกบัญชี)", v: fmt(U.total), neg: U.total < 0, ic: "landmark", c: "var(--fk)", s: U.nAcct + " บัญชี · คลิกดูแยกตามบัญชี", act: () => popOC("closing") }, G)}
        ${fdkCard({ k: "ใช้ได้จริง", v: fmt(U.usable), neg: U.usable < 0, ic: "wallet", c: C.in, s: U.usableCount + " บัญชี · " + fdkPct(U.usable, U.total) + " ของเงินสดปลายงวด", act: uT ? () => popType(uT) : null }, G)}
        ${fdkCard({ k: "ติดภาระ / ใช้ทันทีไม่ได้", v: fmt(U.restricted), neg: U.restricted < 0, ic: "alert-triangle", c: "var(--acc)", s: rest.map(t => t.short).join(" · ") || "–" }, G)}
      </div>`,
      items: U.types.slice().sort((a, b) => b.amount - a.amount).map(t => ({ name: t.label, value: t.amount, color: t.color, sub: t.count + " บัญชี · คลิกดูรายบัญชี", act: () => popType(t) })),
      post: `<div class="fdk-note">ยอดปลายงวดของเดือนสุดท้ายในช่วงที่เลือก แยกตามประเภทบัญชีที่ตั้งไว้ในการ์ด "เงินสดนี้ใช้ได้จริงเท่าไร" (แท็บ Executive Summary) · รวมทุกประเภท = เงินสดปลายงวด${Math.abs(U.total - A.closing) >= 1 ? " (ต่างจากเงินสดปลายงวดบนหน้าปก " + esc(fmt(U.total - A.closing)) + " บาท)" : ""}</div>` }) });
  }

  secs.push({ key: "stmt", label: "งบกระแสเงินสด", color: "#0ea5e9", a: fmt(M.totalNet), aNeg: M.totalNet < 0, build: G => {
    const rows = [];
    rows.push({ cls: "sub", cells: ["เงินสดต้นงวด", fdkNum(M.openings[0] || 0, fmt)], act: () => popOC("opening") });
    M.sections.forEach(S => {
      rows.push({ cls: "sec", cells: [esc(ED_STMT_ACT_LABEL[S.act] || S.act), ""] });
      S.inRows.forEach(r => rows.push({ indent: true, cells: [esc(r.cat), fdkNum(r.total, fmt)], act: () => popStmtGrp(r, S.act) }));
      if(S.inRows.length) rows.push({ cls: "sub", cells: ["รวมเงินสดรับ", fdkNum(S.inSub.reduce((a, b) => a + b, 0), fmt)] });
      S.outRows.forEach(r => rows.push({ indent: true, cells: [esc(r.cat), fdkNum(r.total, fmt)], act: () => popStmtGrp(r, S.act) }));
      if(S.outRows.length) rows.push({ cls: "sub", cells: ["รวมเงินสดจ่าย", fdkNum(S.outSub.reduce((a, b) => a + b, 0), fmt)] });
      rows.push({ cls: "tot", cells: ["กระแสเงินสดสุทธิจาก" + esc(ED_STMT_ACT_SHORT[S.act] || ""), fdkNum(S.netTotal, fmt)], act: () => popAct(S.act) });
    });
    return fdkTableSlides(G, { title: "งบกระแสเงินสด · " + period, cols: [{ h: "รายการ" }, { h: "ยอดรวมช่วงที่เลือก (บาท)", n: true, w: "30%" }], rows,
      foot: [{ cls: "tot", cells: ["เปลี่ยนแปลงเงินสดสุทธิ", fdkNum(M.totalNet, fmt)] },
             { cls: "sub", cells: ["เงินสดปลายงวด", fdkNum(M.closings[M.closings.length - 1] || 0, fmt)], act: () => popOC("closing") }],
      post: `<div class="fdk-note">ตัวเลขชุดเดียวกับแท็บ "งบกระแสเงินสด" (รวมทุกบัญชี · ไม่รวมเงินโอนระหว่างบัญชี) · จับกลุ่มตามกลุ่มในงบ เรียงตามลำดับในผังหมวด · คลิกกลุ่มเพื่อดูหมวดย่อยและรายการ</div>` });
  } });

  const B = [];
  B.push({ t: A.net >= 0 ? "good" : "bad", x: `กระแสเงินสดสุทธิ <b>${esc(fmt(A.net))}</b> บาท — ${A.net >= 0 ? "เงินรับมากกว่าเงินจ่าย" : "เงินจ่ายมากกว่าเงินรับ"}` });
  B.push({ t: op.in - op.out >= 0 ? "good" : "bad", x: `กิจกรรมดำเนินงานสุทธิ <b>${esc(fmt(op.in - op.out))}</b> บาท (รับ ${esc(fmt(op.in))} · จ่าย ${esc(fmt(op.out))})` });
  if(U) B.push({ t: U.total > 0 && U.usable / U.total >= 0.5 ? "good" : "warn", x: `เงินสดปลายงวดใช้ได้จริง <b>${esc(fmt(U.usable))}</b> บาท (${fdkPct(U.usable, U.total)} ของเงินสดปลายงวด)${rest0(U)}` });
  if(inArr.length) B.push({ t: "good", x: `เงินรับหลักมาจาก <b>${esc(inArr[0][0])}</b> ${esc(fmt(inArr[0][1].in))} บาท (${fdkPct(inArr[0][1].in, A.totalIn)} ของเงินรับ)` });
  if(outArr.length) B.push({ t: "warn", x: `เงินจ่ายก้อนใหญ่สุดคือ <b>${esc(outArr[0][0])}</b> ${esc(fmt(outArr[0][1].out))} บาท (${fdkPct(outArr[0][1].out, A.totalOut)} ของเงินจ่าย)` });
  if(fin.in > 0) B.push({ t: "warn", x: `มีเงินเข้าจากกิจกรรมจัดหาเงิน (เช่น เงินกู้ยืม) <b>${esc(fmt(fin.in))}</b> บาท` });
  if(anoRows.length) B.push({ t: "bad", x: `ค่าใช้จ่ายสูงกว่าปกติ <b>${anoRows.length} หมวด</b> ในเดือน ${esc(edThaiMonth(anomaly.target))} — มากสุดคือ ${esc(anoRows[0].cat)} สูงกว่าเฉลี่ย ${esc(fmt(anoRows[0].diff))} บาท` });
  secs.push({ key: "summary", label: "สรุป", color: C.in, build: G => fdkSummarySlide(G, {
    title: "สรุปงบกระแสเงินสด", lead: `ช่วง <b>${esc(period)}</b> เงินสดเปลี่ยนจาก <b>${esc(fmt(A.opening))}</b> เป็น <b>${esc(fmt(A.closing))}</b> บาท`,
    bullets: B,
    figs: [{ k: "เงินสดต้นงวด", v: fmt(A.opening), neg: A.opening < 0 }, { k: "เงินรับรวม", v: fmt(A.totalIn), act: () => popDir("in") },
      { k: "เงินจ่ายรวม", v: fmt(A.totalOut), act: () => popDir("out") }, { k: "กระแสเงินสดสุทธิ", v: fmt(A.net), neg: A.net < 0 },
      { k: "เงินสดปลายงวด", v: fmt(A.closing), neg: A.closing < 0 }]
      .concat(U ? [{ k: "เงินสดใช้ได้จริง", v: fmt(U.usable), neg: U.usable < 0 }] : []) }) });

  return { title: "งบกระแสเงินสด", period, secs,
    side: { k: "เงินสดปลายงวด", n: A.closing,
      s: [{ l: "เงินรับรวม", v: fmt(A.totalIn) }, { l: "เงินจ่ายรวม", v: fmt(A.totalOut) }, { l: "สุทธิ", v: fmt(A.net), neg: A.net < 0 }],
      shareLabel: "เงินจ่ายแบ่งตามกิจกรรม",
      share: ["operating", "investing", "financing", "other"].filter(k => A.byAct[k]).map(k => ({ n: ED_STMT_ACT_LABEL[k] || k, v: A.byAct[k].out, c: actColor[k] })) } };
}

/* =====================================================================
   บันทึกเป็น PDF — วาดทุกสไลด์ที่ 1600×900 px แล้วพิมพ์ 1 สไลด์ต่อ 1 หน้า
   ===================================================================== */
async function fdkPdf(){
  const S = _fdk; if(!S || !S.model || S.printing) return;
  S.printing = true;
  fdkToast("กำลังเตรียม PDF…");
  const root = document.getElementById("fdkRoot");
  const host = document.createElement("div");
  host.className = "fdk-print"; host.setAttribute("aria-hidden", "true");
  const vars = ["--fk", "--fk2", "--acc"].map(k => k + ":" + root.style.getPropertyValue(k)).join(";");
  const t0 = document.title;
  let cleaned = false;
  const cleanup = () => {
    if(cleaned) return; cleaned = true;
    document.title = t0;
    document.body.classList.remove("fdk-printing");
    host.remove();
    if(_fdk === S) S.printing = false;
  };
  try{
    document.body.appendChild(host);
    /* หน้าวัดขนาด: แบ่งหน้าใหม่ที่ 1600×900 (จำนวนหน้าอาจต่างจากบนจอ) */
    host.innerHTML = `<div class="fdk fdk-pg measure" style="${vars}">${fdkShellHtml()}</div>`;
    if(document.fonts && document.fonts.ready){ try{ await document.fonts.ready; }catch(e){} }
    const mp = host.firstElementChild;
    const ml = mp.querySelector(".fdk-l");
    ml.classList.toggle("many", S.model.secs.filter(x => x.nav !== false).length > 7);
    ml.innerHTML = fdkSideHtml(S, { measure: true });
    const slides = fdkBuildSlides(S.model, mp.querySelector(".fdk-body"), mp.querySelector(".fdk-gauge"), [], true);
    const title = (fdkCo().name || "") + " · " + S.model.title + " · " + (S.model.period || "");
    const view = { model: S.model, slides, kind: S.kind };
    const many = S.model.secs.filter(x => x.nav !== false).length > 7 ? " many" : "";
    host.innerHTML = slides.map((s, i) => `<div class="fdk fdk-pg" style="${vars}">
        <section class="fdk-l${many}">${fdkSideHtml(view, { print: true, idx: i })}</section>
        <section class="fdk-r${s.cover ? " cover" : ""}" style="--sc:${s.color || "var(--fk)"}">
          <div class="fdk-head">${fdkHeadHtml(s, S.model)}</div>
          <div class="fdk-body"><div class="fdk-slide${s.cls ? " " + s.cls : ""}">${s.html}</div></div>
          <div class="fdk-foot"><span class="fdk-pfoot">${esc(title)}</span><span class="pg">หน้า ${i + 1} / ${slides.length}</span></div>
        </section></div>`).join("");
    const pages = Array.from(host.querySelectorAll(".fdk-pg"));
    const waits = [];
    pages.forEach((pg, i) => {
      const s = slides[i], el = pg.querySelector(".fdk-slide");
      if(typeof s.after === "function"){
        try{ const p = s.after(el, { print: true }); if(p && p.then) waits.push(p.catch(() => {})); }
        catch(e){ el.insertAdjacentHTML("beforeend", fdkErrBox(e)); }
      }
    });
    if(waits.length){ fdkToast("กำลังเตรียม PDF… (วาดไฟล์แนบ " + waits.length + " หน้า)"); await Promise.all(waits); }
    pages.forEach(pg => { fdkFitBody(pg.querySelector(".fdk-body"), pg.querySelector(".fdk-slide")); fdkFit(pg); });
    if(_fdk !== S){ cleanup(); return; }
    document.body.classList.add("fdk-printing");
    document.title = title.replace(/[\\/:*?"<>|]+/g, " ");
    window.addEventListener("afterprint", cleanup, { once: true });
    fdkToast("");
    await new Promise(r => setTimeout(r, 200));
    window.print();
    setTimeout(cleanup, 600);
  }catch(e){
    console.warn("[fdk] pdf", e);
    cleanup();
    fdkToast("บันทึก PDF ไม่สำเร็จ: " + ((e && e.message) || e), 6000);
  }
}

/* =====================================================================
   CSS (ฉีดครั้งเดียว · ทั้งหมดอยู่ใต้ .fdk ไม่กระทบหน้าอื่น)
   ===================================================================== */
function fdkInjectCss(){
  if(document.getElementById("fdkCss")) return;
  const s = document.createElement("style");
  s.id = "fdkCss";
  s.textContent = `
  @media screen{ body.fdk-open{overflow:hidden} body.fdk-open #exnFab,body.fdk-open #exnMenu,body.fdk-open #exnPop,body.fdk-open #exnScript,body.fdk-open #psyPill,body.fdk-open #exnLaser,body.fdk-open .exn-ripple,body.fdk-open #psyMe,body.fdk-open #psyMeMenu,body.fdk-open #psyTvMenu,body.fdk-open #psyDot{display:none !important} }
  .fdk{position:fixed;inset:0;z-index:9000;display:grid;grid-template:100% / 27% minmax(0,1fr);background:#f6f7f9;color:var(--ink);
    font-family:"IBM Plex Sans Thai","IBM Plex Sans",sans-serif;font-size:min(1.15vw,1.7778vh);line-height:1.4;overflow:hidden;
    -webkit-print-color-adjust:exact;print-color-adjust:exact;outline:none;
    --ink:#172033;--navy:#1b2440;--mute:#4f5b70;--faint:#8590a3;--line:#e3e7ee;--neg:#dc2626;--pos:#059669;--mu:#6b7486;
    --tint:color-mix(in srgb,var(--fk) 8%,#fff);--shadow:0 .5em 1.4em -.9em rgba(23,32,51,.28)}
  .fdk *{box-sizing:border-box}
  .fdk button{border:none;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;padding:0}
  .fdk .neg{color:var(--neg)} .fdk .pos{color:var(--pos)} .fdk .mu{color:var(--mu);font-weight:400}
  .fdk [data-fit]{overflow:hidden;white-space:nowrap}
  .fdk svg.lucide{width:1.1em;height:1.1em;stroke-width:2;vertical-align:-.15em}
  .fdk-wait{grid-column:1/-1;display:flex;align-items:center;justify-content:center;gap:.8em;font-size:1.6em;color:var(--mu)}
  .fdk .sp{width:1.1em;height:1.1em;border-radius:50%;border:.15em solid #cfdcec;border-top-color:var(--fk);animation:fdkSpin .8s linear infinite;display:inline-block}
  @keyframes fdkSpin{to{transform:rotate(360deg)}}
  .fdk-fatal{grid-column:1/-1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.4em;padding:3em}
  .fdk-fatal .fdk-err{max-width:60em;font-size:1.3em}
  .fdk-btn{padding:.6em 1.4em !important;border-radius:999px;background:#fff !important;border:1px solid #c8d6e9 !important;font-size:1.3em !important}

  /* ---------- แผงซ้าย: การ์ดยอดหลักสีบริษัท + หัวข้อแบบลำดับเลข ---------- */
  .fdk-l{display:flex;flex-direction:column;gap:1em;padding:1.8em 1.7em 1.3em;background:#fff;border-right:1px solid var(--line);
    min-height:0;min-width:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:#cfd6e1 transparent}
  .fdk-id{display:flex;align-items:center;gap:.8em;min-width:0}
  .fdk-id img{flex:none;width:3em;height:3em;object-fit:contain;border-radius:.9em;background:var(--tint);padding:.35em}
  .fdk-id .tx{min-width:0}
  .fdk-id .k{font-size:1em;color:var(--faint);overflow-wrap:anywhere}
  .fdk-id h2{margin:0;font-size:1.6em;line-height:1.25;font-weight:600;color:var(--navy);overflow-wrap:anywhere}
  .fdk-per{display:inline-flex;align-items:center;gap:.45em;align-self:flex-start;padding:.3em .8em;border-radius:.7em;background:var(--tint);color:color-mix(in srgb,var(--fk) 85%,#172033);font-size:1em;font-weight:500;overflow-wrap:anywhere}
  .fdk-per svg.lucide{flex:none;width:1em;height:1em}
  .fdk-tot{position:relative;overflow:hidden;padding:1.1em 1.3em 1.15em;border-radius:1.3em;color:#fff;
    background:linear-gradient(140deg,var(--fk) 0%,color-mix(in srgb,var(--fk) 55%,var(--fk2)) 100%);box-shadow:0 .9em 1.8em -1.1em color-mix(in srgb,var(--fk) 70%,transparent)}
  .fdk-tot::after{content:"";position:absolute;right:-2.2em;top:-2.4em;width:7.5em;height:7.5em;border-radius:50%;background:rgba(255,255,255,.08);pointer-events:none}
  .fdk-tot .k{position:relative;font-size:1.1em;color:rgba(255,255,255,.82)}
  .fdk-tot .v{position:relative;font-size:3.7em;line-height:1.1;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:#fff}
  .fdk-tot .v.neg{color:#ffd9d9}
  .fdk-tot .u{position:relative;font-size:1.35em;font-weight:500;color:rgba(255,255,255,.9);line-height:1.3}
  .fdk-tot .x{position:relative;margin-top:.2em;font-size:1.05em;color:rgba(255,255,255,.78);font-variant-numeric:tabular-nums}
  .fdk-tot .s{position:relative;display:grid;gap:.15em;margin-top:.7em;padding-top:.6em;border-top:1px solid rgba(255,255,255,.22);font-size:1.02em;color:rgba(255,255,255,.8)}
  .fdk-tot .s div{display:flex;justify-content:space-between;gap:.8em;min-width:0}
  .fdk-tot .s b{font-weight:600;color:#fff;font-variant-numeric:tabular-nums;white-space:nowrap}
  .fdk-tot .s b.neg{color:#ffd9d9}
  .fdk-split{margin-bottom:-.55em;font-size:.98em;color:var(--faint)}
  .fdk-share{display:flex;gap:.2em;height:.65em;flex:none;border-radius:.4em;overflow:hidden;background:#edf0f4}
  .fdk-share i{display:block;min-width:.3em;border-radius:.3em;background:var(--c)}
  .fdk-nav{display:flex;flex-direction:column;gap:.25em}
  .fdk-nav .fdk-nb{display:grid;grid-template-columns:2.05em minmax(0,1fr) auto;align-items:center;column-gap:.6em;padding:.38em .7em .38em .4em;border-radius:.8em;font-size:1.12em;color:var(--mute);width:100%;transition:background-color .15s}
  .fdk-nav button.fdk-nb:hover{background:#f3f5f8;color:var(--navy)}
  .fdk-nav .no{display:inline-flex;align-items:center;justify-content:center;width:2.05em;height:1.75em;border-radius:.55em;font-size:.8em;font-weight:600;font-variant-numeric:tabular-nums;color:var(--faint);background:#f1f3f6}
  .fdk-nav .fdk-nb.on{background:var(--tint);color:var(--navy);font-weight:600;box-shadow:inset .22em 0 0 var(--fk)}
  .fdk-nav .fdk-nb.on .no{background:var(--fk);color:#fff}
  .fdk-nav .t{overflow-wrap:anywhere;line-height:1.3}
  .fdk-nav .a{font-variant-numeric:tabular-nums;white-space:nowrap;font-size:.86em;color:var(--faint)}
  .fdk-nav .fdk-nb.on .a{color:color-mix(in srgb,var(--fk) 80%,#172033)}
  .fdk-nav .a.neg{color:var(--neg)}
  .fdk-nav .p{margin-left:.4em;font-size:.8em;font-weight:400;opacity:.75;white-space:nowrap}
  .fdk-ctl{margin-top:auto;display:flex;align-items:center;gap:.6em}
  .fdk-ctl button{font-size:1.12em;padding:.45em .85em;border-radius:.7em;border:1px solid var(--line);background:#fff;color:var(--navy);white-space:nowrap}
  .fdk-ctl button:hover:not(:disabled){background:var(--tint);border-color:color-mix(in srgb,var(--fk) 30%,#fff)}
  .fdk-ctl button:disabled{opacity:.35;cursor:default}
  .fdk-ctl .pg{flex:1;text-align:center;font-size:1.2em;font-weight:600;font-variant-numeric:tabular-nums;color:var(--navy)}
  .fdk-f{display:flex;flex-wrap:wrap;gap:.5em}
  .fdk-f button{font-size:1.02em;padding:.48em .85em;border-radius:.7em;border:1px solid var(--line);background:#fff;color:var(--mute);display:inline-flex;align-items:center;gap:.35em}
  .fdk-f button:hover{background:var(--tint);color:var(--navy)}
  .fdk-f button.nx{background:var(--fk);border-color:var(--fk);color:#fff;font-weight:600}
  .fdk-f button.nx:hover{background:color-mix(in srgb,var(--fk) 88%,#000);color:#fff}
  .fdk-l.many{gap:.55em;padding-top:1.3em;padding-bottom:1em}
  .fdk-l.many .fdk-id img{width:2.6em;height:2.6em}
  .fdk-l.many .fdk-id h2{font-size:1.4em}
  .fdk-l.many .fdk-tot{padding:.85em 1.15em .9em}
  .fdk-l.many .fdk-tot .v{font-size:2.9em}
  .fdk-l.many .fdk-tot .u{font-size:1.2em}
  .fdk-l.many .fdk-tot .s{margin-top:.45em;padding-top:.4em;gap:0;font-size:.96em}
  .fdk-l.many .fdk-nav{gap:.06em}
  .fdk-l.many .fdk-nav .fdk-nb{padding:.2em .7em .2em .4em;font-size:1.02em}
  .fdk-l.many .fdk-ctl button{font-size:1.02em;padding:.36em .75em}
  .fdk-l.many .fdk-f{gap:.4em}
  .fdk-l.many .fdk-f button{font-size:.95em;padding:.4em .7em}

  /* ---------- สไลด์ด้านขวา: พื้นตารางเส้นบางแบบกระดาษบัญชี ---------- */
  .fdk-r{position:relative;display:flex;flex-direction:column;gap:1.1em;min-width:0;min-height:0;padding:2em 2.6em 1.3em;overflow:hidden;
    background:linear-gradient(rgba(23,32,51,.028) 1px,transparent 1px) 0 0/100% 2.6em,linear-gradient(90deg,rgba(23,32,51,.028) 1px,transparent 1px) 0 0/2.6em 100%,
      radial-gradient(ellipse 60% 50% at 100% 0%,color-mix(in srgb,var(--sc,var(--fk)) 7%,transparent),transparent 70%),#f6f7f9}
  .fdk-head{min-width:0}
  .fdk-head .c{display:flex;align-items:center;gap:.6em;min-width:0;font-size:1.1em;color:var(--faint);line-height:1.4}
  .fdk-head .c > span{min-width:0}
  .fdk-head .c .no{flex:none;display:inline-flex;align-items:center;justify-content:center;min-width:2.1em;height:1.65em;padding:0 .4em;border-radius:.55em;background:var(--sc,var(--fk));color:#fff;font-size:.88em;font-weight:600;font-variant-numeric:tabular-nums}
  .fdk-head h1{margin:.2em 0 0;font-size:2.15em;line-height:1.28;font-weight:600;color:var(--navy)}
  .fdk-body{position:relative;flex:1 1 0;min-height:0;overflow:hidden;scrollbar-width:thin}
  .fdk-body.scroll{overflow-y:auto}
  .fdk-slide{min-height:100%;display:flex;flex-direction:column;gap:1.1em}
  .fdk-slide.full{height:100%}
  .fdk-gauge{position:absolute;left:0;right:0;top:0;visibility:hidden;pointer-events:none;display:flex;flex-direction:column;gap:1.1em}
  .fdk-gauge *{animation:none !important}
  .fdk-foot{display:flex;align-items:center;gap:1.1em;font-size:1em;color:var(--faint);min-width:0}
  .fdk-seg{flex:0 1 26em;display:flex;align-items:center;gap:.2em;min-width:6em}
  .fdk-seg button{flex:1 1 0;min-width:.4em;height:.42em;border-radius:.3em;background:#dde2ea;transition:background-color .2s,height .2s}
  .fdk-seg button:hover{background:#c4ccd8}
  .fdk-seg button.done{background:color-mix(in srgb,var(--fk) 35%,#fff)}
  .fdk-seg button.on{height:.62em;background:var(--fk)}
  .fdk-foot .pg{font-weight:600;color:var(--navy);font-variant-numeric:tabular-nums;white-space:nowrap}
  .fdk-foot .hint{margin-left:auto;text-align:right}
  .fdk-pfoot{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .fdk-r.cover{background:linear-gradient(rgba(23,32,51,.03) 1px,transparent 1px) 0 0/100% 2.6em,linear-gradient(90deg,rgba(23,32,51,.03) 1px,transparent 1px) 0 0/2.6em 100%,
      linear-gradient(160deg,#fff 0%,var(--tint) 100%)}
  .fdk-r.cover .fdk-head{display:none}
  .fdk-r.cover .fdk-body{position:static}
  .fdk-r.cover .fdk-foot{position:relative;z-index:1}

  .fdk-empty{padding:2em;border-radius:1.2em;background:#fff;border:1px dashed #cfd6e1;color:var(--faint);font-size:1.25em;text-align:center}
  .fdk-err{display:flex;flex-direction:column;gap:.4em;padding:1.2em 1.4em;border-radius:1em;background:#fff5f5;border:1px solid #fecaca;color:#7f1d1d;font-size:1.1em}
  .fdk-err code{font-size:.85em;color:#991b1b;overflow-wrap:anywhere;white-space:pre-wrap}
  .fdk-note{font-size:1em;color:var(--faint);line-height:1.5}
  .fdk-note.top{margin-bottom:.2em}

  /* ---------- หน้าปก: ลายกราฟแท่ง + เส้นแนวโน้ม (ภาพนิ่ง) ---------- */
  .fdk-cover{height:100%;display:flex;flex-direction:column;justify-content:space-between;gap:1.5em}
  .fdk-cvbg{position:absolute;inset:0;z-index:0;overflow:hidden;pointer-events:none}
  .fdk-cvbg svg{position:absolute;inset:0;width:100%;height:100%;display:block}
  .fdk-cover .top,.fdk-cover .stats{position:relative;z-index:1}
  .fdk-cover .top{display:flex;flex-direction:column;align-items:flex-start;min-width:0;max-width:74%}
  .fdk-cover .brand{display:inline-flex;align-items:center;gap:.6em;padding:.4em 1em .4em .45em;border-radius:2em;background:#fff;border:1px solid var(--line);box-shadow:var(--shadow);font-size:1.05em;color:var(--mute);max-width:100%}
  .fdk-cover .brand img{flex:none;width:2.2em;height:2.2em;object-fit:contain;border-radius:50%;background:var(--tint);padding:.25em}
  .fdk-cover .brand span{overflow-wrap:anywhere}
  .fdk-cover .kick{margin-top:2em;font-size:1.15em;font-weight:600;letter-spacing:.04em;color:color-mix(in srgb,var(--acc) 80%,#5a2a0c)}
  .fdk-cover h1{margin:.25em 0 0;font-size:4.6em;line-height:1.12;font-weight:600;color:var(--navy);letter-spacing:-.01em}
  .fdk-cover h1 b{font-weight:700;color:var(--fk2);text-decoration:underline;text-decoration-color:color-mix(in srgb,var(--acc) 70%,transparent);text-decoration-thickness:.09em;text-underline-offset:.16em}
  .fdk-cover .sub{margin-top:.5em;font-size:1.5em;color:var(--mute)}
  .fdk-cover .date{display:inline-flex;align-items:center;gap:.45em;margin-top:.45em;font-size:1.08em;color:var(--faint)}
  .fdk-cover .date svg.lucide{width:1em;height:1em}
  .fdk-cover .go{display:inline-flex;align-items:center;gap:.55em;margin-top:1.7em;padding:.75em 1.5em !important;border-radius:.85em !important;background:var(--fk) !important;color:#fff !important;
    font-size:1.2em !important;font-weight:600;box-shadow:0 .7em 1.4em -.8em color-mix(in srgb,var(--fk) 80%,transparent);transition:transform .2s ease,background-color .2s ease}
  .fdk-cover .go:hover{transform:translateX(.15em);background:color-mix(in srgb,var(--fk) 88%,#000) !important}
  .fdk-cover .stats{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:1.1em}
  .fdk-cover .st{--sc:var(--fk);position:relative;min-width:0;padding:1.15em 1.35em 1.15em;border-radius:1.1em;background:#fff;border:1px solid var(--line);box-shadow:var(--shadow);overflow:hidden}
  .fdk-cover .st::before{content:"";position:absolute;left:1.35em;top:0;width:2.4em;height:.28em;border-radius:0 0 .3em .3em;background:var(--sc)}
  .fdk-cover .st.c1{--sc:var(--fk2)} .fdk-cover .st.c2{--sc:var(--acc)} .fdk-cover .st.c3{--sc:color-mix(in srgb,var(--fk) 55%,var(--acc))}
  .fdk-cover .st.clk:hover{border-color:color-mix(in srgb,var(--fk) 30%,#fff)}
  .fdk-cover .st .k{font-size:1.05em;color:var(--mute)}
  .fdk-cover .st .v{margin-top:.15em;font-size:2.7em;font-weight:600;line-height:1.15;color:var(--navy);font-variant-numeric:tabular-nums}
  .fdk-cover .st .v.neg{color:var(--neg)}
  .fdk-cover .st .v small{margin-left:.4em;font-size:.42em;font-weight:500;color:var(--faint)}
  .fdk-cover .st .s{margin-top:.2em;font-size:.98em;color:var(--faint);font-variant-numeric:tabular-nums}
  .fdk-cover .top > *,.fdk-cover .st{animation:fdkUp .8s cubic-bezier(.2,.7,.2,1) backwards}
  .fdk-cover .top > :nth-child(2){animation-delay:.08s} .fdk-cover .top > :nth-child(3){animation-delay:.16s}
  .fdk-cover .top > :nth-child(4){animation-delay:.26s} .fdk-cover .top > :nth-child(5){animation-delay:.34s} .fdk-cover .top > :nth-child(n+6){animation-delay:.42s}
  .fdk-cover .st:nth-child(1){animation-delay:.4s} .fdk-cover .st:nth-child(2){animation-delay:.48s} .fdk-cover .st:nth-child(3){animation-delay:.56s} .fdk-cover .st:nth-child(4){animation-delay:.64s}
  @keyframes fdkUp{from{opacity:0;transform:translateY(1em)}}
  .fdk-tplist{display:flex;flex-direction:column;gap:.4em;max-width:60em;margin-top:1.2em}
  .fdk-tplist .tp{display:flex;gap:.8em;align-items:baseline;font-size:1.32em;color:var(--ink)}
  .fdk-tplist .n{flex:none;width:1.75em;height:1.75em;border-radius:.55em;display:inline-flex;align-items:center;justify-content:center;background:var(--fk);color:#fff;font-weight:600;font-size:.78em}

  /* ---------- การ์ด ---------- */
  .fdk-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(17em,1fr));gap:1.05em}
  .fdk-cards.c3{grid-template-columns:repeat(3,minmax(0,1fr))}
  .fdk-cards.c4{grid-template-columns:repeat(4,minmax(0,1fr))}
  .fdk-card{position:relative;display:flex;flex-direction:column;gap:.35em;padding:1.1em 1.3em 1.15em;border-radius:1.15em;background:#fff;border:1px solid var(--line);box-shadow:var(--shadow);min-width:0;overflow:hidden}
  .fdk-card .top{display:flex;align-items:center;gap:.6em;min-width:0}
  .fdk-card .ic{flex:none;width:2.1em;height:2.1em;border-radius:.65em;display:inline-flex;align-items:center;justify-content:center;background:var(--ac);color:#fff}
  .fdk-card .k{font-size:1.06em;color:var(--mute);line-height:1.3;overflow-wrap:anywhere}
  .fdk-card .v{font-size:2.05em;font-weight:600;line-height:1.2;font-variant-numeric:tabular-nums;color:var(--navy)}
  .fdk-card .v.neg{color:var(--neg)}
  .fdk-card .s{font-size:.97em;color:var(--faint);line-height:1.4;overflow-wrap:anywhere}
  .fdk-card .s .st{font-weight:700}
  .fdk-cards.sm .fdk-card{padding:.85em 1.1em}
  .fdk-cards.sm .fdk-card .v{font-size:1.7em}
  .fdk .clk{cursor:pointer;transition:background-color .15s,border-color .15s}
  .fdk-card.clk:hover{border-color:color-mix(in srgb,var(--fk) 30%,#fff);background:#fbfcfe}
  .fdk [data-act]:focus-visible{outline:.15em solid var(--fk);outline-offset:.1em}
  .fdk-card2{padding:1.1em 1.3em 1.15em;border-radius:1.15em;background:#fff;border:1px solid var(--line);box-shadow:var(--shadow);min-width:0}
  .fdk-card2 h3{margin:0 0 .55em;font-size:1.2em;font-weight:600;color:var(--navy)}
  .fdk-card2.say{display:flex;gap:.75em;align-items:flex-start;font-size:1.3em;line-height:1.5;font-weight:500;color:var(--ink);box-shadow:inset .25em 0 0 var(--acc),var(--shadow);overflow-wrap:anywhere}
  .fdk-card2.say svg.lucide{flex:none;width:1.15em;height:1.15em;margin-top:.2em;color:var(--acc)}
  .fdk-card2.say b{color:var(--fk);font-variant-numeric:tabular-nums}
  .fdk-kv{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:.5em 1.2em;font-size:1.1em}
  .fdk-kv > span{color:var(--mute)}
  .fdk-kv > b{text-align:right;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--navy)}
  .fdk-kv .tot{padding-top:.5em;border-top:1px solid var(--line);color:var(--ink) !important;font-weight:600}
  .fdk-eq{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr) auto minmax(0,1fr);gap:.8em;align-items:stretch}
  .fdk-eq .op{display:flex;align-items:center;font-size:2.4em;color:#a3adbd;font-weight:300}
  .fdk-eq .fdk-card .v{font-size:2.3em}
  .fdk-score{display:flex;align-items:center;gap:1em;padding:.7em 1.2em;border-radius:1.15em;background:#fff;border:1px solid var(--line)}
  .fdk-score b{font-size:3em;line-height:1;font-weight:600}
  .fdk-score span{font-size:1.05em;color:var(--mute)}

  /* ---------- ตารางแท่งนอน (ลำดับในกล่อง · แท่งมนเต็มบนราง · สัดส่วน · สะสม) ---------- */
  .fdk-mixg{display:grid;grid-template-columns:minmax(0,2.25fr) minmax(0,1fr);gap:1.4em;flex:1 0 auto;align-items:stretch}
  .fdk-mixg.one{grid-template-columns:minmax(0,1fr)}
  .fdk-mix{display:flex;flex-direction:column;min-width:0;padding:.9em 1.2em .8em;border-radius:1.15em;background:#fff;border:1px solid var(--line);box-shadow:var(--shadow)}
  .fdk-side{display:flex;flex-direction:column;gap:1em;min-width:0}
  .fdk-gauge .fdk-mixg{flex:none}
  .fdk-gauge .fdk-side{height:0;overflow:hidden}
  .fdk-bl{display:flex;flex-direction:column}
  .fdk-bl .hd,.fdk-br{display:grid;grid-template-columns:2.2em minmax(0,1fr) 10.5em 5.4em;column-gap:.9em;align-items:center;padding:0 .4em}
  .fdk-bl.cum .hd,.fdk-bl.cum .fdk-br{grid-template-columns:2.2em minmax(0,1fr) 10.5em 4.6em 4.4em}
  .fdk-bl .hd{padding-bottom:.5em;border-bottom:1px solid var(--line);margin-bottom:.15em}
  .fdk-bl .hd span{font-size:.9em;font-weight:500;color:var(--faint)}
  .fdk-bl .hd .n{text-align:right}
  .fdk-br{width:100%;min-height:2.75em;padding-top:.4em;padding-bottom:.4em;border-radius:.7em}
  .fdk-br + .fdk-br{border-top:1px dashed #e9ecf1}
  .fdk-br.clk:hover{background:var(--tint)}
  .fdk-br .no{justify-self:center;display:inline-flex;align-items:center;justify-content:center;width:1.9em;height:1.7em;border-radius:.5em;font-size:.88em;font-weight:600;font-variant-numeric:tabular-nums;color:var(--fk);background:var(--tint)}
  .fdk-br .mn{display:flex;flex-direction:column;justify-content:center;gap:.32em;min-width:0}
  .fdk-br .nm{display:flex;flex-wrap:wrap;align-items:baseline;column-gap:.6em;min-width:0;line-height:1.3}
  .fdk-br .nm b{font-weight:600;color:var(--ink);overflow-wrap:anywhere}
  .fdk-br .nm small{font-size:.82em;color:var(--faint);overflow-wrap:anywhere}
  .fdk-br .tr{display:flex;height:.7em;min-width:0;border-radius:.35em;background:#eff1f5}
  .fdk-br .tr i{display:block;min-width:.7em;height:100%;border-radius:.35em;background:linear-gradient(90deg,color-mix(in srgb,var(--c) 55%,#fff),var(--c));
    animation:fdkClipX .9s cubic-bezier(.2,.7,.2,1) backwards}
  .fdk-br:nth-child(3) .tr i{animation-delay:.04s} .fdk-br:nth-child(4) .tr i{animation-delay:.08s} .fdk-br:nth-child(5) .tr i{animation-delay:.12s}
  .fdk-br:nth-child(6) .tr i{animation-delay:.16s} .fdk-br:nth-child(7) .tr i{animation-delay:.2s} .fdk-br:nth-child(8) .tr i{animation-delay:.24s}
  .fdk-br:nth-child(9) .tr i{animation-delay:.28s} .fdk-br:nth-child(10) .tr i{animation-delay:.32s} .fdk-br:nth-child(n+11) .tr i{animation-delay:.36s}
  .fdk-br .amt{text-align:right;font-size:1.1em;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--navy)}
  .fdk-br .amt.neg{color:var(--neg)}
  .fdk-br .pc{text-align:right;font-size:.88em;color:var(--mute);font-variant-numeric:tabular-nums;overflow-wrap:anywhere;line-height:1.25}
  .fdk-br .pc.neg{color:var(--neg)}
  .fdk-br .cum{text-align:right;font-size:.88em;color:var(--faint);font-variant-numeric:tabular-nums;white-space:nowrap}
  @keyframes fdkClipX{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}

  /* ---------- กราฟชุดใหม่: กล่องกราฟ + คำอธิบายสี ---------- */
  .fdk-ch{display:flex;flex-direction:column;gap:.6em;min-width:0;padding:1.05em 1.35em .95em;border-radius:1.15em;background:#fff;border:1px solid var(--line);box-shadow:var(--shadow)}
  .fdk-ch .chh{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:.3em 1.4em}
  .fdk-ch h3{margin:0;font-size:1.15em;font-weight:600;color:var(--navy)}
  .fdk-ch .fdk-note{margin-top:.1em}
  .fdk-leg{display:flex;flex-wrap:wrap;gap:.3em 1.3em;font-size:.95em;color:var(--mute);align-items:center}
  .fdk-leg i{display:inline-block;width:.85em;height:.85em;border-radius:.25em;margin-right:.4em;vertical-align:-.05em;background:var(--c)}
  .fdk-leg i.ln{width:1.3em;height:.24em;border-radius:.2em;vertical-align:.2em}
  .fdk-leg i.tk{width:.2em;height:1em;border-radius:.1em;background:var(--navy);vertical-align:-.15em}
  .fdk-leg b{font-weight:600;color:var(--ink);font-variant-numeric:tabular-nums}
  .fdk-leg .clk{padding:.1em .4em;margin:0 -.4em;border-radius:.5em}
  .fdk-leg .clk:hover{background:var(--tint)}
  .fdk-leg .sc{display:inline-flex;align-items:center;gap:.25em}
  .fdk-leg .sc i{width:1.2em;margin:0;border-radius:.2em}
  .fdk-leg.big{font-size:1.02em;gap:.35em 1.5em;margin-bottom:.35em}
  .fdk-ch .df{display:flex;flex-wrap:wrap;justify-content:center;gap:.3em 1.3em;font-size:.95em;color:var(--mute)}
  .fdk-ch .df i{display:inline-block;width:.8em;height:.8em;border-radius:.25em;margin-right:.35em;vertical-align:-.05em;background:var(--c)}
  .fdk-ch .df b{color:var(--navy);font-weight:600;font-variant-numeric:tabular-nums}

  /* ---------- กรอบกราฟแกนเดียว (ตามเวลา / น้ำตก) ---------- */
  .fdk-ch.xy{flex:1 1 0;min-height:19em}
  .fdk-xy{flex:1 1 0;min-height:11em;display:grid;grid-template-columns:4.4em minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto}
  .fdk-xy .ya{position:relative;margin-top:2.1em}
  .fdk-xy .ya span{position:absolute;right:.75em;transform:translateY(50%);font-size:.82em;color:var(--faint);font-variant-numeric:tabular-nums;white-space:nowrap}
  .fdk-xy .pa{position:relative;margin-top:2.1em;min-height:0}
  .fdk-xy .gl{position:absolute;left:0;right:0;height:0;border-top:1px solid #eef1f5}
  .fdk-xy .gl.z{border-top:1.5px solid #c3cbd7}
  .fdk-xy .sls{position:absolute;inset:0;display:flex}
  .fdk-xy .sl{position:relative;flex:1 1 0;min-width:0}
  .fdk-xy .xl{grid-column:2;display:flex;padding-top:.55em}
  .fdk-xy .xl > div{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;gap:.15em;text-align:center;line-height:1.3;padding:0 .15em}
  .fdk-xy .xl b{font-size:.98em;font-weight:600;color:var(--ink);overflow-wrap:anywhere}
  .fdk-xy .xl span{font-size:.8em;font-weight:600;font-variant-numeric:tabular-nums;padding:.05em .45em;border-radius:.5em;white-space:nowrap}
  .fdk-xy .xl span.pos{background:#ecfdf5} .fdk-xy .xl span.neg{background:#fef2f2}
  .fdk-xy .gb{position:absolute;inset:0;display:flex;justify-content:center;gap:7%}
  .fdk-xy .bw{position:relative;width:min(2.4em,34%);height:100%}
  .fdk-xy .br,.fdk-xy .sg,.fdk-xy .wb{position:absolute;background:var(--c);transform-origin:bottom;animation:fdkGrowS .75s cubic-bezier(.2,.7,.2,1) backwards}
  .fdk-xy .br{left:0;right:0;border-radius:.35em .35em 0 0}
  .fdk-xy .br.ng{border-radius:0 0 .35em .35em;transform-origin:top}
  .fdk-xy .st{position:absolute;top:0;bottom:0;left:50%;width:min(3.1em,58%);transform:translateX(-50%)}
  .fdk-xy .sg{left:0;right:0;box-shadow:inset 0 2px 0 #fff}
  .fdk-xy .vl{position:absolute;left:50%;transform:translateX(-50%);font-size:.82em;font-weight:600;white-space:nowrap;color:var(--ink);font-variant-numeric:tabular-nums}
  @keyframes fdkGrowS{from{transform:scaleY(0)}}
  .fdk-xy svg.ln{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;animation:fdkClipX .7s linear .05s backwards}
  .fdk-xy svg.ln path{fill:none;stroke-width:2.6;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}
  .fdk-xy svg.ln path.ar{stroke:none;fill-opacity:.13}
  @keyframes fdkFade{from{opacity:0}}
  .fdk-xy .pt{position:absolute;width:.62em;height:.62em;border-radius:50%;background:#fff;border:2.5px solid var(--c);transform:translate(-50%,50%);pointer-events:none}
  .fdk-xy .pk{position:absolute;transform:translateX(-50%);font-size:.8em;font-weight:600;color:var(--ink);background:#fff;border:1px solid var(--line);border-radius:.5em;padding:.05em .45em;white-space:nowrap;pointer-events:none;font-variant-numeric:tabular-nums;box-shadow:0 .3em .7em -.5em rgba(23,32,51,.4)}
  .fdk-xy .hit{position:absolute;top:-2.1em;bottom:0;border-radius:.6em}
  .fdk-xy .hit:hover{background:color-mix(in srgb,var(--fk) 6%,transparent)}
  .fdk-xy .wb{left:22%;right:22%;border-radius:.35em}
  .fdk-xy .wb.tot{left:17%;right:17%}
  .fdk-xy .wb.mu{background:repeating-linear-gradient(135deg,#b6bfcb 0 .35em,#d5dbe3 .35em .7em)}
  .fdk-xy .cn{position:absolute;left:78%;width:44%;height:0;border-top:1.5px dashed #b9c2cf}
  .fdk-xy .wl{position:absolute;left:50%;transform:translateX(-50%);font-size:.9em;font-weight:600;white-space:nowrap;color:var(--ink);font-variant-numeric:tabular-nums}
  .fdk-xy .wl .k{display:none}
  .fdk-ch.wf .fdk-xy .xl b{font-size:.92em;font-weight:500;color:var(--mute)}

  /* ---------- ผีเสื้อ: รับซ้าย / จ่ายขวา ---------- */
  .fdk-bf{display:flex;flex-direction:column}
  .fdk-bf .hd,.fdk-bf .rw{display:grid;grid-template-columns:minmax(0,1fr) 11em minmax(0,1fr) 10em;column-gap:1.2em;align-items:center}
  .fdk-bf .hd{padding:0 .5em .5em;border-bottom:1px solid var(--line);font-size:.9em;font-weight:500;color:var(--faint)}
  .fdk-bf .hd .l,.fdk-bf .hd .n{text-align:right} .fdk-bf .hd .m{text-align:center}
  .fdk-bf .rw{padding:.95em .5em;border-radius:.8em}
  .fdk-bf .rw + .rw{border-top:1px dashed #e9ecf1}
  .fdk-bf .rw.clk:hover{background:var(--tint)}
  .fdk-bf .sd{display:flex;flex-direction:column;gap:.4em;min-width:0}
  .fdk-bf .sd.l{align-items:flex-end}
  .fdk-bf .sd b{font-size:1.12em;font-weight:600;font-variant-numeric:tabular-nums;color:var(--navy);white-space:nowrap}
  .fdk-bf .tr{display:flex;width:100%;height:1em;border-radius:.5em;background:#eff1f5}
  .fdk-bf .sd.l .tr{justify-content:flex-end}
  .fdk-bf .tr i{display:block;height:100%;min-width:0;border-radius:.5em;background:var(--c);animation:fdkClipX .8s cubic-bezier(.2,.7,.2,1) backwards}
  .fdk-bf .sd.l .tr i{animation-name:fdkClipXL}
  @keyframes fdkClipXL{from{clip-path:inset(0 0 0 100%)}to{clip-path:inset(0 0 0 0)}}
  .fdk-bf .md{text-align:center;font-weight:600;font-size:1.08em;color:var(--ink);line-height:1.3;overflow-wrap:anywhere}
  .fdk-bf .nt{text-align:right;font-size:1.15em;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--navy)}
  .fdk-bf .nt.neg{color:var(--neg)}

  /* ---------- โดนัท + รายการ ---------- */
  .fdk-dg{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr);gap:1.3em;flex:1 0 auto;align-items:stretch}
  .fdk-ch.dn{justify-content:center;min-height:20em}
  .fdk-ch.dn .dnw{position:relative;flex:1 1 0;min-height:15em}
  .fdk-ch.dn svg{position:absolute;inset:0;width:100%;height:100%}
  /* ★ POG: ภาพเคลื่อนไหว (ผู้ใช้ขอ 2026-12-17 "กราฟวงกลมวิ่ง" / "กราฟเส้นวิ่ง" / "อยากให้มีอนิเมชั่น") — เล่นทุกครั้งที่มาถึงหน้า
     โดนัท = วาดวนตามเข็มนาฬิกาทีละก้อน (--d0 เริ่ม · --d1 ยาวตามสัดส่วน) · เส้น = วาดจากซ้ายไปขวา จุดโผล่ตามเส้น · ป้ายสูงสุดโผล่ท้าย
     ความเร็ว: ผู้ใช้ขอให้ "ไหลเร็วกว่านั้นหน่อย" → โดนัทวนจบ ~0.7 วิ · เส้นจบ ~0.75 วิ · ตัวเลขบนสไลด์นับ 0.75 วิ (เดิม 1.25 / 1.4 / 1.1)
     ตัวเลขใหญ่บนสไลด์นับขึ้น (fdkMotion)
     การ์ดแผงซ้าย "เงินสดปลายงวด" = มีแค่เส้นแสงวิ่งผ่านเป็นระยะ แบบการ์ดในหน้า (edShine ใน page_cashflow_present.jsx) — อย่างอื่นนิ่งหมด
     — ผู้ใช้ทัก 2026-12-17 สามรอบ: ไม่เอาวงกลมลอย · "เอาอนิเมชั่นออกให้หมด" (เฉพาะการ์ด) · "อยากเส้นๆ วิ่งๆ แบบนี้แทน"
       ⇒ ห้ามใส่ตัวเลขนับขึ้น / เรืองแสง / แถบกิจกรรมไหลเข้า / วงกลมขยับ ที่การ์ดนี้อีก
     PDF (.fdk-pg) และเครื่องที่ตั้ง "ลดการเคลื่อนไหว" ไม่เล่น (กฎเดิมของ Benya ด้านล่าง) */
  .fdk-ch.dn circle{transition:opacity .15s;animation:fdkDash var(--d1,.6s) linear var(--d0,0s) backwards}
  @keyframes fdkDash{from{stroke-dasharray:0 100}}
  .fdk-xy .pt{animation:fdkPt .3s cubic-bezier(.2,.7,.3,1.5) var(--dl,0s) backwards}
  @keyframes fdkPt{from{transform:translate(-50%,50%) scale(0);opacity:0}}
  .fdk-xy .pk{animation:fdkPk .35s ease-out .8s backwards}
  @keyframes fdkPk{from{opacity:0;transform:translate(-50%,.6em)}}
  .fdk-tot::before{content:"";position:absolute;top:0;left:0;width:38%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.22),transparent);pointer-events:none;transform:translateX(-130%) skewX(-16deg);animation:fdkShine 3.4s ease-in-out infinite}
  @keyframes fdkShine{0%{transform:translateX(-130%) skewX(-16deg)}60%,100%{transform:translateX(330%) skewX(-16deg)}}
  .fdk.fdk-pg .fdk-tot::before{animation:none;display:none}
  @media (prefers-reduced-motion: reduce){ .fdk .fdk-tot::before{animation:none;display:none} }
  .fdk-ch.dn circle[data-act]{cursor:pointer}
  .fdk-ch.dn circle[data-act]:hover{opacity:.78}
  .fdk-ch.dn .ctr{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;text-align:center;line-height:1.2}
  .fdk-ch.dn .ctr span{font-size:.95em;color:var(--mute)}
  .fdk-ch.dn .ctr b{font-size:2.05em;font-weight:600;color:var(--navy);font-variant-numeric:tabular-nums}
  .fdk-ch.dn .ctr small{font-size:.9em;color:var(--faint)}
  .fdk-ch.lg{gap:0;justify-content:flex-start}
  .fdk-ch.lg .lh,.fdk-ch.lg .lr{display:grid;grid-template-columns:1em minmax(0,1fr) 10.2em 4.8em;column-gap:.8em;align-items:center}
  .fdk-ch.lg .lh{padding:0 .4em .5em;border-bottom:1px solid var(--line);margin-bottom:.15em;font-size:.9em;font-weight:500;color:var(--faint)}
  .fdk-ch.lg .lh .n{text-align:right}
  .fdk-ch.lg .lr{min-height:2.6em;padding:.38em .4em;border-radius:.7em}
  .fdk-ch.lg .lr + .lr{border-top:1px dashed #e9ecf1}
  .fdk-ch.lg .lr.clk:hover{background:var(--tint)}
  .fdk .sw{display:block;width:.95em;height:.95em;border-radius:.3em;background:var(--c)}
  .fdk-ch.lg .nm{display:flex;flex-wrap:wrap;align-items:baseline;column-gap:.6em;min-width:0;line-height:1.3}
  .fdk-ch.lg .nm b{font-weight:600;color:var(--ink);overflow-wrap:anywhere}
  .fdk-ch.lg .nm small{font-size:.82em;color:var(--faint);overflow-wrap:anywhere}
  .fdk-ch.lg .amt{text-align:right;font-size:1.08em;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--navy)}
  .fdk-ch.lg .pc{text-align:right;font-size:.9em;color:var(--mute);font-variant-numeric:tabular-nums}

  /* ---------- แท่งเทียบค่าเฉลี่ย ---------- */
  .fdk-bul .hd,.fdk-bul .rw{display:grid;grid-template-columns:2.2em minmax(0,1fr) 9.3em 9.3em 9.3em 4.4em;column-gap:.85em;align-items:center;padding:0 .4em}
  .fdk-bul .hd{padding-bottom:.5em;border-bottom:1px solid var(--line);margin-bottom:.15em;font-size:.9em;font-weight:500;color:var(--faint)}
  .fdk-bul .hd .n{text-align:right}
  .fdk-bul .rw{min-height:2.9em;padding-top:.45em;padding-bottom:.45em;border-radius:.7em}
  .fdk-bul .rw + .rw{border-top:1px dashed #e9ecf1}
  .fdk-bul .rw.clk:hover{background:var(--tint)}
  .fdk-bul .no{justify-self:center;display:inline-flex;align-items:center;justify-content:center;width:1.9em;height:1.7em;border-radius:.5em;font-size:.88em;font-weight:600;color:var(--fk);background:var(--tint)}
  .fdk-bul .mn{display:flex;flex-direction:column;gap:.35em;min-width:0}
  .fdk-bul .nm{display:flex;flex-wrap:wrap;align-items:baseline;column-gap:.6em;line-height:1.3}
  .fdk-bul .nm b{font-weight:600;color:var(--ink);overflow-wrap:anywhere}
  .fdk-bul .nm small{font-size:.82em;color:var(--faint)}
  .fdk-bul .tr{position:relative;height:.8em;border-radius:.4em;background:#eff1f5}
  .fdk-bul .tr .bar{position:absolute;left:0;top:0;bottom:0;border-radius:.4em;background:var(--c);animation:fdkClipX .8s cubic-bezier(.2,.7,.2,1) backwards}
  .fdk-bul .tr .tk{position:absolute;top:-.35em;bottom:-.35em;width:.22em;margin-left:-.11em;border-radius:.1em;background:var(--navy);box-shadow:0 0 0 2px #fff}
  .fdk-bul .amt{text-align:right;font-size:1.05em;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--navy)}
  .fdk-bul .amt.lnk{cursor:pointer;text-decoration:underline dotted;text-underline-offset:.3em;text-decoration-thickness:.08em;border-radius:.4em;padding:.15em .3em;margin:-.15em -.3em}
  .fdk-bul .amt.lnk:hover{background:#fff;color:var(--fk);box-shadow:0 0 0 1px #d5e0ee}
  .fdk-avg{margin:0 0 1em;padding:.8em 1em;border-radius:.9em;background:#f6f9fd;border:1px solid #e3ebf5;line-height:1.6}
  .fdk-avg b{font-variant-numeric:tabular-nums}
  .fdk-avgt tr.z td{color:#9aa6b8}
  .fdk-avgt tr.avg td{font-weight:800;background:color-mix(in srgb,#f59e0b 12%,#fff);border-top:1px solid #f3d9a6}
  .fdk-avgt tbody tr.clk{cursor:pointer}
  .fdk-avgt tbody tr.clk:hover td{background:#f6f9fd}
  .fdk-bul .amt.mu{color:var(--mute);font-weight:500}
  .fdk-bul .amt.up{color:#b45309}
  .fdk-bul .pc{text-align:right;font-size:.9em;font-weight:600;color:#b45309}

  /* ---------- ตารางสี (รายการ × เดือน) ---------- */
  .fdk-hm .hh,.fdk-hm .hr{display:grid;grid-template-columns:var(--gtc);column-gap:.3em;align-items:center}
  .fdk-hm .hh{padding:0 .35em .45em;border-bottom:1px solid var(--line);margin-bottom:.25em;font-size:.86em;font-weight:500;color:var(--faint);text-align:center}
  .fdk-hm .hh > :first-child{text-align:left} .fdk-hm .hh .n{text-align:right}
  .fdk-hm .hr{padding:.17em .35em;border-radius:.6em}
  .fdk-hm .hr.clk:hover{background:var(--tint)}
  .fdk-hm .nm{display:flex;flex-direction:column;min-width:0;line-height:1.25;padding-right:.4em}
  .fdk-hm .nm b{font-weight:600;font-size:.96em;color:var(--ink);overflow-wrap:anywhere}
  .fdk-hm .nm small{font-size:.76em;color:var(--faint);overflow-wrap:anywhere}
  .fdk-hm .hc{height:2.15em;display:flex;align-items:center;justify-content:center;border-radius:.45em;font-size:.8em;font-weight:600;font-variant-numeric:tabular-nums;color:var(--ink);white-space:nowrap;overflow:hidden}
  .fdk-hm .hc.dk{color:#fff}
  .fdk-hm .hc.z{color:#c3cbd7;background:#f7f8fa}
  .fdk-hm .tt{display:flex;flex-direction:column;align-items:flex-end;gap:.25em;padding-left:.5em}
  .fdk-hm .tt b{font-size:.96em;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--navy)}
  .fdk-hm .tt i{display:block;height:.3em;border-radius:.2em;background:color-mix(in srgb,var(--fk) 55%,#fff)}

  /* ---------- บัญชีธนาคาร: แถบสัดส่วน + การ์ด ---------- */
  .fdk-sgb{display:flex;gap:2px;height:3em;border-radius:.8em;overflow:hidden}
  .fdk-sgb i{display:flex;align-items:center;justify-content:center;min-width:0;background:var(--c);color:#fff;font-style:normal;font-weight:600;font-size:.95em;white-space:nowrap;overflow:hidden;animation:fdkClipX .8s cubic-bezier(.2,.7,.2,1) backwards}
  .fdk-sgb i:hover{filter:brightness(1.07)}
  .fdk-acs{display:grid;grid-template-columns:repeat(auto-fit,minmax(16.5em,1fr));gap:1em}
  .fdk-ac{display:flex;flex-direction:column;gap:.3em;padding:1em 1.2em 1.05em;border-radius:1.15em;background:#fff;border:1px solid var(--line);box-shadow:inset 0 .28em 0 var(--c),var(--shadow);min-width:0}
  .fdk-ac:hover{background:#fbfcfe}
  .fdk-ac .h{display:flex;align-items:center;gap:.5em;min-width:0}
  .fdk-ac .h b{font-weight:600;color:var(--ink);overflow-wrap:anywhere}
  .fdk-ac .nk{font-size:.9em;color:var(--faint);overflow-wrap:anywhere}
  .fdk-ac .v{margin-top:.15em;font-size:1.95em;font-weight:600;line-height:1.2;color:var(--navy);font-variant-numeric:tabular-nums}
  .fdk-ac .u{font-size:.88em;color:var(--faint)}
  .fdk-ac .io{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:.35em .6em;margin-top:.5em;padding-top:.55em;border-top:1px dashed #e9ecf1;font-size:.92em;color:var(--mute)}
  .fdk-ac .io .tr{height:.5em;border-radius:.3em;background:#eff1f5;display:flex}
  .fdk-ac .io .tr i{display:block;min-width:.3em;border-radius:.3em;background:var(--c)}
  .fdk-ac .io b{font-weight:600;color:var(--navy);font-variant-numeric:tabular-nums;white-space:nowrap}

  /* ---------- งบแสดงฐานะ: แท่งซ้อน 2 ฝั่ง ---------- */
  .fdk-ch.bs{flex:1 1 0;min-height:18em}
  .fdk-bs{flex:1 1 0;min-height:13em;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr) minmax(0,1fr);gap:1.4em;align-items:stretch}
  .fdk-bs .cols{display:flex;justify-content:center;gap:10%;min-height:0}
  .fdk-bs .cw{display:flex;flex-direction:column;align-items:center;gap:.45em;width:40%;min-height:0}
  .fdk-bs .c{position:relative;flex:1 1 0;width:100%;min-height:0;border-bottom:1.5px solid #c3cbd7}
  .fdk-bs .sg{position:absolute;left:0;right:0;display:flex;align-items:center;justify-content:center;background:var(--c);box-shadow:inset 0 2px 0 #fff;color:#fff;font-style:normal;text-align:center;overflow:hidden;
    transform-origin:bottom;animation:fdkGrowS .8s cubic-bezier(.2,.7,.2,1) backwards}
  .fdk-bs .sg:last-child{border-radius:.5em .5em 0 0}
  .fdk-bs .sg span{display:flex;flex-direction:column;font-size:.85em;font-weight:500;line-height:1.25;padding:0 .3em}
  .fdk-bs .sg span b{font-size:1.15em;font-weight:700}
  .fdk-bs .sg.clk:hover{filter:brightness(1.07)}
  .fdk-bs .def{position:absolute;left:0;right:0;border:2px dashed var(--neg);border-radius:.5em;background:repeating-linear-gradient(135deg,rgba(220,38,38,.1) 0 .5em,transparent .5em 1em);display:flex;align-items:center;justify-content:center}
  .fdk-bs .def span{display:flex;flex-direction:column;align-items:center;font-size:.85em;font-weight:600;color:var(--neg);background:#fff;padding:.25em .55em;border-radius:.4em;text-align:center;line-height:1.3}
  .fdk-bs .def span b{font-size:1.1em;font-variant-numeric:tabular-nums}
  .fdk-bs .cl{display:flex;flex-direction:column;align-items:center;text-align:center;font-size:.98em;font-weight:600;color:var(--ink);line-height:1.3}
  .fdk-bs .cl small{font-size:.9em;font-weight:500;color:var(--mute);font-variant-numeric:tabular-nums}
  .fdk-bs .lgc{display:flex;flex-direction:column;justify-content:center;gap:.7em;min-width:0}
  .fdk-bs .li{display:grid;grid-template-columns:1em minmax(0,1fr);column-gap:.6em;align-items:start;padding:.3em .4em;border-radius:.6em}
  .fdk-bs .li.clk:hover{background:var(--tint)}
  .fdk-bs .li .sw{margin-top:.25em}
  .fdk-bs .li .tx{display:flex;flex-direction:column;min-width:0;line-height:1.3}
  .fdk-bs .li .tx span{color:var(--mute);font-size:.95em}
  .fdk-bs .li .tx b{font-size:1.25em;font-weight:600;color:var(--navy);font-variant-numeric:tabular-nums}
  .fdk-bs .li .tx b.neg{color:var(--neg)}
  .fdk-bs .li .tx small{font-size:.82em;color:var(--faint)}

  /* ---------- มาตรวัด / เรดาร์ / จุดคุ้มทุน ---------- */
  .fdk-ch.gg .ggw{position:relative;flex:1 1 0;min-height:8.5em}
  .fdk-ch.gg svg,.fdk-ch.rd svg{position:absolute;inset:0;width:100%;height:100%}
  .fdk-ch.rd svg{overflow:visible}
  .fdk-ch.gg svg path + path{animation:fdkFade .7s ease-out backwards}
  .fdk-hs{display:grid;grid-template-columns:minmax(0,1.85fr) minmax(0,1fr);gap:1.3em;flex:1 0 auto;min-height:24em}
  .fdk-hs .col{display:flex;flex-direction:column;gap:1em;min-width:0}
  .fdk-hs .col > .gg{flex:1 1 0;min-height:13em} .fdk-hs .col > .hls{flex:none}
  .fdk-ch.rd .rdw{position:relative;flex:1 1 0;min-height:17em}
  .fdk-ch.rd .rl{cursor:pointer}
  .fdk-ch.rd .rl:hover text{text-decoration:underline}
  .fdk-ch.hls{gap:0;padding-top:.5em;padding-bottom:.5em}
  .fdk-ch .hl{display:grid;grid-template-columns:1em minmax(0,1fr) 5em 2.2em;column-gap:.7em;align-items:center;padding:.48em .35em;border-radius:.6em}
  .fdk-ch .hl + .hl{border-top:1px dashed #e9ecf1}
  .fdk-ch .hl:hover{background:var(--tint)}
  .fdk-ch .hl .nm{display:flex;flex-direction:column;min-width:0;line-height:1.3}
  .fdk-ch .hl .nm b{font-weight:600;color:var(--ink);overflow-wrap:anywhere}
  .fdk-ch .hl .nm small{font-size:.82em;color:var(--faint)}
  .fdk-ch .hl .br{height:.5em;border-radius:.3em;background:#eff1f5;display:flex}
  .fdk-ch .hl .br i{display:block;border-radius:.3em;background:var(--c)}
  .fdk-ch .hl .v{text-align:right;font-size:1.2em;font-weight:700;font-variant-numeric:tabular-nums}
  .fdk-be{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:1.3em;flex:1 0 auto;min-height:15em}
  .fdk-be .fdk-ch{justify-content:center}
  .fdk-pair{display:flex;flex-direction:column;gap:.9em;margin:.4em 0 .3em}
  .fdk-pair .pr{display:grid;grid-template-columns:11em minmax(0,1fr) 9.5em;column-gap:.9em;align-items:center}
  .fdk-pair .nm{color:var(--mute);line-height:1.3}
  .fdk-pair .tr{display:flex;height:1em;border-radius:.5em;background:#eff1f5}
  .fdk-pair .tr i{display:block;border-radius:.5em;background:var(--c);animation:fdkClipX .8s cubic-bezier(.2,.7,.2,1) backwards}
  .fdk-pair b{text-align:right;font-size:1.1em;font-weight:600;font-variant-numeric:tabular-nums;color:var(--navy);white-space:nowrap}

  /* ---------- ตาราง ---------- (กันสไตล์ตารางกลางของแอป: table 12.5px nowrap · th ตัวพิมพ์ใหญ่/sticky) */
  .fdk table{white-space:normal}
  .fdk .fdk-tbl th,.fdk .fdk-ptbl th{letter-spacing:0;text-transform:none}
  .fdk .fdk-tbl th{position:static}
  .fdk-tbl{width:100%;border-collapse:separate;border-spacing:0;table-layout:fixed;font-size:1.06em;background:#fff;border:1px solid var(--line);border-radius:1em;overflow:hidden}
  .fdk-tbl th{font-weight:600;color:#6b7b95;text-align:left;padding:.6em .85em;border-bottom:1px solid #dfe7f1;font-size:.9em;background:#f8fafd}
  .fdk-tbl td{padding:.46em .85em;border-bottom:1px solid #eef2f7;vertical-align:top;overflow-wrap:anywhere}
  .fdk-tbl .n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;overflow-wrap:normal}
  .fdk-tbl td.ind{padding-left:2em;color:#33476a}
  .fdk-tbl td.nw{white-space:nowrap;overflow-wrap:normal;color:#6b7b95;font-variant-numeric:tabular-nums}
  .fdk-tbl tr.sec td{background:#f1f6fc;font-weight:700;color:#1d3a66}
  .fdk-tbl tr.hd2 td{font-weight:600;color:#4b5d7c;padding-left:1.4em}
  .fdk-tbl tr.sub td{font-weight:700;background:#fbfcfe}
  .fdk-tbl tr.tot td{font-weight:800;background:color-mix(in srgb,var(--fk) 8%,#fff);border-top:1px solid color-mix(in srgb,var(--fk) 25%,#e3eaf3)}
  .fdk-tbl tr.big td{font-size:1.12em}
  .fdk-tbl tr:last-child td{border-bottom:none}
  .fdk-tbl tr.clk:hover td{background:#eef5ff}
  .fdk-tbl .b{font-weight:700}

  /* ---------- สรุป ---------- */
  .fdk-sum{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:1.4em;align-items:start}
  .fdk-sum .col{display:flex;flex-direction:column;gap:1em;min-width:0}
  .fdk-sum .lead{font-size:1.3em;line-height:1.55;font-weight:500;color:var(--ink);padding:1.05em 1.35em;border-radius:1.15em;background:#fff;border:1px solid var(--line);box-shadow:inset .25em 0 0 var(--fk),var(--shadow)}
  .fdk-sum .lead b{color:var(--fk);font-variant-numeric:tabular-nums}
  .fdk-bus{display:flex;flex-direction:column;padding:.35em 1.35em;border-radius:1.15em;background:#fff;border:1px solid var(--line);box-shadow:var(--shadow)}
  .fdk-bu{display:flex;gap:.7em;align-items:flex-start;font-size:1.13em;line-height:1.45;padding:.62em 0}
  .fdk-bu + .fdk-bu{border-top:1px dashed #e9ecf1}
  .fdk-bu svg.lucide{flex:none;width:1.25em;height:1.25em;margin-top:.12em}
  .fdk-bu.good svg{color:#16a34a} .fdk-bu.bad svg{color:#dc2626} .fdk-bu.warn svg{color:#d97706}
  .fdk-rcs{display:flex;flex-direction:column;gap:.5em;padding:1.05em 1.35em;border-radius:1.15em;background:color-mix(in srgb,var(--acc) 7%,#fff);border:1px solid color-mix(in srgb,var(--acc) 28%,#fff)}
  .fdk-rcs .h{display:flex;gap:.5em;align-items:center;font-weight:600;color:color-mix(in srgb,var(--acc) 60%,#3b1a06);font-size:1.12em}
  .fdk-rc{display:flex;gap:.7em;font-size:1.07em;line-height:1.45}
  .fdk-rc .n{flex:none;width:1.6em;height:1.6em;border-radius:.5em;background:var(--acc);color:#fff;font-weight:600;display:inline-flex;align-items:center;justify-content:center;font-size:.85em}
  .fdk-figs{display:flex;flex-direction:column;padding:1.05em 1.35em .95em;border-radius:1.15em;background:#fff;border:1px solid var(--line);box-shadow:var(--shadow)}
  .fdk-figs .h{font-weight:600;color:var(--navy);font-size:1.2em;margin-bottom:.4em}
  .fdk-figs .fg{display:flex;justify-content:space-between;gap:1em;padding:.5em 0;font-size:1.1em;min-width:0}
  .fdk-figs .fg + .fg{border-top:1px dashed #e9ecf1}
  .fdk-figs .fg span{color:var(--mute)} .fdk-figs .fg b{font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--navy)}
  .fdk-figs .fg b.neg{color:var(--neg)}
  .fdk-figs .fg.clk:hover{background:var(--tint)}
  .fdk-nextdeck{padding:.8em 1.2em !important;border-radius:.85em !important;background:var(--fk) !important;color:#fff !important;font-weight:600;font-size:1.12em !important;text-align:center !important;box-shadow:0 .7em 1.4em -.8em color-mix(in srgb,var(--fk) 80%,transparent)}

  /* ---------- เรื่องแจ้งผู้บริหาร ---------- */
  .fdk-media{height:100%;display:flex;flex-direction:column;gap:.6em;min-height:0}
  .fdk-mbox{flex:1 1 0;min-height:0;display:flex;align-items:center;justify-content:center;border-radius:1em;background:#fff;border:1px solid var(--line);overflow:hidden}
  .fdk-mimg{max-width:100%;max-height:100%;object-fit:contain;display:block}
  .fdk-mcap{font-size:1.1em;color:#33476a;padding:.5em .9em;border-radius:.8em;background:#fff;border:1px solid var(--line)}
  .fdk-tslide{height:100%;display:flex;flex-direction:column;justify-content:center;gap:.8em;padding:2em}
  .fdk-tslide .n{font-size:1.4em;color:var(--sc,var(--fk));font-weight:600}
  .fdk-tslide h2{margin:0;font-size:3.4em;line-height:1.25;font-weight:600;overflow-wrap:anywhere}
  .fdk-tslide p{margin:0;font-size:1.5em;color:#4b5d7c;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}

  /* ---------- หน้าต่างรายละเอียด ---------- */
  .fdk-pophost:empty{display:none}
  .fdk-pop{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;padding:3em;background:rgba(19,40,74,.32)}
  .fdk-pop-c{width:min(78em,100%);max-height:100%;display:flex;flex-direction:column;background:#fff;border-radius:1.4em;box-shadow:0 2em 5em -1.5em rgba(19,40,74,.55);overflow:hidden}
  .fdk-pop-h{display:flex;justify-content:space-between;align-items:flex-start;gap:1em;padding:1.2em 1.5em;border-bottom:1px solid #e8eef6}
  .fdk-pop-h b{display:block;font-size:1.6em;font-weight:600;line-height:1.3}
  .fdk-pop-h small{display:block;font-size:1.02em;color:var(--mu);margin-top:.2em;line-height:1.45}
  .fdk-pop-h .x{flex:none;width:2.4em;height:2.4em;border-radius:.7em !important;border:1px solid #d5e0ee !important;text-align:center !important;font-size:1.1em}
  .fdk-pop-h .x:hover{background:#f1f6fc !important}
  .fdk-pop-b{padding:1em 1.5em 1.4em;overflow:auto;font-size:1.05em}
  .fdk-p2{display:grid;grid-template-columns:repeat(auto-fit,minmax(24em,1fr));gap:1.2em}
  .fdk-p2 h4{margin:0 0 .4em;font-size:1.1em}
  .fdk-ptbl{width:100%;border-collapse:collapse;font-size:1em}
  .fdk-ptbl th{text-align:left;font-weight:600;color:#6b7b95;font-size:.9em;padding:.5em .7em;border-bottom:1px solid #dfe7f1;position:sticky;top:-1em;background:#fff}
  .fdk-ptbl td{padding:.45em .7em;border-bottom:1px solid #eef2f7;vertical-align:top;overflow-wrap:anywhere}
  .fdk-ptbl .n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
  .fdk-ptbl td.nw{white-space:nowrap;overflow-wrap:normal}
  .fdk-txt td.fdk-tnote{width:100%;min-width:14em}
  .fdk-txt tr.fdk-tsec td{background:#f3f7fc;font-weight:600;color:#1c2b46;border-top:1px solid #dfe7f1;padding-top:.65em}
  .fdk-txt tr.fdk-tsec{scroll-margin-top:2.6em}
  .fdk-txt tr.fdk-tsec small,.fdk-ph small{font-weight:400;color:var(--mu);font-size:.85em;margin-left:.6em}
  .fdk-ph{margin:0 0 .45em;font-size:1.1em}
  .fdk-ptbl + .fdk-ph{margin-top:1.5em}
  .fdk-subt tbody tr{cursor:pointer}
  .fdk-subt tbody tr:hover td{background:#f6f9fd}
  .fdk-sbar{display:block;height:.3em;margin-top:.35em;border-radius:1em;background:#edf1f7;overflow:hidden}
  .fdk-sbar i{display:block;height:100%;border-radius:inherit;background:var(--fk)}
  .fdk-ptbl tfoot td{font-weight:700;border-top:2px solid #dfe7f1;background:#fafcff}
  .fdk-ptbl tr.sub td{font-weight:700;background:#fafcff} .fdk-ptbl tr.tot td{font-weight:800;background:color-mix(in srgb,var(--fk) 8%,#fff)}
  .fdk-ptbl.kv td:first-child{width:28%;color:#4b5d7c} .fdk-ptbl.kv tr.hl td{background:color-mix(in srgb,var(--fk) 7%,#fff)}
  .fdk-pnote{margin-top:.6em;font-size:.95em;color:var(--mu)}
  .fdk-toast{position:absolute;left:50%;bottom:2.2em;transform:translateX(-50%);z-index:6;padding:.7em 1.4em;border-radius:999px;background:#13284a;color:#fff;font-size:1.1em;box-shadow:0 1em 2em -1em rgba(19,40,74,.6);opacity:0;pointer-events:none;transition:opacity .2s;max-width:80%;text-align:center}
  .fdk-toast.on{opacity:1}

  /* ---------- จอแนวตั้ง / จอเล็ก ---------- */
  @media (max-aspect-ratio: 1/1){
    .fdk:not(.fdk-pg){grid-template:auto minmax(0,1fr) / 100%;font-size:min(2.45vw,1.45vh)}
    .fdk:not(.fdk-pg) .fdk-l{flex-direction:row;flex-wrap:wrap;gap:.7em 1em;padding:1em 1.2em .9em;border-right:none;border-bottom:1px solid #dfe7f1;max-height:46vh}
    .fdk:not(.fdk-pg) .fdk-id,.fdk:not(.fdk-pg) .fdk-tot,.fdk:not(.fdk-pg) .fdk-nav,.fdk:not(.fdk-pg) .fdk-ctl,.fdk:not(.fdk-pg) .fdk-f,.fdk:not(.fdk-pg) .fdk-split,.fdk:not(.fdk-pg) .fdk-share{flex:1 1 100%}
    .fdk:not(.fdk-pg) .fdk-tot .v{font-size:3em}
    .fdk:not(.fdk-pg) .fdk-per{flex:0 1 auto}
    .fdk:not(.fdk-pg) .fdk-split{margin-bottom:0}
    .fdk:not(.fdk-pg) .fdk-tot .s{grid-template-columns:repeat(auto-fit,minmax(13em,1fr));column-gap:2em}
    .fdk:not(.fdk-pg) .fdk-nav{flex-direction:row;overflow-x:auto;gap:.35em;padding-bottom:.2em}
    .fdk:not(.fdk-pg) .fdk-nav .fdk-nb{flex:none;width:auto;grid-template-columns:.7em auto;white-space:nowrap}
    .fdk:not(.fdk-pg) .fdk-nav .fdk-nb .a{display:none}
    .fdk:not(.fdk-pg) .fdk-ctl{margin-top:0}
    .fdk:not(.fdk-pg) .fdk-r{padding:1.2em 1.2em 1em}
    .fdk:not(.fdk-pg) .fdk-foot .hint{display:none}
    .fdk:not(.fdk-pg) .fdk-cards.c3,.fdk:not(.fdk-pg) .fdk-cards.c4{grid-template-columns:repeat(auto-fit,minmax(15em,1fr))}
    .fdk:not(.fdk-pg) .fdk-eq{grid-template-columns:minmax(0,1fr)}
    .fdk:not(.fdk-pg) .fdk-eq .op{justify-content:center;font-size:1.4em}
    .fdk:not(.fdk-pg) .fdk-sum{grid-template-columns:minmax(0,1fr)}
    .fdk:not(.fdk-pg) .fdk-bl .hd,.fdk:not(.fdk-pg) .fdk-br{grid-template-columns:1.9em minmax(0,1fr) 9.5em 4.6em;column-gap:.6em}
    .fdk:not(.fdk-pg) .fdk-bl.cum .hd,.fdk:not(.fdk-pg) .fdk-bl.cum .fdk-br{grid-template-columns:1.9em minmax(0,1fr) 9.5em 4.2em 3.8em}
    .fdk:not(.fdk-pg) .fdk-mixg{grid-template-columns:minmax(0,1fr)}
    .fdk:not(.fdk-pg) .fdk-gauge .fdk-side{height:auto;overflow:visible}   /* การ์ดสรุปอยู่ใต้ตาราง → นับความสูงตอนแบ่งหน้าด้วย */
    .fdk:not(.fdk-pg) .fdk-cover .stats{grid-template-columns:repeat(2,minmax(0,1fr))}
    .fdk:not(.fdk-pg) .fdk-cover h1{font-size:3.4em}
    .fdk:not(.fdk-pg) .fdk-cover .top{max-width:100%}
    .fdk:not(.fdk-pg) .fdk-seg{flex:1 1 auto}
    .fdk:not(.fdk-pg) .fdk-pop{padding:1em}
    .fdk:not(.fdk-pg) .fdk-dg,.fdk:not(.fdk-pg) .fdk-hs,.fdk:not(.fdk-pg) .fdk-be{grid-template-columns:minmax(0,1fr)}
    .fdk:not(.fdk-pg) .fdk-bs{grid-template-columns:minmax(0,1fr) minmax(0,1.3fr) minmax(0,1fr);gap:.8em}
    .fdk:not(.fdk-pg) .fdk-bf .hd,.fdk:not(.fdk-pg) .fdk-bf .rw{grid-template-columns:minmax(0,1fr) 7em minmax(0,1fr) 7.5em;column-gap:.6em}
    .fdk:not(.fdk-pg) .fdk-bul .hd,.fdk:not(.fdk-pg) .fdk-bul .rw{grid-template-columns:1.9em minmax(0,1fr) 7.6em 7.6em 7.6em 3.8em;column-gap:.5em}
    .fdk:not(.fdk-pg) .fdk-pair .pr{grid-template-columns:8em minmax(0,1fr) 8em}
    .fdk:not(.fdk-pg) .fdk-xy{grid-template-columns:3.6em minmax(0,1fr)}
    .fdk:not(.fdk-pg) .fdk-xy .wl .f{display:none} .fdk:not(.fdk-pg) .fdk-xy .wl .k{display:inline}
  }
  @media (prefers-reduced-motion: reduce){ .fdk *{animation:none !important;transition:none !important} }

  /* ---------- PDF (1600×900 · 1 สไลด์ต่อหน้า) ---------- */
  .fdk-print{position:fixed;left:-40000px;top:0;width:1600px;pointer-events:none}
  .fdk.fdk-pg{position:relative;inset:auto;z-index:auto;width:1600px;height:900px;font-size:16px;overflow:hidden}
  .fdk.fdk-pg.measure{position:absolute;left:0;top:0;visibility:hidden}
  .fdk.fdk-pg .fdk-body{overflow:hidden}
  .fdk.fdk-pg *{animation:none !important;transition:none !important}
  .fdk.fdk-pg .fdk-ctl .pg{text-align:left}
  @page fdkslide{size:1600px 900px;margin:0}
  @media print{
    /* สไตล์พิมพ์กลางของแอปบังคับ table 10px / th สีน้ำเงิน ด้วย !important — สไลด์ใช้ขนาดของตัวเอง */
    body.fdk-printing .fdk .fdk-tbl{font-size:1.06em !important}
    body.fdk-printing .fdk .fdk-tbl td{padding:.46em .85em !important}
    body.fdk-printing .fdk .fdk-tbl th{padding:.6em .85em !important;background:#f8fafd !important;color:#6b7b95 !important;border-bottom:1px solid #dfe7f1 !important}
    body.fdk-printing .fdk .fdk-tbl td.ind{padding-left:2em !important}
    body.fdk-printing .fdk .fdk-tbl tr.hd2 td{padding-left:1.4em !important}
    body.fdk-printing > *:not(.fdk-print){display:none !important}
    body.fdk-printing{margin:0 !important;background:#fff !important;overflow:visible !important}
    body.fdk-printing .fdk-print{position:static !important;left:auto !important;width:auto !important}
    body.fdk-printing .fdk.fdk-pg{page:fdkslide;break-after:page;page-break-after:always;break-inside:avoid}
    body.fdk-printing .fdk.fdk-pg:last-child{break-after:auto;page-break-after:auto}
  }
  `;
  document.head.appendChild(s);
}

/* ★ POG: ทางเข้าเดียวจากหน้า — CfDeck.open() (ปุ่มสไลด์นำเสนอ) · CfDeck.close(true) ตอนออกจากหน้า */
window.CfDeck = { open: fdkOpen, close: fdkClose, isOpen: () => !!_fdk };
})();
