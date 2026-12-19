# レシート記録（receipt_scanner）

スマホのカメラや画像からレシートを読み取り、ブラウザ（`localStorage`）に記録・CSV出力しつつ、Google Apps Script（GAS）経由で Gemini API 読み取りと Google スプレッドシートへの追記を行う Web アプリです。

公開URL: `https://karihata.github.io/receipt_scanner/`

## 特徴

* **2つの読み取りモード**
  * **Gemini API 経由 GAS**: GAS 側のスクリプトプロパティに API キーを保管するため、ブラウザのソースや `localStorage` にキーを置かずに読み取れます（デフォルトモデル: `gemini-3.5-flash-lite`）。
  * **端末内 OCR（Tesseract.js）**: API キーなしで `jpn+eng` によるオフライン寄りの読み取りが可能（初回のみ言語データ取得に時間がかかります）。
* **記録管理・エクスポート**
  * 日付・支払金額（円）・店名・メモ（任意）の確認・編集・削除・合計計算
  * BOM付き UTF-8 CSV ダウンロード（`receipts-YYYY-MM-DD.csv`）
  * ダークモード対応（`prefers-color-scheme`）、iOS Safari の日付入力枠はみ出し対策済み
* **合言葉認証（`APP_TOKEN`）**
  * `POST` リクエストごとにトークンを照合し、不正な呼び出しを拒否します。

## 構成

```
receipt_scanner/
├── index.html      # フロントエンド単一ファイル（UI・localStorage・OCR・GAS連携）
└── README.md       # 本ドキュメント

Google スプレッドシート / Apps Script 側:
├── コード.gs / gemini_ocr.gs   # doPost（action: "scan" / "append"）
└── appsscript.json             # タイムゾーン・V8・Webアプリ設定
```
