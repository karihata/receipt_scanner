const TOKEN = 'rdxmVDrVY5h3srYmcu53';

function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  if (d.token !== TOKEN) {
    return ContentService.createTextOutput('forbidden');
  }
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sh.getLastRow() === 0) {
    sh.appendRow(['日付', '店名', '金額', 'メモ', '記録日時']);
  }
  sh.appendRow([d.date, d.store, d.amount, d.memo, new Date()]);
  return ContentService.createTextOutput('ok');
}
