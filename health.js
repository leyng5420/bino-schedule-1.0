/* bino schedule 1.1: Nhật ký sức khoẻ (hồ sơ bệnh, nhật ký hằng ngày, lời nhắc) */
(function () {
  'use strict';
  const B = window.Bino;
  const u = B.u;
  const { esc, ymd, addDays, parseDate, short, dayShort, DAY_SHORT, DAY_FULL, isTime, uid } = u;
  const $ = id => document.getElementById(id);
  const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
  const LOAI = { thuoc: { ico: '💊', ten: 'Uống thuốc' }, vandong: { ico: '🏃', ten: 'Vận động' }, khac: { ico: '💧', ten: 'Việc khác' } };
  const MOOD = ['', '😣', '😕', '😐', '🙂', '😄'];
  const MOOD_TEN = ['', 'Rất mệt', 'Hơi mệt', 'Bình thường', 'Khá ổn', 'Rất khoẻ'];
  const TABS = { homnay: 'Hôm nay', nhatky: 'Nhật ký', benh: 'Bệnh', nhac: 'Lời nhắc' };

  /* ---------- Dữ liệu ---------- */
  let H = null;
  function blank() { return { benh: [], nhatKy: {}, nhac: [], daLam: {} }; }
  function load() {
    const d = B.readStore(B.K.health, null) || blank();
    ['benh', 'nhac'].forEach(k => { if (!Array.isArray(d[k])) d[k] = []; });
    ['nhatKy', 'daLam'].forEach(k => { if (!d[k] || typeof d[k] !== 'object' || Array.isArray(d[k])) d[k] = {}; });
    H = d;
    return H;
  }
  function save() { if (!B.writeStore(B.K.health, H)) B.ui.toast('Không lưu được. Trình duyệt đang chặn bộ nhớ, hãy tắt chế độ ẩn danh.'); }
  function replace(d) { B.writeStore(B.K.health, d || blank()); load(); }
  const todayS = () => ymd(new Date());

  // Các lần nhắc trong một ngày, sắp theo giờ
  function remindersOn(ds) {
    const wd = parseDate(ds).getDay();
    const out = [];
    H.nhac.forEach(n => {
      if (n.tat) return;
      if (n.tuNgay && ds < n.tuNgay) return;
      if (n.denNgay && ds > n.denNgay) return;
      if (n.days && n.days.length && !n.days.includes(wd)) return;
      (n.gio || []).filter(isTime).forEach(g => {
        const key = n.id + '@' + ds + '@' + g;
        out.push({ n, gio: g, date: ds, key, done: !!H.daLam[key] });
      });
    });
    return out.sort((a, b) => a.gio.localeCompare(b.gio));
  }
  function setDone(key, v) { if (v) H.daLam[key] = 1; else delete H.daLam[key]; save(); }
  function toggle(key) { setDone(key, !H.daLam[key]); return !!H.daLam[key]; }
  const benhTen = id => { const b = H.benh.find(k => k.id === id); return b ? b.ten : ''; };
  const ico = n => (LOAI[n.loai] || LOAI.khac).ico;

  // Chip lời nhắc trên thẻ ngày (xem theo ngày và buổi)
  function dayStrip(ds) {
    const list = remindersOn(ds);
    if (!list.length) return '';
    return '<div class="hrems" aria-label="Lời nhắc sức khoẻ">' + list.map(r =>
      '<button class="hchip' + (r.done ? ' done' : '') + '" data-htick="' + esc(r.key) + '" aria-pressed="' + r.done + '" aria-label="' +
      esc(r.n.ten + ' lúc ' + r.gio + (r.done ? ', đã xong' : ', chưa xong')) + '"><span aria-hidden="true">' + (r.done ? '✓' : ico(r.n)) + '</span>' +
      '<b>' + r.gio + '</b>' + esc(r.n.ten) + '</button>').join('') + '</div>';
  }

  /* ---------- Ảnh được dùng (để dọn ảnh mồ côi) ---------- */
  function imageRefs() {
    const out = [];
    H.benh.forEach(b => (b.anh || []).forEach(k => out.push(k)));
    Object.values(H.nhatKy).forEach(e => (e.anh || []).forEach(k => out.push(k)));
    return out;
  }

  /* ---------- File .ics cho lời nhắc ---------- */
  function icsText() {
    const e = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    const fold = line => { let out = ''; while (line.length > 73) { out += line.slice(0, 73) + '\r\n '; line = line.slice(73); } return out + line; };
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BINO SCHEDULE//VI', 'CALSCALE:GREGORIAN',
      'X-WR-CALNAME:BINO Sức khoẻ', 'X-WR-TIMEZONE:Asia/Ho_Chi_Minh', 'BEGIN:VTIMEZONE', 'TZID:Asia/Ho_Chi_Minh',
      'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0700', 'TZOFFSETTO:+0700', 'TZNAME:+07', 'END:STANDARD', 'END:VTIMEZONE'];
    let n = 0;
    H.nhac.filter(x => !x.tat).forEach(x => {
      const start = x.tuNgay || todayS();
      (x.gio || []).filter(isTime).forEach(g => {
        const [hh, mm] = g.split(':').map(Number);
        const end = u.hm(Math.min(23 + 59 / 60, hh + mm / 60 + 0.25));
        let rule = 'RRULE:FREQ=' + (x.days && x.days.length && x.days.length < 7 ? 'WEEKLY;BYDAY=' + x.days.map(d => BYDAY[d]).join(',') : 'DAILY');
        if (x.denNgay) rule += ';UNTIL=' + x.denNgay.replace(/-/g, '') + 'T165959Z';
        const desc = [benhTen(x.benhId) ? 'Cho: ' + benhTen(x.benhId) : '', x.ghiChu || '', 'Từ BINO DAY\'S. Tick đã xong trong app nha.'].filter(Boolean).join('\n');
        lines.push('BEGIN:VEVENT', 'UID:' + x.id + '-' + g.replace(':', '') + '@bino-health', 'DTSTAMP:' + stamp,
          'DTSTART;TZID=Asia/Ho_Chi_Minh:' + start.replace(/-/g, '') + 'T' + g.replace(':', '') + '00',
          'DTEND;TZID=Asia/Ho_Chi_Minh:' + start.replace(/-/g, '') + 'T' + end.replace(':', '') + '00', rule,
          fold('SUMMARY:' + e(ico(x) + ' ' + x.ten)), fold('DESCRIPTION:' + e(desc)),
          'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', fold('DESCRIPTION:' + e(x.ten)), 'END:VALARM', 'END:VEVENT');
        n++;
      });
    });
    lines.push('END:VCALENDAR');
    return { text: lines.join('\r\n') + '\r\n', n };
  }

  /* ---------- Bảng Sức khoẻ ---------- */
  let tab = 'homnay', draft = null, day = null;
  function reset() { draft = null; }

  function open(t, opts) {
    tab = TABS[t] ? t : 'homnay';
    draft = null;
    day = (opts && opts.day) || todayS();
    if (opts && opts.edit === 'nhatky') return openJournal(day);
    draw();
  }
  function header(title) {
    return B.ui.head(title || '♡ Sức khoẻ') + '<div class="seg four htabs" role="group" aria-label="Mục sức khoẻ">' + Object.entries(TABS).map(([k, v]) =>
      '<button data-act="h-tab" data-v="' + k + '" aria-pressed="' + (tab === k) + '">' + v + '</button>').join('') + '</div>';
  }
  function draw() {
    if (tab === 'nhatky') return openJournal(day || todayS());
    let h = header();
    if (tab === 'homnay') h += drawToday();
    else if (tab === 'benh') h += drawBenhList();
    else if (tab === 'nhac') h += drawNhacList();
    B.ui.openSheet(h);
  }

  function drawToday() {
    const t = todayS();
    const list = remindersOn(t);
    const now = u.hm(new Date().getHours() + new Date().getMinutes() / 60);
    let h = '<div><span class="lab">Lời nhắc hôm nay</span>';
    if (list.length) h += '<div class="hlist">' + list.map(r => remRow(r, now)).join('') + '</div>';
    else h += '<p class="fine">Hôm nay chưa có lời nhắc nào. Thêm ở mục Lời nhắc, ví dụ uống thuốc hay chạy bộ.</p>';
    h += '</div>';
    const e = H.nhatKy[t];
    h += '<div><span class="lab">Nhật ký hôm nay</span>' + (e ? journalCard(t, e) :
      '<button class="dashed full" data-act="h-journal" data-v="' + t + '">+ Viết nhật ký hôm nay</button>') + '</div>';
    const dang = H.benh.filter(b => b.trangThai !== 'khoi');
    h += '<div><span class="lab">Đang theo dõi</span>' + (dang.length ? '<div class="hbenhs">' + dang.map(b =>
      '<button class="hbchip" data-act="h-benh-edit" data-v="' + esc(b.id) + '">' + esc(b.ten) + (b.tuNgay ? '<span>từ ' + short(b.tuNgay) + '</span>' : '') + '</button>').join('') + '</div>'
      : '<p class="fine">Chưa có bệnh nào. Thêm ở mục Bệnh để ghi lại thuốc theo đơn và ảnh đơn thuốc.</p>') + '</div>';
    h += privacyNote();
    return h;
  }
  function privacyNote() {
    return '<p class="fine hnote">Dữ liệu sức khoẻ chỉ lưu trên máy này và có trong file sao lưu. BINO không thay lời khuyên của bác sĩ: thuốc, liều và giờ uống luôn theo đơn của bác sĩ.</p>';
  }
  function remRow(r, now) {
    const late = !r.done && r.date === todayS() && r.gio < now;
    return '<div class="hrow' + (r.done ? ' done' : '') + (late ? ' late' : '') + '"><span class="hico" aria-hidden="true">' + ico(r.n) + '</span>' +
      '<div class="hname"><b>' + r.gio + ' · ' + esc(r.n.ten) + '</b><span>' + esc([benhTen(r.n.benhId), r.n.ghiChu].filter(Boolean).join(' · ') || (late ? 'Đã tới giờ' : LOAI[r.n.loai] ? LOAI[r.n.loai].ten : '')) + '</span></div>' +
      '<button class="check" data-act="h-tick" data-v="' + esc(r.key) + '" aria-pressed="' + r.done + '" aria-label="' + (r.done ? 'Bỏ đánh dấu ' : 'Đánh dấu đã xong ') + esc(r.n.ten + ' ' + r.gio) + '"><span aria-hidden="true">✓</span></button></div>';
  }
  function journalCard(ds, e) {
    const imgs = (e.anh || []).filter(k => B.images[k]);
    return '<button class="hjcard" data-act="h-journal" data-v="' + ds + '"><span class="hjmood" aria-hidden="true">' + (MOOD[e.mucDo] || '📝') + '</span><span class="hjtxt"><b>' +
      dayShort(ds) + (e.mucDo ? ' · ' + MOOD_TEN[e.mucDo] : '') + (e.ngu ? ' · ngủ ' + e.ngu + 'h' : '') + '</b>' +
      '<span>' + esc([e.trieuChung, e.ghiChu].filter(Boolean).join(' · ') || 'Chưa ghi gì thêm') + '</span>' +
      (imgs.length ? '<i class="nimgs">' + imgs.slice(0, 4).map(k => '<img src="' + B.images[k] + '" alt="">').join('') + '</i>' : '') + '</span></button>';
  }

  /* ---------- Nhật ký hằng ngày ---------- */
  function openJournal(ds) {
    tab = 'nhatky';
    day = ds;
    const e = H.nhatKy[ds] || {};
    draft = { kind: 'nhatky', mucDo: e.mucDo || 0 };
    B.ui.startImgDraft(e.anh || []);
    const d = parseDate(ds), t = todayS();
    let h = header() +
      '<div class="freenav"><button class="iconbtn" data-act="h-day" data-v="-1" aria-label="Ngày trước">&#8249;</button><span>' + DAY_FULL[d.getDay()] + ', ' + short(ds) +
      (ds === t ? ' (hôm nay)' : '') + '</span><button class="iconbtn" data-act="h-day" data-v="1" aria-label="Ngày sau"' + (ds >= t ? ' disabled' : '') + '>&#8250;</button></div>' +
      '<div><span class="lab" id="hMoodLab">Cảm giác chung</span><div class="hmoods" role="radiogroup" aria-labelledby="hMoodLab">' + MOOD.slice(1).map((m, i) =>
        '<button type="button" role="radio" data-act="h-mood" data-v="' + (i + 1) + '" aria-checked="' + (draft.mucDo === i + 1) + '" aria-pressed="' + (draft.mucDo === i + 1) + '" aria-label="' + MOOD_TEN[i + 1] + '"><span aria-hidden="true">' + m + '</span><i>' + MOOD_TEN[i + 1] + '</i></button>').join('') + '</div></div>' +
      '<label>Triệu chứng<input type="text" id="hTrieu" maxlength="160" value="' + esc(e.trieuChung) + '" placeholder="Đau đầu nhẹ buổi chiều, hơi sổ mũi"></label>' +
      '<div class="fields"><label>Ngủ được (giờ)<input type="number" id="hNgu" min="0" max="24" step="0.5" inputmode="decimal" value="' + esc(e.ngu || '') + '"></label>' +
      '<label>Uống nước (ly)<input type="number" id="hNuoc" min="0" max="30" step="1" inputmode="numeric" value="' + esc(e.nuoc || '') + '"></label></div>' +
      '<label>Ghi chú<textarea id="hGhi" rows="3" placeholder="Ăn uống, tập luyện, thuốc đã uống, điều bác sĩ dặn…">' + esc(e.ghiChu) + '</textarea></label>' +
      '<div><span class="lab">Ảnh (đơn thuốc, kết quả khám, bữa ăn…)</span><div class="nthumbs" id="nThumbs">' + B.ui.thumbsHtml() + '</div></div>' +
      '<p class="err" id="fErr" role="alert"></p><div class="actions"><button class="primary" data-act="h-journal-save">Lưu nhật ký</button>' +
      (H.nhatKy[ds] ? '<button class="danger" data-act="h-journal-del">Xóa nhật ký ngày này</button>' : '') + '</div>';
    const past = Object.keys(H.nhatKy).filter(k => k !== ds).sort().reverse().slice(0, 14);
    if (past.length) h += '<div><span class="lab">Những ngày trước</span><div class="hlist">' + past.map(k => journalCard(k, H.nhatKy[k])).join('') + '</div></div>';
    B.ui.openSheet(h);
  }
  function saveJournal() {
    const e = {
      mucDo: draft && draft.mucDo || 0,
      trieuChung: $('hTrieu').value.trim(), ghiChu: $('hGhi').value.trim(),
      ngu: parseFloat($('hNgu').value) || 0, nuoc: parseInt($('hNuoc').value, 10) || 0
    };
    const anh = B.ui.commitImgDraft();
    if (anh.length) e.anh = anh;
    Object.keys(e).forEach(k => { if (!e[k]) delete e[k]; });
    if (Object.keys(e).length) H.nhatKy[day] = e; else delete H.nhatKy[day];
    save();
    B.ui.toast(Object.keys(e).length ? 'Đã lưu nhật ký ' + dayShort(day) : 'Nhật ký trống nên Miu không lưu');
    B.ui.render();
    tab = 'homnay';
    draw();
  }

  /* ---------- Bệnh ---------- */
  function drawBenhList() {
    let h = '';
    if (!H.benh.length) h += '<p class="fine">Ghi lại bệnh đang theo dõi, thuốc theo đơn và ảnh đơn thuốc để lúc đi khám có sẵn mà xem.</p>';
    else h += '<div class="callist">' + H.benh.map(b => {
      const nn = H.nhac.filter(n => n.benhId === b.id).length;
      return '<button class="menuitem hbrow" data-act="h-benh-edit" data-v="' + esc(b.id) + '">' + esc(b.ten) +
        '<span>' + (b.trangThai === 'khoi' ? 'Đã khỏi' : 'Đang theo dõi') + (b.tuNgay ? ' từ ' + short(b.tuNgay) + '/' + b.tuNgay.slice(0, 4) : '') +
        (nn ? ', ' + nn + ' lời nhắc' : '') + ((b.anh || []).length ? ', ' + b.anh.length + ' ảnh' : '') + '</span></button>';
    }).join('') + '</div>';
    h += '<button class="dashed" data-act="h-benh-new">+ Thêm bệnh</button>' + privacyNote();
    return h;
  }
  function openBenh(id) {
    const b = id ? H.benh.find(k => k.id === id) : null;
    draft = Object.assign({ kind: 'benh', id: null, ten: '', tuNgay: todayS(), trangThai: 'dang', thuoc: '', bacSi: '', ghiChu: '' }, b ? JSON.parse(JSON.stringify(b)) : {});
    B.ui.startImgDraft(draft.anh || []);
    drawBenh();
  }
  function readBenh() {
    if (!draft || draft.kind !== 'benh' || !$('hbTen')) return;
    draft.ten = $('hbTen').value; draft.tuNgay = $('hbTu').value; draft.thuoc = $('hbThuoc').value;
    draft.bacSi = $('hbBs').value; draft.ghiChu = $('hbGhi').value;
  }
  function drawBenh(showDel) {
    const b = draft;
    const nhac = b.id ? H.nhac.filter(n => n.benhId === b.id) : [];
    let h = B.ui.head(b.id ? 'Sửa: ' + esc(b.ten || 'bệnh') : 'Thêm bệnh') +
      '<label>Tên bệnh<input type="text" id="hbTen" maxlength="80" value="' + esc(b.ten) + '" placeholder="Viêm dạ dày"></label>' +
      '<div class="fields"><label>Từ ngày<input type="date" id="hbTu" value="' + esc(b.tuNgay) + '"></label><div><span class="lab">Tình trạng</span><div class="seg">' +
      '<button type="button" data-act="h-benh-tt" data-v="dang" aria-pressed="' + (b.trangThai !== 'khoi') + '">Đang theo dõi</button>' +
      '<button type="button" data-act="h-benh-tt" data-v="khoi" aria-pressed="' + (b.trangThai === 'khoi') + '">Đã khỏi</button></div></div></div>' +
      '<label>Thuốc theo đơn bác sĩ<textarea id="hbThuoc" rows="3" placeholder="Tên thuốc, liều và giờ uống, chép đúng theo đơn">' + esc(b.thuoc) + '</textarea></label>' +
      '<label>Bác sĩ, nơi khám, lịch tái khám<input type="text" id="hbBs" maxlength="120" value="' + esc(b.bacSi) + '" placeholder="BS. An, BV Chợ Rẫy, tái khám 20/12"></label>' +
      '<label>Ghi chú<textarea id="hbGhi" rows="3" placeholder="Bác sĩ dặn kiêng gì, cần theo dõi gì…">' + esc(b.ghiChu) + '</textarea></label>' +
      '<div><span class="lab">Ảnh đơn thuốc, kết quả khám</span><div class="nthumbs" id="nThumbs">' + B.ui.thumbsHtml() + '</div></div>';
    h += '<div><span class="lab">Lời nhắc của bệnh này</span>' + (nhac.length ? '<div class="callist">' + nhac.map(n =>
      '<button class="menuitem" data-act="h-nhac-edit" data-v="' + esc(n.id) + '">' + ico(n) + ' ' + esc(n.ten) + '<span>' + esc(nhacSub(n)) + '</span></button>').join('') + '</div>' : '') +
      '<button class="dashed" data-act="h-nhac-new" data-v="' + esc(b.id || 'moi') + '">+ Tạo lời nhắc uống thuốc</button>' +
      (b.id ? '' : '<p class="fine">Bấm nút này Miu sẽ lưu bệnh trước rồi mở phần lời nhắc.</p>') + '</div>';
    h += '<p class="err" id="fErr" role="alert"></p><div class="actions"><button class="primary" data-act="h-benh-save">' + (b.id ? 'Lưu' : 'Thêm bệnh') + '</button>' +
      '<button data-act="h-back" data-v="benh">Quay lại</button>' + (b.id ? '<button class="danger" data-act="h-benh-del">Xóa…</button>' : '') + '</div>';
    if (showDel) h += '<div class="delbox"><p>Xóa ' + esc(b.ten) + ' cùng ảnh đính kèm?' + (nhac.length ? ' ' + nhac.length + ' lời nhắc của bệnh này vẫn được giữ.' : '') + '</p>' +
      '<button class="danger" data-act="h-benh-del-ok">Xóa hẳn</button></div>';
    B.ui.openSheet(h);
  }
  function saveBenh(silent) {
    readBenh();
    const b = draft;
    b.ten = (b.ten || '').trim();
    if (!b.ten) { $('hbTen').focus(); B.ui.err('Nhập tên bệnh.'); return false; }
    const anh = B.ui.commitImgDraft();
    const rec = { id: b.id || 'b-' + uid(), ten: b.ten, tuNgay: b.tuNgay || '', trangThai: b.trangThai, thuoc: b.thuoc.trim(), bacSi: b.bacSi.trim(), ghiChu: b.ghiChu.trim(), anh };
    const i = H.benh.findIndex(k => k.id === rec.id);
    if (i >= 0) H.benh[i] = rec; else H.benh.push(rec);
    save();
    if (!silent) { B.ui.toast('Đã lưu ' + rec.ten); tab = 'benh'; draw(); }
    return rec;
  }
  function deleteBenh() {
    const b = H.benh.find(k => k.id === draft.id);
    if (!b) return;
    B.ui.commitImgDraft();
    (b.anh || []).forEach(k => B.idb.del(k));
    H.benh = H.benh.filter(k => k.id !== b.id);
    H.nhac.forEach(n => { if (n.benhId === b.id) n.benhId = ''; });
    save();
    B.ui.toast('Đã xóa ' + b.ten);
    tab = 'benh'; draw();
  }

  /* ---------- Lời nhắc ---------- */
  function nhacSub(n) {
    const days = !n.days || !n.days.length || n.days.length === 7 ? 'Mỗi ngày' : WEEK_ORDER.filter(d => n.days.includes(d)).map(d => DAY_SHORT[d]).join(', ');
    return (n.gio || []).join(', ') + ' · ' + days + (n.denNgay ? ' · đến ' + short(n.denNgay) : '') + (n.tat ? ' · đang tắt' : '');
  }
  function drawNhacList() {
    let h = '';
    if (!H.nhac.length) h += '<p class="fine">Lời nhắc hiện trên lịch mỗi ngày để tick, và Miu báo khi tới giờ lúc app đang mở.</p>';
    else h += '<div class="callist">' + H.nhac.map(n => '<div class="calrow hnrow' + (n.tat ? ' off' : '') + '"><span class="hico" aria-hidden="true">' + ico(n) + '</span>' +
      '<div class="calname"><b>' + esc(n.ten) + '</b><span>' + esc(nhacSub(n)) + (benhTen(n.benhId) ? ' · ' + esc(benhTen(n.benhId)) : '') + '</span></div>' +
      '<button data-act="h-nhac-onoff" data-v="' + esc(n.id) + '" aria-pressed="' + !n.tat + '">' + (n.tat ? 'Bật' : 'Tắt') + '</button>' +
      '<button data-act="h-nhac-edit" data-v="' + esc(n.id) + '">Sửa</button></div>').join('') + '</div>';
    h += '<button class="dashed" data-act="h-nhac-new">+ Thêm lời nhắc</button>';
    if (H.nhac.some(n => !n.tat)) h += '<div class="hics"><button data-act="h-ics">Tải lời nhắc .ics cho lịch iPhone</button>' +
      '<p class="fine">Mở file trên iPhone hoặc iPad, chọn Thêm tất cả. Lịch máy sẽ reo đúng giờ kể cả khi BINO đang đóng. Khi sửa lời nhắc, xóa lịch "BINO Sức khoẻ" cũ trong app Lịch rồi tải lại để khỏi bị trùng.</p></div>';
    return h;
  }
  function openNhac(id, benhId) {
    const n = id ? H.nhac.find(k => k.id === id) : null;
    const b = benhId ? H.benh.find(k => k.id === benhId) : null;
    draft = Object.assign({ kind: 'nhac', id: null, loai: b ? 'thuoc' : 'thuoc', ten: b ? 'Uống thuốc ' + b.ten.toLowerCase() : '', gio: ['08:00'], days: [],
      tuNgay: todayS(), denNgay: '', benhId: benhId || '', ghiChu: '', tat: false, back: benhId ? 'benh-edit' : 'nhac' }, n ? JSON.parse(JSON.stringify(n)) : {});
    if (n) draft.back = 'nhac';
    if (!draft.days) draft.days = [];
    drawNhac();
  }
  function readNhac() {
    if (!draft || draft.kind !== 'nhac' || !$('hnTen')) return;
    draft.ten = $('hnTen').value;
    draft.gio = Array.from(document.querySelectorAll('.hgio input')).map(i => i.value);
    draft.tuNgay = $('hnTu').value; draft.denNgay = $('hnDen').value;
    draft.benhId = $('hnBenh') ? $('hnBenh').value : '';
    draft.ghiChu = $('hnGhi').value;
  }
  function drawNhac(showDel) {
    const n = draft;
    const every = !n.days.length;
    let h = B.ui.head(n.id ? 'Sửa lời nhắc' : 'Thêm lời nhắc') +
      '<div class="seg three" role="group" aria-label="Loại lời nhắc">' + Object.entries(LOAI).map(([k, v]) =>
        '<button type="button" data-act="h-loai" data-v="' + k + '" aria-pressed="' + (n.loai === k) + '">' + v.ico + ' ' + v.ten + '</button>').join('') + '</div>' +
      '<label>Nhắc việc gì<input type="text" id="hnTen" maxlength="80" value="' + esc(n.ten) + '" placeholder="' + (n.loai === 'vandong' ? 'Chạy bộ 30 phút' : n.loai === 'thuoc' ? 'Uống thuốc dạ dày' : 'Uống một ly nước') + '"></label>' +
      '<div><span class="lab">Vào lúc</span><div class="hgios">' + n.gio.map((g, i) =>
        '<div class="hgio"><input type="time" value="' + esc(g) + '" aria-label="Giờ nhắc ' + (i + 1) + '">' +
        (n.gio.length > 1 ? '<button type="button" class="nthx" data-act="h-gio-del" data-v="' + i + '" aria-label="Bỏ giờ ' + (i + 1) + '">&times;</button>' : '') + '</div>').join('') +
      (n.gio.length < 8 ? '<button type="button" class="pick-add" data-act="h-gio-add">+ Thêm giờ</button>' : '') + '</div></div>' +
      '<div><span class="lab">Lặp lại</span><div class="quick"><button type="button" data-act="h-every" aria-pressed="' + every + '">Mỗi ngày</button>' +
      '<button type="button" data-act="h-pickdays" aria-pressed="' + !every + '">Chọn thứ</button></div></div>';
    if (!every) h += '<div class="quick days">' + WEEK_ORDER.map(d => '<button type="button" data-act="h-dow" data-v="' + d + '" aria-pressed="' + n.days.includes(d) + '">' + DAY_SHORT[d] + '</button>').join('') + '</div>';
    h += '<div class="fields"><label>Bắt đầu từ<input type="date" id="hnTu" value="' + esc(n.tuNgay) + '"></label><label>Đến ngày (trống là mãi)<input type="date" id="hnDen" value="' + esc(n.denNgay) + '"></label></div>';
    if (H.benh.length) h += '<label>Gắn với bệnh (không bắt buộc)<select id="hnBenh"><option value="">Không gắn</option>' +
      H.benh.map(b => '<option value="' + esc(b.id) + '"' + (b.id === n.benhId ? ' selected' : '') + '>' + esc(b.ten) + '</option>').join('') + '</select></label>';
    h += '<label>Ghi chú ngắn<input type="text" id="hnGhi" maxlength="100" value="' + esc(n.ghiChu) + '" placeholder="' + (n.loai === 'thuoc' ? 'Sau ăn 30 phút, theo đơn' : 'Mang giày chạy, khởi động kỹ') + '"></label>';
    if (n.loai === 'thuoc') h += '<p class="fine">Giờ và liều thuốc nhập đúng theo đơn bác sĩ. Miu chỉ nhắc, không tự đổi thuốc hay liều.</p>';
    h += '<p class="err" id="fErr" role="alert"></p><div class="actions"><button class="primary" data-act="h-nhac-save">' + (n.id ? 'Lưu lời nhắc' : 'Thêm lời nhắc') + '</button>' +
      '<button data-act="h-back" data-v="' + n.back + '">Quay lại</button>' + (n.id ? '<button class="danger" data-act="h-nhac-del">Xóa…</button>' : '') + '</div>';
    if (showDel) h += '<div class="delbox"><p>Xóa lời nhắc ' + esc(n.ten) + '? Lịch sử tick cũ cũng được dọn đi.</p><button class="danger" data-act="h-nhac-del-ok">Xóa hẳn</button></div>';
    B.ui.openSheet(h);
  }
  function saveNhac() {
    readNhac();
    const n = draft;
    n.ten = (n.ten || '').trim();
    const gio = [...new Set(n.gio.filter(isTime))].sort();
    if (!n.ten) { $('hnTen').focus(); return B.ui.err('Nhập việc cần nhắc.'); }
    if (!gio.length) return B.ui.err('Chọn ít nhất một giờ nhắc.');
    if (n.days.length === 0 && document.querySelector('[data-act="h-pickdays"][aria-pressed="true"]')) return B.ui.err('Chọn ít nhất một thứ trong tuần.');
    if (n.denNgay && n.tuNgay && n.denNgay < n.tuNgay) return B.ui.err('Ngày kết thúc phải sau ngày bắt đầu.');
    const rec = { id: n.id || 'n-' + uid(), loai: n.loai, ten: n.ten, gio, days: n.days.length === 7 ? [] : n.days.slice().sort(), tuNgay: n.tuNgay || todayS(),
      denNgay: n.denNgay || '', benhId: n.benhId || '', ghiChu: (n.ghiChu || '').trim(), tat: !!n.tat };
    const i = H.nhac.findIndex(k => k.id === rec.id);
    if (i >= 0) H.nhac[i] = rec; else H.nhac.push(rec);
    save();
    B.ui.render();
    B.ui.toast((i >= 0 ? 'Đã lưu ' : 'Đã thêm lời nhắc ') + rec.ten);
    if (n.back === 'benh-edit' && rec.benhId) { openBenh(rec.benhId); return; }
    tab = 'nhac'; draw();
  }
  function deleteNhac() {
    const id = draft.id;
    const n = H.nhac.find(k => k.id === id);
    H.nhac = H.nhac.filter(k => k.id !== id);
    Object.keys(H.daLam).forEach(k => { if (k.indexOf(id + '@') === 0) delete H.daLam[k]; });
    save(); B.ui.render();
    B.ui.toast('Đã xóa lời nhắc ' + (n ? n.ten : ''));
    tab = 'nhac'; draw();
  }

  /* ---------- Xử lý nút bấm trong bảng ---------- */
  function act(a, v) {
    if (a === 'h-tab') { readBenh(); readNhac(); B.ui.discardImgDraft(); tab = v; draft = null; if (v === 'nhatky') return openJournal(todayS()); return draw(); }
    if (a === 'h-tick') { toggle(v); B.ui.render(); return draw(); }
    if (a === 'h-journal') return openJournal(v);
    if (a === 'h-day') { const nd = ymd(addDays(parseDate(day), +v)); if (nd > todayS()) return; return openJournal(nd); }
    if (a === 'h-mood') {
      draft.mucDo = draft.mucDo === +v ? 0 : +v;
      document.querySelectorAll('[data-act="h-mood"]').forEach(b => { const on = +b.dataset.v === draft.mucDo; b.setAttribute('aria-pressed', on); b.setAttribute('aria-checked', on); });
      return;
    }
    if (a === 'h-journal-save') return saveJournal();
    if (a === 'h-journal-del') {
      const e = H.nhatKy[day];
      if (!e || !window.confirm('Xóa nhật ký ngày ' + short(day) + '?')) return;
      B.ui.discardImgDraft();
      (e.anh || []).forEach(k => B.idb.del(k));
      delete H.nhatKy[day]; save(); B.ui.toast('Đã xóa nhật ký ' + short(day));
      return openJournal(day);
    }
    if (a === 'h-benh-new') return openBenh(null);
    if (a === 'h-benh-edit') return openBenh(v);
    if (a === 'h-benh-tt') { readBenh(); draft.trangThai = v; document.querySelectorAll('[data-act="h-benh-tt"]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); return; }
    if (a === 'h-benh-save') return saveBenh();
    if (a === 'h-benh-del') { readBenh(); return drawBenhKeep(true); }
    if (a === 'h-benh-del-ok') return deleteBenh();
    if (a === 'h-back') { readBenh(); B.ui.discardImgDraft(); if (v === 'benh-edit' && draft && draft.benhId) return openBenh(draft.benhId); tab = v === 'benh-edit' ? 'benh' : v; draft = null; return draw(); }
    if (a === 'h-nhac-new') {
      if (v && draft && draft.kind === 'benh') { const rec = saveBenh(true); if (!rec) return; return openNhac(null, rec.id); }
      return openNhac(null, null);
    }
    if (a === 'h-nhac-edit') { B.ui.discardImgDraft(); return openNhac(v); }
    if (a === 'h-nhac-onoff') { const n = H.nhac.find(k => k.id === v); if (n) { n.tat = !n.tat; save(); B.ui.render(); } return draw(); }
    if (a === 'h-loai' || a === 'h-gio-add' || a === 'h-gio-del' || a === 'h-every' || a === 'h-pickdays' || a === 'h-dow') {
      readNhac();
      if (a === 'h-loai') draft.loai = v;
      if (a === 'h-gio-add') draft.gio.push(draft.gio.length ? u.hm(Math.min(23, u.toH(draft.gio[draft.gio.length - 1] || '08:00') + 4)) : '08:00');
      if (a === 'h-gio-del') draft.gio.splice(+v, 1);
      if (a === 'h-every') draft.days = [];
      if (a === 'h-pickdays' && !draft.days.length) draft.days = [new Date().getDay()];
      if (a === 'h-dow') { const d = +v; draft.days = draft.days.includes(d) ? draft.days.filter(x => x !== d) : draft.days.concat(d); if (!draft.days.length) draft.days = [d]; }
      return drawNhac();
    }
    if (a === 'h-nhac-save') return saveNhac();
    if (a === 'h-nhac-del') { readNhac(); return drawNhac(true); }
    if (a === 'h-nhac-del-ok') return deleteNhac();
    if (a === 'h-ics') {
      const r = icsText();
      if (!r.n) return B.ui.toast('Chưa có lời nhắc nào đang bật');
      B.ui.download('bino-suc-khoe.ics', r.text, 'text/calendar;charset=utf-8');
      return B.ui.toast('Đã tải ' + r.n + ' lời nhắc');
    }
  }
  // Vẽ lại bảng bệnh mà vẫn giữ ảnh đang chọn
  function drawBenhKeep(showDel) { drawBenh(showDel); }

  B.health = {
    load, save, replace, remindersOn, setDone, toggle, dayStrip, imageRefs, icsText, open, act, reset, openJournal,
    get data() { return H; }, ico, benhTen, LOAI
  };
})();
