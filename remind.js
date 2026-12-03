/* bino schedule 1.1: Miu nhắc việc khi app đang mở (lịch sắp tới, lời nhắc sức khoẻ, ghi chú đến hạn) */
(function () {
  'use strict';
  const B = window.Bino;
  const u = B.u;
  const MIN = 60000;

  function st() {
    const s = B.state.settings;
    const today = u.ymd(new Date());
    if (s.remindState.day !== today) s.remindState = { day: today, shown: {}, snooze: {} };
    return s.remindState;
  }
  const mins = hhmm => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
  const quote = t => '“' + (t.length > 60 ? t.slice(0, 58) + '…' : t) + '”';

  // 1. Lời nhắc sức khoẻ: nhắc lúc tới giờ, chưa tick thì nhắc lại sau 15 phút, tối đa 3 lần trong 2 tiếng
  function healthCandidate(rs, now) {
    const today = u.ymd(new Date()), nm = nowMin();
    for (const r of B.health.remindersOn(today)) {
      if (r.done) continue;
      const late = nm - mins(r.gio);
      if (late < 0 || late > 120) continue;
      if ((rs.snooze[r.key] || 0) > now) continue;
      const sh = rs.shown[r.key];
      if (sh && (sh.n >= 3 || now - sh.at < 15 * MIN) && !rs.snooze[r.key]) continue;
      const extra = [B.health.benhTen(r.n.benhId), r.n.ghiChu].filter(Boolean).join(', ');
      const text = (sh ? 'Nhắc lại nè {ten}: ' : B.health.ico(r.n) + ' {ten} ơi, ' + r.gio + ' rồi: ') + r.n.ten + (extra ? ' (' + extra + ')' : '') + '.';
      return { key: r.key, text, ms: 60000, actions: [
        { label: 'Xong rồi', primary: true, fn: () => { B.health.setDone(r.key, true); B.ui.render(); B.ui.toast('Giỏi lắm ' + B.state.settings.ten + '!'); } },
        { label: '10 phút nữa', fn: () => { const s = st(); s.snooze[r.key] = Date.now() + 10 * MIN; B.saveSettings(); } }
      ] };
    }
    return null;
  }

  // 2. Lịch sắp tới giờ
  function eventCandidate(rs) {
    const lead = +B.state.settings.remind.lead || 15;
    const t = new Date(), nm = nowMin() / 60;
    const list = B.instancesBetween(t, t).filter(x => !x.allDay && !x.xong && !x.boQua).sort((a, b) => a.s - b.s);
    for (const x of list) {
      const left = Math.round((x.s - nm) * 60);
      if (left <= 0 || left > lead) continue;
      const key = 'ev:' + x.id;
      if (rs.shown[key]) continue;
      const prev = B.ui.firstLine(x.ghiChu);
      const text = 'Còn ' + left + ' phút nữa là tới ' + x.ten + ' (' + u.hm(x.s) + ') đó {ten}.' + (prev ? ' Ghi chú: ' + quote(prev) : '') + (x.anh.length && !prev ? ' Buổi này có ' + x.anh.length + ' ảnh ghi chú.' : '');
      const acts = [{ label: 'Ok', primary: true }];
      if (B.ui.findItem(x.id)) acts.push({ label: 'Xem', fn: () => B.ui.openDetails(x.id) });
      return { key, text, ms: 30000, actions: acts };
    }
    return null;
  }

  // 3. Ghi chú đến hạn: nhắc một lần trong ngày (7h–22h), và thêm một lần trước giờ hạn
  function noteCandidate(rs) {
    const t = new Date(), today = u.ymd(t), tm = u.ymd(u.addDays(t, 1)), old = u.ymd(u.addDays(t, -3));
    const h = t.getHours(), nm = nowMin();
    const lead = +B.state.settings.remind.lead || 15;
    const list = B.instancesBetween(u.addDays(t, -45), u.addDays(t, 45)).filter(x => x.han && !x.xong && !x.boQua && x.han >= old && x.han <= tm)
      .sort((a, b) => (a.han + (a.hanGio || '99')).localeCompare(b.han + (b.hanGio || '99')));
    for (const x of list) {
      const prev = B.ui.firstLine(x.ghiChu) || (x.anh.length ? x.anh.length + ' ảnh' : '');
      const acts = [{ label: 'Biết rồi', primary: true }];
      if (B.ui.findItem(x.id)) acts.push({ label: 'Xem ghi chú', fn: () => B.ui.openDetails(x.id) });
      if (x.han === today && x.hanGio) {
        const left = mins(x.hanGio) - nm;
        const key = 'noteT:' + x.id + ':' + x.han;
        if (left > 0 && left <= lead && !rs.shown[key]) return { key, text: '📝 Còn ' + left + ' phút là tới hạn ghi chú của ' + x.ten + ': ' + quote(prev) + '.', ms: 45000, actions: acts };
      }
      const key = 'note:' + x.id + ':' + x.han;
      if (rs.shown[key] || h < 7 || h >= 22) continue;
      const when = x.han < today ? 'đã quá hạn từ ' + u.short(x.han) : x.han === today ? 'hạn hôm nay' + (x.hanGio ? ' lúc ' + x.hanGio : '') : 'hạn ngày mai' + (x.hanGio ? ' lúc ' + x.hanGio : '');
      return { key, text: '📝 Ghi chú của ' + x.ten + ' ' + when + ': ' + quote(prev) + '.', ms: 45000, actions: acts };
    }
    return null;
  }

  // Trả về true nếu Miu đang (hoặc vừa) nhắc điều gì đó
  function tick() {
    try {
      const s = B.state && B.state.settings;
      if (!s || !s.remind || !s.remind.on || !B.health || !B.ui) return false;
      if (B.isBusyUI && B.isBusyUI()) return false;
      if (document.querySelector('.toast.show')) { setTimeout(tick, 3000); return false; }
      const ph = B.miu.phase();
      if (ph === 'leaving') return false;
      if (ph !== 'hidden' && B.miu.kind() === 'remind') return true;
      const rs = st(), now = Date.now();
      const c = healthCandidate(rs, now) || eventCandidate(rs) || noteCandidate(rs);
      if (!c) return false;
      if (!B.miu.show(c.text, { actions: c.actions, ms: c.ms, kind: 'remind' })) return false;
      const prev = rs.shown[c.key];
      rs.shown[c.key] = { n: (prev ? prev.n : 0) + 1, at: now };
      delete rs.snooze[c.key];
      B.saveSettings();
      if (navigator.vibrate) navigator.vibrate([30, 60, 30]);
      return true;
    } catch (e) { console.error(e); return false; }
  }

  B.remind = { tick };
})();
