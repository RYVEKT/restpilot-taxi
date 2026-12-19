# RestPilot v2 既知の問題・制約一覧（PROBLEMS）

最終更新: 2026-12-19

このファイルは、RestPilot v2 の実装・仕様・ドキュメントを確認して見つかった**既知の問題・制約・要確認事項**を ID 付きで管理するためのものです。新しく問題を見つけたら、既存 ID を書き換えずに新しい ID を追加し、状態を更新してください。実装の挙動と `docs/SPEC.md` が食い違う場合は、実装を正として仕様書側を直すか、バグとしてここに記録します。

## 状態の見方

| 状態 | 意味 |
| --- | --- |
| `OPEN` | 未解決。修正または意思決定が必要 |
| `BY DESIGN` | 実験版の意図的な割り切り。ただし本番前に再検討が必要 |
| `RESOLVED` | 修正済み（修正内容と確認方法を残す） |
| `要確認` | 外部情報・契約・法規など、一次情報の確認が必要 |

優先度は「高（本番・公開前に必須）」「中（早期に対応または明記すべき）」「低（品質・利便性）」の目安です。

## 一覧

| ID | 題名 | 優先度 | 状態 |
| --- | --- | --- | --- |
| P-01 | 日付跨ぎの納品期限判定がバックエンドとオフラインで異なる | 中 | RESOLVED |
| P-02 | オフラインの時刻パーサが `H:MM` を許容する | 低 | RESOLVED |
| P-03 | オフラインの `replan` と理由文がバックエンドと一致しない | 低 | RESOLVED |
| P-04 | DB マイグレーションがなく、スキーマ変更時は DB 再作成が必要 | 中 | OPEN |
| P-05 | デモ認証ヘッダーはなりすまし可能・CORS 全開放・監査/制限なし | 高 | BY DESIGN（実験版） |
| P-06 | 休憩検知の判定ロジックが未実装（`rest_detected` はシード固定値） | 中 | OPEN |
| P-07 | `recorded_via = vehicle_sensor` をサーバーが検証しない | 中 | OPEN |
| P-08 | 運行日・日付の概念がなく、日付跨ぎ休憩と別日の重複判定を扱えない | 中 | RESOLVED |
| P-09 | オフラインモードはメモリのみで永続化・再同期がない | 中 | BY DESIGN（実験版） |
| P-10 | TomTom は 1 回の ETA 取得で 2 リクエスト消費し、固定座標・シナリオ遅れ無視 | 中 | OPEN |
| P-11 | オフライン・UI・E2E の自動テストがない | 中 | OPEN |
| P-12 | 計画に保存しない入力があり、監査目的の再現性が弱い | 低 | OPEN |
| P-13 | `.env` が自動読込されない（ドキュメントの案内と不一致） | 中 | OPEN（ドキュメント修正済み） |
| P-14 | 作成 API が 200 を返す・モック ETA のシナリオ遅れが黙ってクランプされる | 低 | OPEN |
| P-15 | 車両割当が 1 ドライバー : 1 車両固定で、割当変更 API・交代履歴がない | 中 | BY DESIGN（実験版） |
| P-16 | `POST /api/plans` にべき等性がなく、再送で計画が重複する | 低 | OPEN |
| P-17 | 料金・規約・法規・外部 API の前提が一次情報で未確認 | 中 | 要確認（一次情報の一部確認済み・専門家レビュー待ち） |
| P-18 | 運行シミュレーションの地図・温度・CO2 は合成値で、実データや基準に基づかない | 中 | BY DESIGN（実験版） |
| P-19 | 静的デモ公開（Cloudflare Pages 等）は端末内メモリのみで共有されず、公開範囲の制限も別途必要 | 中 | BY DESIGN（デモ用途） |
| P-20 | ドライバー端末デモの配車情報・ヘルスデバイス・法定休憩 60 分はクライアント内モック／固定値 | 中 | BY DESIGN（デモ用途） |
| P-21 | 過労運転防止選定機器・補助金への適合・連携方針が未決定 | 中 | 要確認 |
| P-22 | タクシーの仮眠直後問題をトラックの休憩計画と分離し、ヒアリング未実施 | 中 | 要確認 |

---

## 詳細

### P-01 日付跨ぎの納品期限判定がバックエンドとオフラインで異なる

- **優先度 / 状態**: 中 / RESOLVED（2026-12-19）
- **場所**: `backend/app/planner.py`、`backend/app/timeutils.py`、`mobile/src/lib/planner.ts`
- **内容（修正前）**: バックエンドは到着時刻を 24 時間で折り返した HH:MM と期限を比較し、オフラインは翌日以降に跨る到着を常に conflict としていた。日付跨ぎの入力で `delivery_conflict` が食い違っていた。
- **修正内容**: 運行日 `service_date` と絶対ローカル日時（`YYYY-MM-DDTHH:MM`）を導入し、納品期限を「出発日以降の最初の HH:MM（出発より前なら翌日）」として絶対時刻に解決し、`estimated_arrival_at > arrival_deadline_at` で比較するようバックエンド・オフラインを統一した。到着が期限内ちょうどなら conflict なし。`replan` 時も `delivery_conflict` を計算し、理由を追加する。
- **確認**: `backend/tests/test_planner.py` の日付跨ぎ・年跨ぎ、`backend/tests/test_api.py::test_night_plan_uses_absolute_dates_and_next_day_deadline`、`mobile/src/lib/planner.test.ts` の night deadline / service date / display helpers、`mobile/src/lib/offline.test.ts` の夜間ケース。

### P-02 オフラインの時刻パーサが `H:MM` を許容する

- **優先度 / 状態**: 低 / RESOLVED（2026-12-19）
- **場所**: `backend/app/timeutils.py`、`mobile/src/lib/planner.ts`
- **内容（修正前）**: バックエンドは 2 桁ゼロ埋めの `HH:MM` のみ受理するが、オフライン計算は `9:05` や前後空白付きの入力を受理していた。
- **修正内容**: オフラインの `parseClock` / `isValidClock` をバックエンドと同じ厳密な `^([01]\d|2[0-3]):[0-5]\d$` に揃え、`9:05`・空白付き・24:00 等を不正とした。`service_date` も `YYYY-MM-DD` の実在日付に限定した。
- **確認**: `mobile/src/lib/planner.test.ts` の `clock math wraps past midnight and rejects non-padded clock input`、`service date validation rejects impossible dates and supports year rollover`。

### P-03 オフラインの `replan` と理由文がバックエンドと一致しない

- **優先度 / 状態**: 低 / RESOLVED（2026-12-19）
- **場所**: `backend/app/planner.py`、`mobile/src/lib/planner.ts`
- **内容（修正前）**: オフラインの `replan` は `delivery_conflict: false` 固定で納品期限の理由も出さず、`reasons` / `alternatives` / `message` の文言もバックエンドと異なっていた。
- **修正内容**: オフラインの `recommendPlan` をバックエンドと同じ規則・同じ日本語文言に揃えた。`replan` でも絶対時刻で `delivery_conflict` を計算し、選択理由（2〜4件）・非選択候補理由・再計画助言・message の文言と順序を一致させた。`compliance` 警告も `reasons` には入れず `compliance` と `message` 追記で表現し、両実装で同じにした。
- **確認**: `mobile/src/lib/planner.test.ts` の各シナリオ、`mobile/src/lib/driverDemo.test.ts`、バックエンドの `tests/test_planner.py` / `tests/test_api.py`。完全一致の自動比較テストはないため、今後の文言変更は両方＋テストを同時更新する。

### P-04 DB マイグレーションがなく、スキーマ変更時は DB 再作成が必要

- **優先度 / 状態**: 中 / OPEN
- **場所**: `backend/app/database.py:40-45`（`Base.metadata.create_all(engine)` のみ）、`READMEAI.txt` の DB 再作成手順
- **影響**: モデルに列を追加・変更しても既存の `backend/restpilot.db` には反映されず、起動時やクエリ時にエラーになる。実験版では DB を削除して再シードする運用で回避しているが、データは失われる。
- **対応方針**: Alembic などのマイグレーションを導入し、起動時またはデプロイ時に適用する。導入まではスキーマ変更時に DB 削除・再シードを周知する（`docs/how-to-use.md` に記載済み）。2026-12-19 の `service_date`・絶対時刻・`compliance` 追加でもスキーマが変わったため、`backend/restpilot.db` は削除して再シードした。

### P-05 デモ認証ヘッダーはなりすまし可能・CORS 全開放・監査/制限なし

- **優先度 / 状態**: 高 / BY DESIGN（実験版）
- **場所**: `backend/app/main.py:59-98`（`X-Demo-Identity`）、`backend/app/config.py:10,27`（既定 CORS `*`）、`backend/app/main.py:463-469`（`allow_methods=["*"]`, `allow_headers=["*"]`）
- **内容**: 認証はリクエストヘッダーの文字列を見るだけで、なりすまし可能。CORS は既定で全オリジン許可。レート制限、監査ログ、テナント分離、CSRF 対策はない。
- **影響**: インターネットに公開すると誰でも任意のデモアカウント（配車担当者を含む）として操作できる。ローカル実験専用であり、本番・社内共有環境では使用できない。
- **対応方針**: 本番前に OIDC / OAuth2 等の認証、会社（テナント）単位の認可、CORS のオリジン限定、レート制限、監査ログ、シークレット管理を実装する。それまでは `127.0.0.1` でのみ起動する。

### P-06 休憩検知の判定ロジックが未実装（`rest_detected` はシード固定値）

- **優先度 / 状態**: 中 / OPEN
- **場所**: `backend/app/models.py:77-84`、`backend/app/seed.py:77-80,104-107`、`backend/app/main.py:137-165`
- **内容**: 「停車位置が候補地点」「点火 OFF」「パーキングブレーキ ON」「一定時間停車」から休憩を検知する処理は存在しない。`vehicles` テーブルの `rest_detected_*` 列にシード時の固定値が入っているだけで、センサー値を更新する API やバッチもない。`main.py` はその固定値を読み出して `rest_detected` を返す。
- **影響**: 画面には「車両センサーからの候補」「停車を検知しました」と表示されるが、実際の車両状態とは連動しない。デモとしては動くが、実データ連携と誤認しないよう注意が必要。
- **対応方針**: 実テレマティクス／デジタコ等から位置・点火・P ブレーキ・停車継続時間を取り込み、判定ロジックと更新 API を実装する。当面は UI の「モック」表記を維持し、ドキュメントで固定値であることを明記する（`docs/SPEC.md` 7.3 に記載済み）。

### P-07 `recorded_via = vehicle_sensor` をサーバーが検証しない

- **優先度 / 状態**: 中 / OPEN
- **場所**: `backend/app/schemas.py:71`、`backend/app/main.py:265-312`（`recorded_via=payload.recorded_via` をそのまま保存）、`mobile/src/lib/offline.ts:177-211`（`body.recorded_via ?? 'manual'`）、`mobile/src/components/DriverApp.tsx`（センサー検知の表示・記録、`driverDemo.ts` の地点一致判定）
- **内容**: 実績記録 API はクライアントが送った `recorded_via` をそのまま保存し、車両テレメトリの `rest_detected` と照合しない。オフライン側も TypeScript の型でしか値を制約しておらず、実行時バリデーションはない。画面の「センサー検知で記録する」は、計画の `selected_stop` と `rest_detected.stop_id` の一致だけを端末側で確認している。
- **影響**: 手入力の記録でも `vehicle_sensor` と申告でき、監査上「センサー由来」と誤認される可能性がある。
- **対応方針**: サーバー側で車両テレメトリ（地点・時刻帯・P ブレーキ等）と照合して `recorded_via` を決める、またはクライアント申告であることをデータモデル／UI 上で明示する。オフライン側にも `manual` / `vehicle_sensor` の実行時検証を追加する。

### P-08 運行日・日付の概念がなく、日付跨ぎ休憩と別日の重複判定を扱えない

- **優先度 / 状態**: 中 / RESOLVED（2026-12-19）
- **場所**: `backend/app/models.py`、`backend/app/schemas.py`、`backend/app/services.py`、`backend/app/planner.py`、`backend/app/timeutils.py`、`mobile/src/lib/planner.ts`、`mobile/src/lib/offline.ts`
- **内容（修正前）**: `Plan` と `RestRecord` は運行日や日付を持たず、時刻は `HH:MM` 文字列のみ。予定・実績とも日付をまたぐこと（例: 23:30〜00:30）はできず、実績の重複チェックは日付を無視して全履歴の HH:MM を比較していた。履歴の並び順は計画保存時刻順だった。
- **修正内容**:
  - `Plan` / `RestRecord` に `service_date`（運行日、`YYYY-MM-DD`）と絶対ローカル日時（`departure_at` / `rest_start_at` / `rest_end_at` / `estimated_arrival_at` / `arrival_deadline_at` / `actual_start_at` / `actual_end_at`）を追加。既存の `HH:MM` 列は表示・後方互換のため残した。
  - プランナーは `service_date` を入力に追加（省略時はサーバー/端末のローカル当日）。納品期限は「出発時刻以降の最初の HH:MM」（出発より前の時刻は翌日）として絶対時刻に解決する。
  - 実績記録は `service_date`（休憩開始日）を任意入力とし、省略時は計画の運行日から推定（出発より前の時刻は翌日）。終了時刻が開始時刻以前なら翌日として扱う。開始＝終了は 422、実績休憩が 12 時間超は 422、開始が出発前・到着予定後は 422。重複判定は同一ドライバーの絶対時刻の半開区間 `[start, end)` で行う。
  - 履歴・配車概要は `service_date DESC, departure_at DESC, id DESC`（配車の最新実績は `actual_start_at DESC`）で並べる。
  - モバイルのオフラインストアと画面も同じモデル・検証・表示（日付を跨ぐ場合のみ日付表示）に合わせた。
- **確認**: `backend/tests/test_planner.py` の日付跨ぎ・年跨ぎ、`backend/tests/test_api.py` の夜間計画・翌日納期・日付跨ぎ休憩・明示 `service_date`・絶対日時重複、`mobile/src/lib/offline.test.ts` の夜間/日付跨ぎ検証。
- **残る制約**: タイムゾーンは日本ローカル固定（TZ 変換なし）。複数日運行・複数休憩日の管理は未対応。DB マイグレーションはないため、既存 DB は再作成が必要（P-04）。

### P-09 オフラインモードはメモリのみで永続化・再同期がない

- **優先度 / 状態**: 中 / BY DESIGN（実験版）
- **場所**: `mobile/src/lib/offline.ts:96-133`（モジュールスコープの `plans` 配列、`nextPlanId` / `nextRestId`）、`mobile/src/lib/client.ts:102-172`
- **内容**: API に到達できない間は端末内メモリのモックデータで画面を動かす。ページ再読み込みやアプリ再起動で保存内容は消え、オンライン復帰してもサーバーへ同期されない。初期状態では `demo-02` のサンプル計画 1 件だけが存在する。
- **影響**: オフラインで作った計画・実績は失われ、サーバー履歴と食い違う。デモの動作確認用の割り切りであり、業務利用には使えない。
- **対応方針**: 端末ストレージ（AsyncStorage / SQLite 等）への永続化と、同期キュー・競合解決（べき等キー含む）を設計する。当面はオフライン時であること・保存されないことを画面上で明示する。

### P-10 TomTom は 1 回の ETA 取得で 2 リクエスト消費し、固定座標・シナリオ遅れ無視

- **優先度 / 状態**: 中 / OPEN
- **場所**: `backend/app/traffic.py:17-30,65-135`、`backend/app/main.py:216-222`
- **内容**:
  - `get_eta` は TomTom Routing API を `traffic=true` と `traffic=false` で 2 回呼び出す。1 回の ETA 取得で 2 リクエストを消費する。
  - 経路座標は固定 5 地点（東京〜静岡の合成座標）で、実際の車両位置・走行経路とは無関係。
  - `scenario_delay` は無視する（ライブ値のみ）。
  - API キーは TomTom の標準どおりクエリパラメータに含まれるため、URL がプロキシ・ログ等に残る可能性がある。
  - `free_flow_minutes` / `traffic_minutes` は秒から分へ四捨五入し、`delay_minutes` は差分の秒から計算するため、丸め誤差で `traffic_minutes - free_flow_minutes` と一致しないことがある。
- **影響**: 無料枠・課金消費が想定の 2 倍になりやすい。実際のルートや渋滞を反映しない。無料枠・料金・利用規約は情報源により表記が異なるため、契約前に公式情報を確認する必要がある（P-17）。
- **対応方針**: 要件に応じて 1 リクエスト化またはキャッシュを検討する。実車位置・経路が決まれば waypoints を動的に渡す。ETL やログにクエリ付き URL を残さない。キー未設定・失敗時は 503 の fail closed を維持する（テスト済み）。

### P-11 オフライン・UI・E2E の自動テストがない

- **優先度 / 状態**: 中 / OPEN
- **場所**: `backend/tests/test_api.py`（77 件）、`backend/tests/test_compliance.py`（11 件）、`backend/tests/test_planner.py`（14 件）、`backend/tests/test_traffic.py`（24 件）、`mobile/src/lib/planner.test.ts`（13 件）、`mobile/src/lib/simulation.test.ts`（12 件）、`mobile/src/lib/offline.test.ts`（5 件）、`mobile/src/lib/driverDemo.test.ts`（5 件）、`mobile/src/lib/driverJourney.test.ts`（2 件）
- **内容**: 自動テストはバックエンド（計 126 件）とモバイルの計算ロジック・オフラインストア（`planner`・`simulation`・`offline`・`driverDemo`・`driverJourney`、計 37 件）に限られる。2026-12-19 に夜間・日付跨ぎ、改善基準告示の連続運転時間チェック、日付跨ぎ実績の検証を追加した。ただし `mobile/src/lib/client.ts`（`OFFLINE_ONLY` を含む）、画面コンポーネント、画面遷移、E2E、実機 Android、実際の TomTom API は自動テストされていない。`simulation.test.ts` は `/simulation` の計算ロジック 12 件、`driverDemo.test.ts` は端末デモのモック配車・自動選択 5 件を検証するが、画面描画・アニメーション・操作の自動テストはない。Playwright による画面確認はリポジトリ外の一時スクリプトで手動実施した（`C:\Users\kojim\AppData\Local\Temp\opencode\shoot-restpilot.cjs`・`shoot-simulation.cjs`・`verify-optimizer.cjs`・`verify-static-https.cjs`・`verify-driver-demo.cjs`、2026-12-18 時点。ドライバー端末 UI の固定非スクロール化・確定後地図・端末枠外上部の再生バーは `verify-driver-ux4.cjs`、2026-12-19 時点。スクリーンショットは同フォルダ `restpilot-shots/uxfix3-*.png`）。
- **影響**: UI 変更やオフラインロジックの退行を CI で検出できない。バックエンドとオフラインの文言一致（P-03）は両方のテストで同じ期待値を持つ形だが、両実装の出力を直接突き合わせる自動比較テストはない。
- **対応方針**: オフライン実装の単体テスト、React Native Testing Library 等による画面テスト、Playwright 等の E2E テストをリポジトリ内に追加する。TomTom はモック transport を使うテスト（既存）に加え、必要ならステージングで実 API のスモークテストを行う。

### P-12 計画に保存しない入力があり、監査目的の再現性が弱い

- **優先度 / 状態**: 低 / OPEN
- **場所**: `backend/app/models.py:92-113`、`backend/app/main.py:230-262`
- **内容**: `POST /api/plans` は提案結果（地点・時刻・到着予定・理由文など）を保存するが、入力の `advance_minutes`、`parking` の各地点の状態、`alternatives` は保存しない。駐車場入力や早め設定を後から復元できない。`Plan.reasons` に一部の理由文は残るが、入力の完全な再現には不足する。
- **影響**: 「なぜその提案になったか」を後から監査・再計算しにくい。将来の振り返り分析や問い合わせ対応で制約になる。
- **対応方針**: 入力スナップショット（個人情報を含まない運行条件のみ）や `alternatives` を JSON 列等で保存する。保存項目を増やす際はプライバシー境界（健康データを入れない）を維持する。

### P-13 `.env` が自動読込されない（ドキュメントの案内と不一致）

- **優先度 / 状態**: 中 / OPEN（ドキュメントは本セッションで修正済み）
- **場所**: `backend/app/config.py:30-38`（`os.environ` のみ参照）、`backend/requirements.txt`（`python-dotenv` 等は未導入）、`backend/.env.example:1`
- **内容**: `Settings.from_env()` は OS の環境変数を読むだけで、`.env` ファイルを読み込む処理はない。一方、`backend/.env.example` の冒頭コメントは「copy to .env or set in your shell」、以前のドキュメント・PDF は API キーを `.env` に置くよう案内していた。
- **影響**: `.env` に `TRAFFIC_PROVIDER=tomtom` や `TOMTOM_API_KEY` を書いても反映されず、既定の `mock` のままになるか、`tomtom` を OS 環境変数で指定した場合はキー未設定で 503 になる。原因が分かりにくい。
- **対応方針**: 本セッションで `docs/how-to-use.md`・`docs/SPEC.md`・`README.md`・PDF・`.env.example` の案内を「OS / PowerShell の環境変数で設定し、`.env` は自動読込されない」に修正した。恒久対応として `python-dotenv` 等で `.env` を読むか、`.env` 案内を削除する。どちらでもよいが、ドキュメントと実装を一致させる。回避策は PowerShell で `$env:TRAFFIC_PROVIDER` / `$env:TOMTOM_API_KEY` を設定してからサーバーを起動する方法（`docs/how-to-use.md` 8 章）。

### P-14 作成 API が 200 を返す・モック ETA のシナリオ遅れが黙ってクランプされる

- **優先度 / 状態**: 低 / OPEN
- **場所**: `backend/app/main.py:230,265`（`status_code` 未指定で FastAPI 既定の 200）、`backend/app/traffic.py:48-54`（`max(0, min(60, raw_delay))`）、`backend/app/main.py:217`（`scenario_delay: int = Query(default=0)` に範囲制約なし）、`mobile/src/lib/planner.ts:157-168`（`mockEta` は四捨五入して 0〜60 にクランプ）
- **内容**: `POST /api/plans` と `POST /api/rests` は作成成功時に HTTP 200 を返す（201 Created ではない）。`GET /api/traffic/eta?scenario_delay=N` は整数であれば負数や 60 超も受け付け、モックは 0〜60 に黙ってクランプして 200 を返す（非整数は FastAPI が 422）。UI の選択肢は 0 / 11 / 20 なので通常操作では問題ない。
- **影響**: HTTP セマンティクス上は 201 が自然だが、クライアントは 200 前提で実装されている（変更時は両方の更新が必要）。API を直接使うと範囲外の入力が黙って補正され、呼び出し側が気づきにくい。
- **対応方針**: 200 のままにするなら仕様化して維持（`docs/SPEC.md` 10.1 に注記済み）。モック ETA は `Query(ge=0, le=60)` 等で 422 にするか、クランプ理由をレスポンス note に含める。

### P-15 車両割当が 1 ドライバー : 1 車両固定で、割当変更 API・交代履歴がない

- **優先度 / 状態**: 中 / BY DESIGN（実験版）
- **場所**: `backend/app/models.py:56-58`（`Vehicle.driver_id` は `unique=True`）、`backend/app/main.py:237-245`（計画保存時に `company_id` と `driver_id` で車両を検索）、`backend/app/main.py:315-324`（`/api/me/vehicle` は割当なしで 404）
- **内容**: 車両モデルは `driver_id` に一意制約があり、1 台は最大 1 ドライバー、1 ドライバーは最大 1 台に固定される。車両の作成・編集・割当変更の API はない。計画保存時点で割り当てられている車両 ID を `Plan.vehicle_id` にスナップショットとして保存する。ドライバーに車両がない場合は `vehicle_id = null` で保存され、`/api/me/vehicle` は 404 を返す。
- **影響**: シフト交代・複数ドライバーでの共有・車両の付け替え・予備車両を扱えない。配車ダッシュボードには「現在の割当車両」がドライバーごとに表示される。過去の計画は保存時の車両 ID を保持するが、割当の開始・終了時刻や交代履歴は追えない。
- **対応方針**: ドライバーと車両の割当を期間付きの関連テーブル（例: `vehicle_assignments`）にし、車両 CRUD と割当変更 API、履歴表示を追加する。当面はデモ用の固定割当であることを明記する。

### P-16 `POST /api/plans` にべき等性がなく、再送で計画が重複する

- **優先度 / 状態**: 低 / OPEN
- **場所**: `backend/app/main.py:230-262`、`mobile/src/components/DriverApp.tsx`（計画保存）、`mobile/src/lib/offline.ts`（`localSavePlan`）
- **内容**: 同じ内容で `POST /api/plans` を呼ぶたびに新しい `Plan` が作成される（べき等キーなし）。画面側は保存中にボタンを無効化しているが、ネットワーク再送・タイムアウト後の再操作・API の直接呼び出しでは重複し得る。
- **影響**: 履歴・配車ダッシュボードに同じ計画が複数並ぶ。実績記録は `plan_id` ごとに別の計画なので、重複計画のそれぞれに実績が付き得る。
- **対応方針**: リクエストに `Idempotency-Key` 等を追加してサーバーで一意性を保持する、または「同じドライバー・同じ入力・短時間」の重複作成を検出する。少なくともデモでは利用手順・仕様に「再送すると複数計画ができる」と明記する（`docs/SPEC.md` 10.6 に記載済み）。

### P-17 料金・規約・法規・外部 API の前提が一次情報で未確認

- **優先度 / 状態**: 中 / 要確認（2026-12-19: 改善基準告示・過労運転防止選定機器の一次情報を確認、労務専門家レビュー待ち）
- **場所**: `docs/restpilot-v2-research.xlsx`、`docs/restpilot-v2-spec-proposal-poc.pdf`、`docs/vehicle-linked-evolution.md`、`docs/regulatory-notes.md`
- **内容**: TomTom の無料枠・料金（情報源で表記が異なる）、JARTIC オープンデータの利用条件、NEXCO 中日本のリアルタイム情報の再配信可否、b.ring（株式会社APPOSTER JAPAN）の公開 API 有無、デジタルタコグラフ各ベンダーの CSV/API 仕様、有料駐車場・休憩施設の実データ、料金試算の前提、KPI は、公開情報や仮説に基づく記載を含む。UI の「モック」データと実データを混同してはならない。
- **確認済み（2026-12-19、詳細は `docs/regulatory-notes.md`）**:
  - 改善基準告示（平成元年労働省告示第7号、令和4年厚生労働省告示第367号改正、2024-04-01 適用）の条文・通達・Q&A を厚生労働省の一次情報で確認した。トラック（第4条）とタクシー（第2条）は別制度。
  - 貨物（第4条第1項7号）の連続運転時間は 4 時間以内、道路事情上 SA/PA 等に駐停車できない場合に限り 4 時間 30 分まで延長可能（1回の連続運転につき1回限り・計画前提不可）。運転の中断は1回おおむね10分以上・合計30分以上（Q&A 3-7 / 3-10 / 3-11）。
  - 国土交通省の「過労運転防止**選定**機器」（令和8年度被害者保護増進等事業費補助金）の概要と enstem「Nobi for Driver」（K4048、令和5年度から4年連続選定）を確認した。RestPilot は選定機器ではない（P-21）。
  - 京王自動車の公募テーマ No. 2609-07 は「居眠り運転事故の防止」であり、特定事故の車番ではなく公募テーマ番号。タクシーの仮眠直後問題はトラックの休憩計画と分離する（P-22）。
- **未確認・残り**: 改善基準告示の実装解釈・画面文言の妥当性は労務の専門家によるレビューが未実施（P-17 の残タスク）。TomTom・JARTIC・NEXCO・b.ring・デジタコ・有料駐車場・料金試算・KPI の一次情報確認も未完了。
- **影響**: 料金・契約条件・法令遵守・導入判断（Go/No-Go）の根拠としては不十分。誤った前提で見積もりや提案をするとビジネス上のリスクになる。
- **対応方針**: 契約・投資判断の前に、各ベンダー・省庁・自治体・NEXCO/JARTIC の公式ページや契約窓口で一次情報を確認し、確認日・担当・根拠 URL を `docs/restpilot-v2-research.xlsx` に記録する。本プロジェクトは法務・労務・医療の助言を行わない。専門家の確認が必要。**次アクション**: 社会保険労務士等の労務の専門家 1 名に `docs/regulatory-notes.md` 5.1 の論点をレビューしてもらう（1回・未実施）。

### P-18 運行シミュレーションの地図・温度・CO2 は合成値で、実データや基準に基づかない

- **優先度 / 状態**: 中 / BY DESIGN（実験版）
- **場所**: `mobile/src/lib/simulation.ts`（`SIM_TEMP_TARGET = { min: 2, max: 6 }`、`SIM_CO2_WARN_PPM = 1000`、`SIM_ROUTE_POINTS`、`cargoTempAt` / `co2At` 等、`optimizeSimulationRoute` の渋滞遅れ・目標休憩時間・駐車場空き状況は手動切替の合成条件）、`mobile/src/components/SimulationMap.tsx`、`mobile/src/app/simulation.tsx`
- **内容**: `/simulation` の走行ルート・停車位置・地図形状（800×460 の模式図）・走行速度・荷室温度（目標 2〜6°C、ピーク 7.2°C）・車内 CO2（1,000 ppm で警告、ピーク 1,100 ppm）・休憩検知・`recorded_via = vehicle_sensor` は、すべてクライアント内の固定式・合成値。実テレマティクス／冷凍機／環境センサーとは接続せず、バックエンドにも送信しない。ルート最適化パネルの渋滞遅れ（0 / +11 / +20 分）・目標休憩時間（60 / 90 分）・A/B/C 地点の駐車場空き状況も画面で手動切替する合成条件で、リアルタイムの交通情報・SA/PA 満空情報は取得しない。計算は既存の決定論的ルール（`recommendPlan`、閾値以内かつ駐車場 `available` の候補のうち最も遅い地点を選択、なければ `replan`）を再利用しており、一般の数理最適化や時間依存経路探索ではない。温度目標や CO2 目安の数値はデモ用に置いた仮の値で、積載品目別の冷凍車温度管理基準、食品衛生・労働安全・車内換気などの法令・業界基準、実センサーの精度・応答特性に基づいて設定したものではない。
- **影響**: 画面は実車のライブ状態に見えるが、実際の運行判断・温度管理・換気・安全判断には使えない。数値をそのまま製品要件・KPI・安全基準として引用すると誤解を招く。
- **対応方針**: デモでは画面内の「合成データ」「地図は模式図です」「実際の道路形状・方位とは異なります」表記と免責文を維持する。実データ化する場合は、事前に (1) 車載機／冷凍機／環境センサーの取得経路と精度・更新周期、(2) 積載品目・顧客契約に応じた温度帯と許容逸脱時間、(3) CO2 閾値の根拠（測定位置・換気条件・基準値）、(4) 地図・経路データの利用許諾（OpenStreetMap 等）を一次情報で確認し、`docs/restpilot-v2-research.xlsx` と仕様を更新する。実データなしで数値だけを変更・外部説明しない。ルート最適化の条件を実データ化する場合は、交通情報プロバイダー（TomTom 等）の利用条件・無料枠（P-10, P-17）と SA/PA 満空情報の提供元・契約を先に確認する。

### P-19 静的デモ公開は端末内メモリのみで共有されず、公開範囲の制限も別途必要

- **優先度 / 状態**: 中 / BY DESIGN（デモ用途）
- **場所**: `mobile/src/lib/client.ts`（`OFFLINE_ONLY`）、`mobile/src/lib/offline.ts`、`mobile/public/_redirects`、`docs/deploy-cloudflare-pages.md`
- **内容**: Cloudflare Pages 等へ `mobile/dist/` を静的配信する構成では、バックエンド・DB を公開しない。`https` 配信かつ `EXPO_PUBLIC_API_URL` 未設定のビルドは `OFFLINE_ONLY` になり、API リクエスト（`GET /health` を含む）を送らない。そのためドライバー画面の計画・実績は各ブラウザのメモリ内だけに存在し、リロードで消え、別の人・別端末とは共有されない。配車ダッシュボード（`/fleet`）もオフライン用モックを表示する。`/simulation` の合成デモは全機能動作する。公開 URL は既定で誰でも閲覧可能（検索除けやアクセス制限は未設定）。
- **影響**: 「仲間内で計画を共有・保存して見せ合う」用途には使えない。限定公開にしたい場合は Cloudflare Zero Trust Access 等の別設定が必要。`EXPO_PUBLIC_API_URL` を指定してバックエンドを接続する構成はデモ認証がなりすまし可能（P-05）なので、そのまま公開してはならない。
- **対応方針**: 仲間内デモは静的配信＋オフライン固定のまま使う。共有・保存が必要になったら、認証・テナント分離・DB を整備した API を HTTPS で別ホストし、CORS と `EXPO_PUBLIC_API_URL` を正しく設定する。限定公開は Cloudflare Access 等を検討する。


### P-20 ドライバー端末デモの配車情報・ヘルスデバイス・法定休憩 60 分はクライアント内モック／固定値

- **優先度 / 状態**: 中 / BY DESIGN（デモ用途）
- **場所**: `mobile/src/lib/driverDemo.ts`（`DEMO_ASSIGNMENT`・`DEMO_HEALTH_DEVICE`・`legalRestMinutes: 60`）、`mobile/src/components/DriverApp.tsx`、`mobile/src/app/driver.tsx`
- **内容**: `/driver` の配車情報（運行番号 `RP-204`、東京営業所（デモ）→ 岐阜羽島IC（デモ）、出発 `08:00`、納品期限 `15:00`、車両 `品川 100 あ 12-34` / 車台 `RP2-DEMO-0001`）と、乗務開始時のヘルスデバイス接続（`b.ring G2（モック）`、睡眠 6時間40分、23:10〜05:50）は、クライアント内の固定モックで、実際の配車システム API・Health Connect・実機センサーには接続していない。法定休憩 60 分も画面デモ用の固定値で、法令・会社規定の解釈に基づく計算ではない（画面に「デモ設定・要確認」と表示）。休憩地点の自動選択は `recommendPlan`（`planner.ts`）を合成条件に対して実行している。
- **影響**: 実運用の配車システム連携・健康データ取得・法令準拠の判断には使えない。睡眠・体調を確認して体調が悪い場合に計画を止める旧画面のゲートは端末デモにはない（注意文のみ）。画面の注記とモック表記を消して実データ連携と誤認させてはならない。
- **対応方針**: 実配車システム API（認証・運行割当）と Health Connect（端末内取得）の接続設計を行い、法定休憩時間は運行管理者・労務の確認したルールをマスター化する。それまではクライアント内モック・「要確認」注記を維持し、静的デモでは API リクエスト 0 を保つ。

### P-21 過労運転防止選定機器・補助金への適合・連携方針が未決定

- **優先度 / 状態**: 中 / 要確認
- **場所**: `docs/regulatory-notes.md` 3 章、`backend/app/compliance.py`、`backend/app/models.py`、`backend/app/seed.py`
- **内容**: 国土交通省の令和8年度「過労運転防止に資する機器」選定要領・選定機器一覧と、令和8年度被害者保護増進等事業費補助金「過労運転防止のための先進的な取り組みに対する支援」を確認した。RestPilot は選定機器ではなく（選定申請もしていない）、点呼・疲労測定・睡眠測定・運行管理機器（デジタコ等）の機能も持たない。車両センサーはシード固定値、健康データは端末内モックのみ。選定機器ベンダー（例: enstem「Nobi for Driver」K4048）との連携も未実装。令和8年度分の補助金申請受付は 2026-10-22 時点で予算上限に達して終了している。
- **影響**: RestPilot を「過労運転防止選定機器」として販売・説明することはできない。SME 運送事業者が補助金を当てに導入できる機器として提案できない。補助金ありきの見積もり・効果試算は誤解を招く。タクシー・バスへの展開は業種ごとに制度が異なる（P-22）。
- **対応方針**: 事業判断として、(a) 休憩計画・実績・警告の画面に限定し選定機器・デジタコ等との併用前提にする（現状の延長）、(b) 選定機器・運行管理システムの API と連携する、(c) ハードウェア／生体センサーのパートナーを得て自ら選定を目指す、のどれを取るか決める。次年度の公募要領・対象機器一覧・申請期間を公式ページで確認する。詳細なギャップ分析は `docs/regulatory-notes.md` 3.2〜3.3。

### P-22 タクシーの仮眠直後問題をトラックの休憩計画と分離し、ヒアリング未実施

- **優先度 / 状態**: 中 / 要確認
- **場所**: `docs/regulatory-notes.md` 4 章、`docs/SPEC.md`、`mobile/src/lib/driverDemo.ts`
- **内容**: タクシーは改善基準告示第2条（一般乗用旅客自動車運送事業）で、トラック第4条とは拘束時間・休息期間・仮眠のルールが異なり、「連続運転時間4時間以内」の規定は置かれていない。京王自動車の公募テーマ No. 2609-07「居眠り運転事故の防止」は、休憩の有無にかかわらず眠気による事故・仮眠直後の事故が起きているとして、眠気検知ツールと仮眠・休憩の取り方の見直しを求めている。RestPilot のトラック向け休憩計画・連続運転時間チェックはこの問題にそのまま使えない。タクシードライバーへのヒアリングは未実施。
- **影響**: タクシーの仮眠問題に RestPilot の4時間ルールや「30分休憩でリセット」を当てはめると誤った説明になる。仮眠前後の確認実態・阻害要因が未整理のまま機能追加すると、現場の運用と合わない。
- **対応方針**: トラック向け機能とタクシー向け機能を分離する。`docs/regulatory-notes.md` 4.4 の質問でタクシードライバー（1名〜）にヒアリングし、4.5 のテンプレートで匿名化して「休憩が取れた条件／取れなかった阻害要因／仮眠前後の確認行動」を整理する。その結果を要件に反映し、既存のトラック向け画面・文言にタクシー向けの法定判定を混ぜない。ヒアリング結果は P-17 の専門家レビュー材料にもする。

---

## 補足

- バックエンドとオフラインの計算結果・理由文は P-01〜P-03 の修正で揃えた。**オンライン時はバックエンドが正**（`docs/SPEC.md` 5 章）。オフライン時に表示される結果は参考情報として扱う。
- プライバシー境界（睡眠・体調などの健康データを端末外に送らない、API の `extra="forbid"` を維持する）は、修正・拡張のたびに必ずテストで確認する。
- 問題を修正したら、このファイルの状態を `RESOLVED` にし、修正内容・確認したテスト・関連ファイルを追記する。ID は再利用しない。
