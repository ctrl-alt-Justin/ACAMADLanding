/**
 * Acamad inquiry form -> Google Sheet.
 *
 * Paste this into the Apps Script editor of the Google Sheet that should hold the inquiries
 * (Extensions > Apps Script), then deploy it as a Web app. Setup steps: README.md in this folder.
 *
 * Each submission is appended as one row on the "Inquiries" tab. No email notifications are sent.
 */

const SHEET_NAME = 'Inquiries';

// Column order in the sheet: [header, form field name]
const COLUMNS = [
  ['Received',                       '_received'],
  ['Full Name',                      'name'],
  ['Email Address',                  'email'],
  ['Contact Number',                 'phone'],
  ['Organization / Company',         'company'],
  ['Position / Role',                'position'],
  ['Topic',                          'topic'],
  ['What they are looking for',      'description'],
  ['Challenges / Needs',             'challenges'],
  ['Preferred Consultation Date',    'date'],
  ['Preferred Consultation Mode',    'mode'],
  ['How they heard about Acamad',    'referral'],
  ['Additional Notes',               'notes'],
  ['Submitted From',                 'page'],
];

function doPost(e) {
  const p = (e && e.parameter) || {};

  // Spam trap: the hidden "website" field is only ever filled in by bots
  if (p.website) return ok_();

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);   // avoid two simultaneous submissions writing the same row
  try {
    const sheet = getSheet_();
    const row = COLUMNS.map(([, key]) =>
      key === '_received' ? new Date() : clean_(p[key]));
    sheet.appendRow(row);
  } finally {
    lock.releaseLock();
  }
  return ok_();
}

// Opening the web-app URL in a browser just confirms it is live
function doGet() {
  return ContentService.createTextOutput('Acamad inquiry endpoint is running.');
}

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(COLUMNS.map(([header]) => header));
    sheet.getRange(1, 1, 1, COLUMNS.length).setFontWeight('bold').setBackground('#d3dbc9');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// Trim, cap length, and stop text starting with = + - @ from being run as a spreadsheet formula
function clean_(value) {
  let v = String(value == null ? '' : value).trim().slice(0, 5000);
  if (/^[=+\-@]/.test(v)) v = "'" + v;
  return v;
}

function ok_() {
  return ContentService.createTextOutput('ok');
}
