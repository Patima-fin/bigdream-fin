// 4 data-management CRUD pages: forecast entries / bank / PS notes / payables.
// Globals: React, Modal, Icon, Badge, KpiTile, fmtNum, fmtMoney, fmtDate, useToasts, ForecastEntryModal

const { useState: dxState, useMemo: dxMemo, useEffect: dxEffect } = React;

// username ของผู้ล็อกอินอยู่ ณ ขณะนี้ — ใช้ stamp "updatedBy" ตอนนำเข้า/แก้ไขข้อมูล
// ★ BIO เก็บ session ที่คีย์ 'bdh-session' (fork นี้ใช้ bio-*) — เดิมอ่าน 'wtp-session'
//   ที่ติดมาจาก Water POG จึงได้ค่าว่างเสมอ (updatedBy/ผู้บันทึกไม่เคยถูกบันทึก)
function dxCurrentUsername() {
  try {
    const s = JSON.parse(localStorage.getItem('bdh-session') || localStorage.getItem('wtp-session') || 'null');
    return (s && s.username) || '';
  } catch (_) { return ''; }
}
function dxFmtDateTimeTH(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const datePart = d.toLocaleDateString('th-TH-u-ca-gregory', { day: 'numeric', month: 'short', year: 'numeric' });
  const timePart = d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  return `${datePart} ${timePart} น.`;
}
// stamp ผู้แก้ไข + เวลา ลงในแถว — BIO เก็บทั้งแถวเป็น JSONB (data) ใน Supabase
// ฟิลด์ updatedBy/updatedAt จึงติดไปกับแถวได้เลย ไม่ต้องแก้ schema/backend
function dxStampMeta(row) {
  return { ...row, updatedBy: dxCurrentUsername(), updatedAt: new Date().toISOString() };
}

// ── แบนเนอร์ "อัปเดตล่าสุดเมื่อไหร่ / โดยใคร" — คำนวณจากแถวในหน่วยความจำ
//   (BIO = Supabase โหลดทั้งชุดมาแล้ว) หาแถวที่ updatedAt ใหม่สุด ────────────────
function DataFreshnessBadge({ rows }) {
  const info = dxMemo(() => {
    if (!Array.isArray(rows)) return null;
    let best = null;
    for (const r of rows) {
      const t = r && r.updatedAt;
      if (!t) continue;
      if (!best || String(t) > String(best.updatedAt)) best = r;
    }
    return best ? { updatedAt: best.updatedAt, updatedBy: best.updatedBy || null } : null;
  }, [rows]);

  if (!info || !info.updatedAt) return null;
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5,
      color: 'var(--ink-500)', background: 'var(--ink-100)',
      border: '1px solid var(--ink-200)', borderRadius: 999, padding: '4px 10px', marginTop: 6,
    }}>
      <Icon name="daily" size={13} />
      อัปเดตล่าสุด {dxFmtDateTimeTH(info.updatedAt)}
      {info.updatedBy ? <> · โดย <strong style={{ color: 'var(--ink-700)' }}>{info.updatedBy}</strong></> : null}
    </div>
  );
}

// ─── Generic CRUD page ────────────────────────────────────────────────────────
function DataCrudPage({ data, setData, toast, config }) {
  // Role gating — viewer/owner can only see; staff can edit but not delete;
  // manager can do everything. Page config can downgrade further (allowDelete).
  const userCanEdit   = window.WTPAuth ? window.WTPAuth.can('canEdit')   : true;
  const userCanDelete = window.WTPAuth ? window.WTPAuth.can('canDelete') : true;
  const effectiveReadOnly = config.readOnlyRows || !userCanEdit;
  const effectiveAllowDelete = (config.allowDelete || !config.readOnlyRows) && userCanDelete;

  const [edit, setEdit] = dxState(null);
  const [view, setView] = dxState(null);  // popup for viewing row details (read-only)
  const [query, setQuery] = dxState('');
  const [filter, setFilter] = dxState('all');
  const [sortKey, setSortKey] = dxState(null);
  const [sortDir, setSortDir] = dxState('asc');
  // Bulk-select mode — off by default; user toggles ON when they want to
  // multi-select for delete/export. Hides checkbox column otherwise.
  const [bulkMode, setBulkMode] = dxState(false);
  const [selected, setSelected] = dxState(() => new Set());
  // Import modal state (generic paste/upload for any DataCrudPage)
  const [showImport, setShowImport]   = dxState(false);
  const [importText, setImportText]   = dxState('');
  const [importStats, setImportStats] = dxState(null);   // {added, changed, skipped, deleted, errors}
  const [importPreview, setImportPreview] = dxState(null);   // {added, changed, unchanged, missing} when dedupKey diff is ready
  const [deleteMissingChoice, setDeleteMissingChoice] = dxState(false);
  const [importHelpOpen, setImportHelpOpen]   = dxState(false);
  const [importPasteOpen, setImportPasteOpen] = dxState(false);
  const [importDragOver, setImportDragOver]   = dxState(false);
  const [importFileName, setImportFileName]   = dxState('');
  // ★ ด่านตรวจชนิดไฟล์ (XML EXPRESS): ป้ายบอกว่าอ่านไฟล์อะไรได้ + กล่องแดงตอนหยิบไฟล์ผิดชนิด
  const [importReportLabel, setImportReportLabel] = dxState('');    // ไฟล์ที่ผ่านด่าน → โชว์ชื่อรายงานบนพรีวิว
  const [importReject, setImportReject] = dxState(null);            // {label, hint, file} ไฟล์ที่ไม่รับ
  // Clear selection whenever the filter/search/mode changes
  dxEffect(() => { setSelected(new Set()); }, [filter, query, bulkMode]);
  // Excel-like per-column filters — { [colKey]: Set<displayValue> }
  const [colFilters, setColFilters] = dxState({});
  const [openCol, setOpenCol] = dxState(null);
  // Helper: get display value for a column (uses column config's render if applicable, else raw)
  const colDisplay = (row, colKey) => {
    const col = config.columns.find(c => c.key === colKey);
    if (!col) return String(row[colKey] ?? '—');
    const raw = row[colKey];
    if (raw == null || raw === '') return '—';
    if (col.type === 'date') return fmtDate(raw) || String(raw);
    if (col.type === 'money' || col.numeric) return fmtNum(raw, col.digits ?? 2);
    return String(raw);
  };

  // config.hideRow(row, data) → true = ซ่อนจากการแสดงผล (ไม่แตะข้อมูลในชีต — แค่ไม่โชว์)
  const rows = (data[config.dataKey] || []).filter(r => !(config.hideRow && config.hideRow(r, data)));

  const filtered = dxMemo(() => {
    let xs = rows;
    if (config.filters && config.filters.length && filter !== 'all') {
      xs = xs.filter(r => config.filterFn(r, filter));
    }
    if (query.trim()) {
      const q = query.toLowerCase();
      xs = xs.filter(r => config.searchKeys.some(k => String(r[k] || '').toLowerCase().includes(q)));
    }
    // Apply per-column filters (Excel-like)
    const activeKeys = Object.keys(colFilters).filter(k => colFilters[k] && colFilters[k].size > 0);
    if (activeKeys.length > 0) {
      xs = xs.filter(r => activeKeys.every(k => colFilters[k].has(colDisplay(r, k))));
    }
    return xs;
  }, [rows, filter, query, colFilters]);

  const sortedFiltered = dxMemo(() => {
    if (!sortKey) return filtered;
    const col = config.columns.find(c => c.key === sortKey);
    const getVal = col?.sortValue ? col.sortValue : (r) => r[sortKey];
    return [...filtered].sort((a, b) => {
      const av = getVal(a), bv = getVal(b);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === 'number' && typeof bv === 'number') return sortDir === 'asc' ? av - bv : bv - av;
      const as = String(av).toLowerCase(), bs = String(bv).toLowerCase();
      return sortDir === 'asc' ? as.localeCompare(bs, 'th') : bs.localeCompare(as, 'th');
    });
  }, [filtered, sortKey, sortDir]);

  const toggleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
  };
  const sort = { key: sortKey, dir: sortDir };

  const save = (row) => {
    const stamped = dxStampMeta(row);
    setData(d => ({
      ...d,
      [config.dataKey]: stamped.id
        ? d[config.dataKey].map(x => x.id === stamped.id ? stamped : x)
        : [{ ...stamped, id: WTPData.newId() }, ...d[config.dataKey]],
    }));
    setEdit(null);
    toast('บันทึกข้อมูลแล้ว');
  };
  const remove = (id) => {
    if (!confirm('ยืนยันการลบรายการนี้?')) return;
    setData(d => ({ ...d, [config.dataKey]: d[config.dataKey].filter(x => x.id !== id) }));
    toast('ลบรายการแล้ว');
  };

  // Bulk-delete: filter out everything currently in `selected`
  const bulkRemove = () => {
    if (selected.size === 0) return;
    if (!confirm(`ยืนยันการลบ ${selected.size} รายการที่เลือก?`)) return;
    setData(d => ({
      ...d,
      [config.dataKey]: (d[config.dataKey] || []).filter(r => !selected.has(r.id)),
    }));
    toast(`ลบแล้ว ${selected.size} รายการ`);
    setSelected(new Set());
  };

  const toggleSelectOne = (id) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // ─── Import (Template + Paste/Upload) ─────────────────────────────────────
  // Get importable fields (skip section markers; expose key + label + type)
  const importFields = dxMemo(
    () => (config.modalFields || [])
      .filter(f => f.type !== 'section' && f.key)
      .map(f => ({ key: f.key, label: f.label, type: f.type, options: f.options })),
    [config.modalFields]
  );

  // Full canonical schema keys for this entity (from emptyRow) — so import keeps
  // EVERY column the file provides, not just the curated edit-modal subset.
  const schemaKeys = dxMemo(() => Object.keys(config.emptyRow || {}), [config.emptyRow]);
  // Optional per-config synonym map: { 'หัวคอลัมน์ในไฟล์ (lowercase)': 'canonicalKey' }
  const headerAliases = dxMemo(() => {
    const out = {};
    Object.entries(config.headerAliases || {}).forEach(([k, v]) => { out[String(k).trim().toLowerCase()] = v; });
    return out;
  }, [config.headerAliases]);

  // Build a "label → key" lookup (also matches plain key). Returns { map, unmapped }.
  // map: { colIdx → canonicalKey };  unmapped: [headerText…] that matched nothing (shown to user).
  const buildHeaderMap = (headers) => {
    const map = {};
    const unmapped = [];
    headers.forEach((h, idx) => {
      const norm = String(h || '').trim();
      if (!norm) return;
      const lc = norm.toLowerCase();
      // 1) exact key match (curated form field)
      let key = (importFields.find(x => x.key === norm) || {}).key;
      // 2) exact label match
      if (!key) key = (importFields.find(x => x.label === norm) || {}).key;
      // 3) label prefix before separator (e.g. "DATE — วันที่บันทึก" vs "DATE")
      if (!key) key = (importFields.find(x => String(x.label || '').split(/[—\-—:·\(]/)[0].trim() === norm) || {}).key;
      // 4) startsWith case-insensitive (curated form field)
      if (!key) key = (importFields.find(x => x.key.toLowerCase() === lc
                                 || String(x.label||'').toLowerCase().startsWith(lc)) || {}).key;
      // 5) explicit synonym alias for this entity
      if (!key && headerAliases[lc]) key = headerAliases[lc];
      // 6) exact canonical schema key (case-insensitive) — passthrough full RAW columns
      if (!key) key = schemaKeys.find(k => k === norm || k.toLowerCase() === lc);
      if (key) map[idx] = key; else unmapped.push(norm);
    });
    return { map, unmapped };
  };

  // Detect date format from a column's sample values
  //   'MMDD' = MM/DD/YYYY (US/Excel default)  — เจอเมื่อค่าใดมี first part > 12
  //   'DDMM' = DD/MM/YYYY (Thai standard)    — default ถ้าตรวจไม่ได้
  //   'ISO'  = YYYY-MM-DD                    — already canonical
  const detectDateFormat = (samples) => {
    let ddmmHits = 0, mmddHits = 0;
    for (const s of samples) {
      if (!s) continue;
      const m = String(s).match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-]\d{2,4}$/);
      if (!m) continue;
      const a = +m[1], b = +m[2];
      // a is "first part" = day in DD/MM, month in MM/DD
      if (a > 12 && b <= 12) ddmmHits++;
      else if (b > 12 && a <= 12) mmddHits++;
      // else: both ≤ 12, ambiguous
    }
    if (mmddHits > ddmmHits) return 'MMDD';
    return 'DDMM';   // default — Thai standard, also matches DDMM auto-detection
  };

  const coerceVal = (raw, type, dateFmt) => {
    if (raw == null) return '';
    const s = String(raw).trim();
    if (s === '') return '';
    if (type === 'number') {
      // accept "1,234.56" or "-1234" or "(1234)" accounting style
      let v = s.replace(/,/g, '').replace(/[฿$\s]/g, '');
      if (/^\(.*\)$/.test(v)) v = '-' + v.slice(1, -1);
      const n = Number(v);
      return isNaN(n) ? 0 : n;
    }
    if (type === 'date') {
      // accept "2026-05-26" / "26/05/2026" / "26/5/26" / Excel serial
      if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
      const m1 = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
      if (m1) {
        let [, a, b, yy] = m1;
        // dateFmt = 'MMDD' → a=month b=day; default DDMM → a=day b=month
        let dd, mm;
        if (dateFmt === 'MMDD') { mm = a; dd = b; }
        else { dd = a; mm = b; }
        if (yy.length === 2) yy = (Number(yy) > 50 ? '19' : '20') + yy;
        // Thai Buddhist year support (e.g., 2569 → 2026)
        if (Number(yy) > 2400) yy = String(Number(yy) - 543);
        return `${yy}-${mm.padStart(2,'0')}-${dd.padStart(2,'0')}`;
      }
      // Excel serial number
      const sn = Number(s);
      if (!isNaN(sn) && sn > 20000 && sn < 80000) {
        const epoch = new Date(Date.UTC(1899, 11, 30));
        const d = new Date(epoch.getTime() + sn * 86400000);
        return d.toISOString().slice(0, 10);
      }
      return s;
    }
    return s;
  };

  // Parse TSV (Excel paste) or CSV — state machine ที่รองรับ quoted field
  //   เซลล์ที่มี delim หรือ newline ฝัง จะถูกครอบ "..." ตามมาตรฐาน RFC 4180
  //   "" ใน quote = literal "
  const parseDelimited = (text) => {
    const src = text.replace(/\r\n?/g, '\n');
    if (!src.trim()) return { headers: [], rows: [] };
    // Detect delimiter from first non-quoted segment of first line
    const firstNL = src.indexOf('\n');
    const firstLine = firstNL >= 0 ? src.slice(0, firstNL) : src;
    const delim = firstLine.includes('\t') ? '\t' : ',';

    const all = [];           // ผลลัพธ์: array ของ rows
    let row = [];             // row ที่กำลังสร้าง
    let cur = '';             // field ที่กำลังสร้าง
    let inQ = false;          // อยู่ใน quoted field?
    let fieldStarted = false; // เห็นอักขระแล้วใน field นี้?

    for (let i = 0; i < src.length; i++) {
      const c = src[i];
      if (inQ) {
        if (c === '"') {
          if (src[i + 1] === '"') { cur += '"'; i++; }   // escaped quote
          else inQ = false;
        } else {
          cur += c;   // รวม tab/newline ใน quote ลง field
        }
      } else {
        if (c === '"' && !fieldStarted) { inQ = true; fieldStarted = true; }
        else if (c === delim) { row.push(cur); cur = ''; fieldStarted = false; }
        else if (c === '\n') { row.push(cur); all.push(row); row = []; cur = ''; fieldStarted = false; }
        else { cur += c; fieldStarted = true; }
      }
    }
    // flush last field/row
    if (cur !== '' || row.length > 0) { row.push(cur); all.push(row); }
    // กรอง row ว่างทั้งบรรทัด
    const nonEmpty = all.filter(r => r.some(c => String(c).trim() !== ''));
    if (nonEmpty.length === 0) return { headers: [], rows: [] };
    const headers = nonEmpty[0].map(h => String(h).trim());
    const rows = nonEmpty.slice(1);
    return { headers, rows };
  };

  // Normalise value for diff comparison — type-aware
  //   number field: '' / null / '0' / 0 / 0.00 → 0 (ทุกตัวถือว่าเท่ากัน)
  //   string/date field: '' / null → ''
  const normCmp = (x, type) => {
    if (type === 'number') {
      if (x == null || x === '') return 0;
      if (typeof x === 'number') return isNaN(x) ? 0 : x;
      const stripped = String(x).replace(/,/g, '').replace(/[฿$\s]/g, '').trim();
      if (stripped === '') return 0;
      const n = Number(stripped);
      return isNaN(n) ? 0 : n;
    }
    if (x == null) return '';
    if (typeof x === 'number') return isNaN(x) ? '' : x;
    const s = String(x).trim();
    if (s === '') return '';
    // try numeric auto-coerce (กรณี field type ไม่ระบุแต่ค่าเป็นเลข)
    const stripped = s.replace(/,/g, '').replace(/[฿$\s]/g, '');
    if (/^-?\d+(\.\d+)?$/.test(stripped)) return Number(stripped);
    return s;
  };

  // Diff ชุด parsedRows กับ DB (ตาม dedupKey) → setImportPreview — ใช้ร่วมทั้ง path วาง/อัปโหลด (delimited)
  // และ path XML (config.xmlParser). parsedRows = object ที่ coerce type แล้ว (ทั้ง 2 path).
  const buildDiffPreview = (parsedRows, fieldByKey, blankSkipped, skippedCols) => {
    // dedupKey รับได้ทั้ง string เดี่ยว หรือ array (compound key เช่น ['PL_PV_No','AP_No'])
    const dedupKeys  = Array.isArray(config.dedupKey) ? config.dedupKey : [config.dedupKey];
    const primaryKey = dedupKeys[0];   // ใช้สำหรับ group ใน UI (เช่น PL_PV_No)
    const SEP = '|';
    const makeTuple = (r) => dedupKeys.map(k => String(r[k] ?? '').trim()).join(SEP);

    // Date scope — ถ้ามี config.scopeDateField จะคำนวณช่วงวันที่ของไฟล์ import
    // แล้ว filter DB ที่อยู่นอกช่วงทิ้ง (ไม่นับเป็น missing)
    const scopeField = config.scopeDateField;
    let dateLo = null, dateHi = null;
    if (scopeField) {
      const ds = parsedRows.map(r => String(r[scopeField] ?? '').slice(0, 10)).filter(s => /^\d{4}-\d{2}-\d{2}$/.test(s)).sort();
      if (ds.length > 0) { dateLo = ds[0]; dateHi = ds[ds.length - 1]; }
    }
    const inDateScope = (r) => {
      if (!scopeField || !dateLo || !dateHi) return true;
      const d = String(r[scopeField] ?? '').slice(0, 10);
      return d && d >= dateLo && d <= dateHi;
    };

    const existing = data[config.dataKey] || [];
    // Map<tuple, DB row[]> — รองรับ duplicates ใน DB (PV+AP เดียวกัน เกิดมาแล้วใน DB)
    const existingByTuple = new Map();
    existing.forEach(r => {
      const k = makeTuple(r);
      if (!k.replace(new RegExp(SEP, 'g'), '').trim()) return;   // empty tuple
      if (!existingByTuple.has(k)) existingByTuple.set(k, []);
      existingByTuple.get(k).push(r);
    });

    const importedTuples = new Set();
    const cat = { added: [], changed: [], unchanged: [], missing: [] };
    let noKeyCount = 0;

    parsedRows.forEach(obj => {
      const tuple = makeTuple(obj);
      const tupleClean = tuple.replace(new RegExp(SEP, 'g'), '').trim();
      if (!tupleClean) {
        noKeyCount++;
        cat.added.push({ row: obj, key: tuple, primary: '(ไม่มีเลข)' });
        return;
      }
      importedTuples.add(tuple);
      const exList = existingByTuple.get(tuple);
      if (!exList || exList.length === 0) {
        cat.added.push({ row: obj, key: tuple, primary: obj[primaryKey] || '' });
        return;
      }
      // Use first matching row (if DB has multiple, others will still appear; we match 1:1 by position)
      const ex = exList.shift();
      const diff = {};
      Object.entries(obj).forEach(([fk, v]) => {
        if (dedupKeys.includes(fk)) return;
        if (fk === 'settles') return;   // ฟิลด์ array (บิลย่อยที่จ่าย) — ไม่เทียบ diff (commit merge ...row อัปเดตให้อยู่แล้ว)
        const t = fieldByKey[fk]?.type;
        if (normCmp(ex[fk], t) !== normCmp(v, t)) {
          diff[fk] = { old: ex[fk], new: v };
        }
      });
      const item = { row: obj, existing: ex, key: tuple, primary: ex[primaryKey] || obj[primaryKey] || '' };
      if (Object.keys(diff).length === 0) {
        cat.unchanged.push(item);
      } else {
        cat.changed.push({ ...item, diff });
      }
    });

    // หา missing: tuple ใน DB (ที่อยู่ใน date scope) ที่ไม่อยู่ใน importedTuples
    // existingByTuple ยังเหลือเฉพาะ row ที่ไม่ได้ถูก match (.shift() เอาออกตอน matching)
    existingByTuple.forEach((rows, tuple) => {
      rows.forEach(r => {
        if (!inDateScope(r)) return;
        // แถวที่ต้นทางเป็นไฟล์อื่น (เช่นใบ AV จาก "ใบอนุมัติจ่าย") ไม่มีทางอยู่ในไฟล์นี้อยู่แล้ว
        // → ห้ามนับเป็น "หาย" ไม่งั้นติ๊กลบทีเดียวหายทั้งชุด
        if (config.skipMissingFn && config.skipMissingFn(r)) return;
        if (importedTuples.has(tuple)) {
          // tuple นี้มีใน import แต่ DB มีหลาย row → row ที่เกินถือเป็น duplicate (ไม่ใช่ missing) — ข้าม
          return;
        }
        cat.missing.push({ row: r, key: tuple, primary: r[primaryKey] || '' });
      });
    });

    cat.blankSkipped = blankSkipped;
    cat.noKeyCount   = noKeyCount;
    cat.skippedCols  = skippedCols;
    cat.fieldByKey   = fieldByKey;
    cat.dateRange    = (dateLo && dateHi) ? { lo: dateLo, hi: dateHi } : null;
    cat.dedupKeys    = dedupKeys;
    cat.primaryKey   = primaryKey;
    setImportPreview(cat);
    setDeleteMissingChoice(false);
    setImportStats(null);
  };

  // ── โหมด "เติมจากใบอนุมัติจ่าย" (ไฟล์ไม่มีดีเทล) ───────────────────────────────
  //   ไฟล์นี้เป็นตัวเสริม ไม่ใช่ตัวหลัก → กติกา:
  //     • ใบที่มีในระบบแล้ว (เทียบด้วยเลขที่เอกสารล้วน) = ข้าม ไม่ทับของเดิม (ใบ PS มีบิลย่อย/WHT ที่ไฟล์นี้ไม่มี)
  //     • ใบ PS ที่ยังไม่มีในระบบ = ข้ามเหมือนกัน + เตือนให้ไปลงไฟล์ PS (ถ้าเพิ่มจากที่นี่จะได้ใบไม่มีดีเทล
  //       แล้วพอลงไฟล์ PS ทีหลังจะกลายเป็นซ้ำ เพราะ dedupKey ของ PV เป็น PL_PV_No+AP_No)
  //     • ใบที่ไม่ใช่ PS (AV/AE…) ที่ยังไม่มี = เพิ่มให้ ← เหตุผลทั้งหมดของไฟล์นี้
  //   ไม่มี missing ในโหมดนี้ (ไฟล์ไม่ใช่แหล่งความจริงของทั้งตาราง)
  const buildApprovalPreview = (parsed) => {
    const rows = parsed.rows || [];
    const existing = data[config.dataKey] || [];
    const byNo = new Map();
    existing.forEach(r => {
      const k = String(r.PL_PV_No || '').trim();
      if (!k) return;
      if (!byNo.has(k)) byNo.set(k, []);
      byNo.get(k).push(r);
    });
    const cat = { added: [], changed: [], unchanged: [], missing: [] };
    const psPending = [];
    rows.forEach(obj => {
      const no = obj.PL_PV_No;
      const pool = byNo.get(no);
      if (pool && pool.length) { cat.unchanged.push({ row: obj, existing: pool.shift(), key: no, primary: no }); return; }
      if (/^PS\d/.test(no)) { psPending.push(no); return; }
      cat.added.push({ row: obj, key: no, primary: no });
    });
    cat.blankSkipped = 0;
    cat.fieldByKey   = Object.fromEntries(importFields.map(f => [f.key, f]));
    cat.dedupKeys    = ['PL_PV_No'];
    cat.primaryKey   = 'PL_PV_No';
    cat.approval     = { total: rows.length, dupSkipped: parsed.dupSkipped || 0, canceled: parsed.canceled || 0, psPending };
    setImportPreview(cat);
    setDeleteMissingChoice(false);
    setImportStats(null);
  };

  // XML path (config.xmlParser) — rows ผ่าน parser มาแล้ว (coerce type + settles[] ครบ) → diff เลย
  //   ใช้กับ DATA PV (parsePaymentXML: รายงานจ่ายชำระหนี้ / ใบอนุมัติจ่าย — parser เลือกให้เอง)
  //   ต้องมี dedupKey (PV มี ['PL_PV_No','AP_No'])
  const handleXmlImport = (parsed, fileName) => {
    if (!config.dedupKey) { toast('หน้านี้ไม่รองรับนำเข้า XML'); return; }
    // ★ ไฟล์ผิดชนิด — ไม่นำเข้า แล้วบอกให้ชัดว่าไฟล์ที่หยิบมาคือรายงานอะไร + ควรเอาไปลงที่ไหน
    //   (ปล่อยเข้าไป = PV ผีหลายร้อยแถว ไหลไป Weekly Cashflow ฝั่ง Actual ทันที ล้างออกยาก)
    if (parsed && !Array.isArray(parsed) && parsed._mode === 'reject') {
      setImportReject({ label: parsed.label || '', hint: parsed.hint || '', file: fileName || '' });
      setImportReportLabel(''); setImportPreview(null); setImportFileName('');
      toast('ไม่รับไฟล์นี้ — ไม่ใช่รายงานการจ่ายของ EXPRESS');
      return;
    }
    setImportReject(null);
    if (parsed && !Array.isArray(parsed) && parsed._mode === 'approval') {
      setImportReportLabel(parsed.reportLabel || '');
      buildApprovalPreview(parsed);
      return;
    }
    if (!Array.isArray(parsed) || parsed.length === 0) {
      toast('ไม่พบรายการจ่ายในไฟล์ — ต้องเป็นรายงาน "การจ่ายชำระหนี้" หรือ "อนุมัติจ่าย" ของ EXPRESS');
      return;
    }
    setImportReportLabel(parsed.reportLabel || '');
    const fieldByKey = Object.fromEntries(importFields.map(f => [f.key, f]));
    buildDiffPreview(parsed, fieldByKey, 0, []);
  };

  const handleImport = () => {
    if (!importText.trim()) { toast('ไม่มีข้อมูล — กรุณาวางข้อมูลจาก Excel ก่อน'); return; }
    const { headers, rows } = parseDelimited(importText);
    if (rows.length === 0) {
      toast('ไม่พบแถวข้อมูล — ต้องมีหัวตาราง + ข้อมูลอย่างน้อย 1 แถว');
      return;
    }
    const { map: headerMap, unmapped: skippedCols } = buildHeaderMap(headers);
    const mappedCount = Object.keys(headerMap).length;
    if (mappedCount === 0) {
      toast('ไม่พบคอลัมน์ที่ตรงกับฟอร์ม — กรุณาดาวน์โหลด Template ก่อน');
      setImportStats({ added: 0, skipped: rows.length, errors: ['header ไม่ตรง — ใช้ Template'], skippedCols });
      return;
    }
    const fieldByKey = Object.fromEntries(importFields.map(f => [f.key, f]));

    // Auto-detect date format per date column — scan all values to find
    // unambiguous days (>12) before parsing
    const dateFmtByKey = {};
    Object.entries(headerMap).forEach(([colIdx, key]) => {
      if (fieldByKey[key]?.type !== 'date') return;
      const samples = rows.map(cols => String(cols[colIdx] || '').trim()).filter(Boolean);
      dateFmtByKey[key] = detectDateFormat(samples);
    });

    // Build parsed objects (no id yet — id only assigned on commit for new rows)
    const parsedRows = [];
    let blankSkipped = 0;
    rows.forEach((cols) => {
      if (cols.every(c => !String(c || '').trim())) { blankSkipped++; return; }
      const obj = {};
      Object.entries(headerMap).forEach(([colIdx, key]) => {
        const f = fieldByKey[key];
        obj[key] = coerceVal(cols[colIdx], f?.type, dateFmtByKey[key]);
      });
      parsedRows.push(obj);
    });

    const dedupKey = config.dedupKey;

    // ── Mode 1: no dedupKey → behaviour เดิม (append ทั้งหมด) ─────────────
    if (!dedupKey) {
      const importedBy = dxCurrentUsername();
      const importedAt = new Date().toISOString();
      const newRows = parsedRows.map(obj => {
        const filled = { id: WTPData.newId(), updatedBy: importedBy, updatedAt: importedAt, ...obj };
        if (config.emptyRow) {
          Object.entries(config.emptyRow).forEach(([k, v]) => {
            if (filled[k] === undefined || filled[k] === '' || filled[k] === null) filled[k] = v;
          });
        }
        return filled;
      });
      if (newRows.length > 0) {
        setData(d => ({ ...d, [config.dataKey]: [...newRows, ...(d[config.dataKey] || [])] }));
      }
      setImportStats({ added: newRows.length, skipped: blankSkipped, errors: [], skippedCols });
      toast(`นำเข้าแล้ว ${newRows.length} รายการ${blankSkipped ? ` · ข้าม ${blankSkipped}` : ''}`);
      return;
    }

    // ── Mode 2: มี dedupKey → diff แล้วโชว์ preview ก่อน commit ──────────
    buildDiffPreview(parsedRows, fieldByKey, blankSkipped, skippedCols);
  };

  // Apply the preview → upsert + optional delete
  const commitImport = () => {
    if (!importPreview) return;
    const preview = importPreview;
    const importedBy = dxCurrentUsername();
    const importedAt = new Date().toISOString();
    setData(d => {
      let next = [...(d[config.dataKey] || [])];

      // 1) update changed — merge import fields into existing row (keep id, keep untouched fields)
      const changedById = new Map();
      preview.changed.forEach(({ existing, row }) => {
        if (existing?.id) changedById.set(existing.id, row);
      });
      if (changedById.size > 0) {
        next = next.map(r => changedById.has(r.id) ? { ...r, ...changedById.get(r.id), updatedBy: importedBy, updatedAt: importedAt } : r);
      }

      // 2) add new — fill emptyRow defaults + new id
      const newRows = preview.added.map(({ row }) => {
        const filled = { ...row, updatedBy: importedBy, updatedAt: importedAt };
        if (config.emptyRow) {
          Object.entries(config.emptyRow).forEach(([k, v]) => {
            if (filled[k] === undefined || filled[k] === '' || filled[k] === null) filled[k] = v;
          });
        }
        filled.id = WTPData.newId();
        return filled;
      });
      if (newRows.length > 0) next = [...newRows, ...next];

      // 3) delete missing (optional)
      if (deleteMissingChoice && preview.missing.length > 0) {
        const missingIds = new Set(preview.missing.map(m => m.row?.id).filter(Boolean));
        next = next.filter(r => !missingIds.has(r.id));
      }

      return { ...d, [config.dataKey]: next };
    });

    const stats = {
      added: preview.added.length,
      changed: preview.changed.length,
      skipped: preview.unchanged.length + (preview.blankSkipped || 0),
      deleted: deleteMissingChoice ? preview.missing.length : 0,
      errors: [],
      skippedCols: preview.skippedCols || [],
    };
    setImportStats(stats);
    setImportPreview(null);
    setImportText('');
    setImportFileName('');
    const parts = [`เพิ่ม ${stats.added}`, `แก้ ${stats.changed}`, `ข้าม ${stats.skipped}`];
    if (stats.deleted > 0) parts.push(`ลบ ${stats.deleted}`);
    toast(parts.join(' · '));
  };

  // Download xlsx template using SheetJS (window.XLSX loaded in index.html)
  const handleDownloadTemplate = (fmt = 'xlsx') => {
    if (importFields.length === 0) { toast('ไม่มีคอลัมน์สำหรับ Template'); return; }
    const headers = importFields.map(f => f.label);
    const exampleRow = importFields.map(f => {
      if (f.type === 'date') return new Date().toISOString().slice(0, 10);
      if (f.type === 'number') return 0;
      if (f.type === 'select' && f.options?.length) return f.options.find(o => o.value)?.value || '';
      return '';
    });
    const aoa = [headers, exampleRow];
    const filename = `template_${config.dataKey || 'data'}`;
    if (fmt === 'csv' || !window.XLSX) {
      const csv = aoa.map(row => row.map(c => {
        const s = String(c ?? '');
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      }).join(',')).join('\n');
      const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement('a'), { href: url, download: `${filename}.csv` });
      a.click(); URL.revokeObjectURL(url);
    } else {
      const ws = window.XLSX.utils.aoa_to_sheet(aoa);
      // Set column widths
      ws['!cols'] = headers.map(h => ({ wch: Math.max(14, String(h).length + 2) }));
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, 'Template');
      window.XLSX.writeFile(wb, `${filename}.xlsx`);
    }
    toast(`ดาวน์โหลด Template (${fmt.toUpperCase()}) แล้ว`);
  };

  // Upload an .xlsx file directly (no need to copy-paste)
  const handleFileUpload = (file) => {
    if (!file) return;
    // XML path (EXPRESS) — config.xmlParser แปลงไฟล์ 2 ชั้น (PS/บิลย่อย) → flat rows แล้ว diff ทันที
    if (config.xmlParser && /\.xml$/i.test(file.name)) {
      const xr = new FileReader();
      xr.onload = (e) => {
        try {
          const rows = config.xmlParser(e.target.result);
          setImportFileName(file.name);
          setImportText('');
          handleXmlImport(rows, file.name);
        } catch (err) {
          toast('อ่านไฟล์ XML ไม่สำเร็จ: ' + err.message);
        }
      };
      xr.readAsText(file, 'utf-8');
      return;
    }
    if (!window.XLSX) { toast('ไม่พบไลบรารี SheetJS — กรุณาใช้วิธี Copy-Paste แทน'); return; }
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        // อ่านแบบ raw (serial numbers) แล้ว convert ทุก cell ที่มี date format
        // เป็น 'YYYY-MM-DD' ผ่าน XLSX.SSF.parse_date_code — กัน timezone bug
        // ของ cellDates: true (เลื่อนวันที่ 1 วันใน UTC+7) และกัน sheet_to_csv
        // คืน '5/5/26' (US locale) ที่ทำให้ format detection หลง
        const wb = window.XLSX.read(e.target.result, { type: 'array', cellDates: false, cellNF: true });
        const sheetName = wb.SheetNames[0];
        const ws = wb.Sheets[sheetName];
        // ── ไฟล์ดิบจาก PEAK: ตัดหัวรายงาน + แปลงหัวคอลัมน์ไทยเป็นชื่อฟิลด์ก่อน ──
        //    (ดู app/peak_import.js) · ไฟล์ที่ไม่ใช่ PEAK จะคืน null แล้วไหลไปทางเดิม
        if (window.PeakImport && config.peakTarget) {
          const pk = window.PeakImport.sheetToTSV(ws, config.peakTarget);
          if (pk && !pk.ok) { toast(pk.message); return; }
          if (pk && pk.ok) {
            setImportText(pk.tsv);
            setImportFileName(file.name);
            toast(pk.note + ' — กด "ตรวจสอบข้อมูล" ต่อได้เลย');
            return;
          }
        }
        Object.keys(ws).forEach(addr => {
          if (addr[0] === '!') return;
          const c = ws[addr];
          if (!c) return;
          // numeric cell with a date format code → convert to ISO
          if (c.t === 'n' && typeof c.v === 'number' && c.z && /[ymd]/i.test(String(c.z))) {
            try {
              const dc = window.XLSX.SSF.parse_date_code(c.v);
              if (dc && dc.y) {
                const iso = `${dc.y}-${String(dc.m).padStart(2,'0')}-${String(dc.d).padStart(2,'0')}`;
                c.v = iso; c.w = iso; c.t = 's';
              }
            } catch (_) { /* skip */ }
          }
          // กัน TAB/ขึ้นบรรทัดที่ฝังในเซลล์ (เช่น remark) → ไม่งั้นคอลัมน์เลื่อนตอนแปลงเป็น TSV
          if (typeof c.v === 'string') c.v = c.v.replace(/[\t\r\n]+/g, ' ');
          if (typeof c.w === 'string') c.w = c.w.replace(/[\t\r\n]+/g, ' ');
        });
        const tsv = window.XLSX.utils.sheet_to_csv(ws, { FS: '\t' });
        setImportText(tsv);
        setImportFileName(file.name);
        toast(`อ่านไฟล์ ${file.name} แล้ว — กรุณาตรวจสอบและกด "นำเข้า"`);
      } catch (err) {
        toast('อ่านไฟล์ไม่สำเร็จ: ' + err.message);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const stats = config.summary ? config.summary(rows) : [];

  return (
    <div className="page">
      <div className="page-head anim-in">
        <div>
          <h1 className="page-title">{config.title}</h1>
          <div className="page-sub">{config.sub}</div>
          {config.trackFreshness && <DataFreshnessBadge rows={data[config.dataKey]} />}
        </div>
        <div className="page-head-r">
          <ExportButton
            rows={sortedFiltered}
            columns={config.columns.map(c => ({ key: c.key, label: c.label, type: c.type || (c.numeric ? 'number' : undefined) }))}
            filename={config.dataKey || 'data'}
            sheetName={config.singular || 'ข้อมูล'}
            title={config.title}
          />
          <PrintButton />
          {effectiveAllowDelete && (
            <button
              className={`btn ${bulkMode ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setBulkMode(v => !v)}
              title={bulkMode ? 'ปิดโหมดเลือกหลายรายการ' : 'เปิดโหมดเลือกหลายรายการ (เพื่อลบ/Export พร้อมกัน)'}>
              <Icon name="check" size={14} /> {bulkMode ? 'ปิดเลือก' : 'เลือกหลายรายการ'}
            </button>
          )}
          {userCanEdit && (
            <button className="btn btn-ghost" onClick={() => {
              console.log('[Import] click — opening modal for', config.dataKey);
              setShowImport(true);
              setImportStats(null);
            }}>
              <Icon name="upload" size={14} /> นำเข้า Excel
            </button>
          )}
          {!effectiveReadOnly && (
            <button className="btn btn-primary" onClick={() => setEdit({ ...config.emptyRow, id: null })}>
              <Icon name="plus" size={14} /> {config.addLabel || 'เพิ่ม'}
            </button>
          )}
        </div>
      </div>

      {stats.length > 0 && (
        <div className={`grid grid-${Math.min(4, stats.length)} anim-stagger`} style={{ marginBottom: 16 }}>
          {stats.map((s, i) => (
            <KpiTile
              key={i}
              label={s.label}
              value={s.value}
              unit={s.unit || 'บาท'}
              digits={s.digits ?? 2}
              accent={s.accent || 'var(--brand-500)'}
              icon={s.icon}
              delta={s.delta}
              deltaKind={s.deltaKind || 'neu'}
            />
          ))}
        </div>
      )}

      {/* แบนเนอร์เสริมจาก config (เช่น ปุ่มลบรายการ AP ที่จ่ายแล้ว) */}
      {config.banner}

      <div className="card" style={{ padding: 14, marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        {/* filters เป็น [] ว่าง = ไม่ต้องโชว์แถบแท็บเลย (ไม่งั้นเหลือปุ่ม "ทั้งหมด" โดด ๆ ที่กดแล้วไม่มีอะไรเกิดขึ้น) */}
        {config.filters && config.filters.length ? (
          <div className="tabnav">
            <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>ทั้งหมด ({rows.length})</button>
            {config.filters.map(f => (
              <button key={f.key} className={filter === f.key ? 'active' : ''} onClick={() => setFilter(f.key)}>{f.label} ({rows.filter(r => config.filterFn(r, f.key)).length})</button>
            ))}
          </div>
        ) : <div />}
        <div className="tb-search" style={{ width: 300 }}>
          <Icon name="search" size={14} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={config.searchPlaceholder || 'ค้นหา…'} />
        </div>
      </div>

      <div className="card anim-in" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto', overflowY: 'auto', maxHeight: config.tableMaxHeight || 'calc(100vh - 330px)' }}>
          {/* tableLayout:fixed → คอลัมน์กว้างตามที่กำหนด ข้อความยาวถูกตัดท้ายด้วย …
              (เดิมเป็น auto-layout ข้อความยาวจึงดันคอลัมน์บวมและตัดขึ้นบรรทัดใหม่
               ทำให้แถวสูง 2-3 บรรทัด ตารางอ่านยาก) · ข้อความเต็มดูได้จาก tooltip
               และจากหน้าต่างรายละเอียดเมื่อคลิกแถว */}
          <table className="tbl tbl-compact tbl-tight">
            <thead style={{ position: 'sticky', top: 0, zIndex: 3, background: 'var(--surface)' }}>
              <tr>
                {/* Bulk-select header — only visible when bulkMode is on */}
                {effectiveAllowDelete && bulkMode && (
                  <th style={{ width: 34, textAlign: 'center', padding: '6px 4px' }}>
                    <input
                      type="checkbox"
                      checked={sortedFiltered.length > 0 && sortedFiltered.every(r => selected.has(r.id))}
                      ref={el => {
                        if (el) {
                          const some = sortedFiltered.some(r => selected.has(r.id));
                          const all  = sortedFiltered.length > 0 && sortedFiltered.every(r => selected.has(r.id));
                          el.indeterminate = some && !all;
                        }
                      }}
                      onChange={() => {
                        const allSelected = sortedFiltered.length > 0 && sortedFiltered.every(r => selected.has(r.id));
                        if (allSelected) setSelected(new Set());
                        else setSelected(new Set(sortedFiltered.map(r => r.id)));
                      }}
                      title="เลือกทั้งหมด"
                      style={{ cursor: 'pointer' }}
                    />
                  </th>
                )}
                {config.columns.map((c, i) => (
                  <FilterableColHeader
                    key={i}
                    label={c.label}
                    sortKey={c.key}
                    colKey={c.key}
                    sort={sort}
                    sortToggle={toggleSort}
                    align={c.headerAlign || 'center'}
                    width={c.width}
                    colFilters={colFilters}
                    setColFilters={setColFilters}
                    openCol={openCol}
                    setOpenCol={setOpenCol}
                    allRows={rows}
                    getValue={colDisplay}
                  />
                ))}
                {/* config.hideRowActions = ซ่อนคอลัมน์ปุ่มท้ายแถว (แก้/คัดลอก/ลบ)
                    ใช้กับหน้าที่ปุ่มพวกนี้มีอยู่แล้วในหน้าต่างรายละเอียด — ได้ที่คืนมา 110px */}
                {!config.hideRowActions && (!effectiveReadOnly || effectiveAllowDelete) && <th style={{ width: 110 }}></th>}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={config.columns.length + ((!config.hideRowActions && (!effectiveReadOnly || effectiveAllowDelete)) ? 1 : 0) + ((effectiveAllowDelete && bulkMode) ? 1 : 0)} style={{ padding: 36, textAlign: 'center' }} className="muted">ไม่พบข้อมูล</td></tr>
              )}
              {sortedFiltered.map((row, _ri) => (
                <tr key={(row.id != null ? row.id : 'r') + '_' + _ri}
                  style={{ cursor: 'pointer', background: selected.has(row.id) ? 'var(--brand-50)' : undefined }}
                  onClick={() => bulkMode ? toggleSelectOne(row.id) : setView(row)}>
                  {/* Per-row checkbox — only visible in bulkMode */}
                  {effectiveAllowDelete && bulkMode && (
                    <td onClick={e => e.stopPropagation()} style={{ textAlign: 'center', padding: '6px 4px' }}>
                      <input
                        type="checkbox"
                        checked={selected.has(row.id)}
                        onChange={() => toggleSelectOne(row.id)}
                        style={{ cursor: 'pointer' }}
                      />
                    </td>
                  )}
                  {config.columns.map((c, i) => (
                    <td key={i}
                      style={{ textAlign: c.align || 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                      className={c.numeric ? 'num' : ''}
                      title={c.render ? undefined : (row[c.key] == null ? '' : String(row[c.key]))}>
                      {c.render ? c.render(row) : (
                        c.type === 'money' ? <span style={{ color: row[c.key] < 0 ? 'var(--bad)' : 'inherit', fontWeight: 600 }}>{fmtNum(row[c.key], c.digits ?? 2)}</span>
                        : c.type === 'date' ? fmtDate(row[c.key])
                        : c.mono ? <span style={{ fontFamily: 'ui-monospace', color: 'var(--brand-700)', fontWeight: 600 }}>{row[c.key]}</span>
                        : row[c.key] || <span className="muted">—</span>
                      )}
                    </td>
                  ))}
                  {!config.hideRowActions && (!effectiveReadOnly || effectiveAllowDelete) && (
                    <td onClick={e => e.stopPropagation()}>
                      <div className="row-act">
                        {!effectiveReadOnly && (
                          <button className="btn-icon" onClick={() => setEdit(row)} title="แก้ไข"><Icon name="edit" size={14} /></button>
                        )}
                        {!effectiveReadOnly && (
                          <button className="btn-icon" onClick={() => {
                            // Clone row: strip id (so save() creates new), refresh DATE to today
                            const { id, ...rest } = row;
                            const clone = { ...rest, id: null };
                            if ('DATE' in clone) clone.DATE = data.meta?.asOf || new Date().toISOString().slice(0, 10);
                            setEdit(clone);
                          }} title="คัดลอกรายการ"><Icon name="copy" size={14} /></button>
                        )}
                        {effectiveAllowDelete && (
                          <button className="btn-icon danger" onClick={() => remove(row.id)} title="ลบ"><Icon name="trash" size={14} /></button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
            {config.footer && (
              <tfoot>{config.footer(filtered)}</tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Floating bulk-action bar — only in bulkMode when 1+ rows selected */}
      {bulkMode && selected.size > 0 && effectiveAllowDelete && (
        <div style={{
          position: 'fixed',
          bottom: 24,
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'var(--ink-900)',
          color: '#fff',
          borderRadius: 12,
          padding: '10px 14px 10px 20px',
          boxShadow: '0 12px 32px rgba(15,36,77,0.28)',
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          zIndex: 950,
          minWidth: 320,
          maxWidth: 'min(560px, calc(100vw - 32px))',
        }}>
          <div style={{ flex: 1, fontSize: 13 }}>
            <strong>{selected.size}</strong> รายการถูกเลือก
          </div>
          <button
            onClick={() => setSelected(new Set())}
            className="btn btn-ghost"
            style={{ color: '#fff', background: 'transparent', border: '1px solid rgba(255,255,255,0.2)' }}
          >ยกเลิก</button>
          <ExportButton
            rows={(data[config.dataKey] || []).filter(r => selected.has(r.id))}
            columns={config.columns.map(c => ({ key: c.key, label: c.label, type: c.type || (c.numeric ? 'number' : undefined) }))}
            filename={`${config.dataKey || 'data'}_selected`}
            sheetName={config.singular || 'ข้อมูล'}
            title={`${config.title} — รายการที่เลือก`}
            label={`Excel`}
          />
          <button
            onClick={bulkRemove}
            className="btn btn-danger"
            style={{ background: 'var(--bad)', color: '#fff', borderColor: 'var(--bad)' }}
          >
            <Icon name="trash" size={14} /> ลบที่เลือก
          </button>
        </div>
      )}

      {/* Import modal — generic for any DataCrudPage */}
      {showImport && (() => {
        const previewRows = importText ? parseDelimited(importText).rows.length : 0;
        const placeholderText = 'ตัวอย่าง (วางจาก Excel ได้เลย):\n' +
          importFields.slice(0, 4).map(f => f.label).join('\t') +
          (importFields.length > 4 ? '\t...' : '') + '\n...';
        return (
        <Modal open={showImport} maxWidth={760}
          title={
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <span>นำเข้า · {config.title}</span>
              <button type="button" onClick={() => setImportHelpOpen(o => !o)}
                title={importHelpOpen ? 'ซ่อนคำอธิบาย' : 'ดูคำอธิบาย / คอลัมน์ที่รองรับ'}
                aria-label="help"
                style={{
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  width: 22, height: 22, borderRadius: '50%',
                  background: importHelpOpen ? '#f6ad55' : '#fefce8',
                  color: importHelpOpen ? '#fff' : '#b45309',
                  border: '1.5px solid #f6ad55', cursor: 'pointer', padding: 0,
                  fontSize: 13, fontWeight: 700, lineHeight: 1,
                  transition: 'background .12s',
                }}>ⓘ</button>
            </span>
          }
          onClose={() => { setShowImport(false); setImportText(''); setImportStats(null); setImportPreview(null); setImportPasteOpen(false); setImportFileName(''); setImportReject(null); setImportReportLabel(''); }}
          footer={importPreview ? <>
            <button className="btn btn-ghost" onClick={() => setImportPreview(null)}>← ย้อนกลับ</button>
            <button className="btn btn-primary" onClick={commitImport}>
              <Icon name="check" size={13} /> ยืนยันนำเข้า
              ({importPreview.added.length}+{importPreview.changed.length}{deleteMissingChoice && importPreview.missing.length ? `-${importPreview.missing.length}` : ''})
            </button>
          </> : <>
            <button className="btn btn-ghost" onClick={() => { setShowImport(false); setImportText(''); setImportStats(null); setImportPreview(null); setImportPasteOpen(false); setImportFileName(''); setImportReject(null); setImportReportLabel(''); }}>ปิด</button>
            <button className="btn btn-primary" onClick={handleImport} disabled={!importText.trim()}>
              <Icon name="upload" size={13} /> {config.dedupKey ? 'ตรวจสอบข้อมูล' : 'นำเข้า'} ({previewRows} แถว)
            </button>
          </>}>

          {/* ── Preview / Diff stage (only when dedupKey set + handleImport ran) ── */}
          {importPreview ? (
            <>
            {importReportLabel && (
              <div style={{
                fontSize: 12, marginBottom: 10, padding: '7px 11px', borderRadius: 7,
                background: 'color-mix(in oklch, var(--good) 8%, transparent)',
                border: '1px solid color-mix(in oklch, var(--good) 28%, transparent)',
                color: 'var(--ink-700)',
              }}>
                ✅ ตรวจพบไฟล์: <strong>{importReportLabel}</strong>
                {importFileName && <span style={{ color: 'var(--ink-500)' }}> · 📄 {importFileName}</span>}
              </div>
            )}
            {importPreview.approval && (
              <div style={{
                fontSize: 12, marginBottom: 12, padding: '9px 12px', borderRadius: 7,
                background: 'color-mix(in oklch, var(--brand-500) 8%, transparent)',
                border: '1px solid color-mix(in oklch, var(--brand-500) 30%, transparent)',
                borderLeft: '3px solid var(--brand-500)', color: 'var(--ink-800)', lineHeight: 1.7,
              }}>
                <div style={{ fontWeight: 700, marginBottom: 2 }}>📋 ไฟล์ “ใบอนุมัติจ่าย” (ไม่มีดีเทล) — โหมดเติมเฉพาะใบที่ขาด</div>
                <div style={{ color: 'var(--ink-600)' }}>
                  อ่านได้ <strong>{importPreview.approval.total}</strong> ใบ ·
                  เพิ่มใหม่ <strong style={{ color: 'var(--good)' }}>{importPreview.added.length}</strong> ใบ (AV/AE ที่ไม่เข้ารายงาน PS) ·
                  มีในระบบแล้ว <strong>{importPreview.unchanged.length}</strong> ใบ (ไม่ทับของเดิม)
                  {importPreview.approval.dupSkipped > 0 && <> · ยุบเลขซ้ำ+ยอดซ้ำ <strong>{importPreview.approval.dupSkipped}</strong> แถว</>}
                  {importPreview.approval.canceled > 0 && <> · ใบยกเลิก <strong>{importPreview.approval.canceled}</strong> ใบ</>}
                </div>
                {importPreview.approval.psPending.length > 0 && (
                  <div style={{ marginTop: 5, paddingTop: 5, borderTop: '1px dashed color-mix(in oklch, var(--brand-500) 30%, transparent)', color: 'oklch(52% 0.17 60)' }}>
                    ⚠️ มีใบ <strong>PS {importPreview.approval.psPending.length}</strong> ใบในไฟล์นี้ที่ยังไม่มีในระบบ — <strong>ไม่เพิ่มให้จากที่นี่</strong> (จะได้ใบไม่มีบิลย่อย/WHT แล้วซ้ำทีหลัง)
                    ให้ลงจากไฟล์ “รายงานการจ่ายชำระหนี้” แทน:{' '}
                    <span style={{ fontFamily: 'ui-monospace', fontSize: 11.5 }}>
                      {importPreview.approval.psPending.slice(0, 6).join(', ')}{importPreview.approval.psPending.length > 6 ? ` …อีก ${importPreview.approval.psPending.length - 6}` : ''}
                    </span>
                  </div>
                )}
              </div>
            )}
            {importPreview.skippedCols?.length > 0 && (
              <div style={{
                fontSize: 12, marginBottom: 12, padding: '9px 12px', borderRadius: 7,
                background: 'color-mix(in oklch, var(--bad) 9%, transparent)',
                border: '1px solid var(--bad)', borderLeft: '3px solid var(--bad)', color: 'var(--ink-800)', lineHeight: 1.6,
              }}>
                ⚠️ มี <strong>{importPreview.skippedCols.length}</strong> คอลัมน์ในไฟล์ที่ไม่ตรงกับฟิลด์ใดเลย จึง <strong>ไม่ถูกนำเข้า</strong>:{' '}
                <span style={{ fontFamily: 'ui-monospace', color: 'var(--bad)' }}>{importPreview.skippedCols.join(', ')}</span>
                <div style={{ marginTop: 4, color: 'var(--ink-500)' }}>ถ้าคอลัมน์เหล่านี้ควรเข้าระบบ ให้แก้หัวคอลัมน์ให้ตรงชื่อฟิลด์ (เช่น <code>Bank_AC</code>) หรือแจ้งผมเพื่อเพิ่ม alias</div>
              </div>
            )}
            <ImportPreview
              preview={importPreview}
              fieldByKey={importPreview.fieldByKey || {}}
              subFields={config.previewSubFields || []}
              deleteMissing={deleteMissingChoice}
              setDeleteMissing={setDeleteMissingChoice}
            />
            </>
          ) : <>

          {/* Help callout */}
          {importHelpOpen && (
            <div style={{
              fontSize: 12, marginBottom: 12, padding: '10px 12px',
              background: '#fefce8', border: '1px solid #fde68a', borderLeft: '3px solid #f6ad55',
              borderRadius: 7, color: 'var(--ink-700)', lineHeight: 1.65,
            }}>
              {config.importSourceNote && (
                <div style={{
                  marginBottom: 8, paddingBottom: 8, borderBottom: '1px dashed #fde68a',
                  fontWeight: 700, color: 'var(--ink-800)', display: 'flex', alignItems: 'center', gap: 6,
                }}>
                  <Icon name="info" size={14} /> <span>{config.importSourceNote}</span>
                </div>
              )}
              <div>📥 <strong>อัปโหลดไฟล์ .xlsx/.csv</strong> หรือ <strong>วาง Excel</strong>. แถวแรกต้องเป็นชื่อคอลัมน์ (ตาม Template)</div>
              <div>📋 <strong>คอลัมน์ที่ระบบรองรับ ({importFields.length})</strong>:&nbsp;
                <span style={{ fontFamily: 'ui-monospace', fontSize: 11.5, color: 'var(--ink-600)' }}>
                  {importFields.map(f => f.label).join(', ')}
                </span>
              </div>
              <div>📦 แนะนำให้ <strong>ดาวน์โหลด Template</strong> ก่อนเริ่ม เพื่อให้คอลัมน์ตรงสเปค</div>
            </div>
          )}

          {/* Template download — compact strip */}
          <div style={{
            background: 'color-mix(in oklch, var(--brand-500) 6%, transparent)',
            border: '1px solid color-mix(in oklch, var(--brand-500) 22%, transparent)',
            borderRadius: 8, padding: '8px 12px', marginBottom: 10,
            display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
          }}>
            <span style={{ fontSize: 12, color: 'var(--brand-700)', fontWeight: 600 }}>📦 ดาวน์โหลด Template:</span>
            <button className="btn btn-sm" onClick={() => handleDownloadTemplate('xlsx')}
              style={{ fontSize: 11.5, padding: '3px 10px' }}>
              <Icon name="download" size={12} /> .xlsx
            </button>
            <button className="btn btn-sm btn-ghost" onClick={() => handleDownloadTemplate('csv')}
              style={{ fontSize: 11.5, padding: '3px 10px' }}>
              <Icon name="download" size={12} /> .csv
            </button>
            <span style={{ fontSize: 11, color: 'var(--ink-500)', marginLeft: 'auto' }}>
              เปิดใน Excel → กรอกข้อมูล → upload หรือ paste กลับ
            </span>
          </div>

          {/* ★ ไฟล์ผิดชนิด — ไม่นำเข้า บอกว่าไฟล์ที่หยิบมาคืออะไร + ควรเอาไปลงหน้าไหน */}
          {importReject && (
            <div style={{
              fontSize: 12.5, marginBottom: 12, padding: '10px 13px', borderRadius: 8,
              background: 'color-mix(in oklch, var(--bad) 8%, transparent)',
              border: '1px solid color-mix(in oklch, var(--bad) 32%, transparent)',
              borderLeft: '3px solid var(--bad)', color: 'var(--ink-800)', lineHeight: 1.7,
            }}>
              <div style={{ fontWeight: 700, marginBottom: 3, color: 'var(--bad)' }}>⛔ ไม่รับไฟล์นี้ — ไม่ใช่รายงานการจ่าย</div>
              {importReject.file && (
                <div style={{ color: 'var(--ink-600)', fontSize: 11.5 }}>📄 {importReject.file}</div>
              )}
              <div style={{ marginTop: 2 }}>
                ระบบอ่านชื่อรายงานในไฟล์ได้ว่า: <strong>{importReject.label || '—'}</strong>
              </div>
              {importReject.hint && <div style={{ marginTop: 3, color: 'var(--ink-600)' }}>{importReject.hint}</div>}
              <button type="button" onClick={() => setImportReject(null)}
                style={{ marginTop: 7, background: 'transparent', border: '1px solid var(--ink-200)', borderRadius: 6, padding: '3px 10px', fontSize: 11, color: 'var(--ink-600)', cursor: 'pointer' }}>
                ✕ ปิดข้อความนี้
              </button>
            </div>
          )}

          {/* Big drop zone — drag & drop or click to choose */}
          <div
            onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); if (!importDragOver) setImportDragOver(true); }}
            onDragEnter={(e) => { e.preventDefault(); e.stopPropagation(); setImportDragOver(true); }}
            onDragLeave={(e) => { e.preventDefault(); e.stopPropagation(); setImportDragOver(false); }}
            onDrop={(e) => {
              e.preventDefault(); e.stopPropagation();
              setImportDragOver(false);
              const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
              if (f) handleFileUpload(f);
            }}
            style={{
              border: importDragOver ? '2.5px dashed var(--brand-500)' : '2px dashed var(--brand-300, #90b4f2)',
              borderRadius: 12, padding: '28px 20px',
              minHeight: 120, marginBottom: 12, transition: 'all .12s ease',
              background: importDragOver
                ? 'color-mix(in oklch, var(--brand-500) 14%, transparent)'
                : 'color-mix(in oklch, var(--brand-500) 5%, transparent)',
              display: 'flex', flexDirection: 'column', justifyContent: 'center',
            }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
              <label style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '6px 12px', borderRadius: 7, cursor: 'pointer',
                background: 'var(--brand-500)', color: '#fff', fontWeight: 600, fontSize: 12.5,
                border: 'none',
              }}>
                <Icon name="upload" size={13} />
                {config.xmlParser ? 'เลือกไฟล์ (XML / Excel)' : 'เลือกไฟล์ Excel'}
                <input
                  type="file"
                  accept={config.xmlParser ? '.xml,.xlsx,.xls,.xlsm,.csv,.tsv,.txt' : '.xlsx,.xls,.xlsm,.csv,.tsv,.txt'}
                  onChange={(e) => handleFileUpload(e.target.files?.[0])}
                  style={{ display: 'none' }}
                />
              </label>
              <span style={{ fontSize: 11.5, color: importDragOver ? 'var(--brand-700)' : 'var(--ink-500)', fontWeight: importDragOver ? 600 : 400 }}>
                {importDragOver ? '⬇️ วางไฟล์ที่นี่' : (config.xmlParser ? 'หรือลากไฟล์มาวาง — .xml (EXPRESS), .xlsx, .csv' : 'หรือลากไฟล์มาวาง — รองรับ .xlsx, .xls, .csv')}
              </span>
              {importFileName && (
                <button type="button" onClick={() => { setImportFileName(''); setImportText(''); setImportReject(null); setImportReportLabel(''); }}
                  style={{ marginLeft: 'auto', background: 'transparent', border: '1px solid var(--ink-200)', borderRadius: 6, padding: '3px 9px', fontSize: 11, color: 'var(--ink-600)', cursor: 'pointer' }}>
                  ✕ ล้างไฟล์
                </button>
              )}
            </div>
            {importFileName && (
              <div style={{ marginTop: 10, fontSize: 12, color: 'var(--ink-700)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <span style={{ fontSize: 13 }}>📄</span>
                <strong>{importFileName}</strong>
                <span style={{ fontSize: 11, color: 'var(--ink-500)' }}>· อ่านแล้ว {previewRows} แถว</span>
              </div>
            )}
          </div>

          {/* Paste — collapsed behind button */}
          {!importPasteOpen ? (
            <button type="button" onClick={() => setImportPasteOpen(true)}
              style={{
                width: '100%', padding: '8px 14px', marginBottom: 8,
                background: 'var(--ink-50, #f7f8fa)', border: '1px dashed var(--ink-200, #cbd5e0)',
                borderRadius: 7, color: 'var(--ink-600)', cursor: 'pointer',
                fontSize: 12, fontWeight: 500,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              }}>
              <span>📋</span>
              <span>หรือกดที่นี่เพื่อวางข้อมูลโดยตรง (TSV / CSV)</span>
            </button>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: 11, color: 'var(--ink-500)' }}>วางข้อมูลจาก Excel (แถวแรก = หัวตาราง)</span>
                <button type="button" onClick={() => { setImportPasteOpen(false); if (!importFileName) setImportText(''); }}
                  style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--ink-400)', fontSize: 11, padding: '0 4px' }}>
                  ✕ ซ่อน
                </button>
              </div>
              <textarea
                className="input"
                rows={10}
                autoFocus
                value={importText}
                onChange={e => setImportText(e.target.value)}
                placeholder={placeholderText}
                style={{ fontFamily: 'ui-monospace', fontSize: 11.5, width: '100%', resize: 'vertical', marginBottom: 10 }}
              />
            </>
          )}

          {/* Stats after import */}
          {importStats && (
            <div style={{
              padding: 10, borderRadius: 8,
              background: (importStats.added > 0 || importStats.changed > 0) ? 'color-mix(in oklch, var(--good) 12%, transparent)' : 'color-mix(in oklch, var(--bad) 12%, transparent)',
              border: `1px solid ${(importStats.added > 0 || importStats.changed > 0) ? 'var(--good)' : 'var(--bad)'}`,
              fontSize: 12.5,
            }}>
              ✅ เพิ่ม <strong>{importStats.added}</strong>
              {importStats.changed > 0 && <> · ✏️ แก้ <strong>{importStats.changed}</strong></>}
              {importStats.skipped > 0 && <> · ⏭️ ข้าม <strong>{importStats.skipped}</strong></>}
              {importStats.deleted > 0 && <> · 🗑️ ลบ <strong>{importStats.deleted}</strong></>}
              {importStats.errors?.length > 0 && (
                <div style={{ marginTop: 6, color: 'var(--bad)' }}>
                  ⚠️ {importStats.errors.join('; ')}
                </div>
              )}
              {importStats.skippedCols?.length > 0 && (
                <div style={{ marginTop: 6, color: 'var(--bad)' }}>
                  ⚠️ คอลัมน์ที่ไม่ถูกนำเข้า (หัวไม่ตรงฟิลด์): <span style={{ fontFamily: 'ui-monospace' }}>{importStats.skippedCols.join(', ')}</span>
                </div>
              )}
            </div>
          )}
          </>}
        </Modal>
        );
      })()}

      {/* View popup — opens on row click (read-only).
          Footer buttons (แก้ไข / ลบ) gated by user role */}
      <GenericViewModal
        row={view}
        onClose={() => setView(null)}
        fields={config.modalFields}
        title={`ข้อมูล ${config.singular || 'รายการ'}`}
        onEdit={effectiveReadOnly ? undefined : (row) => setEdit(row)}
        onCopy={effectiveReadOnly ? undefined : (row) => {
          const { id, ...rest } = row;
          const clone = { ...rest, id: null };
          if ('DATE' in clone) clone.DATE = data.meta?.asOf || new Date().toISOString().slice(0, 10);
          setEdit(clone);
        }}
        onDelete={effectiveAllowDelete ? remove : undefined}
      />

      {/* Edit modal — opens via pencil button OR "เพิ่ม" button (only when user can edit) */}
      {!effectiveReadOnly && (
        <GenericEditModal
          row={edit}
          onClose={() => setEdit(null)}
          onSave={save}
          fields={config.modalFields}
          header={config.modalHeader}
          title={edit?.id ? `แก้ไข ${config.singular || 'รายการ'}` : `เพิ่ม ${config.singular || 'รายการ'}ใหม่`}
        />
      )}
    </div>
  );
}

function GenericEditModal({ row, onClose, onSave, fields, title, header }) {
  const [draft, setDraft] = dxState(null);
  dxEffect(() => { setDraft(row ? { ...row } : null); }, [row]);
  if (!row || !draft) return null;   // wait for draft to be populated
  const set = (k, v) => setDraft(d => ({ ...d, [k]: v }));

  // Group fields by `section` markers so we can render visual sub-headers.
  const groups = [];
  let current = { title: null, icon: null, fields: [] };
  fields.forEach((f) => {
    if (f.type === 'section') {
      if (current.fields.length || current.title) groups.push(current);
      current = { title: f.label, icon: f.icon, fields: [] };
    } else {
      current.fields.push(f);
    }
  });
  if (current.fields.length) groups.push(current);

  const renderField = (f, i) => {
    const v = draft[f.key];
    const hasSuffix = !!f.suffix;
    const inputEl =
      f.type === 'select' ? (
        <select className="select input" value={v || ''} onChange={(e) => set(f.key, e.target.value)}>
          {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : f.type === 'textarea' ? (
        <textarea className="input" rows={f.rows || 2} value={v || ''} onChange={(e) => set(f.key, e.target.value)} placeholder={f.placeholder} />
      ) : (
        <input
          className="input"
          type={f.type || 'text'}
          value={v ?? ''}
          onChange={(e) => set(f.key, f.type === 'number' ? Number(e.target.value) : e.target.value)}
          placeholder={f.placeholder}
          style={hasSuffix ? { paddingRight: 36, textAlign: f.type === 'number' ? 'right' : undefined } : (f.type === 'number' ? { textAlign: 'right' } : undefined)}
        />
      );
    return (
      <div className="field" key={i} style={{ gridColumn: f.full ? '1 / -1' : 'auto' }}>
        <label>{f.label}{f.required && <span style={{ color: 'var(--bad)', marginLeft: 4 }}>*</span>}</label>
        {hasSuffix ? (
          <div style={{ position: 'relative' }}>
            {inputEl}
            <span style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-500)', fontSize: 12, pointerEvents: 'none' }}>{f.suffix}</span>
          </div>
        ) : inputEl}
        {f.hint && <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>{f.hint}</div>}
      </div>
    );
  };

  return (
    <Modal open={!!row} title={title} maxWidth={720} onClose={onClose} footer={<>
      <button className="btn btn-ghost" onClick={onClose}>ยกเลิก</button>
      <button className="btn btn-primary" onClick={() => onSave(draft)}><Icon name="check" size={14} /> บันทึก</button>
    </>}>
      {header && <div style={{ marginBottom: 18 }}>{header(draft)}</div>}
      <div style={{ display: 'grid', gap: 20 }}>
        {groups.map((g, gi) => (
          <div key={gi}>
            {g.title && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                fontSize: 11.5, fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase',
                color: 'var(--brand-700)', marginBottom: 10,
                paddingBottom: 6, borderBottom: '1px solid var(--ink-100)',
              }}>
                {g.icon && <Icon name={g.icon} size={14} />}
                {g.title}
              </div>
            )}
            <div style={{ display: 'grid', gap: 12, gridTemplateColumns: '1fr 1fr' }}>
              {g.fields.map(renderField)}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

// ─── Read-only view modal ─────────────────────────────────────────────────────
function GenericViewModal({ row, onClose, fields, title, onDelete, onEdit, onCopy }) {
  if (!row) return null;
  const roStyle = { minHeight: 34, borderRadius: 7, border: '1px solid var(--ink-100)', background: 'var(--ink-25, #f9fafb)', padding: '6px 10px', fontSize: 13, color: 'var(--ink-700)', cursor: 'default', userSelect: 'text', lineHeight: 1.5, wordBreak: 'break-word' };
  const roHighlight = { ...roStyle, background: 'color-mix(in oklch, var(--bad) 9%, transparent)', border: '1px solid color-mix(in oklch, var(--bad) 26%, transparent)', color: 'var(--bad)', fontWeight: 700, fontFamily: 'ui-monospace', fontSize: 14, textAlign: 'right', padding: '6px 14px' };
  const handleDelete = () => {
    if (!onDelete) return;
    if (!confirm('ยืนยันการลบรายการนี้?')) return;
    onDelete(row.id);
    onClose();
  };
  const handleEdit = () => {
    if (!onEdit) return;
    onEdit(row);
    onClose();
  };
  return (
    <Modal open={!!row} title={title} maxWidth={760} onClose={onClose}
      footer={
        <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', width: '100%' }}>
          {/* Left: delete (destructive — separated visually) */}
          <div>
            {onDelete && (
              <button className="btn btn-danger" onClick={handleDelete}>
                <Icon name="trash" size={14} /> ลบ
              </button>
            )}
          </div>
          {/* Right: copy + edit + close */}
          <div style={{ display: 'flex', gap: 8 }}>
            {onCopy && (
              <button className="btn btn-ghost" onClick={() => { onCopy(row); onClose(); }}>
                <Icon name="copy" size={14} /> คัดลอก
              </button>
            )}
            {onEdit && (
              <button className="btn btn-ghost" onClick={handleEdit}>
                <Icon name="edit" size={14} /> แก้ไข
              </button>
            )}
            <button className="btn btn-primary" onClick={onClose}>ปิด</button>
          </div>
        </div>
      }>
      <div style={{ display: 'grid', gap: 16 }}>
        {(() => {
          const groups = [];
          let cur = { title: null, icon: null, cols: 2, fields: [] };
          fields.forEach(f => {
            if (f.type === 'section') {
              if (cur.fields.length || cur.title) groups.push(cur);
              cur = { title: f.label, icon: f.icon, cols: f.cols || 2, fields: [] };
            } else { cur.fields.push(f); }
          });
          if (cur.fields.length) groups.push(cur);
          return groups.map((g, gi) => (
            <div key={gi}>
              {g.title && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 11, fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase', color: 'var(--brand-700)', paddingBottom: 6, borderBottom: '1px solid var(--ink-100)', marginBottom: 10 }}>
                  {g.icon && <Icon name={g.icon} size={13} />}{g.title}
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${g.cols}, 1fr)`, gap: 10 }}>
                {g.fields.map((f, i) => {
                  const v = row[f.key];
                  const display = (v === null || v === undefined || v === '') ? '—'
                    : f.type === 'number' ? fmtNum(parseNum(v), 2)
                    : f.type === 'date'   ? (fmtDate(v) || String(v))
                    : String(v);
                  const colStyle = f.full ? { gridColumn: '1 / -1' } : f.span ? { gridColumn: `span ${f.span}` } : f.gridColumn ? { gridColumn: f.gridColumn } : {};
                  return (
                    <div key={i} className="field" style={colStyle}>
                      <label style={{ fontSize: 12, color: 'var(--ink-500)' }}>{f.label}</label>
                      <div style={f.highlight ? roHighlight : roStyle}>{display}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          ));
        })()}
      </div>
    </Modal>
  );
}

// ─── Import preview (diff) — group per primary key (e.g. PV) ───────────────
function ImportPreview({ preview, fieldByKey, subFields = [], deleteMissing, setDeleteMissing }) {
  const { added = [], changed = [], unchanged = [], missing = [], blankSkipped = 0, noKeyCount = 0,
          dateRange, dedupKeys = [], primaryKey } = preview;
  const total = added.length + changed.length + unchanged.length;
  // secondary key (เช่น AP_No) — แสดงในแต่ละแถวของกร๊ป
  const secondaryKey = dedupKeys.length > 1 ? dedupKeys[1] : null;
  const [showUnchangedGroups, setShowUnchangedGroups] = dxState(false);
  const [openGroups, setOpenGroups] = dxState(() => new Set());

  // ── Group all items by primary key (PV) ──────────────────────────────────
  const groups = dxMemo(() => {
    const m = new Map();
    const upsert = (item, status) => {
      const p = String(item.primary ?? '').trim() || '(ไม่มีเลข)';
      if (!m.has(p)) {
        m.set(p, {
          primary: p,
          payee: '',
          items: [],
          counts: { added: 0, changed: 0, unchanged: 0, missing: 0 },
        });
      }
      const g = m.get(p);
      const src = item.existing || item.row;
      if (src?.Payee && !g.payee) g.payee = src.Payee;
      g.items.push({ ...item, status });
      g.counts[status]++;
    };
    added.forEach(it => upsert(it, 'added'));
    changed.forEach(it => upsert(it, 'changed'));
    unchanged.forEach(it => upsert(it, 'unchanged'));
    missing.forEach(it => upsert(it, 'missing'));
    return [...m.values()].sort((a, b) => String(a.primary).localeCompare(String(b.primary)));
  }, [preview]);

  // counter at group level (กี่ PV ที่ touched)
  const groupCounts = dxMemo(() => {
    let withAny = 0, allUnchanged = 0;
    groups.forEach(g => {
      const hasNonUnchanged = (g.counts.added + g.counts.changed + g.counts.missing) > 0;
      if (hasNonUnchanged) withAny++;
      else allUnchanged++;
    });
    return { withAny, allUnchanged, total: groups.length };
  }, [groups]);

  // Filter: by default hide PVs ที่ทุก AP เหมือนเดิม
  const visibleGroups = dxMemo(() => {
    if (showUnchangedGroups) return groups;
    return groups.filter(g => (g.counts.added + g.counts.changed + g.counts.missing) > 0);
  }, [groups, showUnchangedGroups]);

  const fmtVal = (v, type) => {
    if (v === null || v === undefined || v === '') return <span style={{ color: 'var(--ink-400)' }}>—</span>;
    if (type === 'number') return fmtNum(parseNum(v), 2);
    if (type === 'date') return fmtDate(v) || String(v);
    return String(v);
  };

  const STATUS_META = {
    added:     { color: 'var(--good)',           icon: '🆕', label: 'ใหม่' },
    changed:   { color: 'oklch(60% 0.18 75)',    icon: '✏️', label: 'แก้' },
    unchanged: { color: 'var(--ink-400)',        icon: '=',  label: 'เหมือนเดิม' },
    missing:   { color: 'var(--bad)',            icon: '⚠️', label: 'หาย' },
  };

  const toggleGroup = (primary) => {
    setOpenGroups(prev => {
      const next = new Set(prev);
      if (next.has(primary)) next.delete(primary);
      else next.add(primary);
      return next;
    });
  };

  const renderItem = (it, idx) => {
    const meta = STATUS_META[it.status];
    const sub = (() => {
      const src = it.existing || it.row;
      if (!src || !subFields.length) return null;
      const parts = subFields.map(k => src[k]).filter(v => v != null && String(v).trim() !== '');
      return parts.length ? parts.map(p => String(p)).join(' · ') : null;
    })();
    const secLabel = secondaryKey ? String((it.existing || it.row || {})[secondaryKey] ?? '').trim() : '';
    return (
      <div key={idx} style={{
        borderLeft: `3px solid ${meta.color}`,
        paddingLeft: 10, paddingTop: 4, paddingBottom: 4,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12 }}>
          <span style={{ fontSize: 14 }}>{meta.icon}</span>
          <span style={{
            fontSize: 10.5, fontWeight: 700, color: meta.color,
            background: `color-mix(in oklch, ${meta.color} 14%, transparent)`,
            padding: '1px 6px', borderRadius: 4, textTransform: 'uppercase', letterSpacing: 0.4,
          }}>{meta.label}</span>
          {secLabel && (
            <span style={{ fontFamily: 'ui-monospace', fontSize: 12, fontWeight: 600, color: 'var(--ink-800)' }}>
              {secLabel}
            </span>
          )}
          {sub && (
            <span style={{ fontSize: 11, color: 'var(--ink-500)', flex: 1, lineHeight: 1.4 }}>
              {sub}
            </span>
          )}
        </div>
        {it.status === 'changed' && it.diff && (
          <div style={{ display: 'grid', gap: 3, marginTop: 4, marginLeft: 26 }}>
            {Object.entries(it.diff).map(([fk, { old, new: nw }]) => {
              const f = fieldByKey[fk];
              const label = f?.label || fk;
              return (
                <div key={fk} style={{ fontSize: 11.5, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ color: 'var(--ink-500)', minWidth: 100 }}>{label}:</span>
                  <span style={{ background: 'color-mix(in oklch, var(--bad) 12%, transparent)', padding: '1px 6px', borderRadius: 4, textDecoration: 'line-through', color: 'var(--bad)' }}>{fmtVal(old, f?.type)}</span>
                  <span style={{ color: 'var(--ink-400)' }}>→</span>
                  <span style={{ background: 'color-mix(in oklch, var(--good) 14%, transparent)', padding: '1px 6px', borderRadius: 4, color: 'var(--good)', fontWeight: 600 }}>{fmtVal(nw, f?.type)}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  // เลือกสีกรอบของกร๊ปตาม dominant status (ถ้ามี missing/added/changed ใช้สีนั้น)
  const groupBorderColor = (g) => {
    if (g.counts.missing > 0) return 'var(--bad)';
    if (g.counts.added > 0)   return 'var(--good)';
    if (g.counts.changed > 0) return 'oklch(60% 0.18 75)';
    return 'var(--ink-200)';
  };

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {/* Summary banner */}
      <div style={{
        padding: '10px 14px', borderRadius: 8,
        background: 'color-mix(in oklch, var(--brand-500) 8%, transparent)',
        border: '1px solid color-mix(in oklch, var(--brand-500) 26%, transparent)',
        fontSize: 12.5, lineHeight: 1.65,
      }}>
        <div style={{ fontWeight: 700, color: 'var(--brand-700)', marginBottom: 4 }}>
          📋 ตรวจสอบข้อมูลก่อนนำเข้า — match ด้วย{' '}
          <code style={{ fontFamily: 'ui-monospace', background: 'rgba(0,0,0,0.06)', padding: '1px 5px', borderRadius: 3 }}>
            {dedupKeys.join(' + ')}
          </code>
          {dateRange && <> · ขอบเขตวันที่ <strong>{dateRange.lo}</strong> ถึง <strong>{dateRange.hi}</strong></>}
        </div>
        <div style={{ color: 'var(--ink-700)', display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <span>📦 ไฟล์ <strong>{total}</strong> แถว</span>
          <span>🗂️ กระทบ <strong>{groupCounts.withAny}</strong> {primaryKey}</span>
          <span style={{ color: 'var(--good)' }}>🆕 {added.length}</span>
          <span style={{ color: 'oklch(55% 0.18 75)' }}>✏️ {changed.length}</span>
          <span style={{ color: 'var(--ink-500)' }}>= {unchanged.length}</span>
          <span style={{ color: 'var(--bad)' }}>⚠️ {missing.length}</span>
          {blankSkipped > 0 && <span>⏭️ ข้ามว่าง {blankSkipped}</span>}
        </div>
        {groupCounts.allUnchanged > 0 && (
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11.5, marginTop: 6, cursor: 'pointer', color: 'var(--ink-600)' }}>
            <input type="checkbox" checked={showUnchangedGroups} onChange={e => setShowUnchangedGroups(e.target.checked)} />
            แสดง {primaryKey} ที่เหมือนเดิมทั้งหมด ({groupCounts.allUnchanged})
          </label>
        )}
      </div>

      {/* PV group list */}
      <div style={{ maxHeight: 420, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingRight: 4 }}>
        {visibleGroups.length === 0 && (
          <div style={{ padding: 20, textAlign: 'center', color: 'var(--ink-500)', fontSize: 12.5 }}>
            ไม่มีกลุ่มที่กระทบ — ทุกอย่างเหมือนเดิม
          </div>
        )}
        {visibleGroups.map((g) => {
          const border = groupBorderColor(g);
          const totalAP = g.items.length;
          // เปิดอัตโนมัติถ้ามี <= 5 กร๊ป (เพราะอ่านได้หมด); ที่เหลือ click เพื่อขยาย
          const open = openGroups.has(g.primary) || (visibleGroups.length <= 5);
          return (
            <div key={g.primary} style={{
              border: `1px solid ${border}`,
              borderRadius: 8, overflow: 'hidden',
              background: `color-mix(in oklch, ${border} 4%, transparent)`,
              flexShrink: 0,   // กัน flex items ย่อตัวลงเมื่อ total > maxHeight
            }}>
              <button type="button" onClick={() => toggleGroup(g.primary)}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
                  padding: '8px 12px', background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left',
                }}>
                <span style={{ fontFamily: 'ui-monospace', fontWeight: 700, color: 'var(--brand-700)', fontSize: 13 }}>{g.primary}</span>
                {g.payee && <span style={{ fontSize: 11.5, color: 'var(--ink-600)', flex: 1, lineHeight: 1.4 }}>{g.payee}</span>}
                <span style={{ fontSize: 11, color: 'var(--ink-500)' }}>
                  {totalAP} {secondaryKey || 'AP'}
                </span>
                <span style={{ display: 'flex', gap: 4 }}>
                  {g.counts.changed > 0  && <span style={{ fontSize: 10.5, fontWeight: 700, padding: '1px 6px', borderRadius: 4, background: 'color-mix(in oklch, oklch(60% 0.18 75) 14%, transparent)', color: 'oklch(50% 0.18 75)' }}>✏️ {g.counts.changed}</span>}
                  {g.counts.added > 0    && <span style={{ fontSize: 10.5, fontWeight: 700, padding: '1px 6px', borderRadius: 4, background: 'color-mix(in oklch, var(--good) 14%, transparent)', color: 'var(--good)' }}>🆕 {g.counts.added}</span>}
                  {g.counts.missing > 0  && <span style={{ fontSize: 10.5, fontWeight: 700, padding: '1px 6px', borderRadius: 4, background: 'color-mix(in oklch, var(--bad) 14%, transparent)', color: 'var(--bad)' }}>⚠️ {g.counts.missing}</span>}
                  {g.counts.unchanged > 0 && <span style={{ fontSize: 10.5, fontWeight: 700, padding: '1px 6px', borderRadius: 4, background: 'var(--ink-50, #f4f6f9)', color: 'var(--ink-600)', border: '1px solid var(--ink-100)' }}>✓ {g.counts.unchanged}</span>}
                </span>
                <span style={{ fontSize: 11, color: 'var(--ink-500)', marginLeft: 4 }}>{open ? '▲' : '▼'}</span>
              </button>
              {open && (
                <div style={{ padding: '6px 12px 10px', display: 'grid', gap: 6 }}>
                  {g.items.map((it, i) => renderItem(it, i))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Missing delete checkbox (footer) */}
      {missing.length > 0 && (
        <label style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '10px 12px', borderRadius: 8,
          border: '1px solid var(--bad)',
          background: 'color-mix(in oklch, var(--bad) 6%, transparent)',
          fontSize: 12.5, cursor: 'pointer',
        }}>
          <input type="checkbox" checked={deleteMissing} onChange={e => setDeleteMissing(e.target.checked)} />
          <span>
            ⚠️ มี <strong>{missing.length}</strong> รายการที่อยู่ใน DB{dateRange ? <> ภายในช่วงวันที่ <strong>{dateRange.lo}</strong> ถึง <strong>{dateRange.hi}</strong></> : null} แต่ไม่มีในไฟล์ใหม่ —
            ติ๊กเพื่อ <strong style={{ color: 'var(--bad)' }}>ลบออกจาก DB ด้วย</strong> (default: เก็บไว้)
          </span>
        </label>
      )}
    </div>
  );
}

// ─── Page configs ─────────────────────────────────────────────────────────────

// ─── ก็อปประมาณการยกชุดข้ามเดือน (ยกจาก BIO page_cashflow.jsx · 2026-12-15) ─────────
//   ขึ้นเดือนใหม่ทีต้องคีย์รายการประจำใหม่ทั้งชุด (เงินเดือน · ค่าเช่า · ค่าน้ำไฟ · ค่างวด)
//   → ก็อปจากเดือนก่อนมายกชุดก่อน ให้ "มีรายการ" แล้วค่อยไล่แก้ตัวเลขทีหลัง
//   กติกา: เลื่อนวันตามเดือนใหม่ · ยอดเดิม · สถานะกลับเป็น PLANNED ทุกแถว
//   วันที่ 29-31 ที่ไม่มีในเดือนปลายทาง → ตกลงมาที่วันสุดท้ายของเดือน (ไม่เด้งข้ามเดือน)
//   ★ ต่างจาก BIO: ไม่มีหน้า #recurring (ทะเบียนค่าใช้จ่ายประจำ) · หมวดใช้ผังกลาง CF_CATS 8 หมวด
//     · ไม่ก็อป AR (ประมาณการรับที่วางจากใบแจ้งหนี้ใน Bank Daily — ก็อปไป = ลูกหนี้ผี)
function cfShiftDateToMonth(dateISO, year, month) {
  const iso  = toISODate(dateISO);
  const day  = Number(String(iso || '').split('-')[2]) || 1;
  const last = new Date(year, month, 0).getDate();
  const d    = Math.min(day, last);
  return `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
//   ก็อปได้เฉพาะ "ประมาณการที่คีย์มือ" เท่านั้น —
//   AP = ผูกใบเจ้าหนี้จริง (ก็อปมาเดือนใหม่ = หนี้ผี ไม่มีใบจริงรองรับ)
//   AR = ผูกใบแจ้งหนี้ (วางประมาณการรับจาก Bank Daily) — ก็อปมา = คาดรับเงินที่ไม่มีใบรองรับ
//   BANK_RECON / RECURRING = ข้อมูลที่ติดมาจาก BIO · CANCELED = ยกเลิกไปแล้ว
function cfIsCopyableForecast(fe) {
  const et = String(fe.EXPENSE_TYPE || '').trim().toUpperCase();
  if (et === 'AP' || et === 'AR' || et === 'BANK_RECON' || et === 'RECURRING') return false;
  return String(fe.STATUS || '').trim().toUpperCase() !== 'CANCELED';
}
//   กันก็อปซ้ำ — รายการที่ (ชื่อ + วันที่ + ยอด) ตรงกับของที่มีอยู่แล้วในเดือนปลายทาง
//   จะถูกติ๊กออกให้ตั้งแต่แรก (ติ๊กกลับเองได้ถ้าตั้งใจให้มี 2 รอบจริงๆ)
function cfForecastDupKey(desc, iso, amount) {
  return [
    String(desc || '').trim().toLowerCase(),
    Number(String(iso || '').split('-')[2]) || 0,
    Math.round(Math.abs(Number(amount) || 0)),
  ].join('|');
}
// ป้ายหมวดของรายการประมาณการ — ฝั่งรับไม่มีหมวดรายจ่าย (โชว์ป้ายฝั่งรับแทน)
//   categorizeForecastEntry คืน 0 ได้ (ไม่เข้ากฎไหนเลย) ⇒ ปิดท้ายด้วย CF_CAT_FALLBACK เอง
function feCatLabel(fe) {
  const amount = Number(fe.AMOUNT || fe.amount || 0);
  if (amount > 0) return String(fe.EXPENSE_TYPE || '').trim().toUpperCase() === 'LOAN' ? 'เงินกู้' : 'รับเงิน';
  const n = categorizeForecastEntry(fe) || CF_CAT_FALLBACK;
  return n + ' · ' + cfCatLabel(n);
}

//   targetPick = ให้เลือก "เดือนปลายทาง" ได้เอง (หน้าประมาณการรายจ่ายไม่มีตัวเลือกเดือนของตัวเอง)
function CfCopyForecastModal({ data, year, month, monthNames, onClose, onCopy, targetPick }) {
  const pad2 = (n) => String(n).padStart(2, '0');
  const prevKeyOf = (y, m) => `${m === 1 ? y - 1 : y}-${pad2(m === 1 ? 12 : m - 1)}`;

  const [tgtKey, setTgtKey] = dxState(`${year}-${pad2(month)}`);
  const tgtY = Number(tgtKey.split('-')[0]);
  const tgtM = Number(tgtKey.split('-')[1]);
  const [srcKey, setSrcKey] = dxState(() => prevKeyOf(year, month));
  const srcY = Number(srcKey.split('-')[0]);
  const srcM = Number(srcKey.split('-')[1]);
  // เปลี่ยนเดือนปลายทาง → ตั้งต้นทางเป็น "เดือนก่อนหน้าเดือนนั้น" ให้อัตโนมัติ (แก้เองต่อได้)
  const changeTarget = (k) => {
    setTgtKey(k);
    const y = Number(k.split('-')[0]), m = Number(k.split('-')[1]);
    setSrcKey(prevKeyOf(y, m));
  };

  // เดือนต้นทางเลือกย้อนหลังได้ 12 เดือน (เดือนก่อนหน้าคีย์ไม่ครบ → ย้อนไปหยิบเดือนที่ครบแทน)
  const monthOpts = dxMemo(() => {
    const out = [];
    for (let i = 1; i <= 12; i++) {
      let m = tgtM - i, y = tgtY;
      while (m <= 0) { m += 12; y -= 1; }
      out.push({ v: `${y}-${pad2(m)}`, label: `${monthNames[m - 1]} ${y}` });
    }
    return out;
  }, [tgtY, tgtM]);

  // เดือนปลายทางให้เลือก — ย้อนหลัง 3 เดือน ถึงล่วงหน้า 9 เดือน จากเดือนตั้งต้น
  const targetOpts = dxMemo(() => {
    const out = [];
    for (let i = -3; i <= 9; i++) {
      let m = month + i, y = year;
      while (m <= 0) { m += 12; y -= 1; }
      while (m > 12)  { m -= 12; y += 1; }
      out.push({ v: `${y}-${pad2(m)}`, label: `${monthNames[m - 1]} ${y}` });
    }
    return out;
  }, [year, month]);

  // รายการที่มีอยู่แล้วในเดือนปลายทาง — ใช้เช็คซ้ำ
  const existingKeys = dxMemo(() => {
    const s = new Set();
    (data.forecastEntries || []).forEach(fe => {
      const d = toISODate(fe.PAYMENT_DATE || fe.DATE);
      if (!inMonth(d, tgtY, tgtM)) return;
      s.add(cfForecastDupKey(fe.DESCRIPTION, d, fe.AMOUNT));
    });
    return s;
  }, [data.forecastEntries, tgtY, tgtM]);

  const cands = dxMemo(() => {
    const out = [];
    (data.forecastEntries || []).forEach(fe => {
      if (!cfIsCopyableForecast(fe)) return;
      const d = toISODate(fe.PAYMENT_DATE || fe.DATE);
      if (!inMonth(d, srcY, srcM)) return;
      const newDate = cfShiftDateToMonth(d, tgtY, tgtM);
      const amount = Number(fe.AMOUNT || fe.amount || 0);
      out.push({
        fe, id: fe.id, oldDate: d, newDate, amount,
        desc: fe.DESCRIPTION || '—',
        catLabel: feCatLabel(fe),
        dup: existingKeys.has(cfForecastDupKey(fe.DESCRIPTION, newDate, fe.AMOUNT)),
      });
    });
    return out.sort((a, b) => (a.newDate < b.newDate ? -1 : a.newDate > b.newDate ? 1 : 0));
  }, [data.forecastEntries, srcY, srcM, tgtY, tgtM, existingKeys]);

  // ติ๊กไว้ทั้งหมด ยกเว้นที่ซ้ำกับของเดิมในเดือนปลายทาง
  const [sel, setSel] = dxState({});
  dxEffect(() => {
    const s = {};
    cands.forEach(c => { s[c.id] = !c.dup; });
    setSel(s);
  }, [cands]);

  // ── แก้รายละเอียดก่อนก็อป (วันที่ / ชื่อรายการ / ยอด) ──────────────────
  //   แก้ที่นี่ = แก้เฉพาะ "แถวใหม่ที่กำลังจะสร้าง" — ของเดือนต้นทางไม่ถูกแตะ
  //   เก็บแยกใน edits (key = id แถวต้นทาง) · เปลี่ยนเดือนแล้วล้างทิ้ง เริ่มใหม่
  const [edits, setEdits] = dxState({});
  dxEffect(() => { setEdits({}); }, [cands]);
  const setEdit = (id, patch) => setEdits(prev => ({ ...prev, [id]: { ...(prev[id] || {}), ...patch } }));
  const fmtMag = (v) => {
    const m = Math.abs(Number(v) || 0);
    if (!m) return '';
    return m.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  };
  //   พิมพ์ได้เฉพาะตัวเลข + จุดทศนิยม แล้วใส่ comma ให้ระหว่างพิมพ์
  const fmtAmtInput = (raw) => {
    const cleaned = String(raw).replace(/[^\d.]/g, '');
    const [intPart, ...rest] = cleaned.split('.');
    const dec = rest.length ? '.' + rest.join('').slice(0, 2) : '';
    const int = intPart.replace(/^0+(?=\d)/, '');
    return (int ? Number(int).toLocaleString('en-US') : (dec ? '0' : '')) + dec;
  };
  const parseAmt = (s) => Number(String(s).replace(/,/g, '')) || 0;

  //   แถวที่ใช้จริง = ค่าที่แก้แล้ว (ยังไม่แก้ = ค่าที่ก็อปมาตรงๆ) · dup/ยอดรวมคิดจากค่าที่แก้
  const rows = cands.map(c => {
    const e = edits[c.id] || {};
    const date   = e.date   != null ? e.date   : c.newDate;
    const desc   = e.desc   != null ? e.desc   : c.desc;
    const amount = e.amount != null ? e.amount : c.amount;
    return { ...c, date, desc, amount,
      origAmount: c.amount,                      // ไว้คงเครื่องหมาย จ่าย(−)/รับ(+) ตอนพิมพ์ยอดใหม่
      amountStr: e.amountStr != null ? e.amountStr : fmtMag(c.amount),
      edited: date !== c.newDate || desc !== c.desc || amount !== c.amount,
      dup: existingKeys.has(cfForecastDupKey(desc, date, amount)) };
  });

  const picked = rows.filter(c => sel[c.id]);
  const nDup   = rows.filter(c => c.dup).length;
  const sumOut = picked.filter(c => c.amount < 0).reduce((s, c) => s + Math.abs(c.amount), 0);
  const sumIn  = picked.filter(c => c.amount > 0).reduce((s, c) => s + c.amount, 0);
  const allOn  = rows.length > 0 && picked.length === rows.length;
  const toggleAll = () => {
    const s = {};
    rows.forEach(c => { s[c.id] = !allOn; });
    setSel(s);
  };

  const th = { padding: '5px 8px', textAlign: 'left', fontSize: 11.5, color: 'var(--ink-600)', fontWeight: 600 };
  const td = { padding: '4px 8px', fontSize: 12 };
  const inp = (extra) => ({
    padding: '3px 7px', border: '1px solid var(--ink-200)', borderRadius: 6, background: 'var(--surface)',
    color: 'inherit', fontSize: 12, fontFamily: 'inherit', outline: 'none', ...extra,
  });
  const stopClick = (e) => e.stopPropagation();   // กดในช่องกรอก ≠ ติ๊กเลือก/ยกเลิกแถว

  return (
    <Modal open title={`ก็อปประมาณการยกชุด → ${monthNames[tgtM - 1]} ${tgtY}`} maxWidth={960} onClose={onClose}
      footer={<>
        <button className="btn" onClick={onClose}>ยกเลิก</button>
        <button className="btn btn-primary" disabled={picked.length === 0}
          onClick={() => onCopy(picked, { year: tgtY, month: tgtM, label: `${monthNames[tgtM - 1]} ${tgtY}` })}
          style={picked.length === 0 ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}>
          <Icon name="copy" size={14} /> ก็อปมา {picked.length} รายการ
        </button>
      </>}>
      {/* เลือกเดือนต้นทาง */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <span style={{ fontSize: 12.5, color: 'var(--ink-600)' }}>ก็อปจากเดือน</span>
        <select value={srcKey} onChange={e => setSrcKey(e.target.value)}
          style={{ padding: '5px 10px', borderRadius: 8, border: '1.5px solid var(--ink-300)', background: 'var(--surface)',
                   color: 'inherit', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
          {monthOpts.map(o => <option key={o.v} value={o.v}>{o.label}</option>)}
        </select>
        <span style={{ fontSize: 12.5, color: 'var(--ink-600)' }}>→ มาที่</span>
        {targetPick
          ? <select value={tgtKey} onChange={e => changeTarget(e.target.value)}
              style={{ padding: '5px 10px', borderRadius: 8, border: '1.5px solid var(--brand-500)', background: 'var(--surface)',
                       color: 'inherit', fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' }}>
              {targetOpts.map(o => <option key={o.v} value={o.v}>{o.label}</option>)}
            </select>
          : <b style={{ fontSize: 13.5 }}>{monthNames[tgtM - 1]} {tgtY}</b>}
        <span style={{ marginLeft: 'auto', fontSize: 11.5, color: 'var(--ink-500)' }}>
          เลื่อนวันตามเดือนใหม่ · สถานะ PLANNED · <strong style={{ color: 'var(--ink-600)' }}>แก้วัน/ชื่อ/ยอดในตารางได้เลยก่อนกดก็อป</strong>
        </span>
      </div>

      {/* สรุปสิ่งที่จะก็อป */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
        {[
          { label: 'จะก็อป',      txt: `${picked.length} / ${rows.length} รายการ`, color: 'var(--brand-600)' },
          { label: 'รวมคาดจ่าย', txt: fmtNum(sumOut, 0), color: 'var(--bad)' },
          { label: 'รวมคาดรับ',  txt: fmtNum(sumIn, 0),  color: 'var(--good)' },
        ].map(({ label, txt, color }) => (
          <div key={label} style={{ flex: 1, background: 'var(--ink-50)', borderRadius: 8, padding: '8px 14px', textAlign: 'center' }}>
            <div style={{ fontSize: 11, color: 'var(--ink-500)', marginBottom: 2 }}>{label}</div>
            <div style={{ fontSize: 16, fontWeight: 700, color, fontVariantNumeric: 'tabular-nums' }}>{txt}</div>
          </div>
        ))}
      </div>

      {nDup > 0 && (
        <div style={{ fontSize: 11.5, color: 'var(--warn)', marginBottom: 8 }}>
          ⚠ มี {nDup} รายการที่เดือน {monthNames[tgtM - 1]} มีอยู่แล้ว (ชื่อ+วัน+ยอดตรงกัน) — ติ๊กออกให้แล้ว กันก็อปซ้ำ
        </div>
      )}

      {rows.length === 0 ? (
        <div style={{ padding: 26, textAlign: 'center', color: 'var(--ink-500)', fontSize: 12.5 }}>
          เดือนที่เลือกไม่มีรายการประมาณการที่คีย์มือ<br />
          <span style={{ fontSize: 11.5, color: 'var(--ink-400)' }}>
            (ไม่นับแผนจ่ายเจ้าหนี้ / แผนรับเงินจากใบแจ้งหนี้ ที่วางจาก Bank Daily)
          </span>
        </div>
      ) : (
        <div style={{ maxHeight: '46vh', overflow: 'auto', border: '1px solid var(--ink-100)', borderRadius: 8 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead style={{ position: 'sticky', top: 0, background: 'var(--ink-100)', zIndex: 1 }}>
              <tr>
                <th style={{ ...th, width: 34, textAlign: 'center' }}>
                  <input type="checkbox" checked={allOn} onChange={toggleAll} style={{ cursor: 'pointer' }}
                    title={allOn ? 'ติ๊กออกทั้งหมด' : 'ติ๊กทั้งหมด'} />
                </th>
                <th style={{ ...th, width: 196 }}>วันที่จ่าย <span style={{ fontWeight: 400, color: 'var(--ink-400)' }}>(เดิม → ใหม่)</span></th>
                <th style={th}>รายการ</th>
                <th style={{ ...th, width: 150 }}>หมวด</th>
                <th style={{ ...th, width: 122, textAlign: 'right' }}>จำนวน</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(c => (
                <tr key={c.id} onClick={() => setSel(s => ({ ...s, [c.id]: !s[c.id] }))}
                  style={{ borderBottom: '1px solid var(--ink-100)', cursor: 'pointer',
                           background: sel[c.id] ? 'color-mix(in oklch, var(--brand-500) 8%, transparent)' : 'transparent',
                           opacity: sel[c.id] ? 1 : 0.6 }}>
                  <td style={{ ...td, textAlign: 'center' }}>
                    <input type="checkbox" checked={!!sel[c.id]} onChange={() => {}} style={{ cursor: 'pointer' }} />
                  </td>
                  <td style={{ ...td, whiteSpace: 'nowrap', color: 'var(--ink-500)' }}>
                    {fmtDate(c.oldDate)} <span style={{ color: 'var(--ink-300)' }}>→</span>{' '}
                    <input type="date" value={c.date} onClick={stopClick}
                      onChange={e => setEdit(c.id, { date: e.target.value })}
                      title="วันที่จ่ายของแถวใหม่ — แก้ได้"
                      style={inp({ width: 124, fontWeight: 700 })} />
                  </td>
                  <td style={td}>
                    <input type="text" value={c.desc} onClick={stopClick}
                      onChange={e => setEdit(c.id, { desc: e.target.value })}
                      placeholder="ชื่อรายการ"
                      style={inp({ width: '100%', boxSizing: 'border-box' })} />
                    {c.dup && <span style={{ fontSize: 10.5, color: 'var(--warn)' }}>· มีอยู่แล้วในเดือนปลายทาง</span>}
                    {c.edited && <span title="แก้จากของเดิมแล้ว" style={{ fontSize: 10.5, color: 'var(--brand-600)', marginLeft: 6 }}>✏️ แก้แล้ว</span>}
                  </td>
                  <td style={{ ...td, color: 'var(--ink-500)' }}>{c.catLabel}</td>
                  <td style={{ ...td, textAlign: 'right' }}>
                    <input type="text" inputMode="decimal" value={c.amountStr} onClick={stopClick}
                      onChange={e => {
                        const s = fmtAmtInput(e.target.value);
                        setEdit(c.id, { amountStr: s, amount: (c.origAmount < 0 ? -1 : 1) * parseAmt(s) });
                      }}
                      placeholder="0"
                      title={c.origAmount < 0 ? 'ยอดจ่าย — พิมพ์เป็นเลขบวก ระบบคงเครื่องหมายจ่ายให้' : 'ยอดรับ'}
                      style={inp({ width: 108, textAlign: 'right', fontVariantNumeric: 'tabular-nums', fontWeight: 600,
                                   color: c.origAmount < 0 ? 'var(--bad)' : 'var(--good)' })} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}

// ─── ประมาณการรายจ่าย (ยกจาก BIO · 2026-12-15) ────────────────────────────────
//   ตาราง forecastEntries ทั้งก้อน — รายการเดียวกับที่ ➕ เพิ่มประมาณการ / วางแผนจ่าย AP /
//   วางประมาณการรับ ใน Bank Daily สร้าง · เหตุที่ต้องมี: พาเนลประมาณการใน Bank Daily โชว์เฉพาะ
//   รายการที่วันที่ ≥ วันนี้ ⇒ รายการที่วันผ่านไปแล้ว (หรือคีย์วันย้อนหลัง) หายจากจอแต่ยังค้างในฐานข้อมูล
//   ไม่มีที่ให้เข้าไปแก้/ลบ — หน้านี้เห็นทุกรายการไม่ว่าวันไหน
//   ★ ต่างจาก BIO: หมวดใช้ผังกลาง CF_CATS (8 หมวด · BIO ยังเป็น 1-4) · มีตัวกรอง/ป้าย AR ·
//     ไม่มีลิงก์ไปหน้า #recurring / ตัวกรอง BANK_RECON (BIGDREAM ไม่มีหน้านั้น)
function ForecastEntriesPage({ data, setData, toast }) {
  // Build Bank_AC options from active bank accounts (skip closed/dormant)
  // Supports both legacy seed schema (accountNo/bankName) and v2 sync schema (Bank_AC/BANK_NAME)
  const bankOptions = dxMemo(() => {
    const accounts = (data.bankAccounts || [])
      .filter(b => {
        const t = String(b.accountType || b.account_type || '').toLowerCase();
        return t !== 'closed' && t !== 'dormant';   // active accounts only
      })
      .map(b => {
        const ac   = b.Bank_AC || b.bankAc || b.bank_ac || b.accountNo || b.account_no || '';
        const name = b.BANK_NAME || b.bankName || b.bank_name || '';
        return {
          value: ac,
          label: ac ? `${name} · ${ac}` : (name || '— ไม่ทราบบัญชี —'),
        };
      })
      .filter(o => o.value);
    return [{ value: '', label: '— เลือกบัญชี —' }, ...accounts];
  }, [data.bankAccounts]);

  // ── รายการ AP ที่ "ตัด PV แล้ว + ไม่อยู่ในเจ้าหนี้คงค้างแล้ว" → ลบออกจริง (ไม่ควรอยู่หน้านี้) ──
  //    เฉพาะแถววางแผนจ่าย AP (EXPENSE_TYPE='AP', ยังไม่ ACTUAL/BOOKED) ที่ REF_DOC:
  //    (1) มี PV ตัดไปแล้ว (∈ pvSettledDocs) และ (2) ไม่อยู่ในเจ้าหนี้ (∉ payables.vchno)
  //    ★ ไม่ต้องคุมด้วย _apPartiallyPaid — ใบที่จ่ายบางส่วนยังอยู่ในเจ้าหนี้คงค้าง ⇒ ข้อ (2) กันไว้แล้ว
  const staleApIds = dxMemo(() => {
    const norm = (s) => String(s == null ? '' : s).trim();
    const fe = data.forecastEntries || [], pv = data.pvVouchers || [], ap = data.payables || [];
    if (!fe.length || !pv.length) return [];
    const paid = new Set(); pv.forEach(p => pvSettledDocs(p).forEach(d => paid.add(d)));   // AP_No + บิลย่อย settles[]
    const pay  = new Set(ap.map(p => norm(p.vchno)).filter(Boolean));
    const ids = [];
    fe.forEach(e => {
      const et  = norm(e.EXPENSE_TYPE || e.expense_type).toUpperCase();
      const st  = norm(e.STATUS || e.status).toUpperCase();
      const ref = norm(e.REF_DOC || e.ref_doc);
      if (et !== 'AP' || !ref) return;
      if (st === 'ACTUAL' || st === 'BOOKED' || st === 'DONE') return;
      if (paid.has(ref) && !pay.has(ref)) ids.push(e.id);
    });
    return ids;
  }, [data.forecastEntries, data.pvVouchers, data.payables]);

  // ลบจริง — ทำเป็น "แบตช์" ไม่เกิน ~25% ของตารางต่อรอบ เพื่อไม่ชน mass-delete guard ของ sync
  //   (กรณีปกติมีไม่กี่รายการ → ลบครบในคลิกเดียว · ถ้าเยอะให้กดซ้ำจนหมด)
  const purgePaidAp = () => {
    const ids = staleApIds;
    if (!ids.length) return;
    const total = (data.forecastEntries || []).length;
    const safeBatch = Math.max(1, Math.floor(total * 0.25));
    const batch = ids.slice(0, safeBatch);
    const remaining = ids.length - batch.length;
    if (!confirm(`ลบรายการ AP ที่จ่ายผ่าน PV แล้ว (และไม่อยู่ในเจ้าหนี้คงค้าง) ถาวร ${batch.length} รายการ?`
      + (remaining > 0 ? `\n\n(มีทั้งหมด ${ids.length} รายการ — รอบนี้ลบ ${batch.length} กันระบบกันข้อมูลหายบล็อก · กดซ้ำเพื่อลบที่เหลือ ${remaining})` : ''))) return;
    const set = new Set(batch);
    let updated;
    setData(d => { updated = { ...d, forecastEntries: (d.forecastEntries || []).filter(r => !set.has(r.id)) }; return updated; });
    if (updated && window.WTPData && window.WTPData.forceSyncNow) setTimeout(() => window.WTPData.forceSyncNow(updated), 0);
    if (toast) toast(`ลบ ${batch.length} รายการแล้ว` + (remaining > 0 ? ` · เหลืออีก ${remaining}` : ' · ครบแล้ว'));
  };

  // ── ก็อปประมาณการยกชุดจากเดือนก่อน ──
  //   ขึ้นเดือนใหม่ทีต้องคีย์รายการประจำใหม่หมด — ดึงของเดือนก่อนมาทั้งชุดก่อน แล้วค่อยไล่แก้ตัวเลข
  const feCanEdit = window.WTPAuth ? window.WTPAuth.can('canEdit') : true;
  const feCanDelete = window.WTPAuth ? window.WTPAuth.can('canDelete') : true;
  const [copyOpen, setCopyOpen] = dxState(false);
  const nowFe = new Date();
  const todayISO = `${nowFe.getFullYear()}-${String(nowFe.getMonth() + 1).padStart(2, '0')}-${String(nowFe.getDate()).padStart(2, '0')}`;
  const handleCopyForecast = (picked, tgt) => {
    if (!picked || !picked.length) return;
    const stamp = Date.now();
    const rows = picked.map((c, i) => ({
      id: (window.WTPData && WTPData.newId) ? WTPData.newId() : ('fe-cp-' + stamp + '-' + i),
      DATE:         todayISO,
      // ★ ใช้ค่าที่ user แก้ในหน้าต่างก็อป (c.date/c.desc/c.amount) ไม่ใช่ค่าเดิมของแถวต้นทาง
      PAYMENT_DATE: c.date || c.newDate,
      EXPENSE_TYPE: c.fe.EXPENSE_TYPE || 'Manual',
      DESCRIPTION:  String(c.desc || '').trim() || c.fe.DESCRIPTION || '',
      JOB_NO:       c.fe.JOB_NO || null,
      PROJECT_NAME: c.fe.PROJECT_NAME || null,
      AMOUNT:       c.amount != null ? c.amount : c.fe.AMOUNT,
      Bank_AC:      c.fe.Bank_AC || null,
      STATUS:       'PLANNED',
      CATEGORY:     c.fe.CATEGORY || null,
      IS_ACCRUED:   c.fe.IS_ACCRUED || null,
      NOTE:         c.fe.NOTE || null,
      ACTUAL_AMOUNT: null, ACTUAL_DATE: null, REF_DOC: null, BOOKED_AT: null,
      CFS_ACTIVITY: c.fe.CFS_ACTIVITY || null,
    }));
    let updated;
    setData(d => { updated = { ...d, forecastEntries: [...(d.forecastEntries || []), ...rows] }; return updated; });
    if (updated && window.WTPData && window.WTPData.forceSyncNow) setTimeout(() => window.WTPData.forceSyncNow(updated), 0);
    setCopyOpen(false);
    if (toast) toast(`ก็อปประมาณการมา ${rows.length} รายการ → ${(tgt && tgt.label) || 'เดือนที่เลือก'} · ปรับตัวเลขได้เลย`);
  };

  // รายการที่วันที่ผ่านไปแล้วแต่ยังเป็น PLANNED — Bank Daily ไม่โชว์แล้ว (นับเฉพาะวันนี้เป็นต้นไป)
  //   ⇒ บอกให้รู้ว่ามีของค้าง จะได้ลบ/เลื่อนวันที่นี่ (ต้นเหตุที่ต้องยกหน้านี้กลับมา)
  const pastPlanned = dxMemo(() => (data.forecastEntries || []).filter(e => {
    const st = String(e.STATUS || e.status || 'PLANNED').trim().toUpperCase();
    if (st !== 'PLANNED' && st !== '') return false;
    const d = toISODate(e.PAYMENT_DATE || e.payment_date || '');
    return !d || d < todayISO;
  }).length, [data.forecastEntries, todayISO]);

  const copyBar = feCanEdit ? (
    <div className="card" style={{ padding: '10px 16px', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <div style={{ flex: 1, minWidth: 220 }}>
        <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--ink-800)' }}>📋 ขึ้นเดือนใหม่ — ก็อปประมาณการยกชุดจากเดือนก่อน</div>
        <div style={{ fontSize: 11.5, color: 'var(--ink-500)', marginTop: 2 }}>
          ดึงรายการที่คีย์มือมาทั้งเดือน เลื่อนวันให้อัตโนมัติ แล้วค่อยแก้ตัวเลขทีหลัง ·
          ไม่ก็อปแผนจ่ายเจ้าหนี้ / แผนรับเงินจากใบแจ้งหนี้ (วางใหม่ที่หน้า Bank Daily)
        </div>
      </div>
      <button className="btn btn-primary" onClick={() => setCopyOpen(true)}>
        <Icon name="copy" size={14} /> ก็อปประมาณการ
      </button>
    </div>
  ) : null;
  const copyModal = copyOpen ? (
    <CfCopyForecastModal
      data={data}
      year={nowFe.getFullYear()}
      month={nowFe.getMonth() + 1}
      monthNames={['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.']}
      targetPick
      onClose={() => setCopyOpen(false)}
      onCopy={handleCopyForecast}
    />
  ) : null;

  const pastBanner = pastPlanned > 0 ? (
    <div className="card" style={{ padding: '10px 16px', marginBottom: 14, borderLeft: '4px solid var(--warn)',
      background: 'color-mix(in oklch, var(--warn) 6%, var(--surface))', fontSize: 12.5, color: 'var(--ink-700)' }}>
      ⏰ มีรายการ <strong>PLANNED</strong> ที่วันที่จ่ายผ่านไปแล้ว (หรือไม่มีวันที่) <strong>{pastPlanned}</strong> รายการ —
      <strong> ไม่โชว์ใน Bank Daily แล้ว</strong> (Bank Daily นับเฉพาะวันนี้เป็นต้นไป) · เปิดรายการเพื่อเลื่อนวัน
      {feCanDelete ? ' หรือลบทิ้ง' : ' · ลบได้เฉพาะบัญชีหัวหน้า (manager)'} · เรียงตาม "วันที่จ่าย" เพื่อหาง่าย
    </div>
  ) : null;

  const purgeBanner = staleApIds.length > 0 ? (
    <div className="card" style={{ padding: '12px 16px', marginBottom: 14, borderLeft: '4px solid var(--bad)',
      background: 'color-mix(in oklch, var(--bad) 5%, var(--surface))', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <div style={{ flex: 1, minWidth: 200 }}>
        <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--ink-800)' }}>
          🗑 มีรายการ AP ที่จ่ายผ่าน PV แล้ว {staleApIds.length} รายการ — ไม่ควรอยู่ในประมาณการ
        </div>
        <div style={{ fontSize: 11.5, color: 'var(--ink-500)', marginTop: 2 }}>
          ตัด PV แล้ว + ไม่อยู่ในเจ้าหนี้คงค้างแล้ว · AP ที่ยังมีประมาณการให้จัดการที่หน้า Bank Daily
        </div>
      </div>
      {feCanDelete && (
        <button className="btn" style={{ background: 'var(--bad)', color: '#fff', border: 'none' }} onClick={purgePaidAp}>
          <Icon name="trash" size={14} /> ลบถาวร ({staleApIds.length})
        </button>
      )}
    </div>
  ) : null;

  // หมวด = ผังกลาง CF_CATS (shared_bits.jsx) — ห้าม hardcode รายหมวดซ้ำ (ดู CLAUDE.md หัวข้อ 2026-09-14)
  const catOptions = [{ value: '', label: '— จัดหมวดอัตโนมัติจากชื่อรายการ —' }]
    .concat(CF_CATS.map(c => ({ value: String(c.code), label: `${c.code} · ${c.name}` })));

  return (
    <DataCrudPage data={data} setData={setData} toast={toast} config={{
      banner: <>{pastBanner}{copyBar}{purgeBanner}{copyModal}</>,
      title: 'ประมาณการรายจ่าย · รายการประมาณการทั้งหมด',
      sub: 'forecastEntries · รายการเดียวกับประมาณการในหน้า Bank Daily — ที่นี่เห็นทุกรายการ รวมที่วันผ่านไปแล้ว · วาง RAW ได้เลย',
      dataKey: 'forecastEntries',
      addLabel: 'เพิ่มรายการ',
      singular: 'รายการ',
      searchPlaceholder: 'ค้นหา DESCRIPTION / JOB_NO / CATEGORY…',
      searchKeys: ['DESCRIPTION', 'JOB_NO', 'PROJECT_NAME', 'CATEGORY', 'NOTE', 'REF_DOC'],
      filters: [
        { key: 'Manual', label: 'Manual (กรอกเอง)' },
        { key: 'AP',     label: 'AP (วางแผนจ่าย)' },
        { key: 'AR',     label: 'AR (วางแผนรับ)' },
        { key: 'LOAN',   label: 'LOAN (เงินกู้)' },
      ],
      filterFn: (r, k) => {
        const et = String(r.EXPENSE_TYPE || r.expense_type || '').trim();
        if (k === 'Manual') return et === 'Manual' || et === 'Salary' || et === '';
        return et === k;
      },
      emptyRow: {
        DATE: todayISO, PAYMENT_DATE: todayISO, EXPENSE_TYPE: 'Manual',
        DESCRIPTION: '', JOB_NO: '', PROJECT_NAME: '',
        AMOUNT: 0, Bank_AC: '', STATUS: 'PLANNED', CATEGORY: '', IS_ACCRUED: '', NOTE: '',
      },
      tableMaxHeight: 'min(480px, calc(100vh - 400px))',
      columns: [
        { key: 'DATE',          label: 'วันที่บันทึก', type: 'date', width: 100 },
        { key: 'PAYMENT_DATE',  label: 'วันที่จ่าย', type: 'date', width: 100 },
        // ★ ต้องมี width — ตาราง .tbl-tight เป็น table-layout:fixed คอลัมน์ที่ไม่กำหนดความกว้างได้ "ที่เหลือ"
        //   จอแคบ (คอลัมน์อื่นรวมเกินจอ) = เหลือ 0 แล้วชื่อรายการหายทั้งคอลัมน์ · JOB_NO ไม่โชว์ในตาราง
        //   (BIGDREAM ไม่มีหน้าโครงการ — ยังแก้ได้ในหน้าต่างรายละเอียด)
        { key: 'DESCRIPTION',   label: 'รายการ', width: 260, render: r => <div><div style={{ fontWeight: 500 }}>{r.DESCRIPTION || r.label}</div>{r.NOTE && <div className="muted" style={{ fontSize: 11.5 }}>{r.NOTE}</div>}</div> },
        { key: 'EXPENSE_TYPE',  label: 'ต้นทาง', width: 100, render: r => {
          const et = String(r.EXPENSE_TYPE || r.expense_type || '').trim();
          const cfg = et === 'AP' ? ['#d97706','AP · BD']
            : et === 'AR' ? ['#0891b2','AR · BD']
            : et === 'BANK_RECON' ? ['#2e8b4a','STM']
            : et === 'LOAN' ? ['#7c3aed','LOAN']
            : et === 'Salary' ? ['#059669','Salary']
            : ['#64748b','Manual'];
          return <span style={{ display:'inline-block', padding:'1px 7px', borderRadius:4, fontSize:11, fontWeight:700, background: cfg[0]+'22', color: cfg[0], border:'1px solid '+cfg[0]+'55' }}>{cfg[1]}</span>;
        }},
        { key: 'CATEGORY',      label: 'หมวด', width: 150, render: r => {
          const n = cfCatValid(r.CATEGORY);
          if (n) return <Badge kind="b-gray" dot={false}>{n} · {cfCatLabel(n)}</Badge>;
          return r.CATEGORY ? <Badge kind="b-gray" dot={false}>{r.CATEGORY}</Badge> : <span className="muted" title="ยังไม่ได้เลือกหมวด — Bank Daily จัดหมวดจากชื่อรายการให้เอง">อัตโนมัติ</span>;
        }},
        { key: 'AMOUNT',        label: 'จำนวนเงิน', align: 'right', width: 135, render: r => {
          const v = Number(r.AMOUNT || r.amount || 0);
          return <span style={{ color: v < 0 ? 'var(--bad)' : 'var(--good)', fontWeight: 700 }}>{v > 0 ? '+' : ''}{fmtNum(v, 0)}</span>;
        }},
        { key: 'STATUS',        label: 'สถานะ', width: 90, render: r => {
          const s = r.STATUS || r.status || '';
          const kind = s === 'DONE' ? 'b-green' : s === 'CANCELED' ? 'b-red' : s === 'ACTUAL' ? 'b-blue' : 'b-amber';
          return <Badge kind={kind} dot={false}>{s || '—'}</Badge>;
        }},
      ],
      modalFields: [
        { type: 'section', label: 'ข้อมูลประมาณการ (Planned)', icon: 'forecast' },
        { key: 'DATE',          label: 'DATE — วันที่บันทึก',     type: 'date' },
        { key: 'PAYMENT_DATE',  label: 'PAYMENT_DATE — วันที่คาดว่าจ่าย', type: 'date',
            hint: 'Bank Daily โชว์เฉพาะรายการที่วันที่นี้ ≥ วันนี้' },
        { key: 'DESCRIPTION',   label: 'DESCRIPTION — รายการ',    type: 'text', full: true },
        { key: 'JOB_NO',        label: 'JOB_NO — รหัสโครงการ',    type: 'text' },
        { key: 'PROJECT_NAME',  label: 'PROJECT_NAME — ชื่อโครงการ', type: 'text', full: true },
        { key: 'AMOUNT',        label: 'AMOUNT (บาท) · ติดลบ = ออก', type: 'number' },
        { key: 'Bank_AC',       label: 'Bank_AC — เลขที่บัญชี',   type: 'select',
            options: bankOptions,
            hint: bankOptions.length > 1 ? `เลือกจาก ${bankOptions.length - 1} บัญชีในระบบ` : 'ยังไม่มีบัญชีในระบบ — เพิ่มที่หน้า "บันทึกยอดธนาคาร" → แท็บ DATA BANK ก่อน' },
        { key: 'EXPENSE_TYPE',  label: 'EXPENSE_TYPE',
            type: 'select',
            options: [
              { value: 'Manual', label: 'Manual — ทั่วไป' },
              { value: 'LOAN',   label: 'LOAN — เงินกู้' },
              { value: 'Salary', label: 'Salary — เงินเดือน' },
              // AP/AR สร้างจาก Bank Daily (ผูกใบเจ้าหนี้/ใบแจ้งหนี้ด้วย REF_DOC) — ใส่ไว้ให้แก้แถวเดิมแล้วค่าไม่หาย
              { value: 'AP',     label: 'AP — แผนจ่ายเจ้าหนี้ (จาก Bank Daily)' },
              { value: 'AR',     label: 'AR — แผนรับเงิน (จาก Bank Daily)' },
            ],
            hint: 'LOAN = ใช้ในส่วน inflow ของ cashflow' },
        { key: 'CATEGORY',      label: 'CATEGORY (หมวด CF)',
            type: 'select',
            options: catOptions },

        { type: 'section', label: 'STATUS lifecycle', icon: 'check' },
        { key: 'STATUS',        label: 'สถานะรายการ',
            type: 'select',
            options: [
              { value: 'PLANNED',  label: '1️⃣ PLANNED — ประมาณการ (ยังไม่เกิด)' },
              { value: 'ACTUAL',   label: '2️⃣ ACTUAL — เห็นใน statement แล้ว' },
              { value: 'BOOKED',   label: '3️⃣ BOOKED — บัญชีลงระบบแล้ว' },
              { value: 'CANCELED', label: '❌ CANCELED — ยกเลิก' },
            ],
            hint: 'PLANNED → ACTUAL (เมื่อเห็นในแบงค์) → BOOKED (เมื่อบัญชีลงระบบ)' },

        { type: 'section', label: 'ยอดที่เกิดขึ้นจริง (ACTUAL)', icon: 'coin' },
        { key: 'ACTUAL_AMOUNT', label: 'ACTUAL_AMOUNT — ยอดจริงที่เห็น', type: 'number',
            hint: 'กรอกเมื่อสถานะ ≥ ACTUAL — ใช้ค่าจริงตามที่ตัด statement' },
        { key: 'ACTUAL_DATE',   label: 'ACTUAL_DATE — วันที่ตัดจริง', type: 'date',
            hint: 'วันที่ statement แสดงรายการนี้' },

        { type: 'section', label: 'การลงบัญชี (BOOKED)', icon: 'invoice' },
        { key: 'REF_DOC',       label: 'REF_DOC — เลข JV/PV/AP', type: 'text',
            placeholder: 'เช่น JV-2026-002', hint: 'แผนจ่าย AP / แผนรับ AR ใช้ช่องนี้ผูกกับใบจริง — อย่าแก้ถ้าไม่แน่ใจ' },
        { key: 'BOOKED_AT',     label: 'BOOKED_AT — วันที่บัญชีลง', type: 'date' },

        { type: 'section', label: 'อื่นๆ', icon: 'edit' },
        { key: 'IS_ACCRUED',    label: 'IS_ACCRUED', type: 'text' },
        { key: 'NOTE',          label: 'NOTE', type: 'textarea', full: true },
      ],
      summary: (rows) => {
        const inflow  = rows.filter(r => Number(r.AMOUNT||r.amount||0) > 0).reduce((s, r) => s + Number(r.AMOUNT||r.amount||0), 0);
        const outflow = rows.filter(r => Number(r.AMOUNT||r.amount||0) < 0).reduce((s, r) => s + Number(r.AMOUNT||r.amount||0), 0);
        return [
          { label: 'จำนวนรายการ', value: rows.length, unit: ' รายการ', digits: 0, icon: 'forecast', accent: 'var(--brand-500)' },
          { label: 'เงินเข้ารวม',  value: inflow,  accent: 'var(--good)', icon: 'arrow_down' },
          { label: 'เงินออกรวม',   value: Math.abs(outflow), accent: 'var(--bad)',  icon: 'arrow_up' },
          { label: 'สุทธิ',         value: inflow + outflow, accent: (inflow + outflow) >= 0 ? 'var(--good)' : 'var(--bad)', icon: 'coin' },
        ];
      },
    }} />
  );
}

function DataBankPage({ data, setData, toast }) {
  return (
    <DataCrudPage data={data} setData={setData} toast={toast} config={{
      title: 'DATA BANK · บัญชีธนาคาร',
      sub: 'RAW_BANK_BALANCE · ยอดคงเหลือบัญชีธนาคาร · วาง RAW ได้เลย',
      dataKey: 'bankAccounts',
      trackFreshness: true,   // โชว์ "อัปเดตล่าสุดเมื่อไหร่/โดยใคร" ที่หัวหน้า (stamp ใน save)
      addLabel: 'เพิ่มบัญชี',
      singular: 'บัญชี',
      searchPlaceholder: 'ค้นหาธนาคาร/เลขที่บัญชี…',
      searchKeys: ['BANK_NAME', 'Bank_AC', 'NOTE'],
      filters: [
        { key: 'positive', label: 'ยอดเป็นบวก' },
        { key: 'negative', label: 'OD/ติดลบ' },
      ],
      filterFn: (r, k) => {
        const bal = Number(r.BALANCE ?? r.balance ?? 0);
        return k === 'positive' ? bal >= 0 : bal < 0;
      },
      emptyRow: { DATE: data.meta.asOf, BANK_NAME: '', Bank_AC: '', BALANCE: 0, AVAILABLE_BALANCE: 0, HOLD_AMOUNT: 0, NOTE: '' },
      tableMaxHeight: 'min(480px, calc(100vh - 400px))',
      columns: [
        { key: 'BANK_NAME',          label: 'ธนาคาร', width: '22%', render: r => <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, color: 'var(--brand-700)' }}><HpBankLogo name={r.BANK_NAME || r.bankName} /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.BANK_NAME || r.bankName}</span></div> },
        { key: 'Bank_AC',            label: 'เลขที่บัญชี', width: '18%', mono: true },
        { key: 'BALANCE',            label: 'ยอดคงเหลือ', align: 'right', width: '16%', render: r => {
          const v = Number(r.BALANCE ?? r.balance ?? 0);
          return <span style={{ color: v < 0 ? 'var(--bad)' : 'inherit', fontWeight: 600 }}>{fmtNum(v, 2)}</span>;
        }},
        { key: 'AVAILABLE_BALANCE',  label: 'วงเงินใช้ได้', align: 'right', width: '16%', render: r => <span>{fmtNum(Number(r.AVAILABLE_BALANCE||0), 2)}</span> },
        { key: 'HOLD_AMOUNT',        label: 'ยอด Hold', align: 'right', width: '13%', render: r => <span className="muted">{fmtNum(Number(r.HOLD_AMOUNT||0), 2)}</span> },
        { key: 'DATE',               label: 'วันที่อัปเดต', type: 'date', width: 110 },
        { key: 'NOTE',               label: 'หมายเหตุ' },
      ],
      modalHeader: (draft) => {
        const bal   = Number(draft.BALANCE ?? 0);
        const avail = Number(draft.AVAILABLE_BALANCE ?? 0);
        const hold  = Number(draft.HOLD_AMOUNT ?? 0);
        const bank  = draft.BANK_NAME || '—';
        const ac    = draft.Bank_AC || '—';
        return (
          <div style={{
            padding: '16px 18px',
            borderRadius: 12,
            background: bal >= 0
              ? 'linear-gradient(135deg, color-mix(in oklch, var(--brand-500) 12%, transparent), color-mix(in oklch, var(--good) 8%, transparent))'
              : 'linear-gradient(135deg, color-mix(in oklch, var(--bad) 12%, transparent), color-mix(in oklch, var(--bad) 4%, transparent))',
            border: '1px solid var(--ink-100)',
            display: 'grid', gap: 10,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 38, height: 38, borderRadius: 10,
                background: 'color-mix(in oklch, var(--brand-500) 18%, transparent)',
                color: 'var(--brand-700)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}><Icon name="bank" size={20} /></div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--brand-700)' }}>{bank}</div>
                <div className="muted" style={{ fontFamily: 'ui-monospace', fontSize: 12 }}>{ac}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="muted" style={{ fontSize: 10.5, textTransform: 'uppercase', letterSpacing: 0.5 }}>BALANCE</div>
                <div style={{ fontWeight: 700, fontSize: 20, color: bal < 0 ? 'var(--bad)' : 'var(--good)' }}>
                  {fmtNum(bal, 2)} <span style={{ fontSize: 12, color: 'var(--ink-500)' }}></span>
                </div>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, paddingTop: 6, borderTop: '1px dashed var(--ink-100)' }}>
              <div>
                <div className="muted" style={{ fontSize: 10.5 }}>AVAILABLE</div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{fmtNum(avail, 2)}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="muted" style={{ fontSize: 10.5 }}>HOLD</div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{fmtNum(hold, 2)}</div>
              </div>
            </div>
          </div>
        );
      },
      modalFields: [
        { type: 'section', label: 'ข้อมูลบัญชี', icon: 'bank' },
        { key: 'BANK_NAME',         label: 'ชื่อธนาคาร',           type: 'text',   required: true, placeholder: 'เช่น SCB, KBANK, KTB', hint: 'รหัสย่อของธนาคาร' },
        { key: 'Bank_AC',           label: 'เลขที่บัญชี (Bank_AC)', type: 'text',   required: true, placeholder: '0000000000', hint: 'ไม่ต้องใส่ขีดคั่น' },

        { type: 'section', label: 'ยอดเงิน', icon: 'coin' },
        { key: 'BALANCE',           label: 'BALANCE (ยอดคงเหลือ)', type: 'number', suffix: '', required: true, hint: 'ยอดบัญชีรวม — ติดลบหมายถึง OD' },
        { key: 'AVAILABLE_BALANCE', label: 'AVAILABLE (ใช้ได้)',    type: 'number', suffix: '', hint: 'ยอดที่เบิกใช้ได้จริง' },
        { key: 'HOLD_AMOUNT',       label: 'HOLD (ติด hold)',       type: 'number', suffix: '', hint: 'จำนวนที่ถูก hold ไว้' },

        { type: 'section', label: 'อื่นๆ', icon: 'edit' },
        { key: 'DATE',              label: 'DATE (วันที่อัปเดต)',  type: 'date',   hint: 'วันที่ดึงยอดล่าสุด' },
        { key: 'NOTE',              label: 'NOTE (หมายเหตุ)',       type: 'textarea', full: true, rows: 2, placeholder: 'บันทึกเพิ่มเติม เช่น OD Limit, วงเงิน L/C ...' },
      ],
      summary: (rows) => {
        const bal  = rows.reduce((s, r) => s + Number(r.BALANCE ?? r.balance ?? 0), 0);
        const avail= rows.reduce((s, r) => s + Number(r.AVAILABLE_BALANCE ?? 0), 0);
        const pos  = rows.filter(r => Number(r.BALANCE??r.balance??0) >= 0).reduce((s, r) => s + Number(r.BALANCE??r.balance??0), 0);
        return [
          { label: 'จำนวนบัญชี',       value: rows.length, unit: ' บัญชี', digits: 0, icon: 'bank',  accent: 'var(--brand-500)' },
          { label: 'BALANCE รวม',      value: bal,   accent: bal >= 0 ? 'var(--good)' : 'var(--bad)', icon: 'coin' },
          { label: 'AVAILABLE รวม',    value: avail, accent: 'oklch(60% 0.18 295)', icon: 'arrow_down' },
          { label: 'ยอดบวก',          value: pos,   accent: 'var(--good)', icon: 'check' },
        ];
      },
    }} />
  );
}

function DataPVPage({ data, setData, toast }) {
  return (
    <DataCrudPage data={data} setData={setData} toast={toast} config={{
      title: 'ใบสำคัญจ่าย · Payment Voucher',
      peakTarget: 'pv',      // รับไฟล์ดิบ "รายงานสมุดรายวัน" ของ PEAK ได้ตรง ๆ (app/peak_import.js)
      hideRowActions: true,  // ปุ่มลบมีอยู่แล้วในหน้าต่างรายละเอียด (คลิกที่แถว) — ไม่ต้องซ้ำท้ายแถว
      sub: 'รายการจ่ายเงินจริง · โยนไฟล์ "รายงานสมุดรายวัน" ที่โหลดจาก PEAK ได้เลย · ระบบยุบเป็นรายใบให้เอง',
      dataKey: 'pvVouchers',
      trackFreshness: true,   // โชว์ "อัปเดตล่าสุดเมื่อไหร่/โดยใคร" ที่หัวหน้า

      importSourceNote: 'PEAK: โหลด "รายงานสมุดรายวัน" (.xlsx) แล้วอัปได้เลย — ระบบตัดหัวรายงานและยุบบรรทัดบัญชี (double-entry) เป็น 1 ใบจ่าย = 1 แถวให้เอง · ยอดสุทธิ = เงินที่ออกจากบัญชีธนาคารจริง · WHT = ยอดที่ลงบัญชี ภ.ง.ด.ค้างจ่าย · ใบที่ผู้บริหารสำรองจ่ายแทน (ไม่มีเงินออกจากบัญชีบริษัท) จะได้ยอดสุทธิ 0 และประเภทการจ่าย "สำรองจ่ายแทน" · ยังรองรับไฟล์ .xml ของ EXPRESS แบบเดิมด้วย',
      // ★ ตัวอ่าน XML — เลือกเองระหว่างรายงานมีดีเทล (2 ชั้น PS/บิลย่อย → settles[]) กับใบอนุมัติจ่าย
      xmlParser: parsePaymentXML,
      // ทะเบียน PV ต้นทางตั้งหัวคอลัมน์บัญชีที่ตัดจ่ายว่า "Account_Code" (ไม่ใช่ Bank_AC) → map เข้าให้ตรง
      headerAliases: { 'Account_Code': 'Bank_AC' },
      dedupKey: ['PL_PV_No', 'AP_No'],   // compound key — PV เดียวมีหลาย AP ได้
      scopeDateField: 'Pmt_Date',         // เทียบ missing เฉพาะ row ที่อยู่ในช่วงวันที่ของไฟล์ import
      // ★ ใบที่มาจาก "ใบอนุมัติจ่าย" (AV/AE) ไม่มีทางอยู่ในไฟล์ PS → ห้ามนับเป็น "หาย" ตอนลงไฟล์ PS
      skipMissingFn: (r) => r.Doc_Src === 'อนุมัติจ่าย',
      previewSubFields: ['Payee', 'cc_remark'],   // subtitle ใน preview
      addLabel: 'เพิ่ม PV',
      singular: 'PV',
      searchPlaceholder: 'ค้นหา PL_PV_No / Payee / AP_No / Ref_Code…',
      searchKeys: ['PL_PV_No', 'Payee', 'AP_No', 'Ref_Code', 'cc_remark'],
      // แท็บกรอง HRD / FIN / ACC / PMD (รหัสแผนกของ BIO ผ่าน Ref_Code) ตัดออก —
      // ข้อมูลจาก PEAK ไม่มีฟิลด์นี้ ทุกแท็บจึงขึ้น 0 ตลอด
      filters: [],
      emptyRow: {
        Project_Dpt: '', Ref_Code: '', PL_PV_No: '', jobcode: '',
        Pmt_Date: data.meta.asOf, Type_of_Pmt: 'Transfer Bank', Option: '',
        Payee: '', Type: '', AP_No: '', vchdate: '', Chq_No: '', Chq_Date: '',
        Bnf_Acct_No: '', Bnf_Bank: '', Bank_AC: '', Bank_Id: '',
        Remark: '', cc_remark: '',
        Amount: 0, Down_payment: 0, Deduct: 0, Vat: 0, Ret: 0,
        Before_WHT: 0, WHT: 0, Less_Other: 0, Total: 0, Minus_Other: 0, Net_Amount: 0,
        settles: [],         // บิล/หนี้ที่เช็คนี้ไปจ่าย (จาก XML จ่ายชำระหนี้): [{vchno,billno,paid,note}]
        Doc_Src: '',         // 'PS' = จากรายงานมีดีเทล · 'อนุมัติจ่าย' = จากใบอนุมัติ (ไม่มีบิลย่อย/WHT)
      },
      readOnlyRows: true,    // PV records come from accounting system — don't edit them
      allowDelete: true,     // …but allow deleting stale entries that never actually paid out
      tableMaxHeight: 'min(480px, calc(100vh - 400px))',
      columns: [
        // ★ ตัดคอลัมน์ WHT และ "บิลที่จ่าย" ออกจากตาราง — ข้อมูลจาก PEAK ไม่มีบิลย่อย
        //   และ WHT ส่วนใหญ่เป็น 0 ⇒ ขึ้น "—" ทุกแถว กินที่เปล่า ๆ
        //   (ค่ายังถูกเก็บใน DB และดูได้ในหน้าต่างรายละเอียด — แค่ไม่โชว์ในตาราง)
        //   ที่ว่างที่ได้คืนยกให้ "เลขที่ AP" กับ "ผู้รับเงิน" ที่เดิมตัดบรรทัด
        // ★ กำหนดเป็น % ไม่ใช่ px — px จะล้นกรอบทันทีที่พื้นที่จริงแคบกว่าผลรวม
        //   (ซูมเบราว์เซอร์ 125-150% / จอเล็ก) เป็น % แล้วพอดีกรอบเสมอทุกระดับการซูม
        //   ที่กำหนดรวม 68% ที่เหลือ 32% เป็นของ "หมายเหตุ" (ตัดท้ายด้วย … เมื่อยาวเกิน)
        // ★ 3 คอลัมน์แรกบีบให้พอดีเนื้อหาจริง — ค่าที่ยาวสุดคงที่ ไม่โตไปกว่านี้:
        //   วันที่ 10 ตัว (~90px) · PV-202601001 (~103px) · EXP-20260100001 (~124px)
        //   (รวม padding แล้ว · หัวคอลัมน์ + ลูกศรเรียง + ปุ่มกรอง กินอีก ~96px ต่อช่อง)
        //   คิดที่กรอบแคบสุดที่ยังต้องอ่านออก ≈ 970px (จอ 1366 + sidebar กาง) ⇒ 10/11/13%
        //   อย่าลดต่ำกว่านี้ — จะเริ่มตัดหัวคอลัมน์/เลขที่เอกสารด้วย … บนจอเล็ก
        { key: 'Pmt_Date',   label: 'วันที่จ่าย',  type: 'date', width: '10%', align: 'center' },
        { key: 'PL_PV_No',   label: 'เลขที่ PV',   width: '11%', mono: true, align: 'center' },
        { key: 'AP_No',      label: 'เลขที่ AP',   width: '13%', mono: true, align: 'center' },
        { key: 'Payee',      label: 'ผู้รับเงิน',  width: '22%' },
        { key: 'Net_Amount', label: 'ยอดสุทธิ', align: 'right', headerAlign: 'right', width: '12%', sortValue: r => parseNum(r.Net_Amount),
          render: r => <span style={{ fontWeight: 700, color: parseNum(r.Net_Amount) < 0 ? 'var(--bad)' : 'var(--ink-800)', fontVariantNumeric: 'tabular-nums' }}>{fmtNum(parseNum(r.Net_Amount), 2)}</span> },
        { key: 'cc_remark',  label: 'หมายเหตุ' },
      ],
      modalFields: [
        { type: 'section', label: 'ข้อมูลหลัก', icon: 'invoice', cols: 3 },
        // แถว 1: เลขที่ AP | เลขที่ PV | วันที่จ่าย
        { key: 'AP_No',       label: 'เลขที่ AP',      type: 'text' },
        { key: 'PL_PV_No',    label: 'เลขที่ PV',      type: 'text' },
        { key: 'Pmt_Date',    label: 'วันที่จ่าย',     type: 'date' },
        // แถว 2: ผู้รับเงิน (span 2) | Ref Code
        { key: 'Payee',       label: 'ผู้รับเงิน',     type: 'text', span: 2 },
        { key: 'Ref_Code',    label: 'Ref Code',       type: 'text' },
        // แถว 3: บัญชีธนาคาร | ประเภทการจ่าย
        { key: 'Bank_AC',     label: 'บัญชีธนาคาร',   type: 'text' },
        { key: 'Type_of_Pmt', label: 'ประเภทการจ่าย', type: 'text' },
        { type: 'section', label: 'ยอดเงิน', icon: 'coin', cols: 3 },
        // แถว 1: Amount | WHT | VAT
        { key: 'Amount',     label: 'Amount (ก่อนหัก)', type: 'number' },
        { key: 'WHT',        label: 'WHT',              type: 'number' },
        { key: 'Vat',        label: 'VAT',              type: 'number' },
        // แถว 2: ยอดสุทธิ มุมขวาล่าง (col 3) — highlight
        { key: 'Net_Amount', label: 'ยอดสุทธิ', type: 'number', gridColumn: '3', highlight: true },
        { type: 'section', label: 'หมายเหตุ', icon: 'edit' },
        { key: 'cc_remark',  label: 'หมายเหตุ', type: 'text', full: true },
      ],
      summary: (rows) => {
        const total     = rows.reduce((s, r) => s + parseNum(r.Net_Amount), 0);
        const month     = (new Date()).toISOString().slice(0, 7);
        const thisMonth = rows.filter(r => (r.Pmt_Date || '').slice(0, 7) === month)
          .reduce((s, r) => s + parseNum(r.Net_Amount), 0);
        // ★ เดิมช่องที่ 4 คือ "Ref สูงสุด" (จัดกลุ่มด้วย Ref_Code = รหัสแผนกของ BIO)
        //   ข้อมูลจาก PEAK ไม่มีฟิลด์นี้ ⇒ ทุกแถวตกกลุ่ม '?' แล้วโชว์ยอดรวมซ้ำกับช่องที่ 2
        //   เปลี่ยนมาจัดกลุ่มด้วย "ผู้รับเงิน" ซึ่งมีข้อมูลจริงและใช้ตอบได้ว่าจ่ายให้ใครมากสุด
        const byPayee = {};
        rows.forEach(r => { const k = String(r.Payee || '').trim() || '—'; byPayee[k] = (byPayee[k] || 0) + parseNum(r.Net_Amount); });
        const topPayee = Object.entries(byPayee).sort((a, b) => b[1] - a[1])[0] || ['—', 0];
        const shortName = topPayee[0].replace(/^(บริษัท|หจก\.|ห้างหุ้นส่วนจำกัด)\s*/, '').slice(0, 20)
                        + (topPayee[0].replace(/^(บริษัท|หจก\.|ห้างหุ้นส่วนจำกัด)\s*/, '').length > 20 ? '…' : '');
        return [
          { label: 'จำนวน PV',        value: rows.length, unit: ' รายการ', digits: 0, icon: 'invoice', accent: 'var(--brand-500)' },
          { label: 'ยอดสุทธิรวม',     value: total,     accent: 'var(--bad)', icon: 'arrow_up' },
          { label: 'เดือนนี้',         value: thisMonth, accent: 'oklch(60% 0.18 295)', icon: 'coin' },
          { label: `จ่ายมากสุด: ${shortName}`, value: topPayee[1], accent: 'oklch(70% 0.16 75)', icon: 'money' },
        ];
      },
    }} />
  );
}

// Parse dd/MM/yyyy or ISO date string → Date object
function parseDue(s) {
  if (!s) return null;
  const m = String(s).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  const d = new Date(s);
  return isNaN(d) ? null : d;
}

// Robust number parser — handles "2,000.00" strings, ฿ signs, etc.
function parseNum(v) {
  if (v == null || v === '') return 0;
  if (typeof v === 'number') return isNaN(v) ? 0 : v;
  const n = parseFloat(String(v).replace(/[^0-9.-]/g, ''));
  return isNaN(n) ? 0 : n;
}

// ── Aging buckets for เจ้าหนี้คงค้าง — by days until due (negative = overdue) ──
const PAYABLE_AGING = [
  { key: 'overdue', label: 'เกินกำหนด',         color: 'var(--bad)',         bg: 'color-mix(in oklch, var(--bad) 13%, transparent)' },
  { key: 'due7',    label: 'ครบใน 7 วัน',        color: 'oklch(58% 0.17 70)', bg: 'color-mix(in oklch, oklch(58% 0.17 70) 13%, transparent)' },
  { key: 'due30',   label: 'ครบใน 8–30 วัน',     color: 'oklch(72% 0.15 85)', bg: 'color-mix(in oklch, oklch(72% 0.15 85) 15%, transparent)' },
  { key: 'future',  label: 'เกิน 30 วัน',        color: 'var(--ink-500)',     bg: 'color-mix(in oklch, var(--ink-500) 8%, transparent)' },
  { key: 'none',    label: 'ไม่ระบุวันครบกำหนด', color: 'var(--ink-400)',     bg: 'color-mix(in oklch, var(--ink-400) 8%, transparent)' },
];
const PAYABLE_AGING_BY_KEY = Object.fromEntries(PAYABLE_AGING.map(a => [a.key, a]));
function payableAging(row, today) {
  const due = parseDue(row.due2);
  if (!due) return { key: 'none', days: null };
  const days = Math.ceil((due - (today || new Date())) / 86400000);
  if (days < 0)  return { key: 'overdue', days };
  if (days < 7)  return { key: 'due7', days };
  if (days < 30) return { key: 'due30', days };
  return { key: 'future', days };
}
const payableCreditorName = (r) => String(r.cust_name || '').trim() || '(ไม่ระบุชื่อ)';

// ── ตารางอายุหนี้ (AP Aging) 6 ระดับ — overdue days = today − due (บวก = เกินกำหนด) ──
const PAYABLE_AGING6 = [
  { key: 'notdue', label: 'ยังไม่ถึงกำหนด',     short: 'ยังไม่ถึงกำหนด', color: 'var(--ink-600)',     tint: 'transparent' },
  { key: 'od1',    label: 'เกินกำหนด < 30 วัน', short: 'เกิน < 30 วัน',  color: 'oklch(54% 0.15 70)', tint: '#fdf3e6' },
  { key: 'od30',   label: 'เกินกำหนด 30 วัน',   short: 'เกิน 30 วัน',    color: 'oklch(52% 0.16 52)', tint: '#fceadb' },
  { key: 'od60',   label: 'เกินกำหนด 60 วัน',   short: 'เกิน 60 วัน',    color: 'oklch(50% 0.17 38)', tint: '#fbe1d4' },
  { key: 'od90',   label: 'เกินกำหนด 90 วัน',   short: 'เกิน 90 วัน',    color: 'oklch(49% 0.18 28)', tint: '#f9d7d0' },
  { key: 'od120',  label: 'เกินกำหนด 120 วัน+', short: 'เกิน 120 วัน+',  color: 'oklch(48% 0.19 25)', tint: '#f6cccc' },
];
const PAYABLE_AGING6_KEYS = PAYABLE_AGING6.map(a => a.key);
const PAYABLE_OD_KEYS = ['od1', 'od30', 'od60', 'od90', 'od120'];   // เฉพาะถังที่เกินกำหนด
function payableAging6(row, today) {
  const due = parseDue(row.due2);
  if (!due) return 'none';
  const od = Math.floor(((today || new Date()) - due) / 86400000);   // จำนวนวันที่เกินกำหนด (≤0 = ยังไม่ถึง)
  if (od <= 0)  return 'notdue';
  if (od < 30)  return 'od1';
  if (od < 60)  return 'od30';
  if (od < 90)  return 'od60';
  if (od < 120) return 'od90';
  return 'od120';
}

// helper: แปลงค่าวันที่ใดๆ (ISO / DD/MM/YYYY / พ.ศ.) → ISO YYYY-MM-DD สำหรับ <input type=date>
function _isoDate(v) {
  const d = parseDue(v);
  if (!d || isNaN(d)) return '';
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
// helper: วันที่ default = วันครบกำหนดของใบ (ไม่งั้นวันนี้) → ISO
function _apDueISO(a) {
  const d = a && parseDue(a.due2);
  const t = (d && !isNaN(d)) ? d : new Date();
  return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`;
}
const _AP_INP = { height: 34, fontSize: 13, padding: '0 10px', border: '1px solid var(--ink-150)', borderRadius: 8, background: 'var(--panel)', color: 'var(--ink-800)', width: '100%', cursor: 'pointer' };
function _apBanks(bankAccounts) {
  return (bankAccounts || []).map(b => ({ no: hpBankAcNo(b), name: hpBankName(b) })).filter(b => b.no);
}
function _ApCatBank({ bankAc, setBankAc, category, setCategory, banks }) {
  return (<>
    <div className="field">
      <label style={{ fontSize: 12 }}>บัญชีที่จ่าย (ถ้ามี)</label>
      <select value={bankAc} onChange={e => setBankAc(e.target.value)} style={_AP_INP}>
        <option value="">— ไม่ระบุ —</option>
        {banks.map(b => <option key={b.no} value={b.no}>{b.name} · {b.no}</option>)}
      </select>
    </div>
    <div className="field">
      <label style={{ fontSize: 12 }}>หมวด Cashflow (ถ้ามี)</label>
      <select value={category} onChange={e => setCategory(e.target.value)} style={_AP_INP}>
        <option value="">— ใช้ค่าเดิมของรายการ —</option>
        {CF_CATS.map(c => <option key={c.code} value={String(c.code)}>{c.code} · {c.name}</option>)}
      </select>
    </div>
  </>);
}

// ── Modal วางแผนจ่าย AP — router: ใบเดียว = ผ่อนหลายงวด, หลายใบ = วางแผนเต็มทีละใบ ──
function PayablePlanModal(props) {
  const aps = (props.target && props.target.aps) || [];
  return aps.length === 1
    ? <APPlanSingle ap={aps[0]} {...props} />
    : <APPlanBulk aps={aps} {...props} />;
}

// ใบเดียว — แบ่งจ่ายหลายงวด (partial / ผ่อน): เพิ่ม/แก้/ลบงวด, เห็นยอดเหลือ
function APPlanSingle({ ap, apPlansByVchno, bankAccounts, onCommitInstallments, onCancelPlan, onClose }) {
  const ref = String(ap.vchno || '').trim();
  const existing = (apPlansByVchno && apPlansByVchno[ref]) || [];
  const net = parseNum(ap.netpayment);
  const [lines, setLines] = dxState(() => existing.length
    ? existing.map(e => ({ id: e.id, date: e.date, amount: e.amount, actual: e.actual }))
    : [{ date: _apDueISO(ap), amount: net, actual: false }]);
  const [bankAc, setBankAc]     = dxState(existing[0] ? existing[0].bankAc : '');
  const [category, setCategory] = dxState(existing[0] ? existing[0].category : '');
  const banks = _apBanks(bankAccounts);
  const plannedSum = lines.reduce((s, l) => s + (Number(l.amount) || 0), 0);
  const remaining = net - plannedSum;
  const anyExisting = existing.length > 0;
  const setLine = (i, patch) => setLines(ls => ls.map((l, idx) => idx === i ? { ...l, ...patch } : l));
  const addLine = () => setLines(ls => {
    const used = ls.reduce((s, l) => s + (Number(l.amount) || 0), 0);
    return [...ls, { date: _apDueISO(ap), amount: Math.max(0, net - used), actual: false }];
  });
  const removeLine = (i) => setLines(ls => ls.filter((_, idx) => idx !== i));
  const canSave = lines.some(l => l.date && Number(l.amount) > 0);
  const remColor = Math.abs(remaining) < 0.01 ? 'var(--good)' : remaining < 0 ? 'var(--bad)' : 'oklch(60% 0.16 75)';
  return (
    <Modal open maxWidth={600}
      title={<span>📅 วางแผนจ่าย · {ap.cust_name || ap.vchno || '—'}</span>}
      onClose={onClose}
      footer={<>
        {anyExisting && <button className="btn btn-ghost" style={{ color: 'var(--bad)', borderColor: 'var(--bad)', marginRight: 'auto' }} onClick={() => onCancelPlan([ap])}><Icon name="trash" size={13} /> ยกเลิกแผนทั้งหมด</button>}
        <button className="btn btn-ghost" onClick={onClose}>ปิด</button>
        <button className="btn btn-primary" onClick={() => onCommitInstallments(ap, lines.map(l => ({ id: l.id, date: l.date, amount: Number(l.amount) || 0, bankAc, category, actual: l.actual })))} disabled={!canSave}><Icon name="check" size={13} /> บันทึกแผนจ่าย</button>
      </>}>
      <div style={{ display: 'grid', gap: 13 }}>
        {/* สรุปยอด: เต็มใบ / วางแผนแล้ว / คงเหลือ */}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 120, padding: '8px 12px', background: 'var(--ink-50)', borderRadius: 8 }}>
            <div style={{ fontSize: 11, color: 'var(--ink-500)' }}>ยอดเต็มใบ ({ap.vchno || '—'})</div>
            <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--ink-800)', fontVariantNumeric: 'tabular-nums' }}>{fmtNum(net, 2)}</div>
          </div>
          <div style={{ flex: 1, minWidth: 120, padding: '8px 12px', background: 'var(--brand-50)', borderRadius: 8 }}>
            <div style={{ fontSize: 11, color: 'var(--ink-500)' }}>วางแผนจ่ายรวม</div>
            <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--brand-700)', fontVariantNumeric: 'tabular-nums' }}>{fmtNum(plannedSum, 2)}</div>
          </div>
          <div style={{ flex: 1, minWidth: 120, padding: '8px 12px', background: 'color-mix(in oklch, ' + remColor + ' 10%, transparent)', borderRadius: 8 }}>
            <div style={{ fontSize: 11, color: 'var(--ink-500)' }}>{remaining < -0.01 ? 'เกินยอด' : 'คงเหลือยังไม่วางแผน'}</div>
            <div style={{ fontWeight: 700, fontSize: 15, color: remColor, fontVariantNumeric: 'tabular-nums' }}>{fmtNum(remaining, 2)}</div>
          </div>
        </div>

        {/* งวดผ่อน */}
        <div style={{ display: 'grid', gap: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-700)' }}>งวดที่วางแผนจ่าย ({lines.length})</div>
          {lines.map((l, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span style={{ width: 28, fontSize: 12, fontWeight: 700, color: 'var(--brand-600)', flex: '0 0 auto', textAlign: 'center' }}>{i + 1}</span>
              <input type="date" value={_isoDate(l.date)} disabled={l.actual}
                onChange={e => setLine(i, { date: e.target.value })}
                style={{ ..._AP_INP, flex: '1 1 130px', opacity: l.actual ? 0.6 : 1 }} />
              <input type="text" inputMode="decimal" value={l.amount} disabled={l.actual}
                onChange={e => setLine(i, { amount: e.target.value.replace(/[^0-9.]/g, '') })}
                placeholder="จำนวนเงิน"
                style={{ ..._AP_INP, flex: '0 0 130px', textAlign: 'right', fontVariantNumeric: 'tabular-nums', cursor: 'text', opacity: l.actual ? 0.6 : 1 }} />
              {l.actual
                ? <span style={{ flex: '0 0 auto', width: 30, textAlign: 'center', fontSize: 11, color: 'var(--good)', fontWeight: 700 }} title="จ่ายจริงแล้ว">✓</span>
                : <button onClick={() => removeLine(i)} title="ลบงวดนี้" style={{ flex: '0 0 auto', width: 30, height: 30, border: '1px solid var(--ink-150)', background: 'var(--panel)', color: 'var(--bad)', borderRadius: 7, cursor: 'pointer', fontSize: 15 }}>×</button>}
            </div>
          ))}
          <button className="btn btn-ghost" style={{ height: 32, fontSize: 12, justifySelf: 'start' }} onClick={addLine}>+ เพิ่มงวด (แบ่งจ่าย)</button>
        </div>

        <_ApCatBank bankAc={bankAc} setBankAc={setBankAc} category={category} setCategory={setCategory} banks={banks} />
        <div style={{ fontSize: 11.5, color: 'var(--ink-500)', lineHeight: 1.55 }}>
          แบ่งจ่ายได้หลายงวด (ผ่อน) — แต่ละงวดเลือกวัน + ใส่จำนวนเงินบางส่วน. รวมทุกงวดจะเป็น "ประมาณการจ่าย" ใน Bank Diary / Cashflow. ยอดคงเหลือที่ยังไม่วางแผนจะแสดงในตาราง.
        </div>
      </div>
    </Modal>
  );
}

// หลายใบ — วางแผนจ่าย "ยอดคงเหลือ" ของแต่ละใบในวันเดียว (1 งวด/ใบ)
function APPlanBulk({ aps, apPlansByVchno, bankAccounts, onBulkPlan, onCancelPlan, onClose }) {
  const refOf = (a) => String(a.vchno || '').trim();
  const initDate = (() => {
    let best = null;
    aps.forEach(a => { const d = parseDue(a.due2); if (d && (!best || d < best)) best = d; });
    return _apDueISO(best ? { due2: best } : null);
  })();
  const [payDate, setPayDate]   = dxState(initDate);
  const [bankAc, setBankAc]     = dxState('');
  const [category, setCategory] = dxState('');
  const banks = _apBanks(bankAccounts);
  const remOf = (a) => {
    const plans = (apPlansByVchno && apPlansByVchno[refOf(a)]) || [];
    return parseNum(a.netpayment) - plans.reduce((s, p) => s + p.amount, 0);
  };
  const totalRem = aps.reduce((s, a) => s + Math.max(0, remOf(a)), 0);
  const anyPlanned = aps.some(a => ((apPlansByVchno && apPlansByVchno[refOf(a)]) || []).length > 0);
  return (
    <Modal open maxWidth={560}
      title={<span>📅 วางแผนจ่าย {aps.length} รายการ</span>}
      onClose={onClose}
      footer={<>
        {anyPlanned && <button className="btn btn-ghost" style={{ color: 'var(--bad)', borderColor: 'var(--bad)', marginRight: 'auto' }} onClick={() => onCancelPlan(aps)}><Icon name="trash" size={13} /> ยกเลิกแผน</button>}
        <button className="btn btn-ghost" onClick={onClose}>ปิด</button>
        <button className="btn btn-primary" onClick={() => onBulkPlan(aps, { payDate, bankAc, category })} disabled={!payDate}><Icon name="check" size={13} /> บันทึกแผนจ่าย</button>
      </>}>
      <div style={{ display: 'grid', gap: 13 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', background: 'var(--brand-50)', borderRadius: 8 }}>
          <span style={{ fontSize: 12.5, color: 'var(--ink-700)' }}>{aps.length} รายการ · วางแผน "ยอดคงเหลือ" ของแต่ละใบ</span>
          <span style={{ fontWeight: 700, color: 'var(--bad)', fontVariantNumeric: 'tabular-nums' }}>{fmtNum(totalRem, 2)}</span>
        </div>
        {aps.length <= 14 && (
          <div style={{ maxHeight: 184, overflowY: 'auto', border: '1px solid var(--ink-100)', borderRadius: 8 }}>
            <table className="tbl" style={{ width: '100%', fontSize: 12 }}>
              <tbody>
                {aps.map(a => {
                  const rem = remOf(a);
                  return (
                    <tr key={a.id}>
                      <td style={{ fontFamily: 'ui-monospace', color: 'var(--brand-700)', width: 116 }}>{a.vchno || '—'}</td>
                      <td style={{ color: 'var(--ink-700)' }}>{a.cust_name || '—'}</td>
                      <td style={{ textAlign: 'right', color: 'var(--bad)', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{fmtNum(rem > 0 ? rem : 0, 0)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="field">
          <label style={{ fontSize: 12 }}>วันที่วางแผนจ่าย<span style={{ color: 'var(--bad)' }}> *</span></label>
          <input type="date" value={payDate} onChange={e => setPayDate(e.target.value)} style={{ ..._AP_INP, cursor: 'pointer' }} />
        </div>
        <_ApCatBank bankAc={bankAc} setBankAc={setBankAc} category={category} setCategory={setCategory} banks={banks} />
        <div style={{ fontSize: 11.5, color: 'var(--ink-500)', lineHeight: 1.55 }}>
          วางแผนจ่าย "ยอดคงเหลือ" ของแต่ละใบในวันเดียว (ใบที่วางแผนครบแล้วจะข้าม). อยากแบ่งจ่ายเป็นงวดให้กดวางแผนทีละใบ.
        </div>
      </div>
    </Modal>
  );
}

// Amount input: formatted display (2,000.00) when not focused; raw number when editing
function AmountInput({ value, onChange, label, required }) {
  const [focused, setFocused] = dxState(false);
  const [raw, setRaw] = dxState('');
  const numVal = parseNum(value);
  const display = numVal === 0 && (value == null || value === '') ? '' : fmtNum(numVal, 2);
  return (
    <div className="field">
      <label style={{ fontSize: 12 }}>{label}{required && <span style={{ color: 'var(--bad)', marginLeft: 4 }}>*</span>}</label>
      <div style={{ position: 'relative' }}>
        <input
          className="input"
          type="text"
          value={focused ? raw : display}
          onChange={e => setRaw(e.target.value)}
          onFocus={e => { setFocused(true); setRaw(numVal === 0 ? '' : String(numVal)); setTimeout(() => e.target.select(), 0); }}
          onBlur={() => { onChange(parseNum(raw)); setFocused(false); }}
          style={{ textAlign: 'right', paddingRight: 26, fontWeight: 600, fontFamily: 'ui-monospace', color: numVal < 0 ? 'var(--bad)' : 'inherit' }}
        />
        <span style={{ position: 'absolute', right: 9, top: '50%', transform: 'translateY(-50%)', fontSize: 11, color: 'var(--ink-400)', pointerEvents: 'none' }}></span>
      </div>
    </div>
  );
}

// ─── AP Edit Modal — 3-col grid, highlight due date + netpayment ─────────────
function APEditModal({ row, onClose, onSave, onDelete, canEdit }) {
  const [draft, setDraft]             = dxState(null);
  const [confirmDelete, setConfirm]   = dxState(false);
  dxEffect(() => {
    if (row) {
      const d = { ...row };
      // Normalise docno: case-insensitive / underscore-insensitive lookup
      if (!d.docno || d.docno === '') {
        const norm = (s) => String(s).toLowerCase().replace(/[_\s-]/g, '');
        const candidates = ['docno', 'documentno', 'docnum', 'document'];
        const k = Object.keys(d).find(key => candidates.includes(norm(key)));
        if (k && d[k]) d.docno = d[k];
      }
      setDraft(d);
    } else {
      setDraft(null);
    }
    setConfirm(false);
  }, [row]);
  if (!row || !draft) return null;

  const Hdr = ({ label, icon }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 11, fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase', color: 'var(--brand-700)', paddingBottom: 6, borderBottom: '1px solid var(--ink-100)', gridColumn: '1 / -1', marginTop: 4 }}>
      <Icon name={icon} size={13} />{label}
    </div>
  );

  // highlight styles — applied LAST to override base styles
  const dueStyle   = { background: 'color-mix(in oklch, oklch(65% 0.2 55) 10%, transparent)', border: '1px solid color-mix(in oklch, oklch(65% 0.2 55) 32%, transparent)', color: 'oklch(42% 0.2 55)', fontWeight: 700 };
  const totalStyle = { background: 'color-mix(in oklch, var(--bad) 9%, transparent)',           border: '1px solid color-mix(in oklch, var(--bad) 28%, transparent)',           color: 'var(--bad)',          fontWeight: 700 };

  const F = ({ fkey, label, hint, span, highlight }) => {
    const v = draft[fkey];
    const display = (v === null || v === undefined || v === '') ? '—' : String(v);
    return (
      <div className="field" style={{ gridColumn: span ? `span ${span}` : 'auto' }}>
        <label style={{ fontSize: 12, color: 'var(--ink-500)' }}>{label}</label>
        <div style={{ minHeight: 34, borderRadius: 7, border: '1px solid var(--ink-100)', padding: '6px 10px', fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap', wordBreak: 'break-word', cursor: 'default', userSelect: 'text', color: 'var(--ink-700)', background: 'var(--ink-25, #f9fafb)', ...(highlight === 'due' ? dueStyle : {}) }}>{display}</div>
        {hint && <div className="muted" style={{ fontSize: 11, marginTop: 2 }}>{hint}</div>}
      </div>
    );
  };

  const ROAmount = ({ value, label, highlight }) => {
    const numVal = parseNum(value);
    const display = (value === null || value === undefined || value === '') ? '—' : fmtNum(numVal, 2);
    return (
      <div className="field">
        <label style={{ fontSize: 12, color: 'var(--ink-500)' }}>{label}</label>
        <div style={{ height: 34, borderRadius: 7, border: '1px solid var(--ink-100)', padding: '0 28px 0 10px', fontSize: 13, fontFamily: 'ui-monospace', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', position: 'relative', cursor: 'default', userSelect: 'text', color: 'var(--ink-700)', background: 'var(--ink-25, #f9fafb)', ...(highlight ? totalStyle : {}) }}>
          {display}
          <span style={{ position: 'absolute', right: 8, fontSize: 11, color: highlight ? 'color-mix(in oklch, var(--bad) 55%, transparent)' : 'var(--ink-400)' }}></span>
        </div>
      </div>
    );
  };

  // แปลงค่าวันที่ (ISO / DD/MM/YYYY / พ.ศ.) → ISO YYYY-MM-DD สำหรับ <input type=date>
  const toISOInput = (v) => {
    const d = parseDue(v);
    if (!d || isNaN(d)) return '';
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  };
  // ช่องวันที่ที่ "แก้ได้" — ปฏิทินกดเลือก (กรณี EXPRESS ตั้งมาผิด แก้เองได้เลย ไม่ต้องรออัปไฟล์ใหม่)
  const DateF = ({ fkey, label, highlight }) => {
    const iso = toISOInput(draft[fkey]);
    const hi = highlight === 'due' ? dueStyle : {};
    return (
      <div className="field">
        <label style={{ fontSize: 12, color: 'var(--ink-500)', display: 'flex', alignItems: 'center', gap: 6 }}>
          {label}{canEdit && <span style={{ color: 'var(--brand-600)', fontSize: 10, fontWeight: 700 }}>✎ แก้ได้</span>}
        </label>
        {canEdit
          ? <input type="date" value={iso} onChange={e => setDraft(d => ({ ...d, [fkey]: e.target.value }))}
              style={{ height: 34, borderRadius: 7, border: '1px solid var(--ink-150)', padding: '0 10px', fontSize: 13, width: '100%', cursor: 'pointer', fontFamily: 'inherit', ...hi }} />
          : <div style={{ minHeight: 34, borderRadius: 7, border: '1px solid var(--ink-100)', padding: '6px 10px', fontSize: 13, lineHeight: 1.5, color: 'var(--ink-700)', background: 'var(--ink-25, #f9fafb)', ...hi }}>{draft[fkey] ? (fmtDate(draft[fkey]) || draft[fkey]) : '—'}</div>}
      </div>
    );
  };
  const datesDirty = canEdit && (toISOInput(draft.vchdate) !== toISOInput(row.vchdate) || toISOInput(draft.due2) !== toISOInput(row.due2));
  const saveDates = () => {
    onSave && onSave({ ...row, vchdate: draft.vchdate, due2: draft.due2 });   // เปลี่ยนเฉพาะ 2 วันที่ ฟิลด์อื่นคงเดิม
  };

  return (
    <>
      <Modal open={!!row} title={`ข้อมูล AP · ${draft.vchno || '—'}`}
        maxWidth={900} onClose={onClose}
        footer={<>
          {canEdit && onDelete && (confirmDelete
            ? <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginRight: 'auto' }}>
                <span style={{ fontSize: 12.5, color: 'var(--bad)', fontWeight: 700 }}>ลบรายการนี้ถาวร?</span>
                <button className="btn btn-ghost" onClick={() => setConfirm(false)}>ยกเลิก</button>
                <button className="btn" style={{ background: 'var(--bad)', color: '#fff' }} onClick={() => onDelete(row.id)}><Icon name="trash" size={13} /> ยืนยันลบ</button>
              </div>
            : <button className="btn btn-ghost" style={{ color: 'var(--bad)', marginRight: 'auto' }} onClick={() => setConfirm(true)} title="ลบรายการนี้ออกจากเจ้าหนี้คงค้าง"><Icon name="trash" size={13} /> ลบรายการ</button>
          )}
          <button className="btn btn-ghost" onClick={onClose}>ปิด</button>
          {canEdit && <button className="btn btn-primary" onClick={saveDates} disabled={!datesDirty}><Icon name="check" size={13} /> บันทึกวันที่</button>}
        </>}>
        {canEdit && (
          <div style={{ fontSize: 12, color: 'var(--ink-600)', background: 'color-mix(in oklch, var(--brand-500) 7%, transparent)', border: '1px solid color-mix(in oklch, var(--brand-500) 22%, transparent)', borderRadius: 8, padding: '8px 12px', marginBottom: 12, lineHeight: 1.55 }}>
            ✎ แก้ <strong>วันที่ใบสำคัญ</strong> / <strong>วันครบกำหนด</strong> ได้เลย (กรณี EXPRESS ตั้งมาผิด) แล้วกด "บันทึกวันที่" — ไม่ต้องรออัปไฟล์ใหม่. ฟิลด์อื่นแก้ได้จากการนำเข้าไฟล์เท่านั้น.
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px 16px' }}>

          <Hdr label="ข้อมูลเอกสาร" icon="invoice" />
          {/* บรรทัด 1: วันที่ | vchno | docno */}
          <DateF fkey="vchdate" label="วันที่ใบสำคัญ" />
          <F fkey="vchno"   label="vchno · ใบสำคัญ" />
          <F fkey="docno"   label="docno (col B)" />
          {/* บรรทัด 2: refno | refcode | due (highlight, แก้ได้) */}
          <F fkey="refno"   label="refno · เลขที่อ้างอิง" />
          <F fkey="refcode" label="refcode" />
          <DateF fkey="due2" label="วันครบกำหนด" highlight="due" />

          <Hdr label="เจ้าหนี้ (VENDOR)" icon="money" />
          <F fkey="cust_name" label="ชื่อเจ้าหนี้" span={2} />
          <F fkey="acct_no"   label="รหัสเจ้าหนี้" />

          <Hdr label="แผนก / โครงการ" icon="forecast" />
          <F fkey="dpt_code" label="รหัสแผนก" />
          <F fkey="dpt_name" label="ชื่อแผนก" />
          <F fkey="jobcode"  label="Job Code" />
          <F fkey="jobname"  label="ชื่องาน" span={3} />

          <Hdr label="ยอดเงิน (AMOUNTS)" icon="coin" />
          {/* บรรทัด 1: Amount | VAT | net_new */}
          <ROAmount value={draft.Amount}     label="Amount · ยอดก่อนหัก" />
          <ROAmount value={draft.VAT}        label="VAT · ภาษีมูลค่าเพิ่ม" />
          <ROAmount value={draft.net_new}    label="net_new · รวม VAT" />
          {/* บรรทัด 2: Less_Ret | WHT_EXT | netpayment (highlight) */}
          <ROAmount value={draft.Less_Ret}   label="Less_Ret · หักประกัน" />
          <ROAmount value={draft.WHT_EXT}    label="WHT_EXT · ภาษีหัก ณ จ่าย" />
          <ROAmount value={draft.netpayment} label="netpayment · ยอดสุทธิ" highlight />

          <Hdr label="หมายเหตุ" icon="edit" />
          <F fkey="remark" label="remark · คำอธิบาย" span={3} />
        </div>
      </Modal>
    </>
  );
}

// ─── AP Outstanding page ─────────────────────────────────────────────────────
// Canonical field name for due date is 'due2'.
// Different Excel exports / Google Sheet imports may use different column names;
// normalise them all to 'due2' so the table and popup always have it.
const _DUE_ALT_KEYS = [
  'due', 'due1', 'DUE', 'DUE2', 'Due', 'Due2', 'Due1',
  'due_date', 'due_date2', 'DUE_DATE', 'DUE_DATE2',
  'duedate', 'DUEDATE', 'DueDate',
  'maturity', 'MATURITY',
];
function _normPayableRow(r) {
  if (r.due2) return r;                          // already canonical
  for (const k of _DUE_ALT_KEYS) {
    if (r[k]) return { ...r, due2: r[k] };       // promote first found variant
  }
  return r;
}

// Parse ไฟล์ "รายงานตรวจสอบเงินทดรองจ่าย/เงินมัดจำคงค้าง" XML จาก EXPRESS (SpreadsheetML)
// โครงสร้างต่างจากเจ้าหนี้คงค้าง: แถวรายการ = col1 StyleID 'A10' + vchno (AE/AV/PC…),
//   แถวถัดมา StyleID 'A11' = รายละเอียด. Col index (1-based):
//   1=เลขที่(vchno) 2=วันที่ 3=รหัสผู้จำหน่าย 4=ชื่อผู้จำหน่าย 5=เลขที่บิล
//   9=รวมทั้งสิ้น(incl VAT) 10=ครบกำหนด 15=จ่ายด้วยเช็ค → ยอดค้าง = รวมทั้งสิ้น − จ่ายด้วยเช็ค
// ดึงเฉพาะรายการที่ยัง "ค้างจ่าย" (ยอดค้าง > 0); ข้ามที่จ่ายเคลียร์แล้ว + เอกสารยกเลิก ('*' นำหน้า vchno)
function parseDepositXML(xmlText) {
  var SS = 'urn:schemas-microsoft-com:office:spreadsheet';
  function ssAttr(el, name) {
    return el.getAttributeNS(SS, name) || el.getAttribute('ss:' + name) || '';
  }
  xmlText = xmlText.replace(/&(?![a-zA-Z_][\w.-]*;|#[0-9]+;|#x[0-9a-fA-F]+;)/g, '&amp;');
  var doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('XML รูปแบบไม่ถูกต้อง — ตรวจสอบไฟล์อีกครั้ง');
  var rowEls = Array.from(doc.getElementsByTagNameNS('*', 'Row'));
  var results = [], pending = null;
  rowEls.forEach(function(rowEl) {
    var cellEls = Array.from(rowEl.getElementsByTagNameNS('*', 'Cell'));
    if (!cellEls.length) return;
    var cm = {}, li = 0;
    cellEls.forEach(function(cell) {
      var is = ssAttr(cell, 'Index');
      li = is ? parseInt(is) : li + 1;
      var d = cell.getElementsByTagNameNS('*', 'Data')[0];
      cm[li] = { v: d ? d.textContent.trim() : '', s: ssAttr(cell, 'StyleID') };
    });
    var c1 = cm[1];
    if (!c1) return;
    // แถวรายละเอียด (A11) — ผูกกับรายการล่าสุด
    if (c1.s === 'A11') {
      if (pending && !pending.remark) {
        var desc = String(c1.v || '').replace(/^\s*\d+\s+/, '').trim();   // ตัดเลขลำดับ "  1  "
        pending.remark = desc;
        var po = desc.match(/PO[\s-]?\d+/i);                              // ดึงเลข PO ออกมาเป็น refno
        if (po) pending.refno = po[0].replace(/\s/g, '');
      }
      return;
    }
    // แถวรายการจริง = col1 StyleID 'A10' + vchno (ตัวอักษร 2-3 ตัว + เลข)
    if (c1.s === 'A10' && /^[A-Z]{2,3}\d/.test(c1.v)) {
      pending = null;
      var vchno = c1.v;
      if (vchno.charAt(0) === '*') return;                               // เอกสารยกเลิก → ข้าม
      var g = function(i) { return (cm[i] && cm[i].v) || ''; };
      var gn = function(i) { var v = g(i); return v ? (parseFloat(v.replace(/,/g, '')) || 0) : 0; };
      var total = gn(9), cheque = gn(15);
      var outstanding = total - cheque;                                  // ยอดค้าง = รวมทั้งสิ้น − จ่ายเช็ค
      if (outstanding <= 0.01) return;                                   // จ่ายเคลียร์แล้ว → ข้าม
      var row = {
        vchdate:    g(2),                  // ISO date
        vchno:      vchno,                 // AE / AV / PC …
        docno:      g(5),                  // เลขที่บิล
        cust_name:  g(4),                  // ชื่อผู้จำหน่าย
        maincode:   g(3),                  // รหัสผู้จำหน่าย
        Amount:     String(total),         // ยอดรวมทั้งสิ้น (incl VAT)
        netpayment: String(outstanding),   // ยอดค้างจ่าย
        due2:       g(10),                 // วันครบกำหนด
        remark:     '',
        refno:      '',
      };
      results.push(row);
      pending = row;
    }
  });
  return results;
}

// เลือก parser ตามชนิดรายงาน EXPRESS: เงินมัดจำ/ทดรองคงค้าง vs เจ้าหนี้คงค้างแบบละเอียด
// ⚠️ ห้าม detect ด้วยคำว่า "เงินทดรองจ่าย" ลอยๆ — ไฟล์ "เจ้าหนี้คงค้างแบบละเอียด" มี
//    "เงินทดรองจ่ายพนักงาน" เป็น "ประเภทผู้จำหน่าย" อยู่ด้วย → จะจับผิดเป็นไฟล์มัดจำ.
//    ใช้คำเฉพาะของรายงานมัดจำ (ที่ไฟล์ AP ไม่มี) + กันด้วยชื่อรายงาน AP เป็น belt-and-suspenders.
function parsePayableXML(xmlText) {
  var isDeposit = /เงินมัดจำคงค้าง|ตรวจสอบเงินทดรองจ่าย/.test(xmlText)
               && !/เจ้าหนี้คงค้างแบบละเอียด/.test(xmlText);
  if (isDeposit) return { rows: parseDepositXML(xmlText), kind: 'deposit' };
  return { rows: parseExpressXML(xmlText), kind: 'payable' };
}

// ─── AP import: change-detection + summary-row / paid-via-PV filters ──────────
// Fields ที่เทียบ diff ตอนนำเข้าซ้ำ (vchno เดิม) — แสดงผ่าน <ImportPreview/>
// ⚠️ ใช้เฉพาะคอลัมน์ที่อยู่ใน schema payables จริง (apps_script Code.gs ENTITY_HEADERS.payables)
// ห้ามใส่ field ที่ Sheet ไม่ได้เก็บ (เช่น Net_amount2_new) ไม่งั้นค่าเดิมว่าง → ทุกแถวกลายเป็น "แก้"
const _PAYABLE_DIFF_FIELDS = [
  { key: 'netpayment',      label: 'ยอดจ่ายสุทธิ', type: 'number' },
  { key: 'Amount',          label: 'ยอดเงิน',       type: 'number' },
  { key: 'VAT',             label: 'VAT',           type: 'number' },
  { key: 'Balance_Amount1', label: 'ยอดคงเหลือ',    type: 'number' },
  { key: 'due2',            label: 'วันครบกำหนด',   type: 'date'   },
  { key: 'remark',          label: 'หมายเหตุ',      type: 'text'   },
];
const _PAYABLE_FIELD_BY_KEY = Object.fromEntries(_PAYABLE_DIFF_FIELDS.map(f => [f.key, f]));

// แถวรายการจริง = vchno ขึ้นต้นด้วยรหัสเอกสารเจ้าหนี้ที่รู้จัก
//   APO/APS/APV = EXPRESS (ที่ BIO ใช้)   ·   EXP = PEAK (ที่ BIGDREAM ใช้)
// แถวสรุปยอด "Total By Vendor" มี vchno="0" + กัน maincode="Vendor :…" / ty="Total…" หลุดเข้ามา
// ★ ถ้าเพิ่มโปรแกรมบัญชีใหม่ ให้เติม prefix ที่นี่ ไม่งั้นแถวจะถูกทิ้งเงียบ ๆ ตอน import
const _PAYABLE_DOC_PREFIX = /^(AP[OSV]|EXP)/i;
function _isPayableDetailRow(o) {
  const vch = String(o.vchno || '').trim();
  if (!_PAYABLE_DOC_PREFIX.test(vch)) return false;
  if (/^Vendor\s*:/i.test(String(o.maincode || ''))) return false;
  if (/^Total/i.test(String(o.ty || '').trim()))     return false;
  return true;
}

// Parse ไฟล์ "เจ้าหนี้คงค้างแบบละเอียด" XML จากโปรแกรม EXPRESS (SpreadsheetML)
// โครงสร้างลำดับชั้น: A11=ชื่อเจ้าหนี้ → A12+DateTime=แถวรายการ → A14=แถวสรุป(ข้าม)
// Col index (1-based): 1=วันที่  3=เลขที่เอกสาร  4=เลขที่บิล  5=ยอดในบิล
//   7=ยอดคงค้าง  18=ครบกำหนด  19=หมายเหตุ  20=เลขที่เอกสาร PO
function parseExpressXML(xmlText) {
  var SS = 'urn:schemas-microsoft-com:office:spreadsheet';
  function ssAttr(el, name) {
    return el.getAttributeNS(SS, name) || el.getAttribute('ss:' + name) || '';
  }
  // EXPRESS ไม่ escape & ใน text content (เช่น "PM&CM") → XML invalid → แก้ก่อน parse
  xmlText = xmlText.replace(/&(?![a-zA-Z_][\w.-]*;|#[0-9]+;|#x[0-9a-fA-F]+;)/g, '&amp;');
  var doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('XML รูปแบบไม่ถูกต้อง — ตรวจสอบไฟล์อีกครั้ง');
  var rowEls = Array.from(doc.getElementsByTagNameNS('*', 'Row'));
  var results = [];
  var vendor = '', vendorCode = '';
  rowEls.forEach(function(rowEl) {
    var cellEls = Array.from(rowEl.getElementsByTagNameNS('*', 'Cell'));
    if (!cellEls.length) return;
    var cm = {}, li = 0;
    cellEls.forEach(function(cell) {
      var is = ssAttr(cell, 'Index');
      li = is ? parseInt(is) : li + 1;
      var d = cell.getElementsByTagNameNS('*', 'Data')[0];
      cm[li] = {
        v: d ? d.textContent.trim() : '',
        t: d ? (d.getAttribute('ss:Type') || ssAttr(d, 'Type') || '') : '',
        s: ssAttr(cell, 'StyleID'),
      };
    });
    var c1 = cm[1];
    if (!c1) return; // ไม่มี col1 = แถวตัดยอดชำระ → ข้าม
    if (c1.s === 'A11') { // แถวชื่อเจ้าหนี้ เช่น "บริษัท ก จำกัด /A002"
      var raw = c1.v, si = raw.lastIndexOf('/');
      if (si >= 0) { vendor = raw.slice(0, si).trim(); vendorCode = raw.slice(si + 1).trim(); }
      else { vendor = raw; vendorCode = ''; }
      return;
    }
    if (c1.s === 'A14' || c1.s === 'A10') return; // สรุปยอด / หัวหมวด → ข้าม
    if (c1.s === 'A12' && c1.t === 'DateTime') { // แถวรายการจริง
      var vchno = (cm[3] && cm[3].v) || '';
      if (!vchno) return;
      var g = function(i) { return (cm[i] && cm[i].v) || ''; };
      var gn = function(i) { var v = g(i); return v ? String(parseFloat(v.replace(/,/g, '')) || 0) : ''; };
      results.push({
        vchdate:    c1.v,      // ISO date เช่น "2026-04-30"
        vchno:      vchno,     // RS… / AP… / AD… / CV…
        docno:      g(4),      // เลขที่บิล (invoice no.)
        cust_name:  vendor,    // ชื่อเจ้าหนี้
        maincode:   vendorCode,
        Amount:     gn(5),     // ยอดในบิล
        netpayment: gn(7),     // ยอดคงค้าง
        due2:       g(18),     // วันครบกำหนด (ISO)
        remark:     g(19),     // หมายเหตุ
        refno:      g(20),     // เลขที่เอกสาร PO
      });
    }
  });
  return results;
}

// ── ตัวอ่าน SpreadsheetML (EXPRESS) → array ของแถว { cm: index→ข้อความ, tm: index→ss:Type } ──
//   ใช้ร่วมกันทั้ง 2 รายงาน: "การจ่ายชำระหนี้" (มีดีเทล) และ "จ่ายชำระหนี้ (ประจำงวด)" = ใบอนุมัติจ่าย
function _ssRowMaps(xmlText) {
  var SS = 'urn:schemas-microsoft-com:office:spreadsheet';
  function ssAttr(el, name) { return el.getAttributeNS(SS, name) || el.getAttribute('ss:' + name) || ''; }
  xmlText = xmlText.replace(/&(?![a-zA-Z_][\w.-]*;|#[0-9]+;|#x[0-9a-fA-F]+;)/g, '&amp;');
  var doc = new DOMParser().parseFromString(xmlText, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('XML รูปแบบไม่ถูกต้อง — ตรวจสอบไฟล์อีกครั้ง');
  return Array.from(doc.getElementsByTagNameNS('*', 'Row')).map(function (rowEl) {
    var cm = {}, tm = {}, li = 0;
    Array.from(rowEl.getElementsByTagNameNS('*', 'Cell')).forEach(function (cell) {
      var is = ssAttr(cell, 'Index');
      li = is ? parseInt(is, 10) : li + 1;
      var d = cell.getElementsByTagNameNS('*', 'Data')[0];
      cm[li] = d ? d.textContent.trim() : '';
      tm[li] = d ? (ssAttr(d, 'Type') || '') : '';
    });
    return { cm: cm, tm: tm };
  });
}
function _ssNum(s) { if (s == null || s === '') return 0; var n = parseFloat(String(s).replace(/[, ]/g, '')); return isNaN(n) ? 0 : n; }

// ★ หา index คอลัมน์จาก "ป้ายหัวตาราง" ไม่ใช่ตำแหน่งตายตัว — EXPRESS เปลี่ยน layout ได้
//   (ไฟล์รุ่นใหม่แทรกคอลัมน์ "ตัดเงินมัดจำ" ที่ช่อง 8 → คอลัมน์ตั้งแต่ 8 เลื่อนไป 1 ช่องทั้งแถว
//    ตัวอ่านเดิมที่ hardcode เลยอ่านสลับช่องทั้งไฟล์แบบเงียบ ๆ: net กลายเป็น gross, WHT=0,
//    เลขเช็ค/ธนาคาร/หมายเหตุสลับกัน, ยอดบิลย่อย=0) — คืน null ถ้าไม่ใช่รายงานแบบมีดีเทล
function _psHeaderCols(rowMaps) {
  var main = null, sub = null;
  // ★ ต้องไล่ทั้งไฟล์ ไม่ใช่แค่ 25 แถวแรก — ไฟล์จริงมีที่หัวตารางอยู่แถวที่ 705 (ข้างบนเป็นแถวว่างยาว ๆ)
  //   เดิม cap ที่ 25 ⇒ หาหัวไม่เจอ → ตกไปให้ตัวอ่าน "ใบอนุมัติจ่าย" อ่านแทน แล้วได้ยอด gross
  //   (ยอดตามใบรับ) มาแทนยอดสุทธิหลังหัก WHT แบบเงียบ ๆ
  for (var i = 0; i < rowMaps.length; i++) {
    var cm = rowMaps[i].cm;
    var hit = Object.keys(cm).some(function (k) { return String(cm[k]).replace(/\s+/g, '') === 'ยอดตามใบรับ'; });
    if (hit) { main = cm; sub = (rowMaps[i + 1] || {}).cm || null; break; }
  }
  if (!main) return null;
  var idxOf = function (m, label) {
    if (!m) return 0;
    var want = label.replace(/\s+/g, ''), keys = Object.keys(m);
    for (var j = 0; j < keys.length; j++) if (String(m[keys[j]]).replace(/\s+/g, '') === want) return parseInt(keys[j], 10);
    return 0;
  };
  var gross = idxOf(main, 'ยอดตามใบรับ');
  var sPaid = idxOf(sub, 'จ่ายชำระ') || (gross ? gross - 1 : 7);   // แถวย่อย: ยอดจ่ายอยู่ซ้ายมือ gross 1 ช่องเสมอ
  return {
    date:    idxOf(main, 'วันที่จ่าย') || 1,
    doc:     idxOf(main, 'เลขที่')     || 3,
    vendor:  idxOf(main, 'ผู้จำหน่าย') || 4,
    billno:  idxOf(main, 'เลขที่บิล')  || 6,
    deposit: idxOf(main, 'ตัดเงินมัดจำ'),        // 0 = ไฟล์รุ่นเก่าไม่มีคอลัมน์นี้
    gross:   gross || 8,
    cash:    idxOf(main, 'จ่ายเป็น ง/ส'),
    cheque:  idxOf(main, 'เช็คจ่าย'),
    disc:    idxOf(main, 'ส่วนลด'),
    tax:     idxOf(main, 'ภาษี'),
    remark:  idxOf(main, 'หมายเหตุ'),
    chqNo:   idxOf(main, 'เลขที่เช็ค'),
    chqDate: idxOf(main, 'ลงวันที่'),
    bank:    idxOf(main, 'ธนาคาร'),
    status:  idxOf(main, 'สถานะเช็ค'),
    sDate:   idxOf(sub, 'วันที่') || 5,
    sPaid:   sPaid,
    sNote:   idxOf(sub, 'หมายเหตุ') || (sPaid + 1),
  };
}

// ── Parser A: รายงาน "การจ่ายชำระหนี้ เรียงตามวันที่จ่ายเงิน" (มีดีเทล) ──────────
//   โครงสร้าง 2 ชั้น:
//     • แถวหัว PS = คอลัมน์ "เลขที่" ขึ้นต้น "PS" → 1 ใบจ่าย (1 เช็ค) → 1 pvVoucher
//     • แถวย่อย   = คอลัมน์ "ผู้จำหน่าย" มีเลขเอกสาร (RO/AP/RC/RR/RS/CV) + "เลขที่" ว่าง → settles[]
//   ★ WHT เกิดที่นี่ (ตอนจ่าย) ไม่เหมือนตั้งหนี้ → Net_Amount = เช็คจ่าย (เงินสดออกจริง), เก็บ WHT + gross ด้วย
//   ★ Net_Amount เก็บเป็น "บวก" (ตรงกับ pvActualByWeekCat ที่ += amt ตรงๆ ไม่ abs)
//   ตัดทิ้ง: ใบยกเลิก (ดาวหน้าเลขที่) + แถวขยะยอด 0 ที่ไม่มีบิลย่อย/เลขเช็ค (subtotal artifact ของ EXPRESS)
function _psParseDetail(rowMaps, C) {
  var out = [], cur = null;
  rowMaps.forEach(function (r) {
    var cm = r.cm;
    var cDoc = cm[C.doc] || '', cVen = cm[C.vendor] || '';
    if (/^PS\d/.test(cDoc)) {
      var deposit = C.deposit ? _ssNum(cm[C.deposit]) : 0;
      var gross   = _ssNum(cm[C.gross]);
      var cash    = C.cash   ? _ssNum(cm[C.cash])   : 0;
      var cheque  = C.cheque ? _ssNum(cm[C.cheque]) : 0;
      var wht     = C.tax    ? _ssNum(cm[C.tax])    : 0;
      var disc    = C.disc   ? _ssNum(cm[C.disc])   : 0;
      var net = cheque || cash || (gross - wht - disc);
      cur = {
        PL_PV_No: cDoc,
        Pmt_Date: cm[C.date] || '',
        Payee: cVen,
        AP_No: '',                 // เลขเอกสารบิลแรกที่จ่าย — เติมจากแถวย่อยแรก (ให้ paidApSet เดิมใช้ได้)
        Amount: gross, Before_WHT: gross, Total: gross, WHT: wht,
        Down_payment: deposit, Deduct: disc, Net_Amount: net,
        Type_of_Pmt: cm[C.status] || 'เช็คจ่าย',
        Chq_No: cm[C.chqNo] || '', Chq_Date: cm[C.chqDate] || '', Bank_AC: cm[C.bank] || '',
        Remark: cm[C.remark] || '', cc_remark: cm[C.remark] || '',
        Doc_Src: 'PS',
        settles: [],
        _canceled: /^\s*\*+\s*$/.test(cm[2] || ''),
      };
      out.push(cur);
      return;
    }
    if (cur && !cDoc && cVen && /^[A-Za-z]/.test(cVen)) {
      cur.settles.push({ vchno: cVen, billdate: cm[C.sDate] || '', billno: cm[C.billno] || '', paid: _ssNum(cm[C.sPaid]), note: cm[C.sNote] || '' });
      if (!cur.AP_No) cur.AP_No = cVen;
      return;
    }
  });
  return out
    .filter(function (r) { return r.PL_PV_No && !r._canceled; })
    .filter(function (r) { return r.Net_Amount !== 0 || r.settles.length > 0 || r.Chq_No; })
    .map(function (r) { delete r._canceled; return r; });
}

// ── Parser B: รายงาน "จ่ายชำระหนี้ (ประจำงวด) เรียงตามวันที่จ่ายเงิน" = ใบอนุมัติจ่าย (ไม่มีดีเทล) ──
//   ★ ทำไมต้องมีไฟล์นี้: เอกสารจ่ายที่ไม่ใช่ PS (AV = จ่ายมัดจำ/เงินทดรอง, AE …) ไม่ถูกดึงเข้ารายงาน PS เลย
//     → ลงไฟล์ PS อย่างเดียว ยอดจ่ายจริงจะขาดใบพวกนี้ทั้งหมด. ไฟล์นี้ครบทุกใบ แต่ไม่มีบิลย่อย/WHT/เลขเช็ค
//   คอลัมน์ (ข้อมูล): 1=วันที่ 2=เลขที่ 3=ผู้จำหน่าย 7=จำนวนเงิน(สุทธิ) 8=เลขบัญชีผู้รับ 9=วันที่ 10=หมายเหตุ 12=สั่งจ่ายให้
//   ⚠️ หัวตารางไฟล์นี้เป็น merged cell เยื้องจากข้อมูล 1 ช่อง → ห้ามยึดป้ายหัว ให้ยึด "ช่องที่เป็นตัวเลข" เป็นหลัก
//   ⚠️ "เลขบัญชีผู้รับ" = บัญชีปลายทาง ไม่ใช่บัญชีที่เราจ่ายออก → ลง Bnf_Acct_No ห้ามลง Bank_AC
//   ★ ดึงซ้ำแล้วได้เลขเดิม+ยอดเดิม = แถวเดียวกัน → นับ 1 บรรทัด
function _psParseApproval(rowMaps) {
  var rows = [], seen = {}, dupSkipped = 0, canceled = 0;
  rowMaps.forEach(function (r) {
    var cm = r.cm, tm = r.tm;
    var keys = Object.keys(cm).map(Number).sort(function (a, b) { return a - b; });
    var docIdx = 0, doc = '';
    for (var i = 0; i < keys.length; i++) {
      if (keys[i] > 4) break;
      var v = String(cm[keys[i]] || '').trim();
      if (/^\*?\s*[A-Z]{2}\d{8,}$/.test(v)) { docIdx = keys[i]; doc = v; break; }
    }
    if (!docIdx) return;
    var amtIdx = 0;
    keys.forEach(function (k) { if (!amtIdx && k > docIdx && tm[k] === 'Number') amtIdx = k; });
    if (!amtIdx) return;
    if (/^\*/.test(doc)) { canceled++; return; }                 // ใบยกเลิก
    var amt = _ssNum(cm[amtIdx]);
    var key = doc + '|' + amt.toFixed(2);
    if (seen[key]) { dupSkipped++; return; }
    seen[key] = 1;
    var dateIdx = 0;
    keys.forEach(function (k) { if (!dateIdx && k < docIdx && tm[k] === 'DateTime') dateIdx = k; });
    rows.push({
      PL_PV_No: doc,
      Pmt_Date: (dateIdx ? cm[dateIdx] : '') || '',
      Payee: cm[docIdx + 1] || '',
      AP_No: '',
      Amount: amt, Before_WHT: amt, Total: amt, WHT: 0, Net_Amount: amt,
      Bnf_Acct_No: cm[amtIdx + 1] || '',
      Remark: cm[amtIdx + 3] || '', cc_remark: cm[amtIdx + 3] || '',
      Doc_Src: 'อนุมัติจ่าย',
      settles: [],
    });
  });
  return { rows: rows, dupSkipped: dupSkipped, canceled: canceled };
}

// ── ★ ด่านตรวจ "ไฟล์นี้คือรายงานอะไร" — ต้องรู้จักก่อนถึงจะยอมนำเข้า ────────────
//   ทำไมต้องมี: ตัวอ่านใบอนุมัติจ่าย (Parser B) ตัดสินจาก "มีเลขเอกสาร + ตัวเลข" เท่านั้น
//   ⇒ รายงาน EXPRESS อื่นที่หน้าตาคล้ายกันหลุดเข้ามาได้หมดแบบเงียบ ๆ (ของจริงในเครื่องผู้ใช้):
//     • "เจ้าหนี้คงค้างแบบละเอียด" (ของหน้า DATA เจ้าหนี้) → เคยอ่านได้ 521 แถว เพิ่มเป็น PV ผี 480 แถว
//       (เลขที่ RS…/RR… · ผู้รับเงินกลายเป็นเลขที่บิล) แล้วไหลไป Weekly Cashflow ฝั่ง Actual ทันที
//     • "ตรวจสอบเงินทดรองจ่าย/เงินมัดจำคงค้าง" → ผู้รับเงิน = วันที่ · ยอด = มูลค่าก่อน VAT · ไม่มีวันจ่าย
//   กติกา: รู้จัก = ปล่อยผ่าน · รู้จักแต่ผิดหน้า = บอกว่าควรเอาไปลงที่ไหน · ไม่รู้จัก = ไม่นำเข้า
//   ⚠️ "รายงานการจ่ายชำระหนี้ (มีดีเทล)" ยังตรวจด้วยโครงสร้าง (หัวคอลัมน์ "ยอดตามใบรับ") เหมือนเดิม
//      ไม่ผูกกับชื่อรายงาน — ไฟล์เก่าบางไฟล์หัวกระดาษไม่มีชื่อรายงานเลย แต่หัวตารางมีครบเสมอ
function _psCellsIn(rowMaps, n) {
  // เก็บข้อความ "n แถวแรกที่มีข้อมูลจริง" — ต้องข้ามแถวว่าง เพราะไฟล์จริงบางไฟล์มีแถวว่างนำหน้า
  // หลายร้อยแถว (หัวกระดาษไปเริ่มที่แถว 350/702) ⇒ ถ้าตัด 8 แถวแรกดื้อ ๆ จะอ่านชื่อรายงานไม่เจอ
  var out = [], seen = 0;
  for (var i = 0; i < rowMaps.length && seen < n; i++) {
    var cm = rowMaps[i].cm;
    var keys = Object.keys(cm).filter(function (k) { return String(cm[k] || '').trim(); });
    if (!keys.length) continue;
    seen++;
    keys.forEach(function (k) { out.push(String(cm[k])); });
  }
  return out;
}
function _psHasHeaderCell(rowMaps, label) {
  var want = label.replace(/\s+/g, '');
  return rowMaps.some(function (r) {
    return Object.keys(r.cm).some(function (k) { return String(r.cm[k] || '').replace(/\s+/g, '') === want; });
  });
}
function _psReportTitle(rowMaps) {
  // ชื่อรายงานที่ EXPRESS พิมพ์ไว้หัวกระดาษ — ใช้โชว์ให้ผู้ใช้รู้ว่า "ไฟล์ที่หยิบมาคือรายงานอะไร"
  //   บางรายงานพิมพ์รวมบรรทัดเดียวกับชื่อบริษัท → ตัดเอาตั้งแต่คำว่า "รายงาน" เป็นต้นไป
  //   บางรายงานไม่มีคำว่า "รายงาน" (เช่น "เจ้าหนี้คงค้างแบบละเอียด") → เอาบรรทัดข้อความไทยบรรทัดแรกที่ไม่ใช่ชื่อบริษัท/ช่วงวันที่
  var cells = _psCellsIn(rowMaps, 6).map(function (s) { return String(s).replace(/\s+/g, ' ').trim(); });
  var withKeyword = cells.filter(function (s) { return s.indexOf('รายงาน') >= 0; })[0];
  if (withKeyword) return withKeyword.slice(withKeyword.indexOf('รายงาน')).trim();
  var plain = cells.filter(function (s) {
    return /[ก-๙]/.test(s) && s.replace(/\s+/g, '').length >= 8
        && !/^(บริษัท|ห้าง|ณ ?วันที่|วันที่|เลขที่|รหัส|ประเภท|ผู้จำหน่าย)/.test(s);
  })[0];
  return plain || '';
}

function _psReportKind(rowMaps) {
  var flat  = _psCellsIn(rowMaps, 8).join(' ').replace(/\s+/g, '');
  var title = _psReportTitle(rowMaps);
  var has   = function (s) { return flat.indexOf(s) >= 0; };
  // ★ เช็ค "ชื่อรายงานที่ไม่รับ" ก่อนเสมอ แล้วค่อยดูโครงสร้าง — ตัวตรวจหัวตารางไล่ทั้งไฟล์
  //   ถ้ารายงานอื่นบังเอิญมีคำว่า "ยอดตามใบรับ" อยู่ลึก ๆ จะได้ไม่ถูกมองเป็นรายงานจ่าย
  if (has('เจ้าหนี้คงค้าง'))
    return { kind: 'reject', label: title || 'เจ้าหนี้คงค้างแบบละเอียด',
             hint: 'นี่คือรายงาน "ยอดหนี้คงค้าง" ไม่ใช่รายการจ่ายเงิน — ให้ลงที่หน้า DATA เจ้าหนี้คงค้าง แทน' };
  if (has('เงินมัดจำคงค้าง') || has('เงินทดรองจ่าย/เงิน'))
    return { kind: 'reject', label: title || 'รายงานตรวจสอบเงินทดรองจ่าย/เงินมัดจำคงค้าง',
             hint: 'นี่คือรายงาน "ยอดคงค้าง" ไม่ใช่รายการจ่ายเงิน (ไม่มีวันที่จ่าย · ยอดเป็นมูลค่าก่อน VAT) — ใบ AV/AE ให้ลงจากไฟล์ "รายงานอนุมัติจ่าย"' };
  if (has('รายการเคลื่อนไหวบัญชีธนาคาร') || has('งบกระทบยอด') || /S\/A\s*#/.test(flat))
    return { kind: 'reject', label: title || 'รายการเคลื่อนไหวบัญชีธนาคาร / งบกระทบยอด',
             hint: 'นี่คือ statement ธนาคาร — ให้ใช้ที่หน้า "กระทบยอดธนาคาร" แทน' };
  if (_psHasHeaderCell(rowMaps, 'ยอดตามใบรับ'))
    return { kind: 'detail', label: 'รายงานการจ่ายชำระหนี้ (แบบมีดีเทล)' };
  if (has('จ่ายชำระหนี้(ประจำงวด)') || (_psHasHeaderCell(rowMaps, 'เลขบัญชีผู้รับ') && _psHasHeaderCell(rowMaps, 'จำนวนเงิน')))
    return { kind: 'approval', label: 'รายงานจ่ายชำระหนี้ (ประจำงวด) — ใบอนุมัติจ่าย' };
  return { kind: 'reject', label: title || '(อ่านชื่อรายงานจากไฟล์ไม่ได้)',
           hint: 'หน้านี้รับ 2 ไฟล์เท่านั้น: "รายงานการจ่ายชำระหนี้ เรียงตามวันที่จ่ายเงิน" (ตัวหลัก) และ "รายงานจ่ายชำระหนี้ (ประจำงวด)" = ใบอนุมัติจ่าย' };
}

// ── ตัวอ่านไฟล์ XML หน้า DATA PV — ดูหัวตารางแล้วเลือก parser เอง ──────────────
//   คืน array              → รายงานมีดีเทล (PS) = ตัวหลัก diff ตามปกติ
//   คืน {_mode:'approval'} → ใบอนุมัติจ่าย = โหมด "เติมเฉพาะใบที่ขาด" (ดู buildApprovalPreview)
function parsePaymentXML(xmlText) {
  var rowMaps = _ssRowMaps(xmlText);
  var rep = _psReportKind(rowMaps);                       // ★ ต้องรู้จักรายงานก่อน ถึงจะยอมอ่าน
  if (rep.kind === 'detail') {
    var C = _psHeaderCols(rowMaps);
    var rows = _psParseDetail(rowMaps, C);
    rows.reportLabel = rep.label;                         // ติดป้ายไว้โชว์บนหน้าต่างพรีวิว (array รับ prop ได้)
    return rows;
  }
  if (rep.kind === 'approval') {
    var ap = _psParseApproval(rowMaps);
    if (ap.rows.length) return { _mode: 'approval', reportLabel: rep.label, rows: ap.rows, dupSkipped: ap.dupSkipped, canceled: ap.canceled };
    return { _mode: 'reject', label: rep.label, hint: 'อ่านไฟล์ได้แต่ไม่พบรายการจ่ายสักใบ — ตรวจช่วงวันที่ตอนสั่งพิมพ์รายงานอีกครั้ง' };
  }
  return { _mode: 'reject', label: rep.label, hint: rep.hint };
}

// เทียบค่าให้ทน format ต่าง — date → epoch (กัน DD/MM vs ISO), number → parseNum (กัน "2,000.00")
function _payableNormCmp(v, type) {
  if (type === 'number') return parseNum(v);
  if (type === 'date')   { const d = parseDue(v); return d ? d.getTime() : (v == null ? '' : String(v).trim()); }
  return v == null ? '' : String(v).trim();
}

// Preview เฉพาะหน้าเจ้าหนี้ — จัดกลุ่มตามสถานะ (ใหม่/แก้/หาย/เหมือนเดิม) แบบย่อ กดกางดูได้
// + รายการ "หาย" เลือกลบทีละอัน (selectedMissing = Set ของ id แถวเดิมที่จะลบ)
function PayableImportPreview({ preview, selectedMissing, setSelectedMissing }) {
  const { added = [], changed = [], unchanged = [], missing = [], fieldByKey = {} } = preview;
  const [open, setOpen] = dxState({ added: false, changed: false, missing: true, unchanged: false });
  const toggleSec = k => setOpen(o => ({ ...o, [k]: !o[k] }));

  const fmtCell = (v, type) => {
    if (v === null || v === undefined || String(v).trim() === '') return '—';
    if (type === 'number') return fmtNum(parseNum(v), 2);
    if (type === 'date')   return fmtDate(v) || String(v);
    return String(v);
  };
  const rowOf = it => it.existing || it.row || {};
  const subOf = r => [r.cust_name, r.remark].filter(x => x && String(x).trim()).join(' · ');

  const missingIds = missing.map(m => m.row?.id).filter(Boolean);
  const toggleMissing = (id) => setSelectedMissing(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allMissingSel = missingIds.length > 0 && missingIds.every(id => selectedMissing.has(id));
  const toggleAllMissing = () => setSelectedMissing(allMissingSel ? new Set() : new Set(missingIds));

  const SECTIONS = [
    { key: 'added',     icon: '🆕', label: 'รายการใหม่',           color: 'var(--good)',        items: added },
    { key: 'changed',   icon: '✏️', label: 'แก้ไข',                color: 'oklch(60% 0.18 75)', items: changed },
    { key: 'missing',   icon: '⚠️', label: 'หาย (ไม่มีในไฟล์ใหม่)', color: 'var(--bad)',        items: missing },
    { key: 'unchanged', icon: '=',  label: 'เหมือนเดิม',            color: 'var(--ink-400)',     items: unchanged },
  ];

  const chip = (c, n, label) => (
    <span style={{ fontSize: 11.5, fontWeight: 700, color: c, padding: '2px 8px', borderRadius: 5,
      background: `color-mix(in oklch, ${c} 12%, transparent)` }}>{label} {n}</span>
  );

  const rowStyle  = { display: 'flex', alignItems: 'center', gap: 8, padding: '5px 12px', fontSize: 12, borderTop: '1px solid var(--ink-100, #eef1f5)' };
  const monoStyle = { fontFamily: 'ui-monospace', fontWeight: 600, color: 'var(--ink-800)', whiteSpace: 'nowrap' };
  const subStyle  = { fontSize: 11, color: 'var(--ink-500)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
  const amtStyle  = { fontVariantNumeric: 'tabular-nums', fontWeight: 700, color: 'var(--bad)', whiteSpace: 'nowrap' };

  const renderRow = (sec, it, i) => {
    const r = rowOf(it);
    const net = fmtNum(parseNum(r.netpayment), 2);
    if (sec.key === 'missing') {
      const id = it.row?.id;
      const checked = selectedMissing.has(id);
      return (
        <label key={i} style={{ ...rowStyle, cursor: 'pointer', background: checked ? 'color-mix(in oklch, var(--bad) 8%, transparent)' : 'transparent' }}>
          <input type="checkbox" checked={checked} onChange={() => toggleMissing(id)} />
          <span style={monoStyle}>{r.vchno || '—'}</span>
          <span style={subStyle}>{subOf(r)}</span>
          <span style={amtStyle}>{net}</span>
        </label>
      );
    }
    if (sec.key === 'changed') {
      return (
        <div key={i} style={{ ...rowStyle, flexDirection: 'column', alignItems: 'stretch', gap: 3 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <span style={monoStyle}>{r.vchno || '—'}</span>
            <span style={subStyle}>{r.cust_name || ''}</span>
          </div>
          <div style={{ display: 'grid', gap: 2, marginLeft: 4 }}>
            {Object.entries(it.diff || {}).map(([fk, d]) => {
              const f = fieldByKey[fk];
              return (
                <div key={fk} style={{ fontSize: 11.5, display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span style={{ color: 'var(--ink-500)', minWidth: 92 }}>{f?.label || fk}:</span>
                  <span style={{ textDecoration: 'line-through', color: 'var(--bad)', background: 'color-mix(in oklch, var(--bad) 10%, transparent)', padding: '0 5px', borderRadius: 3 }}>{fmtCell(d.old, f?.type)}</span>
                  <span style={{ color: 'var(--ink-400)' }}>→</span>
                  <span style={{ color: 'var(--good)', fontWeight: 600, background: 'color-mix(in oklch, var(--good) 12%, transparent)', padding: '0 5px', borderRadius: 3 }}>{fmtCell(d.new, f?.type)}</span>
                </div>
              );
            })}
          </div>
        </div>
      );
    }
    return (
      <div key={i} style={rowStyle}>
        <span style={monoStyle}>{r.vchno || '—'}</span>
        <span style={subStyle}>{subOf(r)}</span>
        <span style={amtStyle}>{net}</span>
      </div>
    );
  };

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {/* summary chips */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {chip('var(--good)', added.length, '🆕 ใหม่')}
        {chip('oklch(55% 0.18 75)', changed.length, '✏️ แก้')}
        {chip('var(--bad)', missing.length, '⚠️ หาย')}
        {chip('var(--ink-500)', unchanged.length, '= เหมือนเดิม')}
        {selectedMissing.size > 0 && <span style={{ marginLeft: 'auto', fontSize: 11.5, color: 'var(--bad)', fontWeight: 700 }}>เลือกลบ {selectedMissing.size} รายการ</span>}
      </div>

      {SECTIONS.filter(s => s.items.length > 0).map(sec => {
        const isOpen = open[sec.key];
        return (
          <div key={sec.key} style={{ border: `1px solid color-mix(in oklch, ${sec.color} 30%, var(--ink-100, #e5e9f0))`, borderRadius: 8, overflow: 'hidden' }}>
            <button type="button" onClick={() => toggleSec(sec.key)} style={{
              width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px',
              background: `color-mix(in oklch, ${sec.color} 7%, transparent)`, border: 'none', cursor: 'pointer', textAlign: 'left',
            }}>
              <span style={{ fontSize: 14 }}>{sec.icon}</span>
              <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--ink-800)' }}>{sec.label}</span>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: sec.color, background: `color-mix(in oklch, ${sec.color} 16%, transparent)`, padding: '1px 8px', borderRadius: 10 }}>{sec.items.length}</span>
              {sec.key === 'missing' && selectedMissing.size > 0 && <span style={{ fontSize: 11, color: 'var(--bad)', fontWeight: 600 }}>· เลือกลบ {selectedMissing.size}</span>}
              <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--ink-400)' }}>{isOpen ? '▲ ย่อ' : '▼ ดูรายการ'}</span>
            </button>
            {isOpen && (
              <div style={{ maxHeight: 280, overflowY: 'auto' }}>
                {sec.key === 'missing' && (
                  <label style={{ ...rowStyle, cursor: 'pointer', background: 'var(--ink-50, #f7f8fa)', position: 'sticky', top: 0, zIndex: 1, fontWeight: 600 }}>
                    <input type="checkbox" checked={allMissingSel} onChange={toggleAllMissing} />
                    <span style={{ fontSize: 12 }}>เลือกทั้งหมด</span>
                    <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--ink-500)' }}>{selectedMissing.size}/{missing.length}</span>
                  </label>
                )}
                {sec.items.map((it, i) => renderRow(sec, it, i))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ═══ ตั้งหนี้ลอย (Floating AP) ═══════════════════════════════════════════════
 * ปัญหา: Bank Daily ดึงยอดจ่ายจาก "แผนจ่าย" (forecastEntries) ที่ผูกกับ AP ที่บัญชี
 *        ตั้งหนี้เข้าระบบแล้วเท่านั้น — แต่การเงินรู้ล่วงหน้าก่อนเอกสารจะเดินมาถึง
 *        ⇒ ประมาณการเงินสดต่ำกว่าความจริง
 * วิธีแก้: กด 1 ครั้ง = สร้าง 2 แถวที่ผูกกันด้วยเลขที่ FLOAT-xxxx
 *   (1) payables       — ให้เห็นในหน้าเจ้าหนี้คงค้าง (ติดป้าย 🏷 ตั้งหนี้ลอย)
 *   (2) forecastEntries (EXPENSE_TYPE='AP', REF_DOC=FLOAT-xxxx, AMOUNT ติดลบ)
 *       ← ตัวนี้เท่านั้นที่ทำให้ยอดไปโผล่ Bank Daily · สร้างแค่ (1) ยอดไม่ไปไหน
 * ⚠️ เป็นของชั่วคราว — พอบัญชีตั้งหนี้จริง ต้องลบใบลอยทิ้ง และการลบใบลอย
 *    "ต้องลบแผนจ่ายที่ผูกกันไปด้วยเสมอ" (ดู cascadeFloatPlans) ไม่งั้นยอดค้างที่ Bank Daily
 */
const FLOAT_AP_PREFIX = 'FLOAT-';
const FLOAT_AP_TAG    = '[ตั้งหนี้ลอย]';
const FLOAT_AP_REMARK = 'ตั้งหนี้ลอย (รอตั้งหนี้จริงจากบัญชี)';
function isFloatingAp(row) {
  return String((row && row.vchno) || '').trim().toUpperCase().startsWith(FLOAT_AP_PREFIX);
}
// เลขที่เอกสาร = FLOAT- + รหัสจากเวลาที่กด (base36) — กันซ้ำกับเลขที่ที่มีอยู่แล้ว
// ⚠️ ตั้งหลายใบในคลิกเดียว (คัดจากที่เคยจ่าย) ต้องขอเลขทีเดียวทั้งชุดผ่านตัวนี้ —
//    เรียก makeFloatApNo() ซ้ำ ๆ ใน loop จะได้เลขเดียวกันทุกใบ (Date.now() เท่ากันในมิลลิวินาทีเดียว)
//    ⇒ 2 แถวคนละใบจะ REF_DOC ชนกัน แผนจ่ายผูกผิดใบแบบไม่มีอะไรฟ้อง
function makeFloatApNos(existingRows, n) {
  const used = new Set((existingRows || []).map(r => String(r.vchno || '').trim().toUpperCase()));
  const base = FLOAT_AP_PREFIX + Date.now().toString(36).toUpperCase();
  const out = [];
  let i = 0;
  for (let k = 0; k < Math.max(1, n || 1); k++) {
    let no = k === 0 ? base : base + '-' + (++i);
    while (used.has(no)) no = base + '-' + (++i);
    used.add(no);
    out.push(no);
  }
  return out;
}
function makeFloatApNo(existingRows) {
  return makeFloatApNos(existingRows, 1)[0];
}
/* สร้าง "คู่แถว" ของใบลอย 1 ใบ — payables + forecastEntries ที่ผูกกันด้วย REF_DOC = เลขที่ใบ
 * ⚠️ ที่เดียวที่ประกอบคู่นี้ — ทั้งตั้งทีละใบและคัดจากที่เคยจ่ายต้องเรียกตัวนี้เสมอ
 *    (แยกกันประกอบเมื่อไหร่ ฝั่งใดฝั่งหนึ่งจะขาดฟิลด์แล้วยอดไม่ไป Bank Daily แบบเงียบ ๆ)
 * CATEGORY/cf_category ปล่อยว่างโดยตั้งใจ — Bank Daily จัดหมวดจากชื่อเจ้าหนี้ + หมายเหตุให้เอง
 *    (ดู bdRowCat / categorizePayable) ใส่มาเองเสี่ยงล็อกหมวดผิดไว้ถาวร */
function buildFloatApPair({ no, name, amt, bankAc, payDate, due, remark, dptCode, today }) {
  return {
    ap: dxStampMeta({
      id: WTPData.newId(),
      vchno: no, vchdate: today, due2: due,
      cust_name: name, netpayment: amt, Amount: amt,
      dpt_code: dptCode || '', remark,
    }),
    // รูปแบบ field ตรงกับ _newApRow (แผนจ่าย AP ปกติ) — Bank Daily/หน้าอื่นจึงอ่านได้เหมือนกัน
    fe: {
      id: WTPData.newId(), DATE: today, PAYMENT_DATE: payDate, EXPENSE_TYPE: 'AP',
      DESCRIPTION: `จ่าย ${name} (${no}) ${FLOAT_AP_TAG}`,
      JOB_NO: null, PROJECT_NAME: null, AMOUNT: String(-Math.abs(amt)),   // ติดลบ = เงินไหลออก
      Bank_AC: bankAc, STATUS: 'PLANNED', CATEGORY: null,
      IS_ACCRUED: null, NOTE: remark, ACTUAL_AMOUNT: null, ACTUAL_DATE: null,
      REF_DOC: no, BOOKED_AT: null, CFS_ACTIVITY: null,                   // ★ กุญแจเชื่อม 2 รายการ
    },
  };
}
// ป้ายกำกับบนตาราง — แยกใบลอยออกจากใบจริงด้วยตาเปล่า
function FloatApTag({ dup }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
      <span title="เพิ่มเองรอตั้งหนี้จริง (โชว์ยอดที่ Bank Daily แล้ว)"
        style={{ display: 'inline-block', fontSize: 10, fontWeight: 700, lineHeight: 1.6, whiteSpace: 'nowrap',
                 color: 'oklch(48% 0.16 75)', background: 'color-mix(in oklch, oklch(70% 0.16 75) 20%, transparent)',
                 border: '1px solid color-mix(in oklch, oklch(65% 0.16 75) 45%, transparent)', borderRadius: 5, padding: '0 6px' }}>
        🏷 ตั้งหนี้ลอย
      </span>
      {dup && (
        <span title="มีใบจริง (เจ้าหนี้+ยอดเดียวกัน) อยู่ในรายการแล้ว — ตรวจสอบแล้วลบใบลอยทิ้งได้"
          style={{ display: 'inline-block', fontSize: 10, fontWeight: 700, lineHeight: 1.6, whiteSpace: 'nowrap',
                   color: 'var(--bad)', background: 'color-mix(in oklch, var(--bad) 12%, transparent)',
                   border: '1px solid color-mix(in oklch, var(--bad) 40%, transparent)', borderRadius: 5, padding: '0 6px' }}>
          ⚠ อาจซ้ำใบจริง
        </span>
      )}
    </span>
  );
}

/* ── ป๊อปอัปกรอกตั้งหนี้ลอย — 2 คอลัมน์, 4 ช่องบังคับ (เจ้าหนี้/ยอด/บัญชี/วันคาดจ่าย) ── */
function FloatingApModal({ open, data, defaultPayDate, onClose, onSubmit }) {
  const [name, setName]     = dxState('');
  const [amount, setAmount] = dxState('');
  const [bankAc, setBankAc] = dxState('');
  const [payDate, setPay]   = dxState(defaultPayDate || '');
  const [due, setDue]       = dxState('');
  const [dpt, setDpt]       = dxState('');
  const [remark, setRemark] = dxState('');
  dxEffect(() => {
    if (!open) return;
    setName(''); setAmount(''); setBankAc(''); setPay(defaultPayDate || ''); setDue(''); setDpt(''); setRemark('');
  }, [open, defaultPayDate]);

  // บัญชีที่ยังใช้งาน (ตัด closed/dormant) — เกณฑ์เดียวกับหน้า "ประมาณการรายจ่าย"
  const banks = dxMemo(() => (data.bankAccounts || [])
    .filter(b => { const t = String(b.accountType || b.account_type || '').toLowerCase(); return t !== 'closed' && t !== 'dormant'; })
    .map(b => {
      const ac   = b.Bank_AC || b.bankAc || b.bank_ac || b.accountNo || b.account_no || '';
      const nm   = b.BANK_NAME || b.bankName || b.bank_name || '';
      return { value: ac, label: ac ? `${nm} · ${ac}` : (nm || '— ไม่ทราบบัญชี —') };
    })
    .filter(o => o.value), [data.bankAccounts]);

  // ชื่อเจ้าหนี้ = รวมจากเจ้าหนี้คงค้าง (cust_name) + ใบสำคัญจ่าย (Payee) · ตัดซ้ำ · เรียงไทย
  const creditorList = dxMemo(() => {
    const s = new Set();
    (data.payables || []).forEach(r => { const v = String(r.cust_name || '').trim(); if (v) s.add(v); });
    (data.pvVouchers || []).forEach(r => { const v = String(r.Payee || '').trim(); if (v) s.add(v); });
    return [...s].sort((a, b) => a.localeCompare(b, 'th'));
  }, [data.payables, data.pvVouchers]);

  // แผนก = รหัสจากเจ้าหนี้คงค้าง (รหัส · ชื่อแผนก) + Ref_Code จากใบสำคัญจ่าย
  const dptList = dxMemo(() => {
    const m = new Map();
    (data.payables || []).forEach(r => {
      const c = String(r.dpt_code || '').trim(); if (!c) return;
      if (!m.has(c) || (!m.get(c) && r.dpt_name)) m.set(c, String(r.dpt_name || '').trim());
    });
    (data.pvVouchers || []).forEach(r => { const c = String(r.Ref_Code || '').trim(); if (c && !m.has(c)) m.set(c, ''); });
    return [...m.entries()].map(([code, nm]) => ({ code, label: nm ? `${code} · ${nm}` : code }))
      .sort((a, b) => a.code.localeCompare(b.code, 'th'));
  }, [data.payables, data.pvVouchers]);

  if (!open) return null;

  const amt   = parseNum(amount);
  const ready = !!name.trim() && amt > 0 && !!bankAc && !!payDate;
  const lbl   = { fontSize: 12, color: 'var(--ink-600)', fontWeight: 600 };
  const inp   = { height: 34, width: '100%', borderRadius: 7, border: '1px solid var(--ink-150)', padding: '0 10px', fontSize: 13, fontFamily: 'inherit', background: 'var(--panel)', color: 'var(--ink-800)' };
  const req   = <span style={{ color: 'var(--bad)', marginLeft: 3 }}>*</span>;

  return (
    <Modal open={open} title="＋ ตั้งหนี้ลอย (AP รอตั้งหนี้)" maxWidth={720} onClose={onClose}
      footer={<>
        <span style={{ marginRight: 'auto', fontSize: 12, color: ready ? 'var(--brand-700)' : 'var(--ink-400)', fontWeight: 600 }}>
          {amt > 0
            ? <>ยอดที่จะไป Bank Daily: <strong style={{ fontFamily: 'ui-monospace' }}>{fmtNum(amt, 2)}</strong> บาท{!bankAc && <span style={{ color: 'var(--bad)' }}> · เลือกบัญชีก่อน</span>}</>
            : 'กรอกยอดเงินเพื่อดูยอดที่จะไป Bank Daily'}
        </span>
        <button className="btn btn-ghost" onClick={onClose}>ยกเลิก</button>
        <button className="btn btn-primary" disabled={!ready}
          onClick={() => onSubmit({ name, amount, bankAc, payDate, due, dpt, remark })}>
          <Icon name="check" size={13} /> เพิ่ม + ส่งไป Bank Daily
        </button>
      </>}>
      <div style={{ fontSize: 12, lineHeight: 1.6, color: 'var(--ink-700)', background: 'color-mix(in oklch, oklch(70% 0.16 75) 12%, transparent)',
                    border: '1px solid color-mix(in oklch, oklch(65% 0.16 75) 35%, transparent)', borderRadius: 8, padding: '9px 12px', marginBottom: 14 }}>
        ใช้ตอน <strong>รู้แล้วว่าต้องจ่าย แต่บัญชียังตั้งหนี้ไม่ถึงการเงิน</strong> — ระบบจะสร้างรายการเจ้าหนี้ (ป้าย 🏷 ตั้งหนี้ลอย)
        พร้อมแผนจ่ายที่ทำให้ยอดไปโผล่ที่ <strong>Bank Daily</strong> ตามวันที่และบัญชีที่เลือก ·
        <strong style={{ color: 'var(--bad)' }}> ตอนของจริงมาค่อยลบตัวลอยออก</strong> (ลบแล้วแผนจ่ายจะถูกลบตามให้อัตโนมัติ)
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px 16px' }}>
        <div className="field" style={{ gridColumn: '1 / -1' }}>
          <label style={lbl}>ชื่อเจ้าหนี้{req}</label>
          <input list="float-ap-creditors" value={name} onChange={e => setName(e.target.value)} autoFocus
            placeholder="พิมพ์ค้นหา หรือพิมพ์ชื่อใหม่ที่ยังไม่มีในระบบ" style={inp} />
          <datalist id="float-ap-creditors">{creditorList.map(n => <option key={n} value={n} />)}</datalist>
          <div className="muted" style={{ fontSize: 11, marginTop: 2 }}>จากเจ้าหนี้คงค้าง + ใบสำคัญจ่าย ({creditorList.length} ชื่อ) · พิมพ์ชื่อใหม่ได้</div>
        </div>

        <div className="field">
          <label style={lbl}>ยอดเงิน (สุทธิ){req}</label>
          <input type="text" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00"
            style={{ ...inp, textAlign: 'right', fontWeight: 700, fontFamily: 'ui-monospace', color: amt > 0 ? 'var(--bad)' : 'var(--ink-800)' }} />
          <div className="muted" style={{ fontSize: 11, marginTop: 2 }}>ยอดสุทธิที่จะจ่ายจริง (netpayment)</div>
        </div>

        <div className="field">
          <label style={lbl}>บัญชีที่จะจ่าย{req}</label>
          <select value={bankAc} onChange={e => setBankAc(e.target.value)} style={{ ...inp, cursor: 'pointer' }}>
            <option value="">— เลือกบัญชี —</option>
            {banks.map(b => <option key={b.value} value={b.value}>{b.label}</option>)}
          </select>
          <div className="muted" style={{ fontSize: 11, marginTop: 2 }}>{banks.length ? `${banks.length} บัญชีที่ใช้งานอยู่` : 'ยังไม่มีบัญชีในระบบ — เพิ่มที่หน้า "บัญชีธนาคาร" ก่อน'}</div>
        </div>

        <div className="field">
          <label style={lbl}>วันที่คาดจ่าย{req}</label>
          <input type="date" value={payDate} onChange={e => setPay(e.target.value)} style={{ ...inp, cursor: 'pointer' }} />
          <div className="muted" style={{ fontSize: 11, marginTop: 2 }}>ยอดจะไปโผล่ที่ Bank Daily วันนี้</div>
        </div>

        <div className="field">
          <label style={lbl}>วันครบกำหนด</label>
          <input type="date" value={due} onChange={e => setDue(e.target.value)} style={{ ...inp, cursor: 'pointer' }} />
          <div className="muted" style={{ fontSize: 11, marginTop: 2 }}>เว้นว่าง = ใช้วันที่คาดจ่าย</div>
        </div>

        <div className="field">
          <label style={lbl}>แผนก</label>
          <input list="float-ap-depts" value={dpt} onChange={e => setDpt(e.target.value)} placeholder="เช่น FIN / ACC" style={inp} />
          <datalist id="float-ap-depts">{dptList.map(d => <option key={d.code} value={d.code}>{d.label}</option>)}</datalist>
        </div>

        <div className="field">
          <label style={lbl}>หมายเหตุ</label>
          <input type="text" value={remark} onChange={e => setRemark(e.target.value)} placeholder={FLOAT_AP_REMARK} style={inp} />
          <div className="muted" style={{ fontSize: 11, marginTop: 2 }}>เว้นว่าง = ใช้ข้อความเริ่มต้น</div>
        </div>
      </div>
    </Modal>
  );
}

/* ═══ คัดจากที่เคยจ่าย → ตั้งหนี้ลอยหลายใบในคลิกเดียว ═══════════════════════════
 * BIGDREAM รายการจ่ายต่อเดือนไม่เยอะ และเป็นรายการเดิมซ้ำแทบทุกเดือน (ค่าเช่า /
 * ที่ปรึกษา / ค่าใช้จ่ายประจำ) ⇒ "ติ๊กจากใบที่เคยจ่าย" เร็วกว่าคีย์ชื่อ+ยอดทีละใบ
 * ของที่ได้ = ใบลอยแบบเดิมเป๊ะ ๆ ไม่ใช่ของใหม่คนละชนิด — ประกอบแถวด้วย
 *   buildFloatApPair ตัวเดียวกับ ＋ตั้งหนี้ลอย ⇒ ป้าย 🏷 / แบนเนอร์ / ตัวกรอง FLOAT /
 *   การลบแบบ cascade (ลบใบลอย = ลบแผนจ่ายตาม) ทำงานเหมือนกันทั้งหมด
 * แหล่งข้อมูล = data.pvVouchers (ใบสำคัญจ่าย = เงินที่ออกจากบัญชีจริง)
 *   ⚠️ ตัดใบ Net_Amount ≤ 0 ทิ้ง — ใบ "สำรองจ่ายแทน" ไม่มีเงินออกจากบัญชีบริษัท
 *      (ดู peak_import.js) คัดมาตั้งหนี้เมื่อไหร่ ยอดคาดการณ์เกินจริงทันที
 *
 * ทำงาน 2 ขั้น (step) — ค้นหา/ติ๊กหลายรอบก่อน แล้วค่อยลงวันที่ทีเดียว:
 *   ① 'pick'   = ค้นหา → ติ๊ก → ค้นหาคำใหม่ → ติ๊กเพิ่ม (ที่ติ๊กไว้ไม่หาย)
 *   ② 'review' = โชว์ "แค่รายการที่ติ๊กไว้" + ใส่ยอด/วันที่คาดจ่าย/วันครบกำหนด รายรายการ
 *   ⚠️ บันทึกได้จากขั้น ② เท่านั้น — วันที่คาดจ่ายเป็นค่ารายรายการ ไม่ใช่ค่าเดียวทั้งชุด
 *      (ช่องวันที่ด้านบนของขั้น ② = "เติมให้ทุกรายการ" + ค่าตั้งต้นของรายการที่ติ๊กใหม่)
 *   ⚠️ picked เก็บ "ตัวรายการทั้งก้อน" ไม่ใช่แค่ยอด — ขั้น ② ต้องโชว์ของที่ติ๊กไว้ได้
 *      แม้ตัวกรอง/คำค้น/โหมดตอนนี้จะไม่เหลือแถวนั้นใน cands แล้ว
 */
const FLOAT_PICK_RANGES = [
  { key: '3',   label: 'ย้อนหลัง 3 เดือน' },
  { key: '6',   label: 'ย้อนหลัง 6 เดือน' },
  { key: '12',  label: 'ย้อนหลัง 12 เดือน' },
  { key: 'all', label: 'ทั้งหมด' },
];
// ย้อนหลัง n เดือนจากวันนี้ — ⚠️ setDate(1) ก่อนถอยเดือน ไม่งั้น 31 ต.ค. ลบ 1 เดือน = 1 ต.ค.
function floatPickCutoff(n) {
  const d = new Date(), day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() - n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
// วันที่ใช้ได้จริง (yyyy-mm-dd) — ใช้ทั้งในป๊อปอัปและใน addFloatingApBatch ⇒ เกณฑ์เดียวกัน
function floatIsIso(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '').trim()); }

// จัดรูปยอดเงิน "ระหว่างพิมพ์" ให้มีจุลภาค แล้วคืนตำแหน่งเคอร์เซอร์ใหม่มาด้วย
// ⚠️ ต้องคืนเคอร์เซอร์เอง — ใส่จุลภาคแล้วความยาวข้อความเปลี่ยน ถ้าไม่ย้ายตาม เคอร์เซอร์จะเด้งไป
//    ท้ายช่องทุกครั้งที่พิมพ์ (แก้เลขกลางก้อนไม่ได้เลย) · เทียบตำแหน่งด้วย "จำนวนตัวเลข/จุดที่อยู่
//    ซ้ายเคอร์เซอร์" ซึ่งไม่เปลี่ยนไปตามจุลภาค · ทศนิยมตัดที่ 2 ตำแหน่ง · ยังพิมพ์ค้างไว้ได้ (เช่น "1,200.")
function floatAmtFormat(raw, caret) {
  const s = String(raw == null ? '' : raw);
  const pos = Math.max(0, Math.min(Number(caret) || 0, s.length));
  const keptBefore = (s.slice(0, pos).match(/[\d.]/g) || []).length;
  let body = s.replace(/[^\d.]/g, '');
  const dot = body.indexOf('.');
  if (dot >= 0) body = body.slice(0, dot + 1) + body.slice(dot + 1).replace(/\./g, '');   // จุดเดียวพอ
  const parts = body.split('.');
  const int = (parts[0] || '').replace(/^0+(?=\d)/, '');                                  // 007 → 7 (แต่ "0" คงไว้)
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const text = parts.length > 1 ? grouped + '.' + parts[1].slice(0, 2) : grouped;
  let i = 0, seen = 0;
  while (i < text.length && seen < keptBefore) { if (/[\d.]/.test(text[i])) seen++; i++; }
  return { text: text, caret: i };
}

function FloatApPickModal({ open, data, defaultPayDate, onClose, onSubmit }) {
  const [step, setStep]     = dxState('pick');    // 'pick' = ค้นหา/ติ๊ก · 'review' = ดูแต่ที่ติ๊ก + ใส่วันที่รายรายการ
  const [mode, setMode]     = dxState('payee');   // 'payee' = ยุบตามผู้รับเงิน (ใช้ยอดครั้งล่าสุด) · 'voucher' = รายใบ PV
  const [range, setRange]   = dxState('12');
  const [q, setQ]           = dxState('');
  // key → { key, name, amt, payDate, due, srcNo, srcIso, sub } (ยอด/วันที่แก้ได้รายรายการ)
  const [picked, setPicked] = dxState(() => ({}));
  const [bankAc, setBankAc] = dxState('');
  const [payDate, setPay]   = dxState(defaultPayDate || '');   // ค่าร่วม: ค่าตั้งต้นของที่ติ๊กใหม่ + ปุ่มเติมให้ทุกรายการ
  const [due, setDue]       = dxState('');

  // บัญชีที่ยังใช้งาน (ตัด closed/dormant) — เกณฑ์เดียวกับ FloatingApModal
  const banks = dxMemo(() => (data.bankAccounts || [])
    .filter(b => { const t = String(b.accountType || b.account_type || '').toLowerCase(); return t !== 'closed' && t !== 'dormant'; })
    .map(b => {
      const ac = b.Bank_AC || b.bankAc || b.bank_ac || b.accountNo || b.account_no || '';
      const nm = b.BANK_NAME || b.bankName || b.bank_name || '';
      return { value: ac, label: ac ? `${nm} · ${ac}` : (nm || '— ไม่ทราบบัญชี —') };
    })
    .filter(o => o.value), [data.bankAccounts]);

  // ใบสำคัญจ่ายที่เป็น "เงินออกจริง" เรียงใหม่→เก่า (ตัวแรกของแต่ละชื่อ = ครั้งล่าสุด)
  const paid = dxMemo(() => {
    const xs = [];
    (data.pvVouchers || []).forEach((pv, i) => {
      const amt  = parseNum(pv.Net_Amount);
      const name = String(pv.Payee || '').trim();
      if (!(amt > 0) || !name) return;   // ยอด 0 = สำรองจ่ายแทน · ไม่มีชื่อ = ตั้งหนี้ไม่ได้
      const d  = parseDateFlexible(pv.Pmt_Date);
      xs.push({
        key:  'pv:' + String(pv.id || `${pv.PL_PV_No || ''}|${pv.AP_No || ''}|${i}`),
        name, amt,
        ms:   d ? d.getTime() : 0,
        iso:  String(pv.Pmt_Date || '').trim(),
        no:   String(pv.PL_PV_No || pv.AP_No || '').trim(),
        bank: String(pv.Bank_AC || '').trim(),
        note: String(pv.cc_remark || pv.Remark || '').trim(),
      });
    });
    return xs.sort((a, b) => b.ms - a.ms);
  }, [data.pvVouchers]);

  const inRange = dxMemo(() => {
    if (range === 'all') return paid;
    const cut = floatPickCutoff(Number(range));
    return paid.filter(v => v.ms >= cut);   // ใบที่ไม่มีวันที่ (ms=0) โชว์เฉพาะตอนเลือก "ทั้งหมด"
  }, [paid, range]);

  // ป้ายเตือนกันตั้งซ้ำ — ชื่อนี้มีใบลอยค้าง / มีใบจริงค้างอยู่ในระบบแล้วกี่ใบ
  const already = dxMemo(() => {
    const flo = new Map(), real = new Map();
    (data.payables || []).forEach(r => {
      const nm = String(r.cust_name || '').trim(); if (!nm) return;
      const m = isFloatingAp(r) ? flo : real;
      m.set(nm, (m.get(nm) || 0) + 1);
    });
    return { flo, real };
  }, [data.payables]);

  const cands = dxMemo(() => {
    let xs;
    if (mode === 'voucher') {
      xs = inRange.map(v => ({ key: v.key, name: v.name, amt: v.amt, lastIso: v.iso, lastNo: v.no, lastNote: v.note, sub: v.note }));
    } else {
      const m = new Map();
      inRange.forEach(v => {
        let o = m.get(v.name);
        // ตัวแรกที่เจอ = ครั้งล่าสุด (inRange เรียงใหม่→เก่าแล้ว) ⇒ ยอด/วันที่/เลขที่ยึดจากตัวนั้น
        if (!o) { o = { key: 'payee:' + v.name, name: v.name, amt: v.amt, lastIso: v.iso, lastNo: v.no, lastNote: v.note, times: 0, sum: 0 }; m.set(v.name, o); }
        o.times++; o.sum += v.amt;
      });
      xs = [...m.values()].map(o => ({ ...o, sub: `จ่ายมา ${o.times} ครั้ง · รวม ${fmtNum(o.sum, 2)} บาท` }));
    }
    const qq = q.trim().toLowerCase();
    if (qq) xs = xs.filter(c => `${c.name} ${c.lastNo || ''} ${c.sub || ''}`.toLowerCase().includes(qq));
    return xs;
  }, [inRange, mode, q]);

  // ⚠️ เปลี่ยนโหมด/ช่วงเวลา/คำค้น "ห้ามล้างที่ติ๊กไว้" — ท่าใช้งานจริงคือค้นหาทีละคำแล้วติ๊กสะสม
  //    (picked เก็บตัวรายการทั้งก้อน ⇒ key ที่หลุดจากตัวกรองไปแล้วยังโชว์ในขั้น ② ได้ ไม่ค้างเป็นคีย์ลอย)
  //    ล้างเฉพาะตอนเปิดป๊อปอัปใหม่
  dxEffect(() => {
    if (!open) return;
    setPicked({}); setStep('pick');
    setQ(''); setPay(defaultPayDate || ''); setDue('');
    // บัญชีตั้งต้น = บัญชีที่ใบล่าสุดใช้จ่าย (ถ้ายังใช้งานอยู่) · ไม่งั้นบัญชีเดียวที่มี (BDH มีบัญชีเดียว)
    const last = paid.find(v => v.bank && banks.some(b => b.value === v.bank));
    setBankAc(last ? last.bank : (banks.length === 1 ? banks[0].value : ''));
  }, [open]);

  if (!open) return null;

  const pickedKeys = Object.keys(picked);          // ลำดับ = ลำดับที่ติ๊ก (คีย์เป็นสตริง จึงไม่ถูกจัดใหม่)
  const pickedList = pickedKeys.map(k => picked[k]);
  const nPick   = pickedList.length;
  const sumPick = pickedList.reduce((s, it) => s + parseNum(it.amt), 0);
  const nBadAmt = pickedList.filter(it => !(parseNum(it.amt) > 0)).length;
  const nNoDate = pickedList.filter(it => !floatIsIso(it.payDate)).length;
  const ready   = nPick > 0 && !nBadAmt && !nNoDate && !!bankAc;
  const allOn   = cands.length > 0 && cands.every(c => picked[c.key]);
  // ชื่อเดียวกันติ๊กได้หลายแถว (ยุบตามชื่อ + รายใบ PV = คนละคีย์) ⇒ เตือนในขั้น ② อย่างเดียว ไม่บล็อก
  const dupName = new Map();
  pickedList.forEach(it => dupName.set(it.name, (dupName.get(it.name) || 0) + 1));

  // ยอดตั้งต้นใส่เป็นข้อความมีจุลภาค (อ่านง่ายกว่า 9123.44) — parseNum ถอดจุลภาคให้อยู่แล้ว
  const initAmt = (c) => fmtNum(c.amt, 2);
  const mkItem  = (c) => ({ key: c.key, name: c.name, amt: initAmt(c), payDate: payDate || '', due: due || '',
                            srcNo: c.lastNo || '', srcIso: c.lastIso || '', sub: c.sub || '',
                            note: c.lastNote || '' });
  const toggle = (c) => setPicked(p => {
    const n = { ...p };
    if (n[c.key]) delete n[c.key]; else n[c.key] = mkItem(c);
    return n;
  });
  const drop      = (key)     => setPicked(p => { const n = { ...p }; delete n[key]; return n; });
  const patch     = (key, kv) => setPicked(p => (p[key] ? { ...p, [key]: { ...p[key], ...kv } } : p));
  const setAmt    = (c, v)    => setPicked(p => (p[c.key] ? { ...p, [c.key]: { ...p[c.key], amt: v } }
                                                          : { ...p, [c.key]: { ...mkItem(c), amt: v } }));
  const pickAll   = () => setPicked(p => { const n = { ...p }; cands.forEach(c => { if (!n[c.key]) n[c.key] = mkItem(c); }); return n; });
  const clearAll  = () => setPicked(p => { const n = { ...p }; cands.forEach(c => { delete n[c.key]; }); return n; });
  // ช่องวันที่ด้านบนของขั้น ② = เติมให้ "ทุกรายการที่ติ๊กไว้" ทันที (ไม่ใช่ค่าที่รอไปใช้ตอนบันทึก)
  const fillAll   = (field, v) => {
    if (field === 'payDate') setPay(v); else setDue(v);
    setPicked(p => { const n = {}; Object.keys(p).forEach(k => { n[k] = { ...p[k], [field]: v }; }); return n; });
  };

  // พิมพ์ยอดแล้วเห็นจุลภาคทันที (ใช้ตัวเดียวกันทั้ง 2 ขั้น)
  // ⚠️ ต้องเขียนค่าลง DOM เอง "ก่อน" แล้วค่อยตั้งเคอร์เซอร์ แล้วค่อย setState —
  //    ถ้าปล่อยให้ React เขียนค่าให้ เคอร์เซอร์จะเด้งไปท้ายช่องทุกครั้งที่ความยาวเปลี่ยน
  //    (ลองคืนเคอร์เซอร์ใน requestAnimationFrame แล้ว ไม่ทัน — React ตั้งค่าใหม่ทีหลัง)
  //    ตอน re-render ค่าที่ React ถืออยู่จะเท่ากับใน DOM พอดี มันจึงไม่แตะช่องซ้ำ เคอร์เซอร์เลยอยู่ที่เดิม
  const onAmtInput = (e, setter) => {
    const el = e.target;
    const r = floatAmtFormat(el.value, el.selectionStart);
    el.value = r.text;
    try { el.setSelectionRange(r.caret, r.caret); } catch (_) {}
    setter(r.text);
  };

  const submit = () => {
    // ⚠️ ส่งวันที่ไปรายรายการ — opts.payDate เป็นแค่ค่าสำรองของฝั่งผู้รับ (addFloatingApBatch)
    const items = pickedList
      .filter(it => String(it.name || '').trim() && parseNum(it.amt) > 0 && floatIsIso(it.payDate))
      .map(it => ({ name: it.name, amount: it.amt, payDate: it.payDate, due: it.due, note: it.note, srcNo: it.srcNo, srcIso: it.srcIso }));
    onSubmit(items, { bankAc, payDate });   // payDate = ค่าสำรองเท่านั้น · วันครบกำหนดไม่ส่งระดับชุด (ดู addFloatingApBatch)
  };

  const lbl  = { fontSize: 12, color: 'var(--ink-600)', fontWeight: 600 };
  const inp  = { height: 34, width: '100%', borderRadius: 7, border: '1px solid var(--ink-150)', padding: '0 10px', fontSize: 13, fontFamily: 'inherit', background: 'var(--panel)', color: 'var(--ink-800)' };
  const req  = <span style={{ color: 'var(--bad)', marginLeft: 3 }}>*</span>;
  const chip = (color) => ({ display: 'inline-block', fontSize: 10, fontWeight: 700, lineHeight: 1.6, whiteSpace: 'nowrap',
    color, background: `color-mix(in oklch, ${color} 12%, transparent)`,
    border: `1px solid color-mix(in oklch, ${color} 40%, transparent)`, borderRadius: 5, padding: '0 6px' });

  return (
    <Modal open={open} title="⧉ คัดจากที่เคยจ่าย → ตั้งหนี้ลอย" maxWidth={1060} onClose={onClose}
      footer={<>
        <span style={{ marginRight: 'auto', fontSize: 12, fontWeight: 600, color: nPick ? 'var(--brand-700)' : 'var(--ink-400)' }}>
          {nPick
            ? <>เลือกไว้ {nPick} รายการ · รวม <strong style={{ fontFamily: 'ui-monospace' }}>{fmtNum(sumPick, 2)}</strong> บาท
                {step === 'pick'
                  ? <span style={{ fontWeight: 500, color: 'var(--ink-500)' }}> · ค้นหาคำใหม่แล้วติ๊กเพิ่มได้ ที่ติ๊กไว้ไม่หาย</span>
                  : <>
                      {nBadAmt > 0 && <span style={{ color: 'var(--bad)' }}> · ยอดยังไม่ถูกต้อง {nBadAmt} รายการ</span>}
                      {nNoDate > 0 && <span style={{ color: 'var(--bad)' }}> · ยังไม่ใส่วันที่คาดจ่าย {nNoDate} รายการ</span>}
                      {!bankAc && <span style={{ color: 'var(--bad)' }}> · เลือกบัญชีก่อน</span>}
                    </>}</>
            : 'ติ๊กรายการที่จะตั้งค้างไว้ — ค้นหาแล้วติ๊กสะสมได้หลายรอบ'}
        </span>
        {step === 'review' && (
          <button className="btn btn-ghost" onClick={() => setStep('pick')}>← เลือกเพิ่ม</button>
        )}
        <button className="btn btn-ghost" onClick={onClose}>ยกเลิก</button>
        {/* ⚠️ บันทึกได้จากขั้น ② เท่านั้น — กันบันทึกทั้งชุดก่อนได้เห็นวันที่ของทุกรายการ */}
        {step === 'pick'
          ? <button className="btn btn-primary" disabled={!nPick} onClick={() => setStep('review')}>
              ถัดไป → ตรวจ + ใส่วันที่{nPick ? ` (${nPick} รายการ)` : ''}
            </button>
          : <button className="btn btn-primary" disabled={!ready} onClick={submit}>
              <Icon name="check" size={13} /> บันทึก {nPick} รายการ + ส่งไป Bank Daily
            </button>}
      </>}>

      <div style={{ fontSize: 12, lineHeight: 1.6, color: 'var(--ink-700)', background: 'color-mix(in oklch, oklch(70% 0.16 75) 12%, transparent)',
                    border: '1px solid color-mix(in oklch, oklch(65% 0.16 75) 35%, transparent)', borderRadius: 8, padding: '9px 12px', marginBottom: 14 }}>
        คัดรายการจาก <strong>ใบสำคัญจ่ายที่เคยจ่ายแล้ว</strong> มาตั้งค้างไว้ — ได้ <strong>ใบลอยแบบเดิมทุกอย่าง</strong> (ป้าย 🏷 ตั้งหนี้ลอย ·
        ยอดไปโผล่ที่ Bank Daily · <strong style={{ color: 'var(--bad)' }}>ตอนของจริงมาค่อยลบตัวลอยออก</strong>) แค่ไม่ต้องคีย์ชื่อกับยอดทีละใบ ·
        ค้นหาแล้วติ๊กสะสมได้หลายรอบ → ขั้น ② ดูแต่รายการที่ติ๊กไว้ ใส่ <strong>ยอด/วันที่คาดจ่ายรายรายการ</strong> แล้วบันทึกทีเดียวทั้งชุด
      </div>

      {/* แท็บ 2 ขั้น — ① ติ๊ก (ค้นหาหลายรอบได้) → ② ดูแต่ที่ติ๊ก + ใส่วันที่ แล้วบันทึก */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
        {[{ k: 'pick', t: '① เลือกรายการ' }, { k: 'review', t: `② ตรวจ + ใส่วันที่${nPick ? ` (${nPick})` : ''}` }].map(o => {
          const on = step === o.k, off = o.k === 'review' && !nPick;
          return (
            <button key={o.k} onClick={() => { if (!off) setStep(o.k); }} disabled={off}
              title={off ? 'ติ๊กรายการในขั้น ① ก่อน' : undefined}
              style={{ fontFamily: 'inherit', fontSize: 12.5, fontWeight: 700, padding: '7px 14px', borderRadius: 8,
                       cursor: off ? 'not-allowed' : 'pointer', opacity: off ? 0.5 : 1,
                       border: `1px solid ${on ? 'var(--brand-600)' : 'var(--ink-150)'}`,
                       background: on ? 'var(--brand-600)' : 'var(--panel)',
                       color: on ? '#fff' : 'var(--ink-600)' }}>{o.t}</button>
          );
        })}
      </div>

      {/* ───── ขั้น ① เลือกรายการ ───── */}
      {step === 'pick' && (<>

      {/* แถวเครื่องมือ — โหมดยุบ/รายใบ · ช่วงเวลา · ค้นหา */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
        <div style={{ display: 'inline-flex', borderRadius: 8, overflow: 'hidden', border: '1px solid var(--ink-150)' }}>
          {[{ k: 'payee', t: 'ยุบตามผู้รับเงิน' }, { k: 'voucher', t: 'รายใบ PV' }].map(o => (
            <button key={o.k} onClick={() => setMode(o.k)}
              style={{ border: 0, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, fontWeight: 700, padding: '7px 12px',
                       background: mode === o.k ? 'var(--brand-600)' : 'var(--panel)',
                       color: mode === o.k ? '#fff' : 'var(--ink-600)' }}>{o.t}</button>
          ))}
        </div>
        <select value={range} onChange={e => setRange(e.target.value)} style={{ ...inp, width: 'auto', cursor: 'pointer' }}>
          {FLOAT_PICK_RANGES.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}
        </select>
        <input type="text" value={q} onChange={e => setQ(e.target.value)} placeholder="ค้นหาชื่อผู้รับเงิน / เลขที่ PV…"
          style={{ ...inp, flex: '1 1 180px', minWidth: 150 }} />
        <button className="btn btn-ghost" style={{ height: 34 }} onClick={allOn ? clearAll : pickAll} disabled={!cands.length}>
          {allOn ? 'ล้างการเลือก' : `ติ๊กทั้งหมด (${cands.length})`}
        </button>
      </div>

      <div style={{ maxHeight: 'min(42vh, 340px)', overflow: 'auto', border: '1px solid var(--ink-100)', borderRadius: 9 }}>
        <table className="tbl tbl-compact" style={{ width: '100%', fontSize: 12.5 }}>
          <thead>
            <tr>
              <th style={{ width: 36, textAlign: 'center' }}>
                <input type="checkbox" checked={allOn} onChange={() => (allOn ? clearAll() : pickAll())}
                  disabled={!cands.length} style={{ cursor: 'pointer', width: 15, height: 15 }} title="ติ๊ก/ล้างทั้งหมดที่เห็น" />
              </th>
              <th>{mode === 'payee' ? 'ผู้รับเงิน' : 'ผู้รับเงิน / หมายเหตุ'}</th>
              <th style={{ width: 118 }}>จ่ายครั้งล่าสุด</th>
              <th style={{ width: 104, textAlign: 'right' }}>ยอดเดิม</th>
              <th style={{ width: 132, textAlign: 'right' }}>ยอดที่จะตั้ง</th>
            </tr>
          </thead>
          <tbody>
            {cands.length === 0 && (
              <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--ink-400)', padding: '26px 10px', fontSize: 12.5 }}>
                {(data.pvVouchers || []).length === 0
                  ? 'ยังไม่มีใบสำคัญจ่ายในระบบ — นำเข้า "รายงานสมุดรายวัน" ที่หน้าใบสำคัญจ่ายก่อน'
                  : 'ไม่พบรายการที่เคยจ่ายในช่วงเวลา/คำค้นนี้'}
              </td></tr>
            )}
            {cands.map(c => {
              const on  = !!picked[c.key];
              const nf  = already.flo.get(c.name) || 0;
              const nr  = already.real.get(c.name) || 0;
              const amtOk = on && parseNum(picked[c.key].amt) > 0;
              return (
                <tr key={c.key} style={{ background: on ? 'var(--brand-50)' : undefined }}>
                  <td style={{ textAlign: 'center', cursor: 'pointer' }} onClick={() => toggle(c)}>
                    {/* ⚠️ stopPropagation — คลิกที่ตัวช่องติ๊กจะเด้งขึ้นไปโดน onClick ของ <td> ด้วย
                        ⇒ toggle 2 ครั้ง = ติ๊กแล้วหลุดทันที (คลิกที่อื่นในแถวยังติ๊กได้ตามปกติ) */}
                    <input type="checkbox" checked={on} onChange={() => toggle(c)}
                      onClick={e => e.stopPropagation()} style={{ cursor: 'pointer', width: 15, height: 15 }} />
                  </td>
                  <td style={{ cursor: 'pointer' }} onClick={() => toggle(c)}>
                    <div style={{ fontWeight: 600, color: 'var(--ink-800)' }}>{c.name}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', marginTop: 2, fontSize: 11, color: 'var(--ink-500)' }}>
                      {c.sub ? <span>{c.sub}</span> : null}
                      {nf > 0 && <span style={chip('oklch(55% 0.16 75)')} title="ชื่อนี้มีใบลอยค้างอยู่แล้ว — ตั้งซ้ำแล้วยอดคาดการณ์จะเบิ้ล">🏷 มีใบลอยค้าง {nf}</span>}
                      {nr > 0 && <span style={chip('var(--ink-500)')} title="ชื่อนี้มีเจ้าหนี้ใบจริงค้างอยู่แล้ว — บัญชีอาจตั้งหนี้มาแล้ว">มีใบจริงค้าง {nr}</span>}
                    </div>
                  </td>
                  <td style={{ whiteSpace: 'nowrap', cursor: 'pointer', color: 'var(--ink-600)' }} onClick={() => toggle(c)}>
                    {fmtDate(c.lastIso)}
                    <div style={{ fontSize: 10.5, color: 'var(--ink-400)', fontFamily: 'ui-monospace' }}>{c.lastNo || '—'}</div>
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap', cursor: 'pointer', color: 'var(--ink-500)', fontVariantNumeric: 'tabular-nums' }} onClick={() => toggle(c)}>
                    {fmtNum(c.amt, 2)}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {/* ยังไม่ติ๊ก = ช่องว่าง (ไม่ใส่ยอดเป็น placeholder — จะอ่านเหมือนคอลัมน์ "ยอดเดิม" ซ้ำสอง)
                        คลิกเข้าช่องนี้ = ติ๊กให้เลย แล้วเติมยอดครั้งล่าสุดไว้ให้แก้ */}
                    <input type="text" inputMode="decimal" value={on ? picked[c.key].amt : ''} placeholder="—"
                      onChange={e => onAmtInput(e, v => setAmt(c, v))}
                      onFocus={() => { if (!on) setAmt(c, initAmt(c)); }}
                      style={{ ...inp, height: 30, textAlign: 'right', fontWeight: 700, fontFamily: 'ui-monospace',
                               color: amtOk ? 'var(--bad)' : 'var(--ink-500)',
                               borderColor: on && !amtOk ? 'var(--bad)' : 'var(--ink-150)' }} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="muted" style={{ fontSize: 11, marginTop: 6 }}>
        {mode === 'payee'
          ? 'ยุบตามผู้รับเงิน — 1 แถว = 1 ชื่อ ยอดตั้งต้นคือยอดที่จ่ายครั้งล่าสุด'
          : 'รายใบ PV — 1 แถว = 1 ใบที่เคยจ่าย (ใบที่ยอดสุทธิ 0 เช่นสำรองจ่ายแทน ไม่อยู่ในรายการ)'}
        {' · เปลี่ยนช่วงเวลา/คำค้นได้ ที่ติ๊กไว้ไม่หาย'}
        {banks.length === 0 && <span style={{ color: 'var(--bad)' }}> · ยังไม่มีบัญชีธนาคารในระบบ — เพิ่มที่หน้า DATA BANK ก่อน</span>}
      </div>

      </>)}

      {/* ───── ขั้น ② ตรวจ + ใส่วันที่รายรายการ ───── */}
      {step === 'review' && (<>

      {/* บัญชี = ค่าเดียวทั้งชุด · 2 ช่องวันที่ = "เติมให้ทุกรายการ" (แก้รายรายการได้ที่ตารางล่าง) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px 14px', marginBottom: 12 }}>
        <div className="field">
          <label style={lbl}>บัญชีที่จะจ่าย{req} <span style={{ fontWeight: 500, color: 'var(--ink-400)' }}>(ทั้งชุด)</span></label>
          <select value={bankAc} onChange={e => setBankAc(e.target.value)} style={{ ...inp, cursor: 'pointer' }}>
            <option value="">— เลือกบัญชี —</option>
            {banks.map(b => <option key={b.value} value={b.value}>{b.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label style={lbl}>เติมวันที่คาดจ่ายให้ทุกรายการ</label>
          <input type="date" value={payDate} onChange={e => fillAll('payDate', e.target.value)} style={{ ...inp, cursor: 'pointer' }} />
        </div>
        <div className="field">
          <label style={lbl}>เติมวันครบกำหนดให้ทุกรายการ</label>
          <input type="date" value={due} onChange={e => fillAll('due', e.target.value)} style={{ ...inp, cursor: 'pointer' }} />
        </div>
      </div>

      <div style={{ maxHeight: 'min(46vh, 380px)', overflow: 'auto', border: '1px solid var(--ink-100)', borderRadius: 9 }}>
        <table className="tbl tbl-compact" style={{ width: '100%', fontSize: 12.5 }}>
          <thead>
            <tr>
              <th style={{ width: 30, textAlign: 'right' }}>#</th>
              <th>ผู้รับเงิน</th>
              <th style={{ minWidth: 150 }}>หมายเหตุ</th>
              <th style={{ width: 128, textAlign: 'right' }}>ยอดที่จะตั้ง{req}</th>
              <th style={{ width: 146 }}>วันที่คาดจ่าย{req}</th>
              <th style={{ width: 146 }}>วันครบกำหนด</th>
              <th style={{ width: 38 }}></th>
            </tr>
          </thead>
          <tbody>
            {nPick === 0 && (
              <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--ink-400)', padding: '26px 10px', fontSize: 12.5 }}>
                ยังไม่ได้ติ๊กรายการ — กลับไปขั้น ① แล้วติ๊กรายการที่จะตั้งค้างไว้
              </td></tr>
            )}
            {pickedList.map((it, i) => {
              const amtOk = parseNum(it.amt) > 0;
              const dOk   = floatIsIso(it.payDate);
              const dup   = (dupName.get(it.name) || 0) > 1;
              const nf    = already.flo.get(it.name) || 0;
              return (
                <tr key={it.key}>
                  <td style={{ textAlign: 'right', color: 'var(--ink-400)', fontSize: 11 }}>{i + 1}</td>
                  <td>
                    <div style={{ fontWeight: 600, color: 'var(--ink-800)' }}>{it.name}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', marginTop: 2, fontSize: 11, color: 'var(--ink-500)' }}>
                      <span style={{ fontFamily: 'ui-monospace' }}>{it.srcNo || '—'}</span>
                      <span>จ่ายล่าสุด {fmtDate(it.srcIso)}</span>
                      {dup   && <span style={chip('oklch(55% 0.16 75)')} title="ชื่อนี้ติ๊กไว้มากกว่า 1 แถว (เช่น ติ๊กทั้งแบบยุบตามชื่อและรายใบ PV) — บันทึกแล้วจะได้ใบลอยหลายใบ">ชื่อซ้ำในชุดนี้</span>}
                      {nf > 0 && <span style={chip('oklch(55% 0.16 75)')} title="ชื่อนี้มีใบลอยค้างอยู่แล้ว — ตั้งซ้ำแล้วยอดคาดการณ์จะเบิ้ล">🏷 มีใบลอยค้าง {nf}</span>}
                    </div>
                  </td>
                  <td>
                    {/* ยกหมายเหตุของใบที่คัดมาไว้ให้ก่อน — ส่วนใหญ่เป็นรายการเดิม แก้แค่เดือน/รายละเอียด */}
                    <input type="text" value={it.note || ''} placeholder="— ไม่มีหมายเหตุ —"
                      onChange={e => patch(it.key, { note: e.target.value })}
                      style={{ ...inp, height: 30, fontSize: 12 }} />
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <input type="text" inputMode="decimal" value={it.amt} onChange={e => onAmtInput(e, v => patch(it.key, { amt: v }))}
                      style={{ ...inp, height: 30, textAlign: 'right', fontWeight: 700, fontFamily: 'ui-monospace',
                               color: amtOk ? 'var(--bad)' : 'var(--ink-500)',
                               borderColor: amtOk ? 'var(--ink-150)' : 'var(--bad)' }} />
                  </td>
                  <td>
                    <input type="date" value={it.payDate} onChange={e => patch(it.key, { payDate: e.target.value })}
                      style={{ ...inp, height: 30, cursor: 'pointer', borderColor: dOk ? 'var(--ink-150)' : 'var(--bad)' }} />
                  </td>
                  <td>
                    <input type="date" value={it.due} onChange={e => patch(it.key, { due: e.target.value })}
                      style={{ ...inp, height: 30, cursor: 'pointer' }} />
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <button className="btn btn-ghost" title="เอาออกจากชุดนี้" onClick={() => drop(it.key)}
                      style={{ height: 26, padding: '0 8px', fontSize: 12 }}>✕</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
          {nPick > 0 && (
            <tfoot>
              <tr>
                <td colSpan={3} style={{ fontWeight: 700, color: 'var(--ink-700)' }}>รวม {nPick} รายการ</td>
                <td style={{ textAlign: 'right', fontWeight: 800, fontFamily: 'ui-monospace', color: 'var(--bad)' }}>{fmtNum(sumPick, 2)}</td>
                <td colSpan={3} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <div className="muted" style={{ fontSize: 11, marginTop: 6 }}>
        วันครบกำหนดเว้นว่าง = ใช้วันที่คาดจ่ายของรายการนั้นเอง · ✕ = เอาออกจากชุด (ยังกลับไปติ๊กเพิ่มได้ที่ขั้น ①)
        {banks.length === 0 && <span style={{ color: 'var(--bad)' }}> · ยังไม่มีบัญชีธนาคารในระบบ — เพิ่มที่หน้า DATA BANK ก่อน</span>}
      </div>

      </>)}
    </Modal>
  );
}

function DataPayablePage({ data, setData, toast }) {
  const [edit, setEdit]             = dxState(null);
  const [query, setQuery]           = dxState('');
  const [showSug, setShowSug]       = dxState(false);
  const [docFilter, setDocFilter]   = dxState('all');
  const [dptFilter, setDptFilter]   = dxState('all');
  const [sortKey, setSortKey]       = dxState('vchdate');
  const [sortDir, setSortDir]       = dxState('desc');
  const [showImport, setShowImport]           = dxState(false);
  const [importText, setImportText]           = dxState('');
  const [importHelpOpen, setImportHelpOpen]   = dxState(false);
  const [importPasteOpen, setImportPasteOpen] = dxState(false);
  const [importDragOver, setImportDragOver]   = dxState(false);
  const [importFileName, setImportFileName]   = dxState('');
  const [importPreview, setImportPreview]     = dxState(null);   // {added,changed,unchanged,missing,paidCut,…}
  const [selectedMissing, setSelectedMissing] = dxState(() => new Set());   // id แถวเดิม (หาย) ที่เลือกจะลบ
  const [xmlParsedRows, setXmlParsedRows]     = dxState(null);  // rows จาก parseExpressXML (XML path)
  // ── มุมมองจัดกลุ่ม + ตัวกรองเจ้าหนี้ ─────────────────────────────────────────
  const [viewMode, setViewMode]       = dxState('list');      // 'list' | 'group'
  const [groupBy, setGroupBy]         = dxState('creditor');  // 'creditor' | 'aging'
  const [excluded, setExcluded]       = dxState(() => new Set());  // ชื่อเจ้าหนี้ที่ติ๊กออก (ซ่อน)
  const [credFilterOpen, setCredFilterOpen] = dxState(false);
  const [credQuery, setCredQuery]     = dxState('');
  const [expanded, setExpanded]       = dxState(() => new Set());  // กลุ่มที่กางอยู่
  // ── วางแผนจ่าย + รายงาน (มุมมองอายุหนี้) ────────────────────────────────────
  const [planTarget, setPlanTarget]   = dxState(null);   // {aps:[...]} → เปิด modal วางแผนจ่าย
  const [selectedAp, setSelectedAp]   = dxState(() => new Set());  // id รายการที่ติ๊กเลือก (วางแผนหลายอัน)
  const [reportMode, setReportMode]   = dxState('all');  // 'all' | 'unplanned' | 'planned'
  const [rptFrom, setRptFrom]         = dxState('');      // ISO ช่วงวันที่
  const [rptTo, setRptTo]             = dxState('');
  const matrixRef = React.useRef(null);                  // capture เป็นรูป
  const [showFloat, setShowFloat]     = dxState(false);  // ป๊อปอัป "ตั้งหนี้ลอย" (ทีละใบ)
  const [showFloatPick, setShowFloatPick] = dxState(false);  // ป๊อปอัป "คัดจากที่เคยจ่าย" (หลายใบ)
  const canEdit = window.WTPAuth ? window.WTPAuth.can('canEdit') : true;
  // ตั้งหนี้ลอย = ADMIN เท่านั้น (สิทธิ์ระดับเดียวกับ "ลบข้อมูล" = manager)
  const isAdmin = window.WTPAuth ? window.WTPAuth.can('canDelete') : true;

  // อัปโหลดไฟล์ → .xml ใช้ parseExpressXML (EXPRESS), อื่นๆ ใช้ XLSX.js → TSV
  const handleFileUpload = (file) => {
    if (!file) return;
    // ── XML จาก EXPRESS ──────────────────────────────────────────────────────
    if (file.name.toLowerCase().endsWith('.xml')) {
      const rdr = new FileReader();
      rdr.onload = function(e) {
        try {
          const parsed = parsePayableXML(e.target.result);
          const rows = parsed.rows;
          const kindLabel = parsed.kind === 'deposit' ? 'เงินมัดจำ/ทดรอง (เฉพาะที่ค้างจ่าย)' : 'เจ้าหนี้คงค้าง';
          if (!rows.length) {
            toast(parsed.kind === 'deposit'
              ? 'ไม่พบรายการที่ค้างจ่ายในไฟล์มัดจำ/ทดรอง (อาจจ่ายเคลียร์หมดแล้ว)'
              : 'ไม่พบรายการเจ้าหนี้ในไฟล์ XML — ตรวจสอบรูปแบบไฟล์');
            return;
          }
          setXmlParsedRows(rows);
          setImportFileName(file.name);
          toast(`อ่านไฟล์ XML (${kindLabel}) แล้ว ${rows.length} รายการ — กด "ตรวจสอบข้อมูล" เพื่อดู preview`);
        } catch (err) {
          toast('อ่านไฟล์ XML ไม่สำเร็จ: ' + err.message);
        }
      };
      rdr.readAsText(file, 'UTF-8');
      return;
    }
    // ── Excel / CSV ──────────────────────────────────────────────────────────
    if (!window.XLSX) { toast('ไม่พบไลบรารี SheetJS — กรุณาใช้วิธี Copy-Paste แทน'); return; }
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        // อ่าน raw แล้ว convert date cells ผ่าน SSF.parse_date_code (กัน timezone bug)
        const wb = window.XLSX.read(e.target.result, { type: 'array', cellDates: false, cellNF: true });
        const ws = wb.Sheets[wb.SheetNames[0]];
        // ── ไฟล์ดิบจาก PEAK (รายงานบันทึกรายจ่าย) → แปลงเป็นฟิลด์เจ้าหนี้ก่อน ──
        if (window.PeakImport) {
          const pk = window.PeakImport.sheetToTSV(ws, 'ap');
          if (pk && !pk.ok) { toast(pk.message); return; }
          if (pk && pk.ok) {
            setXmlParsedRows(null);
            setImportText(pk.tsv);
            setImportFileName(file.name);
            toast(pk.note + ' — กด "ตรวจสอบข้อมูล" ต่อได้เลย');
            return;
          }
        }
        Object.keys(ws).forEach(addr => {
          if (addr[0] === '!') return;
          const c = ws[addr];
          if (!c) return;
          if (c.t === 'n' && typeof c.v === 'number' && c.z && /[ymd]/i.test(String(c.z))) {
            try {
              const dc = window.XLSX.SSF.parse_date_code(c.v);
              if (dc && dc.y) {
                const iso = `${dc.y}-${String(dc.m).padStart(2,'0')}-${String(dc.d).padStart(2,'0')}`;
                c.v = iso; c.w = iso; c.t = 's';
              }
            } catch (_) { /* skip */ }
          }
          // กัน TAB/ขึ้นบรรทัดที่ฝังในเซลล์ (เช่น remark) → ไม่งั้นคอลัมน์เลื่อนตอนแปลงเป็น TSV
          if (typeof c.v === 'string') c.v = c.v.replace(/[\t\r\n]+/g, ' ');
          if (typeof c.w === 'string') c.w = c.w.replace(/[\t\r\n]+/g, ' ');
        });
        const tsv = window.XLSX.utils.sheet_to_csv(ws, { FS: '\t' });
        setImportText(tsv);
        setImportFileName(file.name);
        toast(`อ่านไฟล์ ${file.name} แล้ว — กรุณาตรวจสอบและกด "นำเข้า"`);
      } catch (err) {
        toast('อ่านไฟล์ไม่สำเร็จ: ' + err.message);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Normalise due-date field variants → 'due2' before any filtering / display
  const rows = dxMemo(() => (data.payables || []).map(_normPayableRow), [data.payables]);

  // ── รายการที่ "จ่ายแล้ว" = vchno ตรงกับ AP_No ในหน้า PV
  //    เกณฑ์เดียวกับ import paidCut (handleImport) และ cashflow isApPaid — จ่ายผ่าน PV แล้ว
  //    จึงไม่ใช่เจ้าหนี้คงค้าง ไม่ควรอยู่ในชีตนี้ (ผู้ใช้กดล้างได้จาก banner ด้านบน)
  const paidVchnoSet = dxMemo(() => {
    const s = new Set();
    (data.pvVouchers || []).forEach(pv => pvSettledDocs(pv).forEach(d => s.add(d)));   // AP_No + บิลย่อย settles[]
    return s;
  }, [data.pvVouchers]);
  //    ★ ยกเว้นใบที่จ่ายแค่บางส่วน (ไฟล์ยังรายงานยอดค้างอยู่) — ยังเป็นเจ้าหนี้คงค้างจริง
  const paidRows = dxMemo(() =>
    rows.filter(r => { const v = String(r.vchno || '').trim(); return v && paidVchnoSet.has(v) && !_apPartiallyPaid(r); })
  , [rows, paidVchnoSet]);

  // ── ตั้งหนี้ลอยที่ยังค้างอยู่ (ของชั่วคราว — ต้องลบเมื่อใบจริงเข้าระบบ) ────────
  //    dup = มีใบจริง (ไม่ใช่ FLOAT) ชื่อเจ้าหนี้ + ยอดสุทธิเดียวกันอยู่แล้ว ⇒ น่าจะซ้ำ
  const floatInfo = dxMemo(() => {
    const floats = rows.filter(isFloatingAp);
    if (!floats.length) return { rows: [], total: 0, dupIds: new Set() };
    const realKeys = new Set();
    rows.forEach(r => {
      if (isFloatingAp(r)) return;
      const nm = payableCreditorName(r), amt = Math.round(parseNum(r.netpayment) * 100);
      if (amt) realKeys.add(nm + '|' + amt);
    });
    const dupIds = new Set();
    floats.forEach(r => {
      const k = payableCreditorName(r) + '|' + Math.round(parseNum(r.netpayment) * 100);
      if (realKeys.has(k)) dupIds.add(r.id);
    });
    return { rows: floats, total: floats.reduce((s, r) => s + parseNum(r.netpayment), 0), dupIds };
  }, [rows]);

  // ล้างรายการที่จ่ายแล้วออกจากชีต — ลบจริงผ่าน sync (replaceAll + baseIds ลบเฉพาะ id ที่ตัดออก)
  const cleanPaidNow = () => {
    if (!paidRows.length) return;
    if (!confirm(`พบ ${paidRows.length} รายการที่จ่ายแล้ว (vchno มีใน PV)\nยืนยันลบออกจากรายการคงค้าง (ชีต payables)?`)) return;
    const ids = new Set(paidRows.map(r => r.id).filter(Boolean));
    if (!ids.size) { toast('รายการที่จ่ายแล้วไม่มี id — ลบไม่ได้'); return; }
    setData(d => ({ ...d, payables: (d.payables || []).filter(r => !ids.has(r.id)) }));
    toast(`ล้างรายการที่จ่ายแล้ว ${ids.size} รายการออกจากชีตแล้ว`);
  };

  const getDocType = (vchno) => {
    if (!vchno) return 'other';
    const v = String(vchno).toUpperCase();
    if (v.startsWith(FLOAT_AP_PREFIX)) return 'FLOAT';   // ตั้งหนี้ลอย = ถังของตัวเอง (= ตัวกรอง "แสดงเฉพาะตั้งหนี้ลอย")
    if (v.startsWith('APO')) return 'APO';
    if (v.startsWith('APS')) return 'APS';
    if (v.startsWith('APV')) return 'APV';
    // EXPRESS prefix ที่เหลือ = ตัวอักษรหน้าเลข (AP/RS/RR/CV/CC/RO/RC/AD/C …) — data-driven
    const m = v.match(/^([A-Z]{1,3})/);
    return m ? m[1] : 'other';
  };

  const dptCodes = dxMemo(() =>
    [...new Set(rows.map(r => r.dpt_code).filter(Boolean))].sort()
  , [rows]);

  // rows ในขอบเขต doc + dept + คำค้น (ก่อนตัดเจ้าหนี้ที่ติ๊กออก)
  const scoped = dxMemo(() => {
    let xs = rows;
    if (docFilter !== 'all') xs = xs.filter(r => getDocType(r.vchno) === docFilter);
    if (dptFilter !== 'all') xs = xs.filter(r => r.dpt_code === dptFilter);
    if (query.trim()) {
      const q = query.toLowerCase();
      xs = xs.filter(r => ['cust_name','vchno','docno','jobcode','jobname','remark','dpt_code']
        .some(k => String(r[k]||'').toLowerCase().includes(q)));
    }
    return xs;
  }, [rows, docFilter, dptFilter, query]);

  // ตัวเลือกเจ้าหนี้สำหรับตัวกรอง — จากขอบเขต doc+dept (ไม่อิงคำค้น/ติ๊กออก เพื่อให้รายชื่อนิ่ง)
  const creditorOptions = dxMemo(() => {
    let xs = rows;
    if (docFilter !== 'all') xs = xs.filter(r => getDocType(r.vchno) === docFilter);
    if (dptFilter !== 'all') xs = xs.filter(r => r.dpt_code === dptFilter);
    const today = new Date();
    const map = new Map();
    xs.forEach(r => {
      const name = payableCreditorName(r);
      let o = map.get(name);
      if (!o) { o = { name, count: 0, net: 0, overdue: 0, overdueCount: 0 }; map.set(name, o); }
      o.count++;
      const np = parseNum(r.netpayment);
      o.net += np;
      if (payableAging(r, today).key === 'overdue') { o.overdue += np; o.overdueCount++; }
    });
    return [...map.values()].sort((a, b) => b.overdue - a.overdue || b.net - a.net);
  }, [rows, docFilter, dptFilter]);

  const filtered = dxMemo(() => {
    let xs = scoped;
    if (excluded.size) xs = xs.filter(r => !excluded.has(payableCreditorName(r)));
    return xs.slice().sort((a, b) => {
      let av = a[sortKey], bv = b[sortKey];
      if (sortKey === 'vchdate' || sortKey === 'due2') {
        const da = parseDue(av) || new Date(0), db = parseDue(bv) || new Date(0);
        return sortDir === 'asc' ? da - db : db - da;
      }
      const na = Number(av), nb = Number(bv);
      if (!isNaN(na) && !isNaN(nb)) return sortDir === 'asc' ? na - nb : nb - na;
      av = String(av||''); bv = String(bv||'');
      return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
    });
  }, [scoped, excluded, sortKey, sortDir]);

  // ── แผนจ่าย: map เลขที่ใบ (REF_DOC) → "งวด" ที่วางแผน (forecastEntries EXPENSE_TYPE=AP, ผ่อนได้หลายงวด) ──
  const apPlansByVchno = dxMemo(() => {
    const m = {};
    (data.forecastEntries || []).forEach(f => {
      if (f.EXPENSE_TYPE !== 'AP') return;
      const ref = String(f.REF_DOC || '').trim();
      if (!ref) return;
      const isActual = (f.ACTUAL_AMOUNT != null && f.ACTUAL_AMOUNT !== '') || f.STATUS === 'ACTUAL';
      (m[ref] || (m[ref] = [])).push({
        id: f.id, date: f.PAYMENT_DATE || f.DATE || '', amount: Math.abs(parseNum(f.AMOUNT)),
        actual: isActual, bankAc: f.Bank_AC || '', category: f.CATEGORY != null ? String(f.CATEGORY) : '',
      });
    });
    Object.keys(m).forEach(k => m[k].sort((a, b) => (parseDue(a.date) || 0) - (parseDue(b.date) || 0)));
    return m;
  }, [data.forecastEntries]);
  const apPlanInfo = (r) => {
    const plans = apPlansByVchno[String(r.vchno || '').trim()] || [];
    const net = parseNum(r.netpayment);
    const plannedSum = plans.reduce((s, p) => s + p.amount, 0);
    return { plans, plannedSum, net, remaining: net - plannedSum, anyActual: plans.some(p => p.actual) };
  };
  const isPlanned = (r) => (apPlansByVchno[String(r.vchno || '').trim()] || []).length > 0;
  // ยอดที่ลงตารางอายุหนี้ตามโหมดรายงาน: all=ยอดเต็มใบ · planned=ยอดที่วางแผน · unplanned=ยอดคงเหลือ (เต็ม−วางแผน)
  const matrixAmt = (r) => {
    if (reportMode === 'all') return parseNum(r.netpayment);
    const info = apPlanInfo(r);
    return reportMode === 'planned' ? Math.min(info.plannedSum, info.net) : Math.max(0, info.remaining);
  };

  const isoOfDate = (dt) => `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
  const _feIsActual = (f) => (f.ACTUAL_AMOUNT != null && f.ACTUAL_AMOUNT !== '') || f.STATUS === 'ACTUAL';
  const _newApRow = (ap, payDate, amount, opts, idSuffix) => ({
    id: 'ap-' + idSuffix, DATE: isoOfDate(new Date()), PAYMENT_DATE: payDate, EXPENSE_TYPE: 'AP',
    DESCRIPTION: 'จ่าย ' + (ap.cust_name || '') + (ap.vchno ? ' (' + ap.vchno + ')' : ''),
    JOB_NO: null, PROJECT_NAME: null, AMOUNT: String(-Math.abs(amount)),
    Bank_AC: (opts && opts.bankAc) || null, STATUS: 'PLANNED', CATEGORY: ((opts && opts.category) || ap.cf_category) || null,
    IS_ACCRUED: null, NOTE: null, ACTUAL_AMOUNT: null, ACTUAL_DATE: null,
    REF_DOC: ap.vchno || null, BOOKED_AT: null, CFS_ACTIVITY: null,
  });

  // วันที่คาดจ่ายตั้งต้นของทั้ง 2 ป๊อปอัปตั้งหนี้ลอย = วันของข้อมูลล่าสุด แต่ไม่ย้อนหลังกว่าวันนี้
  // (data.meta.asOf ของ BIO เป็นค่า seed ค้าง — ตั้งวันย้อนหลัง Bank Daily จะกรองทิ้งเงียบ ๆ)
  const floatDefaultPayDate = dxMemo(() => {
    const today = isoOfDate(new Date());
    const asOf  = String((data.meta && data.meta.asOf) || '');
    return /^\d{4}-\d{2}-\d{2}$/.test(asOf) && asOf > today ? asOf : today;
  }, [data.meta && data.meta.asOf]);

  // ── ตั้งหนี้ลอย: กด 1 ครั้ง → สร้าง 2 แถวผูกกันด้วยเลขที่ FLOAT-xxxx ──────────
  //    (1) payables (เห็นในหน้านี้)  (2) forecastEntries AP (ยอดไปโผล่ Bank Daily)
  //    ⚠️ สร้างแค่ (1) ยอดจะไม่ไปไหน — REF_DOC ของ (2) ต้องเป็นเลขที่เดียวกันเสมอ
  //       เพราะระบบใช้ค่านี้เช็ค "วางแผนจ่ายแล้ว" (กันวางซ้ำ + ป้าย ✓ วางแผนแล้ว)
  const addFloatingAp = (form) => {
    const name = String(form.name || '').trim();
    if (!name)         { toast('กรอกชื่อเจ้าหนี้'); return; }
    const amt = parseNum(form.amount);
    if (!(amt > 0))    { toast('กรอกยอดเงินให้ถูกต้อง'); return; }
    if (!form.bankAc)  { toast('เลือกบัญชีธนาคารที่จะจ่าย'); return; }
    if (!form.payDate) { toast('เลือกวันที่คาดจ่าย'); return; }

    const today  = isoOfDate(new Date());
    const no     = makeFloatApNo(data.payables);
    const due    = form.due || form.payDate;                       // เว้นว่าง = ใช้วันที่คาดจ่าย
    const remark = String(form.remark || '').trim() || FLOAT_AP_REMARK;
    const dptCode = String(form.dpt || '').trim();

    const { ap: apRow, fe: feRow } = buildFloatApPair({
      no, name, amt, bankAc: form.bankAc, payDate: form.payDate, due, remark, dptCode, today,
    });

    setData(d => ({
      ...d,
      payables: [apRow, ...(d.payables || [])],                     // แทรกบนสุด — เห็นทันทีว่าเพิ่งเพิ่ม
      forecastEntries: [...(d.forecastEntries || []), feRow],
    }));
    if (window.WTPData && typeof window.WTPData.forceSyncNow === 'function') window.WTPData.forceSyncNow();
    toast(`เพิ่มตั้งหนี้ลอยแล้ว · ${no} · ยอดไปโชว์ที่ Bank Daily`);
    setShowFloat(false);
  };

  // ── คัดจากที่เคยจ่าย: ติ๊กหลายรายการ → ตั้งหนี้ลอยทีเดียวทั้งชุด ───────────────
  //    ใช้ buildFloatApPair ตัวเดียวกับการตั้งทีละใบ ⇒ ของที่ได้เหมือนกันทุกฟิลด์
  //    items = [{ name, amount, payDate, due, srcNo, srcIso }] — วันที่มาเป็นรายรายการ
  //    ⚠️ ขอเลขที่ทั้งชุดครั้งเดียวด้วย makeFloatApNos — เรียก makeFloatApNo ใน loop
  //       จะได้เลขซ้ำกันทุกใบ (Date.now() เดียวกัน) แล้ว REF_DOC ผูกแผนจ่ายผิดใบ
  const addFloatingApBatch = (items, opts) => {
    const o    = opts || {};
    const list = (items || []).filter(it => it && String(it.name || '').trim() && parseNum(it.amount) > 0);
    if (!list.length) { toast('ยังไม่ได้เลือกรายการ'); return; }
    if (!o.bankAc)    { toast('เลือกบัญชีธนาคารที่จะจ่าย'); return; }

    // ⚠️ วันที่คาดจ่าย/วันครบกำหนด เป็นค่า "รายรายการ" — opts.* เป็นแค่ค่าสำรองของรายการที่ไม่ได้ใส่มา
    //    ตกทั้งคู่ = หยุดทั้งชุด ไม่งั้นได้แผนจ่ายวันว่าง แล้ว Bank Daily กรองทิ้งเงียบ ๆ
    const dateOf = (it) => (floatIsIso(it.payDate) ? String(it.payDate).trim()
                          : floatIsIso(o.payDate)  ? String(o.payDate).trim() : '');
    const nMiss  = list.filter(it => !dateOf(it)).length;
    if (nMiss) { toast(`ยังไม่ได้ใส่วันที่คาดจ่าย ${nMiss} รายการ`); return; }

    const today = isoOfDate(new Date());
    const nos   = makeFloatApNos(data.payables, list.length);

    const apRows = [], feRows = [], days = [];
    let total = 0;
    list.forEach((it, i) => {
      const name    = String(it.name).trim();
      const amt     = parseNum(it.amount);
      const payDate = dateOf(it);
      // ⚠️ วันครบกำหนดเว้นว่าง = วันที่คาดจ่าย "ของรายการนั้น" — ห้ามตกไปใช้ค่าของทั้งชุด
      //    (ป๊อปอัปมีปุ่มเติมวันให้ทุกรายการอยู่แล้ว ⇒ ช่องว่างคือ "ตั้งใจไม่ใส่" ไม่ใช่ "ยังไม่ได้ใส่")
      const due     = floatIsIso(it.due) ? String(it.due).trim() : payDate;
      // อ้างอิงใบต้นทางไว้ในหมายเหตุ — ตามรอยได้ว่าคัดมาจากใบไหน (ตรวจย้อนตอนลบใบลอย)
      // หมายเหตุที่พิมพ์เอง/ยกมาจากใบต้นทางมาก่อน — ข้อความตั้งต้นใช้เฉพาะตอนเว้นว่าง
      const note   = String(it.note || '').trim();
      const remark = (note || FLOAT_AP_REMARK) + (it.srcNo ? ` · คัดจาก ${it.srcNo}` : '');
      const pair = buildFloatApPair({ no: nos[i], name, amt, bankAc: o.bankAc, payDate, due, remark, dptCode: '', today });
      apRows.push(pair.ap); feRows.push(pair.fe); days.push(payDate); total += amt;
    });

    setData(d => ({
      ...d,
      payables: [...apRows, ...(d.payables || [])],                // แทรกบนสุด — เห็นทันทีว่าเพิ่งเพิ่ม
      forecastEntries: [...(d.forecastEntries || []), ...feRows],
    }));
    if (window.WTPData && typeof window.WTPData.forceSyncNow === 'function') window.WTPData.forceSyncNow();
    // บอกวันที่ที่ลงไปจริงด้วย — คัดทีเดียวหลายรายการแล้ววันที่เพี้ยนจะเห็นตรงนี้ทันที
    const uniq = [...new Set(days)].sort();
    const when = uniq.length === 1 ? fmtDate(uniq[0]) : `${fmtDate(uniq[0])}–${fmtDate(uniq[uniq.length - 1])}`;
    toast(`เพิ่มตั้งหนี้ลอย ${apRows.length} รายการ · รวม ${fmtNum(total, 2)} บาท · คาดจ่าย ${when} · ยอดไปโชว์ที่ Bank Daily`);
    setShowFloatPick(false);
  };

  // ใบเดียว — แบ่งจ่ายหลายงวด: reconcile forecast AP ของใบนี้ตาม lines (เพิ่ม/แก้/ลบ)
  const commitInstallments = (ap, lines) => {
    if (!setData || !ap) return;
    const ref = String(ap.vchno || '').trim();
    if (!ref) { toast && toast('รายการนี้ไม่มีเลขที่ใบ — วางแผนไม่ได้'); return; }
    const clean = (lines || []).filter(l => l.date && Number(l.amount) > 0);
    const ts = Date.now();
    setData(prev => {
      const fe = prev.forecastEntries || [];
      const keepIds = new Set(clean.filter(l => l.id).map(l => l.id));
      // คงทุกแถวที่ไม่ใช่ AP-plan ของใบนี้ ; AP-plan ของใบนี้เก็บเฉพาะ (จ่ายจริง หรือยังอยู่ใน lines)
      let next = fe.filter(f => {
        if (f.EXPENSE_TYPE !== 'AP' || String(f.REF_DOC || '').trim() !== ref) return true;
        return _feIsActual(f) || keepIds.has(f.id);
      });
      const byId = new Map(clean.filter(l => l.id).map(l => [l.id, l]));
      next = next.map(f => {
        if (!byId.has(f.id) || _feIsActual(f)) return f;
        const l = byId.get(f.id);
        return { ...f, PAYMENT_DATE: l.date, AMOUNT: String(-Math.abs(Number(l.amount) || 0)),
          Bank_AC: l.bankAc || null, CATEGORY: (l.category || ap.cf_category) || null,
          DESCRIPTION: 'จ่าย ' + (ap.cust_name || '') + ' (' + ap.vchno + ')' };
      });
      const adds = clean.filter(l => !l.id).map((l, i) => _newApRow(ap, l.date, Number(l.amount) || 0, { bankAc: l.bankAc, category: l.category }, ts + '-' + i));
      return { ...prev, forecastEntries: [...next, ...adds] };
    });
    if (window.WTPData && typeof window.WTPData.forceSyncNow === 'function') window.WTPData.forceSyncNow();
    toast && toast('บันทึกแผนจ่าย ' + clean.length + ' งวดแล้ว');
    setPlanTarget(null);
    setSelectedAp(new Set());
  };

  // หลายใบ — วางแผน "ยอดคงเหลือ" ของแต่ละใบในวันเดียว (เพิ่มงวดใหม่ ; ใบที่วางแผนครบแล้วข้าม)
  const commitBulkPlan = (aps, opts) => {
    if (!setData || !aps.length) return;
    const payDate = opts.payDate;
    if (!payDate) { toast && toast('เลือกวันที่วางแผนจ่ายก่อน'); return; }
    const ts = Date.now();
    setData(prev => {
      const fe = prev.forecastEntries || [];
      const plannedSum = {};
      fe.forEach(f => { if (f.EXPENSE_TYPE === 'AP') { const ref = String(f.REF_DOC || '').trim(); if (ref) plannedSum[ref] = (plannedSum[ref] || 0) + Math.abs(parseNum(f.AMOUNT)); } });
      const rows = [];
      aps.forEach((ap, i) => {
        const remaining = parseNum(ap.netpayment) - (plannedSum[String(ap.vchno || '').trim()] || 0);
        if (remaining <= 0.01) return;   // วางแผนครบแล้ว ข้าม
        rows.push(_newApRow(ap, payDate, remaining, opts, ts + '-' + i));
      });
      return { ...prev, forecastEntries: [...fe, ...rows] };
    });
    if (window.WTPData && typeof window.WTPData.forceSyncNow === 'function') window.WTPData.forceSyncNow();
    toast && toast('วางแผนจ่าย ' + aps.length + ' รายการ → ' + fmtDate(payDate));
    setPlanTarget(null);
    setSelectedAp(new Set());
  };

  // ยกเลิกแผนจ่าย — ลบ forecast ที่ผูก AP (เฉพาะที่ยังไม่จ่ายจริง)
  const cancelPlan = (aps) => {
    if (!setData || !aps.length) return;
    const refs = new Set(aps.map(a => String(a.vchno || '').trim()).filter(Boolean));
    if (!refs.size) return;
    if (!window.confirm('ยกเลิกแผนจ่าย ' + aps.length + ' รายการ?')) return;
    setData(prev => ({
      ...prev,
      forecastEntries: (prev.forecastEntries || []).filter(f => {
        if (f.EXPENSE_TYPE !== 'AP') return true;
        const ref = String(f.REF_DOC || '').trim();
        if (!ref || !refs.has(ref)) return true;
        return _feIsActual(f);   // จ่ายจริงแล้ว = เก็บ ; แผนล้วน = ลบ (ทุกงวด)
      }),
    }));
    if (window.WTPData && typeof window.WTPData.forceSyncNow === 'function') window.WTPData.forceSyncNow();
    toast && toast('ยกเลิกแผนจ่าย ' + aps.length + ' รายการแล้ว');
    setPlanTarget(null);
    setSelectedAp(new Set());
  };

  // ── ขอบเขตรายงาน (มุมมองอายุหนี้) — กรอง filtered ตามโหมด + ช่วงวันที่ ──
  const matrixRows = dxMemo(() => {
    if (reportMode === 'all' && !rptFrom && !rptTo) return filtered;
    const from = rptFrom ? parseDue(rptFrom) : null;
    const to = rptTo ? (() => { const d = parseDue(rptTo); if (d) d.setHours(23, 59, 59, 999); return d; })() : null;
    return filtered.filter(r => {
      const plans = apPlansByVchno[String(r.vchno || '').trim()] || [];
      const plannedSum = plans.reduce((s, p) => s + p.amount, 0);
      const remaining = parseNum(r.netpayment) - plannedSum;
      // วางแผนแล้ว = มียอดวางแผน · ยังไม่วางแผน = ยังมีคงเหลือ (รวมใบที่วางแผนบางส่วน)
      if (reportMode === 'planned' && plannedSum <= 0.01) return false;
      if (reportMode === 'unplanned' && remaining <= 0.01) return false;
      if (from || to) {
        if (reportMode === 'planned') {
          // วางแผนแล้ว: เข้าช่วงถ้ามี "งวด" ใดวันจ่ายอยู่ในช่วง
          const inRange = plans.some(p => { const d = parseDue(p.date); return d && (!from || d >= from) && (!to || d <= to); });
          if (!inRange) return false;
        } else {
          const d = parseDue(r.due2);
          if (!d || (from && d < from) || (to && d > to)) return false;
        }
      }
      return true;
    });
  }, [filtered, reportMode, rptFrom, rptTo, apPlansByVchno]);

  // จัดกลุ่มตามเจ้าหนี้ — เรียงเจ้าหนี้ที่ "เกินดิว" มากสุดขึ้นก่อน
  const groupByCreditor = dxMemo(() => {
    const today = new Date();
    const map = new Map();
    filtered.forEach(r => {
      const name = payableCreditorName(r);
      let o = map.get(name);
      if (!o) { o = { name, rows: [], net: 0, overdue: 0, overdueCount: 0, buckets: {} }; map.set(name, o); }
      o.rows.push(r);
      const np = parseNum(r.netpayment);
      o.net += np;
      const ag = payableAging(r, today);
      o.buckets[ag.key] = (o.buckets[ag.key] || 0) + np;
      if (ag.key === 'overdue') { o.overdue += np; o.overdueCount++; }
    });
    return [...map.values()].sort((a, b) => b.overdue - a.overdue || b.net - a.net);
  }, [filtered]);

  // จัดกลุ่มตามช่วงอายุ (เกินกำหนด → ครบใน 7/30 วัน → เกิน 30 → ไม่ระบุ)
  const groupByAging = dxMemo(() => {
    const today = new Date();
    const map = {};
    PAYABLE_AGING.forEach(a => { map[a.key] = { ...a, rows: [], net: 0 }; });
    filtered.forEach(r => {
      const g = map[payableAging(r, today).key];
      g.rows.push(r);
      g.net += parseNum(r.netpayment);
    });
    PAYABLE_AGING.forEach(a => {
      map[a.key].rows.sort((x, y) => (parseDue(x.due2) || new Date(0)) - (parseDue(y.due2) || new Date(0)));
    });
    return PAYABLE_AGING.map(a => map[a.key]).filter(g => g.rows.length);
  }, [filtered]);

  // ตารางอายุหนี้รายเจ้าหนี้ — 1 แถว/เจ้า แตกยอดเป็น 6 ช่วงอายุ (+ ไม่ระบุ ถ้ามี)
  const agingMatrix = dxMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const map = new Map();
    matrixRows.forEach(r => {
      const name = payableCreditorName(r);
      let o = map.get(name);
      if (!o) { o = { name, total: 0, overdue: 0, none: 0, buckets: {}, rows: [] }; map.set(name, o); }
      o.rows.push(r);
      const np = matrixAmt(r);   // all=ยอดเต็ม · planned=ยอดที่วางแผน · unplanned=ยอดคงเหลือ
      o.total += np;
      const b = payableAging6(r, today);
      if (b === 'none') o.none += np;
      else o.buckets[b] = (o.buckets[b] || 0) + np;
    });
    const list = [...map.values()];
    list.forEach(o => { o.overdue = PAYABLE_OD_KEYS.reduce((s, k) => s + (o.buckets[k] || 0), 0); });
    list.sort((a, b) => b.overdue - a.overdue || b.total - a.total);
    const colTotals = { total: 0, none: 0 };
    PAYABLE_AGING6_KEYS.forEach(k => { colTotals[k] = 0; });
    list.forEach(o => {
      colTotals.total += o.total; colTotals.none += o.none;
      PAYABLE_AGING6_KEYS.forEach(k => { colTotals[k] += (o.buckets[k] || 0); });
    });
    return { list, colTotals, hasNone: list.some(o => o.none > 0) };
  }, [matrixRows, reportMode, apPlansByVchno]);

  // รายการที่ "วางแผนจ่าย" (รายงวด) — สำหรับดึงออก Excel เพื่อหาเอกสารจริง/ทำบัญชี
  // เคารพตัวกรองเจ้าหนี้ (filtered) + ช่วงวันที่รายงาน (rptFrom/rptTo จับกับวันจ่ายที่วางแผน)
  const plannedRows = dxMemo(() => {
    const from = rptFrom ? parseDue(rptFrom) : null;
    const to = rptTo ? (() => { const d = parseDue(rptTo); if (d) d.setHours(23, 59, 59, 999); return d; })() : null;
    const out = [];
    filtered.forEach(r => {
      const plans = apPlansByVchno[String(r.vchno || '').trim()] || [];
      plans.forEach(p => {
        const d = parseDue(p.date);
        if (from && (!d || d < from)) return;
        if (to && (!d || d > to)) return;
        out.push({
          planDate: p.date || '', vchno: r.vchno || '', cust_name: r.cust_name || '',
          due2: r.due2 || '', installAmount: p.amount, fullAmount: parseNum(r.netpayment),
          status: p.actual ? 'จ่ายจริงแล้ว' : 'วางแผน', bankAc: p.bankAc || '',
          category: p.category || r.cf_category || '', dpt_code: r.dpt_code || '', remark: r.remark || '',
        });
      });
    });
    out.sort((a, b) => (parseDue(a.planDate) || new Date(0)) - (parseDue(b.planDate) || new Date(0)));
    return out;
  }, [filtered, apPlansByVchno, rptFrom, rptTo]);
  const PLANNED_COLS = [
    { key: 'planDate', label: 'วันที่วางแผนจ่าย', type: 'date' },
    { key: 'vchno', label: 'เลขที่ใบสำคัญ' },
    { key: 'cust_name', label: 'เจ้าหนี้ / Vendor' },
    { key: 'due2', label: 'วันครบกำหนด', type: 'date' },
    { key: 'installAmount', label: 'ยอดงวดที่วางแผน', type: 'number' },
    { key: 'fullAmount', label: 'ยอดเต็มใบ', type: 'number' },
    { key: 'status', label: 'สถานะ' },
    { key: 'bankAc', label: 'บัญชีจ่าย' },
    { key: 'category', label: 'หมวด CF' },
    { key: 'dpt_code', label: 'แผนก' },
    { key: 'remark', label: 'หมายเหตุ' },
  ];

  const suggestions = dxMemo(() => {
    if (!query || query.length < 2) return [];
    const q = query.toLowerCase();
    const seen = new Set();
    const out = [];
    rows.forEach(r => {
      ['cust_name','vchno'].forEach(k => {
        const v = String(r[k]||'');
        if (v.toLowerCase().includes(q) && !seen.has(v) && v) { seen.add(v); out.push(v); }
      });
    });
    return out.slice(0, 8);
  }, [rows, query]);

  // KPI — netpayment (col Q) tracks filtered rows
  const fNet    = filtered.reduce((s, r) => s + parseNum(r.netpayment), 0);
  const overdueRows = filtered.filter(r => { const d = parseDue(r.due2); return d && d < new Date(); });
  const overdue = overdueRows.length;
  const overdueNet = overdueRows.reduce((s, r) => s + parseNum(r.netpayment), 0);

  // This month total
  const monthKey = new Date().toISOString().slice(0, 7);
  const thisMonth = filtered.filter(r => {
    const d = r.vchdate; return d && String(d).slice(0, 7) === monthKey;
  }).reduce((s, r) => s + parseNum(r.netpayment), 0);

  // Top department by Net Payment (filtered)
  const byDpt = {};
  filtered.forEach(r => { const k = r.dpt_code || '?'; byDpt[k] = (byDpt[k]||0) + parseNum(r.netpayment); });
  const topDpt = Object.entries(byDpt).sort((a,b)=>b[1]-a[1])[0] || ['—', 0];

  // Doc-type counts — data-driven (chips ปรับตาม prefix ที่มีจริงในไฟล์)
  const dtCount = {};
  rows.forEach(r => { const t = getDocType(r.vchno); dtCount[t] = (dtCount[t] || 0) + 1; });
  const docTypes = Object.keys(dtCount).filter(t => t !== 'other').sort((a, b) => dtCount[b] - dtCount[a]);

  const toggleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
  };
  const apSort = { key: sortKey, dir: sortDir };

  // ── ตัวกรองเจ้าหนี้ + กลุ่ม ──────────────────────────────────────────────────
  const toggleExcluded = (name) => setExcluded(prev => {
    const n = new Set(prev); n.has(name) ? n.delete(name) : n.add(name); return n;
  });
  const showAllCreditors  = () => setExcluded(new Set());
  const hideAllCreditors  = () => setExcluded(new Set(creditorOptions.map(o => o.name)));
  const toggleGroup = (key) => setExpanded(prev => {
    const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n;
  });
  const credOptShown = creditorOptions.filter(o =>
    !credQuery.trim() || o.name.toLowerCase().includes(credQuery.toLowerCase()));

  // ติ๊กเลือกรายการเพื่อวางแผนจ่ายหลายอัน
  const toggleSelAp = (id) => setSelectedAp(prev => {
    const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n;
  });
  const setManyAp = (ids, on) => setSelectedAp(prev => {
    const n = new Set(prev); ids.forEach(id => on ? n.add(id) : n.delete(id)); return n;
  });

  // ── พิมพ์ PDF (ใช้ window.print + print CSS ซ่อน chrome) ────────────────────
  const printAging = () => {
    const styleId = 'ap-aging-print-style';
    let style = document.getElementById(styleId);
    if (!style) { style = document.createElement('style'); style.id = styleId; document.head.appendChild(style); }
    // override .tbl print rules ใน styles.css (ใช้ specificity .ap-aging-card .tbl + !important → ชนะ)
    style.textContent = `
      @media print {
        @page { size: A4 portrait; margin: 9mm 8mm; }
        html, body { background: #fff !important; }
        .sb, .sb-scrim, .topbar, .no-print { display: none !important; }
        .app { grid-template-columns: 1fr !important; display: block !important; }
        .main { display: block !important; }
        .page { max-width: none !important; padding: 0 !important; margin: 0 !important; overflow: visible !important; }
        /* เอาเฉพาะตารางอายุหนี้ — ซ่อนหัวการ์ด KPI / ชื่อหน้า / แถบกรอง / แบนเนอร์ */
        .page > *:not(.ap-aging-card) { display: none !important; }
        .ap-aging-card, .ap-aging-card * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        .ap-aging-card { box-shadow: none !important; border: none !important; padding: 0 !important; break-inside: auto; }
        .ap-aging-scroll { max-height: none !important; overflow: visible !important; }
        /* ── ตารางโฉมใหม่: หัวเขียวตัวขาว · ไม่มีเส้นกริดแนวตั้ง · เว้นช่องหายใจ ── */
        .ap-aging-card .tbl { min-width: 0 !important; width: 100% !important; font-size: 8.5pt !important; border-collapse: separate !important; border-spacing: 0 !important; }
        .ap-aging-card .tbl th, .ap-aging-card .tbl td { min-width: 0 !important; position: static !important; }
        .ap-aging-card .tbl thead { display: table-header-group !important; }
        .ap-aging-card .tbl thead th { background: #3ea45f !important; color: #fff !important; border: none !important; padding: 7pt 7pt !important; font-weight: 700 !important; font-size: 8.5pt !important; white-space: nowrap !important; }
        .ap-aging-card .tbl tbody td { border: none !important; border-bottom: 1px solid #e8efea !important; padding: 5.5pt 7pt !important; font-size: 8.5pt !important; }
        .ap-aging-card .tbl tbody tr { break-inside: avoid; }
        .ap-aging-card .tbl tbody tr:hover td { background: inherit !important; }
        .ap-aging-card .tbl tfoot td { border: none !important; border-top: 2px solid #3ea45f !important; background: #eff8f2 !important; padding: 7pt !important; font-weight: 700 !important; font-size: 8.5pt !important; }
        /* คอลัมน์ชื่อเจ้าหนี้: ตัดบรรทัดได้ ไม่ดันตารางล้นแนวตั้ง */
        .ap-aging-card .tbl th:first-child, .ap-aging-card .tbl td:first-child { max-width: 52mm !important; white-space: normal !important; word-break: break-word !important; }
      }`;
    const _d = new Date(); const p2 = (n) => String(n).padStart(2, '0');
    const brand = (window.WTP_CONFIG && window.WTP_CONFIG.BRAND_CODE) || 'BIO';
    const prevTitle = document.title;
    document.title = `${brand} - อายุหนี้เจ้าหนี้ ${p2(_d.getDate())}.${p2(_d.getMonth() + 1)}.${_d.getFullYear()}`;
    const cleanup = () => { document.title = prevTitle; if (style.parentNode) style.parentNode.removeChild(style); window.removeEventListener('afterprint', cleanup); };
    window.addEventListener('afterprint', cleanup);
    setTimeout(cleanup, 60000);
    setTimeout(() => window.print(), 50);
  };

  // ── บันทึกเป็นรูป PNG (html2canvas) ─────────────────────────────────────────
  const saveAgingImage = async () => {
    if (typeof window.html2canvas !== 'function') { toast && toast('ตัวช่วยบันทึกรูปยังโหลดไม่เสร็จ — ลองใหม่อีกครั้ง'); return; }
    const node = matrixRef.current; if (!node) return;
    // โหมดสแนปช็อต: หัวเขียว · ชื่อเจ้าหนี้บรรทัดเดียว (nowrap) · กางเต็ม · ขนาดพอดีเนื้อหา (พื้นช่วงอายุเป็น hex ทึบจาก cell อยู่แล้ว)
    const styleId = 'ap-aging-snap-style';
    let st = document.getElementById(styleId);
    if (!st) { st = document.createElement('style'); st.id = styleId; document.head.appendChild(st); }
    st.textContent = `
      body.ap-aging-snap .ap-aging-card { box-shadow: none !important; animation: none !important; opacity: 1 !important; }
      body.ap-aging-snap .ap-aging-card .no-print { display: none !important; }
      body.ap-aging-snap .ap-aging-scroll { max-height: none !important; overflow: visible !important; }
      body.ap-aging-snap .ap-aging-card .tbl { min-width: 0 !important; width: auto !important; font-size: 11px !important; }
      body.ap-aging-snap .ap-aging-card .tbl th, body.ap-aging-snap .ap-aging-card .tbl td { min-width: 0 !important; position: static !important; padding: 5px 10px !important; white-space: nowrap !important; }
      body.ap-aging-snap .ap-aging-card .tbl thead th { background: #3ea45f !important; color: #fff !important; border: none !important; }
      body.ap-aging-snap .ap-aging-card .tbl tbody td:first-child { background: #eef6f0 !important; }
      body.ap-aging-snap .ap-aging-card .tbl tfoot td { background: #eff8f2 !important; border-top: 2px solid #3ea45f !important; }`;
    document.body.classList.add('ap-aging-snap');
    const scroll = node.querySelector('.ap-aging-scroll');
    const prevMax = scroll ? scroll.style.maxHeight : null, prevOv = scroll ? scroll.style.overflow : null;
    if (scroll) { scroll.style.maxHeight = 'none'; scroll.style.overflow = 'visible'; }
    const prevW = node.style.width, prevMaxW = node.style.maxWidth;
    node.style.setProperty('width', 'max-content', 'important');
    node.style.setProperty('max-width', 'none', 'important');
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    // วัดความกว้างจาก "ตาราง" จริง (ไม่เอาความกว้างแถบควบคุมที่ซ่อนแล้ว)
    const tbl = node.querySelector('.ap-aging-scroll table');
    const capW = Math.ceil(Math.max((tbl ? tbl.scrollWidth : node.scrollWidth), 600));
    try {
      const canvas = await window.html2canvas(node, { backgroundColor: '#ffffff', scale: 2, useCORS: true, logging: false,
        width: capW, windowWidth: capW + 60,
        // กัน "หมอก": neutralize animation/opacity/filter ใน clone (anim-in fade ทำให้รูปซีด)
        onclone: (cdoc) => { cdoc.querySelectorAll('.ap-aging-card, .ap-aging-card *').forEach(el => { if (!el.style) return; el.style.setProperty('animation', 'none', 'important'); el.style.setProperty('opacity', '1', 'important'); el.style.setProperty('filter', 'none', 'important'); el.style.setProperty('backdrop-filter', 'none', 'important'); }); },
        ignoreElements: (el) => el.classList && el.classList.contains('no-print') });   // ตัดแถบควบคุม/ปุ่มออกจากรูป
      const link = document.createElement('a');
      const _d = new Date(); const p2 = (n) => String(n).padStart(2, '0');
      const brand = (window.WTP_CONFIG && window.WTP_CONFIG.BRAND_CODE) || 'BIO';
      link.download = `${brand}-อายุหนี้-${_d.getFullYear()}${p2(_d.getMonth() + 1)}${p2(_d.getDate())}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) { console.error('save image failed', err); toast && toast('บันทึกรูปไม่สำเร็จ: ' + (err && err.message ? err.message : err)); }
    finally {
      document.body.classList.remove('ap-aging-snap');
      if (st.parentNode) st.parentNode.removeChild(st);
      node.style.width = prevW; node.style.maxWidth = prevMaxW;
      if (scroll) { scroll.style.maxHeight = prevMax; scroll.style.overflow = prevOv; }
    }
  };

  // ── เรนเดอร์ตารางรายการย่อยในกลุ่ม (คลิกแถวเพื่อแก้ไข + วางแผนจ่ายรายใบ) ──────
  const renderDetailTable = (rowsArr) => {
    const selectable = canEdit ? rowsArr.filter(r => r.vchno) : [];
    const unplanned  = canEdit ? rowsArr.filter(r => r.vchno && !isPlanned(r)) : [];
    const selInTable = selectable.filter(r => selectedAp.has(r.id));
    const allSel     = selectable.length > 0 && selInTable.length === selectable.length;
    return (
      <div>
        {canEdit && selectable.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'flex-end', padding: '6px 0 4px', borderBottom: '1px solid var(--ink-50)', marginBottom: 4 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, color: 'var(--ink-600)', cursor: 'pointer', marginRight: 'auto' }} onClick={(e) => e.stopPropagation()}>
              <input type="checkbox" checked={allSel} ref={el => { if (el) el.indeterminate = selInTable.length > 0 && !allSel; }}
                onChange={() => setManyAp(selectable.map(r => r.id), !allSel)} style={{ cursor: 'pointer' }} />
              เลือกทั้งหมด ({selectable.length})
            </label>
            {selInTable.length > 0 && (
              <button className="btn btn-ghost" style={{ height: 28, fontSize: 12, padding: '0 10px', color: 'var(--bad)' }}
                onClick={(e) => { e.stopPropagation(); removeMany(selInTable.map(r => r.id)); }} title="ลบรายการที่เลือกออกจากเจ้าหนี้คงค้าง">
                <Icon name="trash" size={12} /> ลบที่เลือก ({selInTable.length})
              </button>
            )}
            {selInTable.length > 0
              ? <button className="btn btn-primary" style={{ height: 28, fontSize: 12, padding: '0 10px' }}
                  onClick={(e) => { e.stopPropagation(); setPlanTarget({ aps: selInTable }); }}>
                  📅 วางแผนจ่ายที่เลือก ({selInTable.length})
                </button>
              : unplanned.length > 0 && <button className="btn btn-ghost" style={{ height: 28, fontSize: 12, padding: '0 10px' }}
                  onClick={(e) => { e.stopPropagation(); setPlanTarget({ aps: unplanned }); }}>
                  📅 วางแผนจ่ายทั้งหมดที่ยังไม่วางแผน ({unplanned.length})
                </button>}
          </div>
        )}
        <table className="tbl" style={{ width: '100%', fontSize: 12 }}>
          <tbody>
            {rowsArr.map(r => {
              const ag  = payableAging(r);
              const am  = PAYABLE_AGING_BY_KEY[ag.key];
              const due = parseDue(r.due2);
              const info = apPlanInfo(r);
              const sel  = selectedAp.has(r.id);
              return (
                <tr key={r.id} onClick={() => setEdit(r)} style={{ cursor: 'pointer', background: sel ? 'var(--brand-50)' : undefined }}>
                  {canEdit && (
                    <td style={{ width: 30, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                      {r.vchno ? <input type="checkbox" checked={sel} onChange={() => toggleSelAp(r.id)} style={{ cursor: 'pointer' }} /> : null}
                    </td>
                  )}
                  <td style={{ whiteSpace: 'nowrap', color: 'var(--ink-500)', width: 84 }}>{fmtDate(r.vchdate) || '—'}</td>
                  <td style={{ fontFamily: 'ui-monospace', color: 'var(--brand-700)', fontWeight: 600, width: 130 }}>
                    <div>{r.vchno || '—'}</div>
                    {isFloatingAp(r) && <FloatApTag dup={floatInfo.dupIds.has(r.id)} />}
                  </td>
                  <td style={{ color: 'var(--ink-700)' }}>{r.cust_name || '—'}</td>
                  <td style={{ whiteSpace: 'nowrap', width: 96, color: am.color }}>
                    {due ? `${String(due.getDate()).padStart(2,'0')}/${String(due.getMonth()+1).padStart(2,'0')}/${due.getFullYear()}` : '—'}
                  </td>
                  <td style={{ width: 100, textAlign: 'center' }}>
                    {ag.days === null ? <span className="muted">—</span>
                      : ag.key === 'overdue' ? <span style={{ background: 'var(--bad)', color: '#fff', borderRadius: 5, padding: '1px 6px', fontSize: 10.5, fontWeight: 700, whiteSpace: 'nowrap' }}>เกิน {Math.abs(ag.days)} วัน</span>
                      : ag.days === 0 ? <span style={{ color: 'var(--bad)', fontWeight: 700, fontSize: 11 }}>วันนี้!</span>
                      : <span style={{ color: am.color, fontSize: 11 }}>อีก {ag.days} วัน</span>}
                  </td>
                  <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--bad)', fontVariantNumeric: 'tabular-nums', width: 120 }}>{fmtNum(parseNum(r.netpayment), 2)}</td>
                  <td style={{ width: 168, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                    {(() => {
                      const planLabel = info.anyActual
                        ? (info.remaining > 0.01 ? `จ่าย+ผ่อน · เหลือ ${fmtNum(info.remaining, 0)}` : 'จ่ายแล้ว')
                        : (info.plans.length > 1
                            ? `${info.plans.length} งวด` + (info.remaining > 0.01 ? ` · เหลือ ${fmtNum(info.remaining, 0)}` : ' · ครบ')
                            : (info.remaining > 0.01 ? `วางแผน ${fmtNum(info.plannedSum, 0)} · เหลือ ${fmtNum(info.remaining, 0)}` : `วางแผนครบ`));
                      const full = info.remaining <= 0.01;
                      if (info.plans.length === 0) {
                        return canEdit
                          ? <button className="no-print" onClick={() => setPlanTarget({ aps: [r] })}
                              style={{ border: '1px solid var(--ink-200)', background: 'var(--panel)', color: 'var(--ink-600)', borderRadius: 6, padding: '2px 8px', fontSize: 11, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                              วางแผนจ่าย
                            </button>
                          : <span className="muted">—</span>;
                      }
                      const col = full ? 'var(--brand-700)' : 'oklch(52% 0.13 70)';
                      const bg  = full ? 'var(--brand-50)' : 'color-mix(in oklch, oklch(60% 0.16 75) 12%, transparent)';
                      return canEdit
                        ? <button className="no-print" title="แก้/แบ่งงวด/ยกเลิกแผนจ่าย" onClick={() => setPlanTarget({ aps: [r] })}
                            style={{ border: '1px solid ' + (full ? 'var(--brand-300, #9ad3ab)' : 'color-mix(in oklch, oklch(60% 0.16 75) 40%, transparent)'), background: bg, color: col, borderRadius: 6, padding: '2px 8px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                            📅 {planLabel}
                          </button>
                        : <span style={{ color: col, fontSize: 10.5, fontWeight: 700, whiteSpace: 'nowrap' }}>📅 {planLabel}</span>;
                    })()}
                  </td>
                  <td style={{ color: 'var(--ink-500)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.remark || ''}>{r.remark || '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  // กลุ่มตามเจ้าหนี้ — แถบสรุปต่อเจ้า + chips ช่วงอายุ, คลิกกางดูรายการ
  const renderCreditorGroup = (g) => {
    const key = 'c:' + g.name;
    const open = expanded.has(key);
    return (
      <div key={key} style={{ borderBottom: '1px solid var(--ink-100)' }}>
        <div onClick={() => toggleGroup(key)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', cursor: 'pointer', background: open ? 'var(--brand-50)' : 'transparent' }}>
          <span style={{ width: 12, fontSize: 11, color: 'var(--ink-400)', display: 'inline-block', transition: 'transform .12s', transform: open ? 'rotate(90deg)' : 'none' }}>▶</span>
          <span style={{ flex: 1, fontWeight: 600, fontSize: 13, color: 'var(--ink-900)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 120 }} title={g.name}>{g.name}</span>
          <div style={{ display: 'flex', gap: 5, flex: '0 0 auto', flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 360 }}>
            {PAYABLE_AGING.map(a => g.buckets[a.key] ? (
              <span key={a.key} style={{ fontSize: 10.5, fontWeight: 700, color: a.color, background: a.bg, borderRadius: 5, padding: '2px 7px', whiteSpace: 'nowrap' }} title={a.label}>
                {a.key === 'overdue' ? 'เกิน ' : ''}{fmtNum(g.buckets[a.key], 0)}
              </span>
            ) : null)}
          </div>
          <span style={{ fontSize: 11, color: 'var(--ink-400)', flex: '0 0 auto', minWidth: 56, textAlign: 'right' }}>{g.rows.length} รายการ</span>
          <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--bad)', fontVariantNumeric: 'tabular-nums', flex: '0 0 auto', minWidth: 118, textAlign: 'right' }}>{fmtNum(g.net, 2)}</span>
        </div>
        {open && <div style={{ padding: '0 16px 12px 38px', background: 'color-mix(in oklch, var(--brand-50) 38%, transparent)' }}>{renderDetailTable(g.rows)}</div>}
      </div>
    );
  };

  // กลุ่มตามช่วงอายุ — แถบสีตามถัง, คลิกกางดูรายการ
  const renderAgingGroup = (g) => {
    const key = 'a:' + g.key;
    const open = expanded.has(key);
    return (
      <div key={key} style={{ borderBottom: '1px solid var(--ink-100)' }}>
        <div onClick={() => toggleGroup(key)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 16px', cursor: 'pointer', borderLeft: `4px solid ${g.color}`, background: open ? g.bg : 'transparent' }}>
          <span style={{ width: 12, fontSize: 11, color: 'var(--ink-400)', display: 'inline-block', transition: 'transform .12s', transform: open ? 'rotate(90deg)' : 'none' }}>▶</span>
          <span style={{ flex: 1, fontWeight: 700, fontSize: 13, color: g.color }}>{g.label}</span>
          <span style={{ fontSize: 11, color: 'var(--ink-400)', flex: '0 0 auto', minWidth: 56, textAlign: 'right' }}>{g.rows.length} รายการ</span>
          <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--bad)', fontVariantNumeric: 'tabular-nums', flex: '0 0 auto', minWidth: 118, textAlign: 'right' }}>{fmtNum(g.net, 2)}</span>
        </div>
        {open && <div style={{ padding: '0 16px 12px 24px' }}>{renderDetailTable(g.rows)}</div>}
      </div>
    );
  };

  const save = (row) => {
    const stamped = dxStampMeta(row);
    setData(d => ({
      ...d,
      payables: stamped.id
        ? d.payables.map(x => x.id === stamped.id ? stamped : x)
        : [{ ...stamped, id: WTPData.newId() }, ...d.payables],
    }));
    if (window.WTPData && typeof window.WTPData.forceSyncNow === 'function') window.WTPData.forceSyncNow();
    setEdit(null);
    toast('บันทึกข้อมูลแล้ว');
  };

  // ── ลบ AP → ต้องลบ "แผนจ่ายที่ผูกกัน" ของใบลอยไปด้วยเสมอ ────────────────────
  //    ไม่งั้นยอดค้างอยู่ที่ Bank Daily ทั้งที่ลบรายการไปแล้ว (ผู้ใช้ต้องไปตามลบเองอีกที่)
  //    เกณฑ์ผูก: forecastEntries.REF_DOC === payables.vchno (เฉพาะเลขที่ FLOAT-…)
  //    งวดที่ "จ่ายจริงแล้ว" (ACTUAL) เก็บไว้ — เป็นเงินที่ออกจริง ไม่ใช่แค่แผน
  const floatPlanImpact = (idSet) => {
    const refs = new Set((data.payables || [])
      .filter(r => idSet.has(r.id) && isFloatingAp(r))
      .map(r => String(r.vchno || '').trim()).filter(Boolean));
    if (!refs.size) return { refs, cut: 0, kept: 0 };
    let cut = 0, kept = 0;
    (data.forecastEntries || []).forEach(f => {
      if (String(f.EXPENSE_TYPE || '').toUpperCase() !== 'AP') return;
      if (!refs.has(String(f.REF_DOC || '').trim())) return;
      if (_feIsActual(f)) kept++; else cut++;
    });
    return { refs, cut, kept };
  };
  // ไม่มีใบลอยในชุดที่ลบ → คืน array เดิมทั้งดุ้น (อย่าแตะ/สร้างใหม่ กัน diff หลอกไปหา sync)
  const dropFloatPlans = (d, refs) => (refs.size
    ? (d.forecastEntries || []).filter(f => !(String(f.EXPENSE_TYPE || '').toUpperCase() === 'AP'
        && refs.has(String(f.REF_DOC || '').trim()) && !_feIsActual(f)))
    : d.forecastEntries);
  const floatPlanNote = (imp) => (imp.cut ? ` · ลบแผนจ่ายที่ผูกกัน ${imp.cut} รายการ (ยอดหายจาก Bank Daily)` : '')
    + (imp.kept ? ` · เก็บงวดที่จ่ายจริงแล้ว ${imp.kept} รายการไว้` : '');

  const remove = (id) => {
    const idSet = new Set([id]);
    const imp = floatPlanImpact(idSet);
    setData(d => ({
      ...d,
      payables: (d.payables || []).filter(x => x.id !== id),
      forecastEntries: dropFloatPlans(d, imp.refs),
    }));
    if (window.WTPData && typeof window.WTPData.forceSyncNow === 'function') window.WTPData.forceSyncNow();
    setEdit(null);
    toast('ลบรายการแล้ว' + floatPlanNote(imp));
  };

  // ลบหลายรายการที่ติ๊กเลือก (มุมมองจัดกลุ่ม) — ลบจริงผ่าน sync
  const removeMany = (ids) => {
    const set = new Set((ids || []).filter(Boolean));
    if (!set.size) { toast('รายการที่เลือกไม่มี id — ลบไม่ได้'); return; }
    const imp = floatPlanImpact(set);
    if (!window.confirm(`ลบ ${set.size} รายการที่เลือกถาวรจากเจ้าหนี้คงค้าง?`
      + (imp.cut ? `\n\n(รวมตั้งหนี้ลอย — จะลบแผนจ่ายที่ผูกกัน ${imp.cut} รายการ ยอดจะหายจาก Bank Daily ด้วย)` : ''))) return;
    setData(d => ({
      ...d,
      payables: (d.payables || []).filter(x => !set.has(x.id)),
      forecastEntries: dropFloatPlans(d, imp.refs),
    }));
    if (window.WTPData && typeof window.WTPData.forceSyncNow === 'function') window.WTPData.forceSyncNow();
    setSelectedAp(new Set());
    toast(`ลบ ${set.size} รายการแล้ว` + floatPlanNote(imp));
  };

  const resetImport = () => {
    setShowImport(false); setImportText(''); setImportPasteOpen(false);
    setImportFileName(''); setImportPreview(null); setSelectedMissing(new Set()); setXmlParsedRows(null);
  };

  // วิเคราะห์ไฟล์ → สร้าง preview (แยกใหม่/แก้/หาย/จ่ายแล้ว) ก่อน commit
  // รองรับ 2 path: XML จาก EXPRESS (xmlParsedRows) และ TSV/Excel (importText)
  const handleImport = () => {
    let detail, blankSkipped = 0, summarySkipped = 0;

    if (xmlParsedRows) {
      // ── XML path: rows ผ่าน parseExpressXML มาแล้ว (filtered + cust_name set) ──
      detail = xmlParsedRows;
    } else {
      // ── TSV/Excel path ──────────────────────────────────────────────────────
      if (!importText.trim()) { toast('ไม่มีข้อมูล'); return; }
      const lines = importText.trim().split('\n');
      if (lines.length < 2) { toast('ต้องมีแถวหัวตารางและข้อมูลอย่างน้อย 1 แถว'); return; }
      const headers = lines[0].split('\t').map(h => h.trim());
      const parsed = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split('\t');
        if (cols.every(c => !String(c || '').trim())) { blankSkipped++; continue; }
        const obj = {};
        headers.forEach((h, j) => { obj[h] = cols[j] != null ? cols[j].trim() : ''; });
        if (!obj.due2) { for (const k of _DUE_ALT_KEYS) { if (obj[k]) { obj.due2 = obj[k]; break; } } }
        parsed.push(obj);
      }
      detail = parsed.filter(o => { const keep = _isPayableDetailRow(o); if (!keep) summarySkipped++; return keep; });
    }

    // (2) เซ็ตของที่จ่ายแล้ว (ดึงไป PV) — vchno ที่ตรงกับ AP_No หรือบิลย่อย settles[] ใน pvVouchers
    const paidSet = new Set(); (data.pvVouchers || []).forEach(pv => pvSettledDocs(pv).forEach(d => paidSet.add(d)));

    // index payable เดิมด้วย vchno
    const existing = data.payables || [];
    const existingByVchno = new Map();
    existing.forEach(r => { const v = String(r.vchno || '').trim(); if (v && !existingByVchno.has(v)) existingByVchno.set(v, r); });

    const importedVchno = new Set();
    const added = [], changed = [], unchanged = [];
    let paidImportSkipped = 0;

    detail.forEach(obj => {
      const v = String(obj.vchno || '').trim();
      // ⚠️ paidSet เป็น "ระดับใบ" — ใบที่ PV จ่ายไปแค่บางส่วน (PEAK: จ่าย 22,698 จาก 23,400
      //    เหลือค้าง 702) ก็อยู่ใน paidSet ด้วย ข้ามตรงนี้เมื่อไหร่ ใบหายทั้งที่ยังค้างจริง
      //    → เชื่อไฟล์ต้นทางเมื่อมันบอกเองว่ายังเหลือค้าง
      if (paidSet.has(v) && !_apPartiallyPaid(obj)) { paidImportSkipped++; return; }   // จ่ายครบแล้ว → ไม่นำเข้า
      importedVchno.add(v);
      const ex = existingByVchno.get(v);
      if (!ex) { added.push({ row: obj, key: v, primary: v }); return; }
      const diff = {};
      _PAYABLE_DIFF_FIELDS.forEach(f => {
        const oldRaw = ex[f.key];
        // กัน false-positive: ถ้าของเดิมไม่มีค่า field นี้ (schema ต่าง) ไม่ถือว่า "เปลี่ยน"
        if (oldRaw === undefined || oldRaw === null || String(oldRaw).trim() === '') return;
        if (_payableNormCmp(oldRaw, f.type) !== _payableNormCmp(obj[f.key], f.type)) {
          diff[f.key] = { old: oldRaw, new: obj[f.key] };
        }
      });
      const item = { row: obj, existing: ex, key: v, primary: v };
      if (Object.keys(diff).length === 0) unchanged.push(item);
      else changed.push({ ...item, diff });
    });

    // (3) ของเดิมที่ไม่อยู่ในไฟล์ใหม่ → จ่ายแล้ว (ตัดออกอัตโนมัติ) หรือ หาย (ให้เลือกลบ)
    const paidCut = [], missing = [];
    existing.forEach(r => {
      const v = String(r.vchno || '').trim();
      if (!v || importedVchno.has(v)) return;
      if (isFloatingAp(r)) return;   // ตั้งหนี้ลอย = เพิ่มเอง ไม่เคยอยู่ในไฟล์ EXPRESS → ไม่ใช่ "หาย" (เคลียร์ที่แบนเนอร์ 🏷 แทน)
      if (paidSet.has(v)) paidCut.push({ row: r, key: v, primary: v });   // ไม่อยู่ในไฟล์คงค้างแล้ว + PV จ่ายไปแล้ว ⇒ ปิดจบ (รวมใบที่เคยจ่ายบางส่วน)
      else missing.push({ row: r, key: v, primary: v });
    });

    setSelectedMissing(new Set());
    setImportPreview({
      added, changed, unchanged, missing,
      blankSkipped, noKeyCount: 0,
      fieldByKey: _PAYABLE_FIELD_BY_KEY,
      dedupKeys: ['vchno'], primaryKey: 'vchno', dateRange: null,
      summarySkipped, paidImportSkipped, paidCut,
    });
  };

  // ยืนยัน → upsert changed + add new + ตัด paidCut เสมอ + (option) ลบ missing
  const commitImport = () => {
    const p = importPreview;
    if (!p) return;
    const importedBy = dxCurrentUsername();
    const importedAt = new Date().toISOString();
    setData(d => {
      let next = [...(d.payables || [])];
      // update changed (merge ฟิลด์จากไฟล์เข้า row เดิม คง id)
      const changedById = new Map();
      p.changed.forEach(({ existing, row }) => { if (existing?.id) changedById.set(existing.id, row); });
      if (changedById.size) next = next.map(r => changedById.has(r.id) ? { ...r, ...changedById.get(r.id), updatedBy: importedBy, updatedAt: importedAt } : r);
      // add new
      const newRows = p.added.map(({ row }) => _normPayableRow({ ...row, id: WTPData.newId(), updatedBy: importedBy, updatedAt: importedAt }));
      if (newRows.length) next = [...newRows, ...next];
      // delete: paidCut เสมอ + missing เฉพาะที่ผู้ใช้เลือก
      const removeIds = new Set();
      p.paidCut.forEach(m => { if (m.row?.id) removeIds.add(m.row.id); });
      selectedMissing.forEach(id => removeIds.add(id));
      if (removeIds.size) next = next.filter(r => !removeIds.has(r.id));
      // ตั้งหนี้ลอยที่ถูกลบในรอบนี้ → ลบแผนจ่ายที่ผูกกันด้วย (กันยอดค้างที่ Bank Daily)
      const floatRefs = new Set((d.payables || [])
        .filter(r => removeIds.has(r.id) && isFloatingAp(r))
        .map(r => String(r.vchno || '').trim()).filter(Boolean));
      return { ...d, payables: next, forecastEntries: dropFloatPlans(d, floatRefs) };
    });
    const parts = [`เพิ่ม ${p.added.length}`, `แก้ ${p.changed.length}`];
    if (p.paidCut.length) parts.push(`ตัดจ่ายแล้ว ${p.paidCut.length}`);
    if (selectedMissing.size) parts.push(`ลบที่หาย ${selectedMissing.size}`);
    toast(`นำเข้าสำเร็จ · ${parts.join(' · ')}`);
    resetImport();
  };

  const COLS = [
    { key: 'vchdate',    label: 'วันที่',            w: '10%'                           },
    { key: 'vchno',      label: 'เลขที่ใบสำคัญ',    w: '13%'                          },
    { key: 'cust_name',  label: 'เจ้าหนี้ / Vendor', w: '20%'                         },
    { key: 'cf_category',label: 'หมวด CF',           w: '9%', noSort: true, align: 'center' },
    { key: 'due2',       label: 'วันครบกำหนด',       w: '10%'                         },
    { key: '_overdue',   label: 'เกินกำหนด',         w: '8%',  noSort: true, align: 'center' },
    { key: 'netpayment', label: 'Net Payment',   w: '12%', align: 'right'         },
    { key: 'remark',     label: 'หมายเหตุ'                                        },
  ];

  return (
    <div className="page">
      {/* Page header */}
      <div className="page-head anim-in">
        <div>
          <h1 className="page-title">เจ้าหนี้คงค้าง · AP Outstanding</h1>
          <div className="page-sub">RAW_AP_OUTSTANDING · 54 คอลัมน์ · วางข้อมูล RAW ได้เลย</div>
          <DataFreshnessBadge rows={data.payables} />
        </div>
        <div className="page-head-r">
          <ExportButton
            rows={filtered}
            columns={COLS.filter(c => !c.noSort).map(c => ({
              key: c.key, label: c.label,
              type: c.align === 'right' ? 'number' : (c.key === 'vchdate' || c.key === 'due2' ? 'date' : undefined),
            }))}
            filename="AP_outstanding"
            sheetName="AP Outstanding"
            title="เจ้าหนี้คงค้าง · AP Outstanding"
          />
          <PrintButton />
          <button className="btn btn-ghost"
            onClick={() => {
              if (window.WTPData && typeof window.WTPData.refreshFromServer === 'function') {
                window.WTPData.refreshFromServer();
                toast('กำลังดึงข้อมูลใหม่จาก Sheet…');
              } else {
                toast('Sync ไม่พร้อมใช้งาน (offline mode)');
              }
            }}
            title="ดึงข้อมูลใหม่จาก Google Sheet">
            <Icon name="refresh" size={14} /> รีเฟรชจาก Sheet
          </button>
          <button className="btn btn-ghost" onClick={() => setShowImport(true)}>
            <Icon name="upload" size={14} /> นำเข้าไฟล์ (XML / Excel)
          </button>
          {/* ตั้งหนี้ลอย — ADMIN เท่านั้น (สิทธิ์เดียวกับลบข้อมูล) */}
          {isAdmin && (
            <button className="btn btn-ghost" onClick={() => setShowFloatPick(true)}
              title="ติ๊กจากรายการที่เคยจ่าย (ใบสำคัญจ่าย) มาตั้งหนี้ลอยทีเดียวหลายรายการ — ไม่ต้องคีย์ชื่อ/ยอดทีละใบ (เฉพาะ ADMIN)">
              <Icon name="copy" size={14} /> คัดจากที่เคยจ่าย
            </button>
          )}
          {isAdmin && (
            <button className="btn btn-primary" onClick={() => setShowFloat(true)}
              title="เพิ่ม AP ที่ประมาณการไว้แต่ยังตั้งหนี้ไม่ถึงการเงิน — ยอดจะไปโชว์ที่ Bank Daily (เฉพาะ ADMIN)">
              <Icon name="plus" size={14} /> ตั้งหนี้ลอย
            </button>
          )}
        </div>
      </div>

      {/* ⚠️ Banner — รายการที่จ่ายแล้ว (มี PV) ยังปนอยู่ในรายการคงค้าง → ล้างออกได้ทันที */}
      {paidRows.length > 0 && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
          margin: '0 0 14px', padding: '11px 16px', borderRadius: 10,
          background: 'color-mix(in oklch, var(--bad) 9%, var(--surface))',
          border: '1px solid color-mix(in oklch, var(--bad) 36%, transparent)',
          borderLeft: '4px solid var(--bad)',
        }}>
          <span style={{ fontSize: 20, lineHeight: 1 }}>⚠️</span>
          <div style={{ flex: 1, minWidth: 220, fontSize: 13, lineHeight: 1.55, color: 'var(--ink-800)' }}>
            <strong>พบ {paidRows.length} รายการที่จ่ายแล้ว</strong> (vchno ตรงกับ AP_No ในหน้า PV) ปนอยู่ในรายการคงค้าง —
            จ่ายผ่าน PV ไปแล้วจึงไม่ใช่เจ้าหนี้คงค้าง ควรล้างออกจากชีต
          </div>
          <button className="btn btn-primary" onClick={cleanPaidNow}
            style={{ background: 'var(--bad)', borderColor: 'var(--bad)', flex: '0 0 auto' }}>
            <Icon name="trash" size={14} /> ล้างออกจากชีต ({paidRows.length})
          </button>
        </div>
      )}

      {/* 🏷 Banner — ตั้งหนี้ลอยที่ยังค้าง (ของชั่วคราว ต้องลบเมื่อใบจริงเข้าระบบ) */}
      {floatInfo.rows.length > 0 && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
          margin: '0 0 14px', padding: '11px 16px', borderRadius: 10,
          background: 'color-mix(in oklch, oklch(70% 0.16 75) 10%, var(--surface))',
          border: '1px solid color-mix(in oklch, oklch(65% 0.16 75) 35%, transparent)',
          borderLeft: '4px solid oklch(65% 0.16 75)',
        }}>
          <span style={{ fontSize: 20, lineHeight: 1 }}>🏷</span>
          <div style={{ flex: 1, minWidth: 220, fontSize: 13, lineHeight: 1.55, color: 'var(--ink-800)' }}>
            <strong>ตั้งหนี้ลอยค้างอยู่ {floatInfo.rows.length} รายการ · รวม {fmtNum(floatInfo.total, 2)} บาท</strong> —
            ยอดโชว์ที่ Bank Daily แล้ว · พอบัญชีตั้งหนี้จริงเข้าระบบ ให้ลบใบลอยทิ้ง (แผนจ่ายจะถูกลบตามให้)
            {floatInfo.dupIds.size > 0 && (
              <span style={{ color: 'var(--bad)', fontWeight: 700 }}> · ⚠ {floatInfo.dupIds.size} รายการอาจซ้ำกับใบจริงแล้ว</span>
            )}
          </div>
          <button className="btn btn-ghost" style={{ flex: '0 0 auto' }}
            onClick={() => { setDocFilter('FLOAT'); setViewMode('list'); }}>
            <Icon name="filter" size={14} /> ดูเฉพาะตั้งหนี้ลอย
          </button>
        </div>
      )}

      {/* KPI — 4 cards (grid-4, same size as all other data pages, no delta to keep height equal) */}
      <div className="grid grid-4 anim-stagger" style={{ marginBottom: 16 }}>
        <KpiTile label="จำนวนรายการ" value={filtered.length} unit=" รายการ" digits={0} accent="var(--brand-500)" icon="invoice" animate={false} />
        <KpiTile label="Net Payment รวม" value={fNet} accent="var(--bad)" icon="coin" animate={false} />
        <KpiTile label="เกินกำหนด (Net Payment)" value={overdueNet} accent="oklch(60% 0.18 30)" icon="arrow_up" animate={false} />
        <KpiTile label={`แผนกสูงสุด: ${topDpt[0]}`} value={topDpt[1]} accent="oklch(70% 0.16 75)" icon="money" animate={false} />
      </div>

      {/* Filter bar — tabs left, dropdown + search right (inline) */}
      <div className="card" style={{ padding: '10px 14px', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div className="tabnav" style={{ flex: '0 0 auto' }}>
          <button className={docFilter === 'all' ? 'active' : ''} onClick={() => setDocFilter('all')}>ทั้งหมด ({rows.length})</button>
          {docTypes.map(t => (
            <button key={t} className={docFilter === t ? 'active' : ''} onClick={() => setDocFilter(t)}>
              {t === 'FLOAT' ? '🏷 ตั้งหนี้ลอย' : t} ({dtCount[t]})
            </button>
          ))}
          {dtCount.other > 0 && (
            <button className={docFilter === 'other' ? 'active' : ''} onClick={() => setDocFilter('other')}>อื่นๆ ({dtCount.other})</button>
          )}
        </div>

        {/* มุมมอง: รายการ / จัดกลุ่ม / อายุหนี้ */}
        <div className="tabnav" style={{ flex: '0 0 auto' }}>
          <button className={viewMode === 'list' ? 'active' : ''} onClick={() => setViewMode('list')}>📄 รายการ</button>
          <button className={viewMode === 'group' ? 'active' : ''} onClick={() => setViewMode('group')}>🗂 จัดกลุ่ม</button>
          <button className={viewMode === 'matrix' ? 'active' : ''} onClick={() => setViewMode('matrix')}>📊 อายุหนี้</button>
        </div>
        {/* เมื่อจัดกลุ่ม: เลือกจัดกลุ่มตามเจ้าหนี้ / ช่วงอายุ */}
        {viewMode === 'group' && (
          <div className="tabnav" style={{ flex: '0 0 auto' }}>
            <button className={groupBy === 'creditor' ? 'active' : ''} onClick={() => setGroupBy('creditor')}>ตามเจ้าหนี้</button>
            <button className={groupBy === 'aging' ? 'active' : ''} onClick={() => setGroupBy('aging')}>ตามช่วงอายุ</button>
          </div>
        )}

        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
          {/* ตัวกรองเจ้าหนี้ — เลือกหลายเจ้า / ติ๊กออกเจ้าที่จะจ่ายเอง */}
          <div style={{ position: 'relative' }}>
            <button className="btn btn-ghost" onClick={() => setCredFilterOpen(o => !o)}
              style={{ height: 34, display: 'inline-flex', alignItems: 'center', gap: 6,
                       border: excluded.size ? '1px solid var(--bad)' : '1px solid var(--ink-150)',
                       background: excluded.size ? 'color-mix(in oklch, var(--bad) 8%, var(--surface))' : 'var(--surface)' }}>
              <Icon name="filter" size={13} /> เจ้าหนี้
              {excluded.size > 0
                ? <span style={{ background: 'var(--bad)', color: '#fff', borderRadius: 20, padding: '1px 8px', fontSize: 11, fontWeight: 700 }}>ซ่อน {excluded.size}</span>
                : <span style={{ color: 'var(--ink-400)', fontSize: 11 }}>({creditorOptions.length})</span>}
              <span style={{ fontSize: 10, color: 'var(--ink-400)' }}>▾</span>
            </button>
            {credFilterOpen && (
              <>
                <div onClick={() => setCredFilterOpen(false)}
                  style={{ position: 'fixed', inset: 0, zIndex: 290 }} />
                <div style={{ position: 'absolute', top: '100%', right: 0, zIndex: 300, width: 360, marginTop: 6,
                              background: '#fff', border: '1px solid var(--ink-150)', borderRadius: 10,
                              boxShadow: '0 12px 32px rgba(0,0,0,0.18)', overflow: 'hidden' }}>
                  <div style={{ padding: '10px 12px', borderBottom: '1px solid var(--ink-100)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--ink-800)' }}>กรองเจ้าหนี้ ({creditorOptions.length})</span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-ghost" style={{ height: 26, fontSize: 11, padding: '0 8px' }} onClick={showAllCreditors}>แสดงทั้งหมด</button>
                        <button className="btn btn-ghost" style={{ height: 26, fontSize: 11, padding: '0 8px' }} onClick={hideAllCreditors}>ซ่อนทั้งหมด</button>
                      </div>
                    </div>
                    <div className="tb-search" style={{ background: 'var(--surface)', border: '1px solid var(--ink-150)', borderRadius: 8, boxShadow: 'none' }}>
                      <Icon name="search" size={13} />
                      <input value={credQuery} onChange={e => setCredQuery(e.target.value)} placeholder="ค้นหาชื่อเจ้าหนี้…" style={{ background: 'transparent' }} />
                      {credQuery && <button style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0 4px', color: 'var(--ink-400)' }} onClick={() => setCredQuery('')}>✕</button>}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--ink-400)', marginTop: 6 }}>ติ๊กออก = ซ่อนเจ้านั้นจากทุกมุมมอง (เจ้าที่เลือกจ่ายเอง)</div>
                  </div>
                  <div style={{ maxHeight: 320, overflowY: 'auto' }}>
                    {credOptShown.length === 0 && <div style={{ padding: 18, textAlign: 'center', fontSize: 12 }} className="muted">ไม่พบเจ้าหนี้</div>}
                    {credOptShown.map(o => {
                      const checked = !excluded.has(o.name);
                      return (
                        <label key={o.name} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '7px 12px', cursor: 'pointer', borderBottom: '1px solid var(--ink-50)', opacity: checked ? 1 : 0.55 }}
                          onMouseEnter={e => e.currentTarget.style.background = 'var(--brand-50)'}
                          onMouseLeave={e => e.currentTarget.style.background = ''}>
                          <input type="checkbox" checked={checked} onChange={() => toggleExcluded(o.name)} style={{ flex: '0 0 auto', cursor: 'pointer' }} />
                          <span style={{ flex: 1, fontSize: 12.5, color: 'var(--ink-800)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={o.name}>{o.name}</span>
                          {o.overdue > 0 && <span style={{ background: 'var(--bad)', color: '#fff', borderRadius: 5, padding: '1px 5px', fontSize: 10, fontWeight: 700, flex: '0 0 auto' }} title={`เกินกำหนด ${o.overdueCount} รายการ`}>เกิน {fmtNum(o.overdue, 0)}</span>}
                          <span style={{ fontSize: 11.5, color: 'var(--ink-500)', fontVariantNumeric: 'tabular-nums', flex: '0 0 auto', minWidth: 78, textAlign: 'right' }}>{fmtNum(o.net, 0)}</span>
                          <span style={{ fontSize: 10.5, color: 'var(--ink-400)', flex: '0 0 auto' }}>×{o.count}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Dept dropdown */}
          <select value={dptFilter} onChange={e => setDptFilter(e.target.value)}
            style={{ height: 34, fontSize: 13, padding: '0 10px', border: '1px solid var(--ink-150)', borderRadius: 8, background: 'var(--surface)', color: 'var(--ink-800)', minWidth: 158, cursor: 'pointer' }}>
            <option value="all">แผนก: ทั้งหมด</option>
            {dptCodes.map(c => <option key={c} value={c}>{c}</option>)}
          </select>

          {/* Search — solid surface bg so text doesn't bleed through */}
          <div style={{ position: 'relative', width: 268 }}>
            <div className="tb-search" style={{ background: 'var(--surface)', border: '1px solid var(--ink-150)', borderRadius: 8, boxShadow: 'none' }}>
              <Icon name="search" size={14} />
              <input value={query}
                onChange={e => { setQuery(e.target.value); setShowSug(true); }}
                onFocus={() => setShowSug(true)}
                onBlur={() => setTimeout(() => setShowSug(false), 180)}
                placeholder="ค้นหา cust_name / vchno…"
                style={{ background: 'transparent' }}
              />
              {query && <button style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0 4px', color: 'var(--ink-400)' }} onClick={() => setQuery('')}>✕</button>}
            </div>
            {showSug && suggestions.length > 0 && (
              <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 200, background: '#ffffff', border: '1px solid var(--ink-150)', borderRadius: 8, boxShadow: '0 8px 24px rgba(0,0,0,0.18)', marginTop: 4, maxHeight: 230, overflowY: 'auto' }}>
                {suggestions.map((s, i) => (
                  <div key={i} style={{ padding: '8px 13px', cursor: 'pointer', fontSize: 13, borderBottom: i < suggestions.length-1 ? '1px solid var(--ink-50)' : 'none' }}
                    onMouseDown={() => { setQuery(s); setShowSug(false); }}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--brand-50)'}
                    onMouseLeave={e => e.currentTarget.style.background = ''}>{s}</div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Table (มุมมองรายการ) */}
      {viewMode === 'list' ? (
      <div className="card anim-in" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto', overflowY: 'auto', maxHeight: 'min(480px, calc(100vh - 400px))' }}>
          <table className="tbl tbl-compact tbl-tight">
            <thead style={{ position: 'sticky', top: 0, zIndex: 3, background: 'var(--surface)' }}>
              <tr>
                {COLS.map(c => c.noSort
                  ? <th key={c.key} style={{ width: c.w, minWidth: c.w, whiteSpace: 'nowrap', textAlign: c.align || 'center' }}>{c.label}</th>
                  : <SortHeader key={c.key} label={c.label} sortKey={c.key} sort={apSort} toggle={toggleSort} align={c.align || 'left'} width={c.w} />
                )}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={8} style={{ padding: 40, textAlign: 'center' }} className="muted">ไม่พบข้อมูล</td></tr>
              )}
              {filtered.map(row => {
                const due = parseDue(row.due2);
                const days = due ? Math.ceil((due - new Date()) / 86400000) : null;
                const dueColor = days === null ? 'var(--ink-400)' : days < 0 ? 'var(--bad)' : days < 7 ? 'oklch(60% 0.16 75)' : days < 30 ? 'oklch(70% 0.16 60)' : 'var(--ink-400)';
                const netPay = parseNum(row.netpayment);
                const vt = { verticalAlign: 'top', paddingTop: 10, paddingBottom: 10 };
                return (
                  <tr key={row.id} onClick={() => setEdit(row)} style={{ cursor: 'pointer' }}>
                    <td style={{ ...vt, whiteSpace: 'nowrap', color: 'var(--ink-600)' }}>{fmtDate(row.vchdate) || row.vchdate || '—'}</td>
                    <td style={vt}>
                      <div style={{ fontWeight: 600, color: 'var(--brand-700)', fontFamily: 'ui-monospace' }}>{row.vchno || '—'}</div>
                      {isFloatingAp(row) && <FloatApTag dup={floatInfo.dupIds.has(row.id)} />}
                    </td>
                    <td style={vt}>{row.cust_name || <span className="muted">—</span>}</td>
                    <td style={{ ...vt, textAlign: 'center' }} onClick={e => e.stopPropagation()}>
                      <select
                        value={row.cf_category || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setData(d => ({
                            ...d,
                            payables: (d.payables || []).map(p => p.id === row.id ? { ...p, cf_category: val } : p),
                          }));
                          toast && toast('อัปเดตหมวด CF แล้ว');
                        }}
                        title={'เลือกหมวดรายจ่าย — ' + CF_CATS.map(c => c.code + '=' + c.name).join(' · ')}
                        style={{
                          fontSize: 11, padding: '2px 6px', borderRadius: 5,
                          border: '1px solid var(--line)', background: 'var(--panel)',
                          fontFamily: 'inherit', cursor: 'pointer',
                          color: row.cf_category ? 'var(--ink-800)' : 'var(--ink-400)',
                        }}>
                        <option value="">Auto</option>
                        {CF_CATS.map(c => <option key={c.code} value={String(c.code)}>{c.code} · {c.name}</option>)}
                      </select>
                    </td>
                    <td style={{ ...vt, whiteSpace: 'nowrap', color: dueColor }}>
                      {due
                        ? `${String(due.getDate()).padStart(2,'0')}/${String(due.getMonth()+1).padStart(2,'0')}/${due.getFullYear()}`
                        : (row.due2 || <span className="muted">—</span>)}
                    </td>
                    <td style={{ ...vt, textAlign: 'center' }}>
                      {days === null ? <span className="muted">—</span>
                        : days < 0 ? <span style={{ background: 'var(--bad)', color: '#fff', borderRadius: 5, padding: '2px 6px', fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap' }}>{Math.abs(days)} วัน</span>
                        : days === 0 ? <span style={{ color: 'var(--bad)', fontWeight: 700, fontSize: 11 }}>วันนี้!</span>
                        : <span style={{ color: dueColor, fontSize: 11 }}>อีก {days}d</span>}
                    </td>
                    <td style={{ ...vt, textAlign: 'right', fontWeight: 700, color: 'var(--bad)', fontVariantNumeric: 'tabular-nums' }}>{fmtNum(netPay, 2)}</td>
                    <td style={{ ...vt, color: 'var(--ink-600)' }}><span title={row.remark||''}>{row.remark || <span className="muted">—</span>}</span></td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr style={{ background: 'var(--brand-50)', fontWeight: 700 }}>
                <td colSpan={6} style={{ padding: '8px 14px', fontSize: 12, color: 'var(--brand-700)' }}>รวม {filtered.length} รายการ</td>
                <td className="num" style={{ padding: '8px 14px', textAlign: 'right', color: 'var(--bad)', fontVariantNumeric: 'tabular-nums' }}>{fmtNum(fNet, 2)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      ) : viewMode === 'group' ? (
      /* มุมมองจัดกลุ่ม — ตามเจ้าหนี้ / ตามช่วงอายุ */
      <div className="card anim-in" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', padding: '10px 16px', borderBottom: '1px solid var(--ink-100)', background: 'var(--brand-50)' }}>
          <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--brand-700)' }}>
            {groupBy === 'creditor' ? `${groupByCreditor.length} เจ้าหนี้` : `${groupByAging.length} ช่วงอายุ`}
          </span>
          <span style={{ fontSize: 12.5, color: 'var(--ink-600)' }}>{filtered.length} รายการ</span>
          {overdueNet > 0 && (
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--bad)' }}>เกินกำหนด {fmtNum(overdueNet, 0)} ({overdue} รายการ)</span>
          )}
          <span style={{ marginLeft: 'auto', fontSize: 13.5, fontWeight: 700, color: 'var(--bad)', fontVariantNumeric: 'tabular-nums' }}>รวม {fmtNum(fNet, 2)}</span>
        </div>
        <div style={{ maxHeight: 'min(560px, calc(100vh - 360px))', overflowY: 'auto' }}>
          {filtered.length === 0
            ? <div style={{ padding: 40, textAlign: 'center' }} className="muted">ไม่พบข้อมูล</div>
            : groupBy === 'creditor'
              ? groupByCreditor.map(renderCreditorGroup)
              : groupByAging.map(renderAgingGroup)}
        </div>
      </div>
      ) : (
      /* มุมมองตารางอายุหนี้ — รายเจ้าหนี้ × 6 ช่วงอายุ */
      <div className="card anim-in ap-aging-card" ref={matrixRef} style={{ padding: 0, overflow: 'hidden' }}>
        {/* แถบควบคุมรายงาน — ไม่ขึ้นตอนพิมพ์/บันทึกรูป */}
        <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', padding: '10px 16px', borderBottom: '1px solid var(--ink-100)' }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-600)' }}>📤 รายงาน:</span>
          <div className="tabnav" style={{ flex: '0 0 auto' }}>
            <button className={reportMode === 'all' ? 'active' : ''} onClick={() => setReportMode('all')}>ทั้งหมด</button>
            <button className={reportMode === 'unplanned' ? 'active' : ''} onClick={() => setReportMode('unplanned')}>ยังไม่วางแผนจ่าย</button>
            <button className={reportMode === 'planned' ? 'active' : ''} onClick={() => setReportMode('planned')}>วางแผนแล้ว</button>
          </div>
          <span style={{ fontSize: 12, color: 'var(--ink-500)' }}>{reportMode === 'planned' ? 'วันจ่ายที่วางแผน' : 'วันครบกำหนด'}:</span>
          <DateInput value={rptFrom} onChange={setRptFrom} max={rptTo || undefined} size="sm" title="ตั้งแต่วันที่" />
          <span style={{ color: 'var(--ink-400)' }}>–</span>
          <DateInput value={rptTo} onChange={setRptTo} min={rptFrom || undefined} size="sm" title="ถึงวันที่" />
          {(rptFrom || rptTo) && <button className="btn btn-ghost" style={{ height: 30, fontSize: 12 }} onClick={() => { setRptFrom(''); setRptTo(''); }}>ล้างช่วง</button>}
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
            {plannedRows.length > 0 && (
              <ExportButton
                rows={plannedRows} columns={PLANNED_COLS}
                filename="AP_planned_payments" sheetName="แผนจ่าย"
                title={`รายการเจ้าหนี้ที่วางแผนจ่าย${(rptFrom || rptTo) ? ` · วันจ่าย ${rptFrom ? fmtDate(rptFrom) : '…'}–${rptTo ? fmtDate(rptTo) : '…'}` : ''}`}
                label={`📋 รายการวางแผน (${plannedRows.length})`}
              />
            )}
            <button className="btn btn-ghost" style={{ height: 32 }} onClick={printAging} title="พิมพ์ / บันทึกเป็น PDF">🖨️ พิมพ์ PDF</button>
            <button className="btn btn-ghost" style={{ height: 32 }} onClick={saveAgingImage} title="บันทึกเป็นรูป PNG">🖼️ บันทึกรูป</button>
          </div>
        </div>
        <div className="ap-aging-scroll" style={{ overflowX: 'auto', overflowY: 'auto', maxHeight: 'min(560px, calc(100vh - 360px))' }}>
          <table className="tbl tbl-compact tbl-tight">
            <thead style={{ position: 'sticky', top: 0, zIndex: 3, background: 'var(--panel)' }}>
              <tr>
                <th style={{ textAlign: 'left', minWidth: 220, position: 'sticky', left: 0, zIndex: 4, background: 'var(--brand-100)', color: 'var(--brand-700)' }}>เจ้าหนี้ / Vendor</th>
                {PAYABLE_AGING6.map(a => (
                  <th key={a.key} style={{ textAlign: 'right', minWidth: 116, whiteSpace: 'nowrap', color: a.color, background: 'var(--panel)' }} title={a.label}>{a.short}</th>
                ))}
                {agingMatrix.hasNone && <th style={{ textAlign: 'right', minWidth: 100, color: 'var(--ink-400)', background: 'var(--panel)' }} title="ไม่ระบุวันครบกำหนด">ไม่ระบุ</th>}
                <th style={{ textAlign: 'right', minWidth: 130, color: 'var(--ink-800)', background: 'var(--panel)' }}>รวม</th>
              </tr>
            </thead>
            <tbody>
              {agingMatrix.list.length === 0 && (
                <tr><td colSpan={2 + PAYABLE_AGING6.length + (agingMatrix.hasNone ? 1 : 0)} style={{ padding: 40, textAlign: 'center' }} className="muted">ไม่พบข้อมูล</td></tr>
              )}
              {agingMatrix.list.map(o => {
                const key = 'm:' + o.name;
                const open = expanded.has(key);
                return (
                  <React.Fragment key={key}>
                    <tr onClick={() => toggleGroup(key)} style={{ cursor: 'pointer', background: open ? 'var(--brand-50)' : undefined }}>
                      <td style={{ position: 'sticky', left: 0, zIndex: 2, background: open ? 'var(--brand-100)' : 'var(--brand-50)', fontWeight: 600, color: 'var(--ink-900)', whiteSpace: 'nowrap' }}>
                        <span style={{ display: 'inline-block', width: 12, fontSize: 10, color: 'var(--ink-400)', transform: open ? 'rotate(90deg)' : 'none' }}>▶</span>{' '}
                        <span title={o.name}>{o.name}</span>
                      </td>
                      {PAYABLE_AGING6.map(a => {
                        const v = o.buckets[a.key] || 0;
                        return (
                          <td key={a.key} className={v ? ('apg-' + a.key) : undefined} style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', background: v ? a.tint : undefined, color: v ? (a.key === 'notdue' ? 'var(--ink-700)' : a.color) : 'var(--ink-300)', fontWeight: v && a.key !== 'notdue' ? 700 : 400 }}>
                            {v ? fmtNum(v, 0) : '–'}
                          </td>
                        );
                      })}
                      {agingMatrix.hasNone && <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: o.none ? 'var(--ink-500)' : 'var(--ink-300)' }}>{o.none ? fmtNum(o.none, 0) : '–'}</td>}
                      <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--bad)', fontVariantNumeric: 'tabular-nums' }}>{fmtNum(o.total, 0)}</td>
                    </tr>
                    {open && (
                      <tr>
                        <td colSpan={2 + PAYABLE_AGING6.length + (agingMatrix.hasNone ? 1 : 0)} style={{ padding: '0 16px 12px 30px', background: 'color-mix(in oklch, var(--brand-50) 38%, transparent)' }}>
                          {renderDetailTable(o.rows.slice().sort((x, y) => (parseDue(x.due2) || new Date(0)) - (parseDue(y.due2) || new Date(0))))}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
            <tfoot>
              <tr style={{ background: 'var(--brand-50)', fontWeight: 700 }}>
                <td style={{ position: 'sticky', left: 0, zIndex: 2, background: 'var(--brand-50)', color: 'var(--brand-700)' }}>รวม {agingMatrix.list.length} เจ้าหนี้</td>
                {PAYABLE_AGING6.map(a => (
                  <td key={a.key} style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: a.key === 'notdue' ? 'var(--ink-700)' : a.color }}>{agingMatrix.colTotals[a.key] ? fmtNum(agingMatrix.colTotals[a.key], 0) : '–'}</td>
                ))}
                {agingMatrix.hasNone && <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums', color: 'var(--ink-500)' }}>{agingMatrix.colTotals.none ? fmtNum(agingMatrix.colTotals.none, 0) : '–'}</td>}
                <td style={{ textAlign: 'right', color: 'var(--bad)', fontVariantNumeric: 'tabular-nums' }}>{fmtNum(agingMatrix.colTotals.total, 0)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      )}

      {/* ตั้งหนี้ลอย — วันที่คาดจ่ายตั้งต้น = วันของข้อมูลล่าสุด แต่ไม่ย้อนหลังกว่าวันนี้
          (data.meta.asOf ของ BIO เป็นค่า seed ค้าง — ถ้าตั้งวันย้อนหลัง Bank Daily จะกรองทิ้งเงียบๆ)
          ⚠️ ทั้ง 2 ป๊อปอัปต้องใช้ค่าตั้งต้นเดียวกัน — แยกสูตรกันเมื่อไหร่ ตัวหนึ่งจะตั้งวันย้อนหลังได้ */}
      {showFloat && (
        <FloatingApModal
          open={showFloat}
          data={data}
          defaultPayDate={floatDefaultPayDate}
          onClose={() => setShowFloat(false)}
          onSubmit={addFloatingAp}
        />
      )}

      {/* คัดจากที่เคยจ่าย → ตั้งหนี้ลอยหลายใบในคลิกเดียว */}
      {showFloatPick && (
        <FloatApPickModal
          open={showFloatPick}
          data={data}
          defaultPayDate={floatDefaultPayDate}
          onClose={() => setShowFloatPick(false)}
          onSubmit={addFloatingApBatch}
        />
      )}

      {/* Plan-payment modal */}
      {planTarget && (
        <PayablePlanModal
          target={planTarget}
          apPlansByVchno={apPlansByVchno}
          bankAccounts={data.bankAccounts || []}
          onCommitInstallments={commitInstallments}
          onBulkPlan={commitBulkPlan}
          onCancelPlan={cancelPlan}
          onClose={() => setPlanTarget(null)}
        />
      )}

      {/* Import modal */}
      {showImport && (
        <Modal open={showImport} maxWidth={680}
          title={
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <span>นำเข้าเจ้าหนี้คงค้าง · XML (EXPRESS) / Excel</span>
              <button type="button" onClick={() => setImportHelpOpen(o => !o)}
                title={importHelpOpen ? 'ซ่อนคำอธิบาย' : 'ดูคำอธิบาย / กฎการนำเข้า'}
                aria-label="help"
                style={{
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  width: 22, height: 22, borderRadius: '50%',
                  background: importHelpOpen ? '#f6ad55' : '#fefce8',
                  color: importHelpOpen ? '#fff' : '#b45309',
                  border: '1.5px solid #f6ad55', cursor: 'pointer', padding: 0,
                  fontSize: 13, fontWeight: 700, lineHeight: 1,
                  transition: 'background .12s',
                }}>ⓘ</button>
            </span>
          }
          onClose={resetImport}
          footer={importPreview ? <>
            <button className="btn btn-ghost" onClick={() => setImportPreview(null)}>← ย้อนกลับ</button>
            <button className="btn btn-primary" onClick={commitImport}>
              <Icon name="check" size={13} /> ยืนยันนำเข้า
              ({importPreview.added.length}+{importPreview.changed.length}{(importPreview.paidCut.length + selectedMissing.size) ? `-${importPreview.paidCut.length + selectedMissing.size}` : ''})
            </button>
          </> : <>
            <button className="btn btn-ghost" onClick={resetImport}>ยกเลิก</button>
            <button className="btn btn-primary" onClick={handleImport} disabled={!importText.trim() && !xmlParsedRows}><Icon name="check" size={13} /> ตรวจสอบข้อมูล</button>
          </>}>

          {importHelpOpen && (
            <div style={{
              fontSize: 12, marginBottom: 12, padding: '10px 12px',
              background: '#fefce8', border: '1px solid #fde68a', borderLeft: '3px solid #f6ad55',
              borderRadius: 7, color: 'var(--ink-700)', lineHeight: 1.65,
            }}>
              <div>📊 <strong>ไฟล์ .xml จากโปรแกรม EXPRESS</strong> — รายงาน "เจ้าหนี้คงค้างแบบละเอียด" รองรับทุก prefix (CV/RS/RR/CC/RO/RC/AP/AD …) ครบทุกประเภทผู้จำหน่าย</div>
              <div>🧾 รองรับ <strong>รายงาน "เงินทดรองจ่าย/เงินมัดจำคงค้าง"</strong> ด้วย (AE/AV/PC) — ระบบแยกประเภทอัตโนมัติ แล้วนำเข้า <strong>เฉพาะรายการที่ยังค้างจ่าย</strong> (ยอดรวม − จ่ายเช็คแล้ว)</div>
              <div>📥 หรือ <strong>อัปโหลด .xlsx/.csv</strong> / <strong>วาง TSV</strong>. แถวแรกต้องเป็นชื่อคอลัมน์ (header)</div>
              <div>🧹 <strong>แถวสรุปยอด/หัวหมวด</strong> ถูกตัดออกอัตโนมัติ — นำเข้าเฉพาะรายการจริง</div>
              <div>🔁 รายการที่ <strong>vchno ซ้ำ</strong> แต่ค่าเปลี่ยน (ยอด/วันครบกำหนด) จะ <strong>แจ้งเตือนให้ตรวจทาน</strong> ก่อนอัปเดต</div>
              <div>✅ รายการที่ <strong>ดึงไป PV แล้ว</strong> (vchno = AP_No ใน PV) จะไม่นำเข้า และตัดของเดิมในลิสต์ออกให้</div>
            </div>
          )}

          {importPreview ? (
            <div style={{ display: 'grid', gap: 10 }}>
              {(importPreview.paidCut.length > 0 || importPreview.paidImportSkipped > 0) && (
                <div style={{
                  padding: '10px 13px', borderRadius: 8, fontSize: 12.5, lineHeight: 1.6,
                  background: 'color-mix(in oklch, var(--bad) 9%, transparent)',
                  border: '1px solid color-mix(in oklch, var(--bad) 32%, transparent)',
                  borderLeft: '4px solid var(--bad)',
                  display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', color: 'var(--ink-800)',
                }}>
                  <span style={{ fontWeight: 700, color: 'var(--bad)' }}>💸 จ่ายแล้ว (มี PV):</span>
                  {importPreview.paidCut.length > 0    && <span>ตัดออกจากรายการคงค้าง <strong>{importPreview.paidCut.length}</strong> รายการ</span>}
                  {importPreview.paidImportSkipped > 0 && <span>ข้ามในไฟล์นำเข้า <strong>{importPreview.paidImportSkipped}</strong> รายการ</span>}
                </div>
              )}
              {importPreview.summarySkipped > 0 && (
                <div style={{
                  padding: '9px 12px', borderRadius: 8, fontSize: 12, lineHeight: 1.6,
                  background: 'color-mix(in oklch, var(--good) 8%, transparent)',
                  border: '1px solid color-mix(in oklch, var(--good) 26%, transparent)',
                  display: 'flex', gap: 14, flexWrap: 'wrap', color: 'var(--ink-700)',
                }}>
                  <span style={{ fontWeight: 700, color: 'var(--good)' }}>🧹 จัดการอัตโนมัติ:</span>
                  <span>ตัดแถวสรุปยอด <strong>{importPreview.summarySkipped}</strong> แถว</span>
                </div>
              )}
              <PayableImportPreview
                preview={importPreview}
                selectedMissing={selectedMissing}
                setSelectedMissing={setSelectedMissing}
              />
            </div>
          ) : (<>

          {/* Big drop zone */}
          <div
            onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); if (!importDragOver) setImportDragOver(true); }}
            onDragEnter={(e) => { e.preventDefault(); e.stopPropagation(); setImportDragOver(true); }}
            onDragLeave={(e) => { e.preventDefault(); e.stopPropagation(); setImportDragOver(false); }}
            onDrop={(e) => {
              e.preventDefault(); e.stopPropagation();
              setImportDragOver(false);
              const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
              if (f) handleFileUpload(f);
            }}
            style={{
              border: importDragOver ? '2.5px dashed var(--brand-500)' : '2px dashed var(--brand-300, #90b4f2)',
              borderRadius: 12, padding: '28px 20px',
              minHeight: 120, marginBottom: 12, transition: 'all .12s ease',
              background: importDragOver
                ? 'color-mix(in oklch, var(--brand-500) 14%, transparent)'
                : 'color-mix(in oklch, var(--brand-500) 5%, transparent)',
              display: 'flex', flexDirection: 'column', justifyContent: 'center',
            }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
              <label style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '6px 12px', borderRadius: 7, cursor: 'pointer',
                background: 'var(--brand-500)', color: '#fff', fontWeight: 600, fontSize: 12.5,
                border: 'none',
              }}>
                <Icon name="upload" size={13} />
                เลือกไฟล์
                <input
                  type="file"
                  accept=".xlsx,.xls,.xlsm,.csv,.tsv,.txt,.xml"
                  onChange={(e) => handleFileUpload(e.target.files?.[0])}
                  style={{ display: 'none' }}
                />
              </label>
              <span style={{ fontSize: 11.5, color: importDragOver ? 'var(--brand-700)' : 'var(--ink-500)', fontWeight: importDragOver ? 600 : 400 }}>
                {importDragOver ? '⬇️ วางไฟล์ที่นี่' : 'หรือลากไฟล์มาวาง — .xml (EXPRESS), .xlsx, .csv'}
              </span>
              {(importFileName) && (
                <button type="button" onClick={() => { setImportFileName(''); setImportText(''); setXmlParsedRows(null); }}
                  style={{ marginLeft: 'auto', background: 'transparent', border: '1px solid var(--ink-200)', borderRadius: 6, padding: '3px 9px', fontSize: 11, color: 'var(--ink-600)', cursor: 'pointer' }}>
                  ✕ ล้างไฟล์
                </button>
              )}
            </div>
            {importFileName && (
              <div style={{ marginTop: 10, fontSize: 12, color: 'var(--ink-700)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <span style={{ fontSize: 13 }}>{xmlParsedRows ? '📊' : '📄'}</span>
                <strong>{importFileName}</strong>
                {xmlParsedRows && <span style={{ fontSize: 11, color: 'var(--good)' }}>✓ XML EXPRESS · {xmlParsedRows.length} รายการ</span>}
              </div>
            )}
          </div>

          {/* Paste — collapsed behind button */}
          {!importPasteOpen ? (
            <button type="button" onClick={() => setImportPasteOpen(true)}
              style={{
                width: '100%', padding: '8px 14px', marginBottom: 8,
                background: 'var(--ink-50, #f7f8fa)', border: '1px dashed var(--ink-200, #cbd5e0)',
                borderRadius: 7, color: 'var(--ink-600)', cursor: 'pointer',
                fontSize: 12, fontWeight: 500,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              }}>
              <span>📋</span>
              <span>หรือกดที่นี่เพื่อวางข้อมูลโดยตรง (TSV จาก Excel)</span>
            </button>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: 11, color: 'var(--ink-500)' }}>วางข้อมูล TSV จาก Excel ที่นี่ (แถวแรก = หัวตาราง)</span>
                <button type="button" onClick={() => { setImportPasteOpen(false); if (!importFileName) setImportText(''); }}
                  style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--ink-400)', fontSize: 11, padding: '0 4px' }}>
                  ✕ ซ่อน
                </button>
              </div>
              <textarea
                className="input"
                rows={14}
                autoFocus
                value={importText}
                onChange={e => setImportText(e.target.value)}
                placeholder={"วางข้อมูล TSV จาก Excel ที่นี่…\n(เลือกทั้งหมดใน Excel → Ctrl+C → วางที่นี่)"}
                style={{ fontFamily: 'ui-monospace', fontSize: 11.5, width: '100%', resize: 'vertical' }}
              />
            </>
          )}
          </>)}
        </Modal>
      )}

      {/* Edit / view modal */}
      <APEditModal row={edit} onClose={() => setEdit(null)} onSave={save} onDelete={remove} canEdit={canEdit} />
    </div>
  );
}

Object.assign(window, { ForecastEntriesPage, DataBankPage, DataPVPage, DataPayablePage });
