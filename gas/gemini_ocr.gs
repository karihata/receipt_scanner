const SCRIPT_PROP = PropertiesService.getScriptProperties();

function jsonResponse(obj, statusCode) {
  // Apps ScriptのContentServiceはHTTPステータスを直接指定できないため、JSONのok/errorで返す
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getExpectedToken() {
  return SCRIPT_PROP.getProperty('APP_TOKEN') || '';
}

function getGeminiApiKey() {
  return SCRIPT_PROP.getProperty('GEMINI_API_KEY') || '';
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: 'リクエストボディが空です。' });
    }

    const body = JSON.parse(e.postData.contents);
    const expectedToken = getExpectedToken();
    if (!expectedToken || body.token !== expectedToken) {
      return jsonResponse({ ok: false, error: 'forbidden' });
    }

    const action = body.action || 'append';
    if (action === 'scan') {
      return handleScan(body);
    }
    if (action === 'append') {
      return handleAppend(body);
    }
    return jsonResponse({ ok: false, error: '不明なactionです。' });
  } catch (err) {
    return jsonResponse({ ok: false, error: err && err.message ? err.message : String(err) });
  }
}

function handleAppend(body) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sh.getLastRow() === 0) {
    sh.appendRow(['日付', '店名', '金額', 'メモ', '記録日時']);
  }
  sh.appendRow([
    body.date || '',
    body.store || '',
    Number(body.amount) || 0,
    body.memo || '',
    new Date()
  ]);
  return jsonResponse({ ok: true, result: 'ok' });
}

function handleScan(body) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return jsonResponse({ ok: false, error: 'GAS側のスクリプトプロパティに GEMINI_API_KEY が未設定です。' });
  }

  const base64 = String(body.imageBase64 || '').trim();
  const mimeType = String(body.mimeType || 'image/jpeg').trim();
  if (!base64) {
    return jsonResponse({ ok: false, error: '画像データがありません。' });
  }

  const model = String(body.model || 'gemini-3.5-flash-lite').trim();
  const prompt =
    'これは日本のレシートの写真です。次のJSONだけを返してください。' +
    '{"store":"店名(支店名を含む)","amount":支払合計の整数(税込・円),"date":"YYYY-MM-DD"}。' +
    '合計は「小計」「お預り」「お釣り」ではなく、実際に支払った税込合計です。読み取れない項目は空文字にしてください。';

  const url =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(model) +
    ':generateContent?key=' +
    encodeURIComponent(apiKey);

  const payload = {
    contents: [
      {
        parts: [
          { text: prompt },
          { inline_data: { mime_type: mimeType, data: base64 } }
        ]
      }
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0
    }
  };

  const res = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  const status = res.getResponseCode();
  const rawText = res.getContentText();
  let json;
  try {
    json = JSON.parse(rawText);
  } catch (_) {
    json = null;
  }

  if (status < 200 || status >= 300) {
    const msg = (json && json.error && json.error.message) || ('Gemini APIエラー(' + status + ')');
    return jsonResponse({ ok: false, error: msg });
  }

  const candidateText =
    json &&
    json.candidates &&
    json.candidates[0] &&
    json.candidates[0].content &&
    json.candidates[0].content.parts &&
    json.candidates[0].content.parts[0] &&
    json.candidates[0].content.parts[0].text;

  if (!candidateText) {
    return jsonResponse({ ok: false, error: 'AIから結果が返りませんでした。' });
  }

  const parsed = JSON.parse(candidateText.replace(/```json|```/g, '').trim());
  const amountNum = parseInt(String(parsed.amount || '').replace(/[^\d]/g, ''), 10);

  return jsonResponse({
    ok: true,
    data: {
      store: parsed.store || '',
      amount: isNaN(amountNum) ? '' : amountNum,
      date: /^\d{4}-\d{2}-\d{2}$/.test(parsed.date || '') ? parsed.date : ''
    }
  });
}
function authorizeExternalRequest() {
  UrlFetchApp.fetch('https://generativelanguage.googleapis.com/', {
    muteHttpExceptions: true
  });
}
