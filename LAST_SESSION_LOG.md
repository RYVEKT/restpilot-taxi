# RestPilot v2 セッションログ（LAST_SESSION_LOG）

このファイルはセッションごとの作業内容・検証結果・状態を残す**追記式**のログです。過去の記録は消さず、新しいセッションは先頭（または「現在の状態」の直後）に追加し、冒頭の「現在の状態」「未解決事項」を最新化します。

---

## 現在の状態（2026-12-18 時点）

- **リポジトリ**: `restpilot-v2`（private: `ryumakojima/restpilot-v2`）
- **ブランチ / HEAD**: `main` 相当、`3430956`（Initial RestPilot v2 experiment: Expo app + FastAPI backend）の上に**未コミット変更あり**。コミット・Push はユーザー承認前なので未実施。
- **動作確認**:
  - バックエンド: `pytest -q` → **102 passed, 1 warning**（test_api 66 / test_planner 12 / test_traffic 24）
  - モバイル: `npm run typecheck` 合格、`npm test` → **7 passed**
  - Web 静的ビルド: `npm run export:web` 成功。Playwright による画面スクリーンショット・コンソールエラー確認済み（エラー 0、一時スクリプト）
  - 環境: Python 3.11.9（`.venv` はリポジトリルート）、Node.js v24.19.0 / npm 11.17.0
- **DB**: `backend/restpilot.db` はクリーンなシード状態に戻し済み（企業=1 ドライバー=2 計画=1 休憩記録=1、サンプル計画は `demo-02` のみ）。Git 無視対象。
- **サーバー**: バックエンド・Web 静的サーバーとも停止済み。
- **ドキュメント**: `READMEAI.txt`、`docs/SPEC.md`、`LAST_SESSION_LOG.md`、`PROBLEMS.md`、`docs/README.md`、`README.md`、`docs/how-to-use.md`、`docs/vehicle-linked-evolution.md`、`docs/restpilot-v2-spec-proposal-poc.pdf`（2026-12-18 更新）、`docs/restpilot-v2-research.xlsx` を整備済み。
- **既知の問題**: `PROBLEMS.md` に P-01〜P-17 を記録。うち P-01〜P-03（オンライン／オフライン planner の細部差異）、P-04（DB マイグレーションなし）、P-13（`.env` 自動読込なし）などは未解決（ドキュメントは実態に合わせて修正済み）。

## 未解決事項・次の優先順位

1. **planner 差異の統一（P-01〜P-03）**: 日付跨ぎの `delivery_conflict`、`H:MM` 許容、`replan` 時の `delivery_conflict`／理由文をバックエンドかオフラインのどちらかに統一し、境界ケースのテストを追加する。
2. **本番相当の基盤設計**: 認証・テナント分離・監査ログ（P-05）、DB マイグレーション（P-04）、運行日・日付跨ぎ（P-08）を設計・実装する。それまでローカル専用（`127.0.0.1`）を維持し、インターネットに公開しない。
3. **実テレマティクス／デジタコ連携（P-06, P-07, P-15）**: 1〜2 社・2〜3 台の実証パートナーを想定し、車両データの取得経路（テレマティクス API／デジタコ CSV・API／ゲートウェイ）を確認する。休憩検知の判定ロジックと `recorded_via` のサーバー検証を設計する。車両割当の 1:1 固定（P-15）の解除も検討する。
4. **Health Connect 実機確認**: Android の開発ビルドで b.ring G2 の睡眠データを端末内取得（`react-native-health-connect`）。健康データは端末外に出さない。
5. **TomTom 実キーでの動作確認（P-10, P-17）**: 無料枠・料金・利用規約を一次情報で確認。1 回の ETA 取得で 2 リクエスト消費すること、固定座標、`scenario_delay` 無視を把握した上で検証する。
6. **一次情報の確認（P-17）**: 料金・法規・外部データ（TomTom、JARTIC、NEXCO 中日本、b.ring、デジタコ各社、改善基準告示、駐車場・休憩施設、KPI 前提）を公式情報・契約窓口で確認し、`docs/restpilot-v2-research.xlsx` を更新する。専門家（法務・労務）の確認が必要。
7. **テスト拡充（P-11）**: オフライン実装の単体テスト、画面のコンポーネントテスト、E2E（Playwright 等）をリポジトリ内に追加する。
8. **ユーザー承認後**: 未コミット変更のコミットと Push（`ryumakojima` アカウントを使用）。

---

## 2026-12-17〜18 セッション

### 目的

1. RestPilot v2 に車両（車台）・センサー連携を追加する（バックエンド・モバイル・UI）。
2. 提案資料（PDF）と調査試算（Excel）を作成する。
3. 仕様書・使い方・AI 引き継ぎ・問題一覧・セッションログを日本語で整備する。

### 実施内容

#### 1. バックエンド: 車両（車台）・センサー連携

- `Vehicle` モデルを追加（`backend/app/models.py`）: 車両 ID、会社、割当ドライバー（1:1 一意）、車種・ナンバー・車台番号・車両寸法・積載量・冷凍機有無、モックセンサー列（`captured_at`, `location_label`, `stop_id`, `speed_kmh`, `ignition_on`, `parking_brake`, `parked_since`, `odometer_km`, `reefer_on`, `parking_observation`, `rest_detected_start_time`, `rest_detected_end_time`, `rest_detected_stop_id`）。
- `Plan.vehicle_id`（保存時の割当車両スナップショット）、`RestRecord.recorded_via`（`manual` / `vehicle_sensor`）を追加。
- デモ車両 2 台をシード（`backend/app/seed.py`）:
  - `veh-01`: 大型ウイングトラック、品川 100 あ 12-34、`RP2-DEMO-0001`、8.5m / 3.4m / 10,000kg、冷凍機なし、ドライバー `demo-01`。B 地点付近で停車中、検知休憩 B 08:50〜09:50。
  - `veh-02`: 中型冷凍トラック、静岡 200 い 56-78、`RP2-DEMO-0002`、6.2m / 3.1m / 4,000kg、冷凍機あり、ドライバー `demo-02`。A 地点付近で停車中、検知休憩 A 07:25〜08:25。
- API: `GET /api/me/vehicle` を追加。`POST /api/plans` は保存時に割当車両を紐付け、履歴・配車概要に車両概要を含める。
- `POST /api/rests` は `recorded_via` を受け取って保存。`POST /api/plans` は同じ入力で提案を再計算（クライアントの提案結果を信用しない）。
- 車両データは運行管理用の合成データのみ（睡眠・健康データは含めない）。全リクエストスキーマは `extra="forbid"` を維持。

#### 2. モバイル / UI 刷新

- デザイン方針: オフホワイト背景（`#F8F7F2`）、near-black 文字（`#1B1B18`）、アクセント緑 1 色（`#2F6B50`）、広い余白、細い境界線、影なし、ダークモードなし、日本語 UI、マーケティング調の誇張なし。
- 共通コンポーネント `mobile/src/components/VehicleCard.tsx` を追加（車両・車台・センサー・冷凍機・駐車場観測の表示）。
- `mobile/src/app/index.tsx`: ロール選択のホーム画面。起動時に `checkHealth()`。
- `mobile/src/app/driver.tsx`:
  - `VehicleCard` → `01` 出発前の状態（体調チェック、睡眠の手入力／デモ自動値。端末内のみ）→ `02` 運行条件 → `03` 休憩の提案 → `04` 実績の記録 → `05` 履歴（保存前は `04`）。
  - 体調チェック未選択のあいだは `02` 以降をロック表示。`不安がある` は計画作成不可の案内のみ表示（`02` 以降は非表示）。`問題ない` で `02` 以降を表示。
  - 提案 UI: `ok` はおすすめ地点・駐車場確認バッジ・ルート図（`RouteStrip`）・休憩時間帯・休憩分数・到着予定・出発時刻、理由文の先頭 2 件、選択以外の代替候補を表示。`replan` は全理由・全代替候補を表示し、保存ボタンを出さない。
  - 車両センサーの検知休憩が計画地点と一致する場合のみ「この記録を反映する」ボタンを表示し、`recorded_via="vehicle_sensor"` で保存。チェックを外すと `manual`。
  - 履歴から未記録計画の実績を記録可能。履歴には計画の `記録済み` / `予定` バッジ。
- `mobile/src/app/fleet.tsx`: 配車ダッシュボード。ドライバー数・車両（車台）数・保存プラン数・実績記録数、車両概要、計画・実績の一覧。健康データは表示しない。PC 幅（820px 以上）で 2 カラム。
- `mobile/src/components/RouteStrip.tsx`: 出発 → A(20) → B(50) → C(85) → 到着(140) のルート図。選択地点を強調。
- `mobile/src/lib/theme.ts` / `ui.tsx` を刷新。
- オフライン時は `mobile/src/lib/offline.ts` のメモリ内モックで動作（永続化・同期なし）。

#### 3. ドキュメント整備

- `docs/SPEC.md` を新規作成（仕様書）。実装との照合の結果、`.env` 自動読込の誤り、TomTom の遅れ計算の丸め、画面の細部（理由文の表示件数、未選択時のロック表示範囲、履歴セクション番号など）を修正。
- `PROBLEMS.md` を新規作成（P-01〜P-17）。今回の調査で見つかった問題・制約・要確認事項を、場所・影響・対応方針付きで記録。
- `READMEAI.txt` を新規作成（AI 引き継ぎ用の入口・不変条件・コマンド・注意点・ファイル構成）。
- `LAST_SESSION_LOG.md`（本ファイル）を作成。
- `docs/README.md` とルート `README.md` のドキュメント一覧に新しい文書へのリンクを追加。
- `docs/how-to-use.md`・`README.md`・`backend/.env.example` の `.env` に関する誤った案内を修正（`.env` は自動読込されない。環境変数は OS / PowerShell で設定する）。
- `docs/restpilot-v2-spec-proposal-poc.pdf` を 2026-12-18 時点の内容に更新（`.env` の注記、ドキュメント一覧、テスト件数、日付）。再生成スクリプトはリポジトリ外の一時フォルダ（`C:\Users\kojim\AppData\Local\Temp\opencode\make_restpilot_pdf.py`）。
- `docs/restpilot-v2-research.xlsx` は 6 シート（はじめに／調査項目／デモシナリオ／車両連携ロードマップ／料金試算（仮説）／出典・確認先）。Excel COM で再計算し、数式エラー 0 を確認済み（生成スクリプトはリポジトリ外）。

#### 4. 画面確認

- `npm run export:web` で静的ビルドし、ローカル HTTP サーバーとバックエンドを起動して Playwright でスクリーンショットを取得。コンソールエラーなし。
- 確認スクリプトはリポジトリ外の一時フォルダ（`C:\Users\kojim\AppData\Local\Temp\opencode\shoot-restpilot.cjs`）。確認後、サーバーを停止し DB をクリーンなシード状態に戻した。

### 検証コマンドと結果（2026-12-18 実施）

```powershell
# バックエンド
Set-Location backend
..\.venv\Scripts\python.exe -m pytest -q
# -> 102 passed, 1 warning
#    内訳: tests/test_api.py 66 / tests/test_planner.py 12 / tests/test_traffic.py 24
#    警告は Starlette/httpx の既知の非推奨警告

# モバイル
Set-Location ..\mobile
npm.cmd run typecheck
# -> 合格（エラーなし）
npm.cmd test
# -> 7 passed（src/lib/planner.test.ts）
npm.cmd run export:web
# -> 成功（mobile/dist に出力）
```

- 環境: Python 3.11.9、Node.js v24.19.0、npm 11.17.0。
- 補足: PowerShell の既定文字コード（cp932）では日本語を含む Python スクリプトの出力が化けるため、日本語を含むスクリプトは UTF-8 で保存し `python -X utf8` で実行した。

### 決定事項（このセッションで固定したもの）

- 提案ルール: 閾値 = 目標休憩時間 − 早めの休憩 − 渋滞の遅れ。候補は「閾値以内」かつ「駐車場が `available`」。対象の中から最も遅い地点を選び、なければ `replan`。休憩分数は自動変更しない。納品期限超過は警告のみで選択を変えない。バックエンドの `planner.py` を正とする。
- 交通プロバイダーは抽象化し、既定はモック。TomTom は `TRAFFIC_PROVIDER=tomtom` + `TOMTOM_API_KEY` のときのみ使用し、キー未設定・失敗時は 503（モックへ黙ってフォールバックしない）。
- プライバシー境界: 睡眠・体調などの健康データは端末内のみ。API／DB に送らない。リクエストスキーマは `extra="forbid"` を維持。
- 車両データは運行管理用の合成データのみ。休憩検知はモック（シード固定値）。
- 既存の `../restpilot`（旧 v1）には触れない。
- コミット・Push はユーザー承認前に行わない。Push 時は `ryumakojima` アカウントのみ使用。

### このセッションで未解決のまま残したこと

- `docs/SPEC.md` が挙げる実装上の問題は `PROBLEMS.md` を参照。特に:
  - P-01〜P-03: バックエンドとオフラインの planner 差異
  - P-04: DB マイグレーションなし
  - P-05: デモ認証（なりすまし可能）、CORS 既定 `*`、監査・レート制限なし
  - P-06: 休憩検知の判定ロジック未実装（シード固定値）
  - P-07: `recorded_via` をサーバーが検証しない
  - P-08: 運行日・日付の概念がなく、日付跨ぎ休憩と別日の重複判定に対応できない
  - P-09: オフラインはメモリのみ
  - P-10: TomTom の 2 リクエスト消費・固定座標・`scenario_delay` 無視
  - P-11: オフライン・UI・E2E の自動テストなし
  - P-12: 計画に保存しない入力がある
  - P-13: `.env` が自動読込されない（ドキュメントは修正済み、実装は未対応）
  - P-14: 作成 API が 200 を返す、モック ETA の `scenario_delay` クランプ
  - P-15: 車両割当が 1:1 固定
  - P-16: `POST /api/plans` にべき等性がない
  - P-17: 料金・規約・法規・外部 API・KPI は一次情報で未確認

### 変更ファイル（主なもの）

- 変更: `README.md`, `backend/.env.example`, `backend/app/main.py`, `backend/app/models.py`, `backend/app/schemas.py`, `backend/app/seed.py`, `backend/tests/test_api.py`, `mobile/src/app/driver.tsx`, `mobile/src/app/fleet.tsx`, `mobile/src/app/index.tsx`, `mobile/src/components/RouteStrip.tsx`, `mobile/src/components/ui.tsx`, `mobile/src/lib/client.ts`, `mobile/src/lib/offline.ts`, `mobile/src/lib/theme.ts`, `mobile/src/lib/types.ts`
- 新規: `mobile/src/components/VehicleCard.tsx`, `docs/`（`README.md`, `how-to-use.md`, `vehicle-linked-evolution.md`, `SPEC.md`, `restpilot-v2-spec-proposal-poc.pdf`, `restpilot-v2-research.xlsx`）, `READMEAI.txt`, `LAST_SESSION_LOG.md`, `PROBLEMS.md`
- 未コミット。Git の状態は `3430956` + 上記変更。

---

## テンプレート（次回セッション用）

見出し `## YYYY-MM-DD セッション` で追記し、以下を含める:

- 目的
- 実施内容
- 検証コマンドと実結果（件数・警告・失敗）
- 決定事項
- 未解決事項 / 次の一手
- 変更ファイル
