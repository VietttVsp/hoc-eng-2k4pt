/**
 * Nhận kết quả làm bài từ bản web, ghi vào Google Sheet "KetQua" và lưu thêm 1 file JSON mỗi học viên trong thư mục Drive.
 * Cách dùng: xem HUONG_DAN_WEB.md. Đổi TOKEN cho trùng với web_config.json.
 */
var TOKEN = 'Phanthiet@2004';   // <- ĐỔI
var SHEET_NAME = 'KetQua';
var FOLDER_NAME = 'TiengAnhHangHai_KetQua';          // thư mục Drive chứa file JSON mỗi học viên
var ADMIN_KEY = '835973';                                  // <- ĐẶT mật khẩu quản trị (người phụ trách): sửa bài, chấm NAV, nghe bản thu. KHÔNG đưa vào config.js
var VIEW_KEY = 'Phanthiet@2004';                                   // <- ĐẶT mã xem báo cáo chung của đài (đưa cho các khai thác viên). Chỉ xem được bảng kết quả
var TZ = 'Asia/Ho_Chi_Minh';
var NAV_FOLDER_NAME = 'TiengAnhHangHai_NAV';         // thư mục Drive chứa bản thu NAV
var SECTIONS = ['distress', 'spelling', 'termsets', 'daily', 'scenarios', 'tests', 'reviews', 'schedule', 'nav', 'presentation','roster'];

// Lịch kiểm tra quý: PHẢI trùng với data/lich.json của phần mềm (mặc định ngày 8-10 các tháng 3, 6, 9, 12).
var TEST_KIND = 'Kiểm tra quý';
var TEST_MODE = 'schedule';                          // 'schedule' = theo lịch; 'open' = luôn mở (thử nghiệm); 'closed' = đóng
var TEST_MONTHS = [3, 6, 9, 12];
var OPEN_DAY = 8, CLOSE_DAY = 10;
var HEADER = ['id', 'time', 'name', 'kind', 'title', 'correct', 'total', 'passed', 'source', 'detail', 'v'];

function isAdmin_(k) { return !!ADMIN_KEY && k === ADMIN_KEY; }
function canView_(k) { return isAdmin_(k) || (!!VIEW_KEY && k === VIEW_KEY); }
function deny_() { Utilities.sleep(800); return out_({ ok: false, error: 'key' }); }   // chậm lại để khó dò mật khẩu

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action === 'content') {            // nội dung bài do quản trị sửa trên web (công khai, giống data.js)
    var c = readContent_();
    return out_({ ok: true, content: c, updated: c._updated || '' });
  }
  if (p.action === 'results') {            // bảng kết quả cả đài (cần ADMIN_KEY hoặc VIEW_KEY)
    if (!canView_(p.key)) return deny_();
    var sh = sheet_(), n = sh.getLastRow();
    var rows = n > 1 ? sh.getRange(2, 1, n - 1, HEADER.length).getValues() : [];
    var recs = rows.map(function (r) {
      var o = {};
      HEADER.forEach(function (h, i) {
        o[h] = (r[i] instanceof Date) ? Utilities.formatDate(r[i], TZ, 'yyyy-MM-dd HH:mm') : r[i];   // Sheet tự đổi chuỗi ngày thành Date
      });
      return o;
    });
    return out_({ ok: true, records: recs });
  }
  if (p.action === 'navaudio') {           // nghe bản thu NAV (chỉ quản trị)
    if (!isAdmin_(p.key)) return deny_();
    try {
      var f = DriveApp.getFileById(String(p.file).replace(/[^\w\-]/g, ''));
      return out_({ ok: true, mime: f.getMimeType(), data: Utilities.base64Encode(f.getBlob().getBytes()) });
    } catch (err) { return out_({ ok: false, error: 'khong-thay-file' }); }
  }
  return out_({ ok: true, message: 'Dịch vụ nhận kết quả đang chạy' });
}

function contentFile_(create) {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('CONTENT_ID');
  if (id) { try { return DriveApp.getFileById(id); } catch (x) {} }
  if (!create) return null;
  var folders = DriveApp.getFoldersByName(FOLDER_NAME);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(FOLDER_NAME);
  var f = folder.createFile('content.json', '{}', MimeType.PLAIN_TEXT);
  props.setProperty('CONTENT_ID', f.getId());
  return f;
}
function readContent_() {
  var f = contentFile_(false);
  if (!f) return {};
  try { return JSON.parse(f.getBlob().getDataAsString()); } catch (x) { return {}; }
}

// Thời điểm làm bài (theo máy học viên) hoặc thời điểm nhận (theo máy chủ) phải nằm trong cửa sổ mở bài.
function inWindow_(dateStr) {
  if (TEST_MODE === 'open') return true;
  if (TEST_MODE === 'closed') return false;
  var m = Number(dateStr.substring(5, 7)), d = Number(dateStr.substring(8, 10));
  return TEST_MONTHS.indexOf(m) >= 0 && d >= OPEN_DAY && d <= CLOSE_DAY;
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var body = JSON.parse(e.postData.contents);
    if (body.action === 'save_content') return saveContent_(body);
    if (body.action === 'grade') return grade_(body);
    if (body.token !== TOKEN) return out_({ ok: false, error: 'token' });
    if (body.action === 'nav_upload') return navUpload_(body.record || {});
    var r = body.record || {};
    if (!r.id || !r.name || !r.title) return out_({ ok: false, error: 'thiếu dữ liệu' });
    // làm sạch dữ liệu nhận từ mạng: giới hạn độ dài, chặn công thức (=, +, -, @ ở đầu ô)
    r.id = clean_(r.id, 40); r.name = clean_(r.name, 60); r.kind = clean_(r.kind, 40);
    r.title = clean_(r.title, 120); r.time = clean_(r.time, 20); r.source = clean_(r.source || 'web', 10);
    r.correct = Number(r.correct) || 0; r.total = Number(r.total) || 0;
    if (r.passed !== undefined) r.passed = (r.passed === true);
    r.v = clean_(r.v || '', 12);
    r.detail = Array.isArray(r.detail) ? JSON.stringify(r.detail).substring(0, 2000) : '';

    var sh = sheet_();
    var ids = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().flat() : [];
    if (ids.indexOf(r.id) >= 0) return out_({ ok: true, duplicate: true });   // gửi lại không bị trùng

    if (r.kind === TEST_KIND) {
      var nowStr = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
      if (!inWindow_(r.time) && !inWindow_(nowStr)) return out_({ ok: false, error: 'ngoai-thoi-gian' });
      // mỗi người một lần cho mỗi bài kiểm tra (so tên không phân biệt hoa thường)
      var last = sh.getLastRow();
      if (last > 1) {
        var vals = sh.getRange(2, 3, last - 1, 3).getValues();   // name, kind, title
        for (var i = 0; i < vals.length; i++) {
          if (String(vals[i][0]).toLowerCase() === r.name.toLowerCase() && vals[i][1] === TEST_KIND && vals[i][2] === r.title)
            return out_({ ok: false, error: 'da-nop' });
        }
      }
    }
    sh.appendRow([r.id, r.time, r.name, r.kind, r.title, r.correct, r.total,
                  r.passed === undefined ? '' : r.passed, r.source || 'web', r.detail, r.v]);
    saveJson_(r);
    return out_({ ok: true });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function saveContent_(b) {
  if (!isAdmin_(b.key)) return deny_();
  if (SECTIONS.indexOf(b.section) < 0) return out_({ ok: false, error: 'muc-khong-hop-le' });
  var text = JSON.stringify(b.value);
  if (text.length > 900000) return out_({ ok: false, error: 'qua-lon' });
  var c = readContent_();
  c[b.section] = b.value;
  c._updated = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  contentFile_(true).setContent(JSON.stringify(c));
  return out_({ ok: true, updated: c._updated });
}

function navUpload_(r) {
  r.id = clean_(r.id, 40); r.name = clean_(r.name, 60); r.title = clean_(r.title, 120); r.time = clean_(r.time, 20);
  var mime = String(r.mime || 'audio/webm').replace(/[^\w\/\-\.\+]/g, '').substring(0, 40);
  if (!r.id || !r.name || !r.title || !r.audio) return out_({ ok: false, error: 'thieu-du-lieu' });
  if (String(r.audio).length > 9000000) return out_({ ok: false, error: 'file-qua-lon' });
  var sh = sheet_();
  var ids = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().flat() : [];
  if (ids.indexOf(r.id) >= 0) return out_({ ok: true, duplicate: true });
  var folders = DriveApp.getFoldersByName(NAV_FOLDER_NAME);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(NAV_FOLDER_NAME);
  var ext = mime.indexOf('mp4') >= 0 ? 'm4a' : mime.indexOf('ogg') >= 0 ? 'ogg' : mime.indexOf('wav') >= 0 ? 'wav' : 'webm';
  var fname = r.name.replace(/[^\w\-]+/g, '_') + '_' + r.time.replace(/[^\d]/g, '') + '.' + ext;
  var file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(r.audio), mime, fname));
  var detail = JSON.stringify([{ file: file.getId(), mime: mime, name: fname }]);
  sh.appendRow([r.id, r.time, r.name, 'Thu âm NAV', r.title, 0, 0, '', 'web', detail, clean_(r.v || '', 12)]);
  return out_({ ok: true, file: file.getId() });
}

function grade_(b) {
  if (!isAdmin_(b.key)) return deny_();
  var name = clean_(b.name, 60), title = clean_(b.title, 120);
  var score = Math.max(0, Math.min(100, Number(b.score) || 0));
  if (!name || !title) return out_({ ok: false, error: 'thieu-du-lieu' });
  var time = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
  var passed = b.passed === true;
  var detail = JSON.stringify([{ title: 'Nhận xét', note: clean_(b.note || '', 300) }]);
  sheet_().appendRow(['g' + new Date().getTime().toString(36), time, name, 'Thu âm NAV', title, score, 100, passed, 'web', detail, '']);
  return out_({ ok: true });
}

function sheet_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID'), ss;
  if (id) { ss = SpreadsheetApp.openById(id); }
  else {
    ss = SpreadsheetApp.create('Tieng Anh Hang Hai - Ket qua');
    props.setProperty('SHEET_ID', ss.getId());
  }
  var sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.getSheets()[0]; sh.setName(SHEET_NAME);
    sh.appendRow(HEADER);
    sh.setFrozenRows(1);
    sh.getRange('B:B').setNumberFormat('@');   // cột time giữ nguyên dạng chữ
  } else if (sh.getRange(1, 1, 1, HEADER.length).getValues()[0].join() !== HEADER.join()) {
    sh.getRange(1, 1, 1, HEADER.length).setValues([HEADER]);   // nâng cấp bảng cũ (thêm cột detail, v)
  }
  return sh;
}

// Mỗi học viên một file JSON cùng định dạng với phần mềm (có thể chép vào data/results của phần mềm)
function saveJson_(r) {
  var folders = DriveApp.getFoldersByName(FOLDER_NAME);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(FOLDER_NAME);
  var fname = r.name.replace(/[^\w\-]+/g, '_') + '.json';
  var files = folder.getFilesByName(fname), data, file;
  if (files.hasNext()) { file = files.next(); data = JSON.parse(file.getBlob().getDataAsString()); }
  else { data = { username: r.name, sessions: [], terms: {} }; }
  var rec = { time: r.time, kind: r.kind, title: r.title, correct: r.correct, total: r.total };
  if (r.passed !== undefined) rec.passed = r.passed;
  if (r.detail) rec.detail = JSON.parse(r.detail);
  data.sessions.push(rec);
  var text = JSON.stringify(data, null, 1);
  if (file) file.setContent(text); else folder.createFile(fname, text, MimeType.PLAIN_TEXT);
}

function clean_(v, max) {
  v = String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().substring(0, max);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
