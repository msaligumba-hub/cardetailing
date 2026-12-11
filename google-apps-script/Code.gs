/**
 * KARMAN DETAILING — Google Sheets + Google Calendar sync
 * Paste this into Extensions → Apps Script of the bookings Google Sheet.
 * 1) Change the two keys below.  2) Run setup() once.  3) Deploy as a Web app (Anyone).
 */
const SUBMIT_TOKEN = 'kd-a69f04c79872'; // must match CONFIG.token at the top of index.html
const STAFF_KEY    = 'change-this-key'; // staff enter this in Studio → Google sync (keep it private)
const TZ       = 'Asia/Kolkata';
const SHEET    = 'Bookings';
const CAL_NAME = 'Karman Detailing Bookings';
const STATUSES = ['Confirmed', 'In progress', 'Completed', 'Cancelled'];
const COLS = ['Booking ID','Date','Time','Status','Name','Mobile','Car','Car type','Reg no','Services',
  'Subtotal (₹)','GST %','GST (₹)','Total (₹)','Price is "from"','Source','Notes','Created','Updated','Slot clash','Event ID','Data'];
const C = { status: 4, event: COLS.length - 1, data: COLS.length };   // 1-based column numbers

/** Run once from the editor: creates the sheet layout and the calendar. */
function setup() {
  sheet_();
  const c = cal_();
  Logger.log('Ready. Calendar: ' + c.getName() + ' (' + c.getId() + ')');
}

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET);
  if (!sh) {
    sh = ss.insertSheet(SHEET);
    sh.getRange('B:C').setNumberFormat('@');
    sh.getRange('F:F').setNumberFormat('@');
    sh.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold')
      .setBackground('#0b0c10').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.getRange(2, C.status, 2000, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build());
    sh.hideColumns(C.event, 2);
  }
  return sh;
}

function cal_() {
  const p = PropertiesService.getScriptProperties();
  const id = p.getProperty('CAL_ID');
  let c = id ? CalendarApp.getCalendarById(id) : null;
  if (!c) {
    c = CalendarApp.createCalendar(CAL_NAME, { timeZone: TZ, color: CalendarApp.Color.RED });
    p.setProperty('CAL_ID', c.getId());
  }
  return c;
}

const out_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

/** Reads every booking row → { id: {row, data, status, event} } */
function rows_() {
  const sh = sheet_();
  const last = sh.getLastRow();
  const m = {};
  if (last < 2) return m;
  const v = sh.getRange(2, 1, last - 1, COLS.length).getValues();
  v.forEach((r, i) => {
    if (!r[0]) return;
    let d = {};
    try { d = JSON.parse(r[C.data - 1] || '{}'); } catch (e) {}
    m[r[0]] = { row: i + 2, data: d, status: String(r[C.status - 1] || d.status || ''), event: r[C.event - 1] };
  });
  return m;
}

const COLORS = { 'Confirmed': CalendarApp.EventColor.BLUE, 'In progress': CalendarApp.EventColor.YELLOW,
  'Completed': CalendarApp.EventColor.GREEN, 'Cancelled': CalendarApp.EventColor.GRAY };
const inr_ = n => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');

/** Writes one booking to the sheet and creates/updates its calendar event. */
function write_(b, ex) {
  const sh = sheet_();
  const c = cal_();
  const svcs = (b.svcs || []).map(s => s.n).join(' + ');
  const start = Utilities.parseDate(b.date + ' ' + b.time, TZ, 'yyyy-MM-dd HH:mm');
  const end = new Date(start.getTime() + (end_(b) - t2m_(b.time)) * 60000);
  const tag = b.status === 'Cancelled' ? '[CANCELLED] ' : b.clash ? '[SLOT CLASH] ' : b.status === 'Completed' ? '[DONE] ' : '';
  const title = tag + b.id + ' · ' + b.car + ' · ' + svcs;
  const desc = [
    'Customer: ' + b.name + '  (+91 ' + b.phone + ')',
    'Car: ' + b.car + ' (' + b.type + ') — ' + b.reg,
    'Services: ' + svcs,
    'Total: ' + (b.from ? 'from ' : '') + inr_(b.tot) + ' incl. ' + b.gst + '% GST',
    'Status: ' + b.status,
    b.notes ? 'Notes: ' + b.notes : '',
    'WhatsApp: https://wa.me/91' + b.phone
  ].filter(Boolean).join('\n');

  let ev = null;
  if (ex && ex.event) { try { ev = c.getEventById(ex.event); } catch (e) {} }
  if (!ev) ev = c.createEvent(title, start, end, { description: desc });
  else { ev.setTitle(title); ev.setTime(start, end); ev.setDescription(desc); }
  try { ev.setColor(COLORS[b.status] || CalendarApp.EventColor.RED); } catch (e) {}

  const now = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  const created = b.created ? Utilities.formatDate(new Date(b.created), TZ, 'yyyy-MM-dd HH:mm') : now;
  const row = [b.id, b.date, b.time, b.status, b.name, String(b.phone), b.car, b.type, b.reg, svcs,
    Number(b.sub) || 0, Number(b.gst) || 0, Math.round(Number(b.gstAmt) || 0), Math.round(Number(b.tot) || 0),
    b.from ? 'Yes' : '', b.src || 'App', b.notes || '', created, now, b.clash ? 'YES' : '', ev.getId(), JSON.stringify(b)];
  const r = ex ? ex.row : sh.getLastRow() + 1;
  sh.getRange(r, 1, 1, COLS.length).setValues([row]);
  return { row: r, data: b, status: b.status, event: ev.getId() };
}

/* ---- Bay capacity: a booking holds a bay from its start time until its end time ---- */
const t2m_ = t => { const p = String(t).split(':'); return Number(p[0]) * 60 + Number(p[1]); };
const settings_ = () => { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('SETTINGS') || 'null'); } catch (e) { return null; } };
const end_ = d => d.end ? t2m_(d.end) : t2m_(d.time) + (Number(d.len) || 60);
/** Most cars in the bays at the same moment between S and E on that date (ignores cancelled bookings). */
function peak_(m, date, S, E, skipId) {
  const iv = [];
  Object.keys(m).forEach(id => { const d = m[id].data; if (id === skipId || d.date !== date || m[id].status === 'Cancelled') return; iv.push([t2m_(d.time), end_(d)]); });
  const pts = [S].concat(iv.map(x => x[0]).filter(p => p > S && p < E));
  let best = 0; pts.forEach(p => { const c = iv.filter(x => x[0] <= p && x[1] > p).length; if (c > best) best = c; });
  return best;
}
const bays_ = b => { const s = settings_(); return Number((s && s.bays) || b.bays || 1); };
/** Busy times from today on, by date: [[bookingId, startMin, endMin], ...] — no customer details. */
function busy_(m) {
  const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), s = {};
  Object.keys(m).forEach(id => { const d = m[id].data; if (m[id].status === 'Cancelled' || !d.date || d.date < today) return;
    (s[d.date] = s[d.date] || []).push([id, t2m_(d.time), end_(d)]); });
  return s;
}
const valid_ = b => b && /^KD-[A-Z0-9]{4,8}$/.test(b.id) && /^\d{4}-\d{2}-\d{2}$/.test(b.date) && /^\d{2}:\d{2}$/.test(b.time);

function doGet(e) {
  try {
    const p = e.parameter || {};
    const a = p.action || 'ping';
    if (a === 'ping') return out_({ ok: true });

    if (a === 'slots') {             // public: busy times only, no customer details
      return out_({ ok: true, slots: busy_(rows_()), settings: settings_() });
    }

    if (a === 'status') {            // public: status of the booking IDs a customer already holds
      const m = rows_(), r = {};
      String(p.ids || '').split(',').slice(0, 50).forEach(id => { if (m[id]) r[id] = m[id].status; });
      return out_({ ok: true, status: r });
    }

    if (a === 'list') {              // staff only: every booking
      if (p.key !== STAFF_KEY) return out_({ ok: false, error: 'Wrong staff key' });
      const lock = LockService.getScriptLock(); lock.waitLock(20000);
      try {
        const m = rows_();
        // Status changed by hand in the sheet → update the calendar too
        Object.keys(m).forEach(id => {
          const x = m[id];
          if (x.status && x.data.status !== x.status && STATUSES.indexOf(x.status) > -1) {
            x.data.status = x.status; x.data.upd = Date.now();
            m[id] = write_(x.data, x);
          }
        });
        return out_({ ok: true, bookings: Object.keys(m).map(id => m[id].data),
          calendar: cal_().getId(), sheet: SpreadsheetApp.getActiveSpreadsheet().getUrl() });
      } finally { lock.releaseLock(); }
    }
    return out_({ ok: false, error: 'Unknown action' });
  } catch (err) { return out_({ ok: false, error: String(err) }); }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const body = JSON.parse(e.postData.contents);
    const staff = body.key === STAFF_KEY;
    if (body.action === 'settings') {      // studio prices & hours, shared with every customer phone
      if (!staff) return out_({ ok: false, error: 'Wrong staff key' });
      const s = body.settings || {}, keep = {};
      ['open', 'close', 'len', 'bays', 'off', 'gst', 'wa', 'prices'].forEach(k => { if (s[k] !== undefined) keep[k] = s[k]; });
      PropertiesService.getScriptProperties().setProperty('SETTINGS', JSON.stringify(keep));
      return out_({ ok: true });
    }
    if (body.action === 'book') {          // customer booking: confirmed only if a bay is free for the whole time
      if (!staff && body.token !== SUBMIT_TOKEN) return out_({ ok: false, error: 'Not allowed — check the app token' });
      const b = body.booking;
      if (!valid_(b)) return out_({ ok: false, error: 'Bad booking' });
      const m = rows_();
      if (m[b.id]) return out_({ ok: true, saved: [b.id] });                    // already saved (a retry)
      const S = t2m_(b.time), E = end_(b);
      if (peak_(m, b.date, S, E) >= bays_(b)) return out_({ ok: true, full: true, slots: busy_(m) });
      b.status = 'Confirmed'; delete b.clash;
      m[b.id] = write_(b, null);
      return out_({ ok: true, saved: [b.id], slots: busy_(m) });
    }
    if (!staff && body.token !== SUBMIT_TOKEN) return out_({ ok: false, error: 'Not allowed — check the app token' });
    const m = rows_(), saved = [], clash = [];
    (body.bookings || []).slice(0, 200).forEach(b => {
      if (!valid_(b)) return;
      const ex = m[b.id];
      if (ex) {
        if (staff) {
          if ((Number(b.upd) || 0) >= (Number(ex.data.upd) || 0)) m[b.id] = write_(b, ex);
        } else if (b.status === 'Cancelled' && String(b.phone) === String(ex.data.phone) && ex.status === 'Confirmed') {
          m[b.id] = write_(Object.assign({}, ex.data, { status: 'Cancelled', upd: Date.now() }), ex);
        }
        saved.push(b.id);
        return;
      }
      // New booking sent later (studio walk-in made offline): keep it, but flag it if the bays were already full
      if (b.status !== 'Cancelled' && peak_(m, b.date, t2m_(b.time), end_(b)) >= bays_(b)) { b.clash = 1; clash.push(b.id); }
      if (!staff) b.status = b.status === 'Cancelled' ? 'Cancelled' : 'Confirmed';
      m[b.id] = write_(b, null);
      saved.push(b.id);
    });
    return out_({ ok: true, saved: saved, clash: clash });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally { lock.releaseLock(); }
}
