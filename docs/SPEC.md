# RestPilot v2 仕様書

| 項目 | 内容 |
| --- | --- |
| 文書バージョン | 2.1（車両・車台・センサー連携モック＋運行シミュレーションを含む実験版） |
| 最終更新 | 2026-12-18 |
| 対象リポジトリ | `restpilot-v2`（バックエンド + モバイル/Web） |
| 対象読者 | 開発者、将来このリポジトリを引き継ぐ AI / 人、POC 検討者 |
| 関連文書 | [how-to-use.md](./how-to-use.md)（使い方）、[vehicle-linked-evolution.md](./vehicle-linked-evolution.md)（進化構想）、`../PROBLEMS.md`（既知の問題）、`../LAST_SESSION_LOG.md`（前回セッションの引き継ぎ）、`../READMEAI.txt`（AI 向け入口） |

> **免責（必ず読むこと）**
> - 本仕様は**実験用プロトタイプ**の実装仕様であり、実際の運行判断・運転の可否の判断には使えない。
> - 表示・保存するデータはすべて**合成データ**。実在の企業・ドライバー・車両・渋滞・駐車場の情報ではない。
> - 医療・法規・労務に関する助言ではない。眠気や体調に不安があるときは、予定にかかわらず安全を確保して速やかに休憩する、という前提をアプリは優先する。
> - 認証・権限管理・テナント分離は未実装（デモ用ヘッダー方式）。インターネットに公開しないこと。
> - 本仕様は実装（`backend/app/`、`mobile/src/`）と 2026-12-18 時点のテスト結果に基づく。齟齬を見つけたら `PROBLEMS.md` に追記し、実装を正とする。

---

## 1. 製品概要

### 1.1 目的

トラックドライバーが「いつ・どこで・どれだけ休憩するか」を、体調（端末内）と運行条件から**理由つき**で提案し、計画・実績・車両（車台）・車両センサー（モック）を紐付けて配車担当者が確認できるようにする B2B 向け実験用プロトタイプ。

### 1.2 役割と画面

| 役割 | 利用環境 | 画面 | 主な機能 |
| --- | --- | --- | --- |
| ドライバー | Android 優先の Expo アプリ（Web も可） | `/driver?id=demo-01` または `demo-02` | 車両（車台）・センサー確認、睡眠・体調チェック、運行条件入力、休憩提案、計画保存、実績記録、履歴確認 |
| 配車担当者 | PC ブラウザ | `/fleet` | 会社全体のドライバー・車両（車台）・センサー状態・最新計画・最新実績の一覧（睡眠・体調は非表示） |
| デモ閲覧（補助画面） | PC ブラウザ・モバイル | `/simulation` | 合成データの運行シミュレーション（地図・走行アニメーション・荷室温度/CO2・イベントログ・計画/実績サマリー）。API・DB 不使用 |

ホーム画面 `/` は役割・デモアカウントを選ぶ画面。配車担当者カードから `/fleet`、`04 運行シミュレーション` カードから `/simulation` へ遷移する。`/simulation` はヘッダーの「← ホーム」で `/` に戻り、フッターから `/driver?id=demo-02`・`/fleet` へ遷移できる。配車ダッシュボード（`/fleet`）の「ライブ運行デモ」からも `/simulation` へ遷移する。

### 1.3 スコープ（実験版で実装済み）

- 固定デモ区間（東京 → 静岡、休憩なし 140 分）の決定論的ルールによる休憩提案
- 提案の理由・代替候補の判定表示、条件を満たさない場合の再計画（`replan`）
- 計画の保存（ドライバーの割当車両へ自動紐付け）、実績記録、履歴表示
- 睡眠（モック `b.ring G2` / 手入力）と出発前体調チェック。**端末内のみで扱い、サーバーへ送信しない**
- 車両（車台）マスターとモックの車両センサーテレメトリ、休憩検知モックの実績フォーム自動入力（`recorded_via`）
- 配車ダッシュボード（会社単位の集計とドライバー別カード）
- 運行シミュレーション画面（`/simulation`）: 合成区間の走行・休憩・温度調整を地図アニメーションと荷室温度/CO2 の変化で確認（クライアント内の決定論的計算のみ。API・DB 不使用）
- 交通 ETA プロバイダー抽象化（既定 `mock`、`tomtom` は fail closed で 503）
- API 未接続時のオフラインモード（端末内メモリ上のモックで同一画面を操作可能）
- デモデータのシード（冪等）
- バックエンド 102 件・モバイル 13 件（planner 7 + simulation 6）の自動テスト

### 1.4 非スコープ（未実装・本番前の必須事項）

- 本番認証（OIDC 等）、テナント分離、権限管理、監査ログ、暗号化・保存期間管理
- 実際のテレマティクス / デジタルタコグラフ / CAN・J1939 / OBD / ETC2.0 / ドライブレコーダーとの接続
- 車両センサー値のリアルタイム更新（現在は固定のシード値）
- 休憩検知の判定ロジック（停車位置・点火 OFF・P ブレーキ ON・停車継続時間から計算する処理は未実装。`rest_detected_*` はシード固定値）
- 車両サイズ・冷凍機・駐車マス制約による候補フィルタ
- リアルタイムの駐車場満空情報、経路探索、任意区間のルーティング
- 車両・ドライバーの交代履歴（現在は 1 ドライバー : 1 車両）
- DB マイグレーション（`create_all` のみ。スキーマ変更時は DB 再作成が必要）
- 休憩実績の修正・削除、計画の取り消し、複数休息日の管理、日付をまたぐ予定の管理
- プッシュ通知、アラート、オフラインでの永続化・再同期
- 実際の冷凍車温度管理・車内 CO2 濃度の計測（シミュレーション画面の荷室温度・CO2 はデモ用の合成値で、法令・業界基準や実センサー仕様に基づかない）
- 実道路形状・経路探索に基づく地図（シミュレーションの地図は模式図）

---

## 2. 用語

| 用語 | 意味 |
| --- | --- |
| 休憩提案（recommend） | 入力条件から候補地点 A/B/C を判定し、選定地点・時刻・理由を返す計算。保存しない |
| 計画（plan） | 提案結果をドライバーに紐付けて保存したレコード。任意で車両（`vehicle_id`）に紐付く |
| 実績（rest record） | 計画に対して実際に取った休憩の記録。1 計画につき最大 1 件 |
| `recorded_via` | 実績の記録方法。`manual`（手入力）または `vehicle_sensor`（車両センサー反映） |
| 閾値（threshold） | `目標休憩時間 − 早めの休憩 − 渋滞による遅れ`。候補地点が対象になる時間的窓 |
| `replan` | 条件を満たす候補がない状態。休憩時間は自動で延長・削減せず、条件見直しを促す |
| 車台番号 | 車両識別のための番号。モデル上は `chassis_number`（一意） |
| 車両センサー（モック） | 車載テレマティクスを模した固定の合成スナップショット。健康・睡眠データは含まない |
| オフラインモード | API へのネットワーク到達失敗時に端末内メモリ上のモックへ切り替える動作 |
| デモ区間 | 東京（デモ出発地）→ 静岡（デモ目的地）、休憩なし 140 分の合成区間 |
| 運行シミュレーション（`/simulation`） | 合成データで 07:00 出発〜10:20 到着の走行・休憩・温度/CO2 変化を再生するクライアント内デモ画面。バックエンド API・DB を使わない |
| 合成マップ | `SimulationMap.tsx` が描く 800×460 の模式図。実際の道路形状・方位・地形とは異なる |

---

## 3. システム構成

### 3.1 コンポーネント

| 層 | 技術 | 場所 | 役割 |
| --- | --- | --- | --- |
| バックエンド | Python / FastAPI / Pydantic v2 / SQLAlchemy 2 / SQLite | `backend/app/` | REST API、認証モック、休憩提案ルール、交通プロバイダー、永続化 |
| モバイル / Web | Expo SDK 58 / expo-router / React Native / TypeScript | `mobile/src/` | ホーム、ドライバー画面、配車ダッシュボード、運行シミュレーション、オフラインモック |
| 地図描画 | `react-native-svg` 15.16.0 | `mobile/src/components/SimulationMap.tsx` | 合成マップ・ルート・トラックアイコンの描画（Web / React Native 共通） |
| 交通プロバイダー | `mock`（既定）/ `tomtom`（任意） | `backend/app/traffic.py` | ETA（遅れ分数）の取得 |
| DB | SQLite（既定 `sqlite:///./restpilot.db`、`backend/` 起動時） | `backend/restpilot.db`（Git 無視） | 企業・ドライバー・車両・計画・実績 |

モバイル側は同じ提案ルールを `mobile/src/lib/planner.ts` に TypeScript で実装している（オフライン用）。両者は基本的に同じ規則だが、**細部に未統一の差異がある**（`PROBLEMS.md` の P-01〜P-03 参照）。運行シミュレーションは `mobile/src/lib/simulation.ts` の純粋関数だけで計算し、バックエンドへ運行データを送信しない（`checkHealth()` で接続バッジを更新するのみ）。

### 3.2 実行環境・ポート

- バックエンド: `http://127.0.0.1:8000`（ループバック限定。`--host 127.0.0.1`）
- モバイル Web（開発）: Expo 開発サーバー（既定 `http://localhost:8081`）。静的書き出しは `mobile/dist/`
- API 接続先（モバイル）: `EXPO_PUBLIC_API_URL` → 未設定なら Expo の `hostUri` から推定 → 既定 `http://127.0.0.1:8000`
- バックエンドは `backend/` ディレクトリで起動する前提（既定 DB パスが相対パスのため）
- 公開 Web デモ（Cloudflare Pages）: `https://restpilot-v2-3x3.pages.dev/`（プロジェクト名 `restpilot-v2`）。`mobile/dist/` の静的配信のみで、FastAPI バックエンドは公開しない（`/driver`・`/fleet` はオフラインモック動作、`/simulation` はクライアント完結で動作）

### 3.3 認証（デモ用）と権限

すべてのリクエストは HTTP ヘッダー `X-Demo-Identity` でデモアカウントを指定する。**認証ではなく、なりすまし可能なデモ用の識別子**である。

| ヘッダー値 | 役割 | 会社 | 備考 |
| --- | --- | --- | --- |
| `demo-01` | `driver` | `demo-company` | ドライバー 01 |
| `demo-02` | `driver` | `demo-company` | ドライバー 02（サンプル計画あり） |
| `dispatcher` | `dispatcher` | `demo-company` | 配車担当者 |

- ヘッダーなし・空文字 → **401**
- 未知の ID → **401**
- 役割に合わないエンドポイント（ドライバーが `/api/fleet/overview`、配車担当者がドライバー用 API） → **403**
- 認証不要エンドポイント: `GET /health`、`GET /api/route`、`GET /api/traffic/eta`

| エンドポイント | driver | dispatcher |
| --- | --- | --- |
| `GET /health` | ○（不要） | ○（不要） |
| `GET /api/route` | ○（不要） | ○（不要） |
| `GET /api/traffic/eta` | ○（不要） | ○（不要） |
| `POST /api/planner/recommend` | ○ | 403 |
| `POST /api/plans` | ○ | 403 |
| `POST /api/rests` | ○ | 403 |
| `GET /api/me/history` | ○ | 403 |
| `GET /api/me/vehicle` | ○ | 403 |
| `GET /api/fleet/overview` | 403 | ○ |

ドライバーは自分のデータ（自分の計画・実績・履歴・割当車両）のみ操作・取得できる。会社スコープは `company_id` でクエリする。

---

## 4. 機能仕様

### 4.1 ホーム画面（`/`）

- ブランド表示、デモバナー（`DEMO・合成データ`）、接続状態バッジ（`API 接続中` / `オフライン` / `確認中`）
- デモカード 4 つ:
  - `01 ドライバー 01` → `/driver?id=demo-01`
  - `02 ドライバー 02` → `/driver?id=demo-02`
  - `03 配車担当者` → `/fleet`
  - `04 運行シミュレーション`（testID `role-simulation`） → `/simulation`。説明文「地図・走行アニメ・温度/CO2連動」
- 起動時に `GET /health` で接続確認（タイムアウト 2.5 秒）

### 4.2 ドライバー画面（`/driver`）

上から順に **車両（車台）カード → 01 コンディション → 02 運行条件 → 03 休憩の提案 → 04 実績の記録 → これまでの記録** を表示する。

#### 4.2.1 車両（車台）カード

- `GET /api/me/vehicle` で取得（オフライン時は `OFFLINE_VEHICLES[identity]`）。
- 表示: 車種、ナンバー、車台番号、テレマティクス提供元、全長、全高、最大積載、冷凍機有無、車両センサー（モック）の観測時刻・位置・車両状態・駐車場観測・停車開始時刻。
- 車両状態の表示:
  - `ignition_on = true` → 「走行・アイドリング中」
  - `ignition_on = false` かつ `parking_brake = true` → 「停車中（PブレーキON）」（アクセント色のドット）
  - それ以外 → 「停車中」
- カード末尾に「車両センサーは運行管理用。睡眠・体調などの個人データは含まれず、端末の外には送信しません」と明記。
- 取得失敗時はカード内にエラーメッセージを表示（画面全体は動作継続）。

#### 4.2.2 01 コンディション

| 項目 | 選択肢・入力 | 初期値 | 挙動 |
| --- | --- | --- | --- |
| きょうの睡眠 | `b.ring G2（モック）`（6時間40分、就寝 23:10 / 起床 05:50）または手入力（時間 0〜23・分 0〜59） | モック | 端末内 state のみ。API へ送信しない |
| 出発前の体調チェック | `問題ない` / `不安がある` | 未選択 | 未選択のあいだは 02 がロック表示（03 以降は非表示）。`不安がある` は計画作成不可で安全確保を優先する案内のみ表示。`問題ない` で 02 以降を表示 |

- 「手入力に切り替える」で手入力モードへ。両方空のときは「未入力」表示。
- 体調チェックを変えると、保存済みの提案・計画表示はリセットされる（`resetPlan`）。実装: `condition` が `ok` でない場合、02 以降の操作 UI を出さない。

#### 4.2.3 02 運行条件

| 入力 | 選択肢 | 初期値 |
| --- | --- | --- |
| 出発時刻 | `07:00` / `08:00` / `09:00` / `10:00` / `11:00` | `08:00` |
| 目標の休憩時間 | `45` / `60` / `75` / `90` 分 | `60` 分 |
| 早めの休憩（予約） | `なし`（0 分）/ `30分早め`（30 分） | なし |
| 納品期限（到着予定の確認用） | `なし`（null）/ `11:00` / `12:00` | なし |
| B 地点の駐車場（実験用シナリオ） | `空きあり`（available）/ `空き不明`（uncertain）/ `満車`（full） | 空きあり |
| 渋滞による遅れ（シナリオ） | `遅れなし`（0 分）/ `+11分` / `+20分` | 遅れなし |
| 渋滞情報を取得 | `GET /api/traffic/eta?scenario_delay=<シナリオ遅れ>` を呼ぶボタン | 未取得 |

- 駐車場は B 地点のみ変更可能。**A と C は常に `available`** としてリクエストを組み立てる（`parking: {A: 'available', B: parkingB, C: 'available'}`）。
- 「渋滞情報を取得」成功後はライブ取得値（`eta.delay_minutes`）を `traffic_delay_minutes` に使う。失敗時はエラー表示し、シナリオ遅れのまま。
- NEXCO 中日本の渋滞情報は外部サイト（i-Highway）へのリンクのみ（別タブで開く。データ取得・再配信はしない）。
- 操作変更で未保存の提案・保存済みプラン表示はリセットされる。

#### 4.2.4 03 休憩の提案

1. 「休憩を提案する」で `POST /api/planner/recommend`（オフライン時は `recommendPlan`）を呼ぶ。
2. `outcome = ok` の場合:
   - おすすめ地点、駐車場確認バッジ、ルート図（出発 → A(20分) → B(50分) → C(85分) → 到着(140分)）、休憩時間帯、休憩分数、到着予定、出発時刻
   - 理由文（`reasons`）の先頭 2 件と、代替候補の判定（`alternatives` から `selected` を除いたもの。feasible / infeasible と理由）を表示
   - 納品期限超過時は警告（「納品期限を過ぎる見込みです」）を表示するが、地点・休憩時間は変えない
   - 「この休憩で計画する」で `POST /api/plans`（オフライン時は `localSavePlan`）を呼び保存
3. `outcome = replan` の場合:
   - 「条件の見直しが必要」バッジ、メッセージに加え、`reasons` 全件と `alternatives` 全件（3 地点）を表示
   - 保存ボタンは出さない。「条件を変えてもう一度」で提案をクリア
4. 保存時にバックエンドは**同じ入力を再計算**する（クライアントの提案結果を信用しない）。再計算で `replan` なら 422 を返す。
5. エラー（API 4xx/5xx、オフライン時の 422 等）は画面内にエラー文を表示。

#### 4.2.5 04 実績の記録

計画保存後（または履歴の未記録計画から「この計画の実績を記録する」を選んだ後）に表示。

| 項目 | 仕様 |
| --- | --- |
| 車両センサーからの候補 | `savedPlan` があり、`vehicle.telemetry.rest_detected` が存在する場合に表示。`rest_detected.stop_id === savedPlan.selected_stop` のときだけ「この記録を反映する」ボタンを表示。地点不一致なら「この計画の休憩地点とは異なります」と表示し反映不可 |
| 「この記録を反映する」 | `parked_confirmed = true`、`actual_start_time = rest_detected.start_time`、`actual_end_time = rest_detected.end_time`、`parking_feedback = rest_detected.parking_feedback`、`recorded_via = vehicle_sensor` をフォームへ設定 |
| 駐車確認チェック | 初期 OFF。**ON にしないと保存できない**（バックエンドは 422）。チェックを OFF にすると `recorded_via` は `manual` に戻る |
| 休憩開始 / 休憩終了 | 計画保存直後に計画の予定時刻が初期値として入る。手入力変更で `recorded_via` は `manual` に戻る。`HH:MM` 形式・終了 > 開始 |
| 駐車場フィードバック | `空いていた`（available）/ `満車だった`（full）/ `わからない`（unknown）。変更で `recorded_via` は `manual` に戻る |
| 記録方法バッジ | `recorded_via = vehicle_sensor` のとき「車両センサーの記録を反映中」を表示 |
| 保存 | `POST /api/rests`（オフライン時は `localRecordRest`）。成功後は「休憩を記録しました」と実績内容（時刻・分数・駐車場・記録方法）を表示し、履歴を再読込 |
| エラー | 422（入力・駐車確認・未知フィールド等）、403（他ドライバーの計画）、404（計画なし）、409（二重登録・時間帯重複）を日本語で表示 |

補足: 履歴から「この計画の実績を記録する」で読み込んだ場合は、計画の予定時刻を初期値として `manual` 状態で開始する（車両センサー候補があれば同じく反映ボタンを押せる）。

#### 4.2.6 これまでの記録

- `GET /api/me/history` の結果を新しい順（`created_at DESC, id DESC`）で表示。
- 各計画: 地点名・`rest_minutes`、バッジ（`記録済み` / `予定`）、出発時刻・予定休憩時刻・到着予定、実績がある場合は実績時刻・分数・駐車場フィードバック・記録方法、保存日時（ローカル時刻表記）、ナンバー。
- 実績未記録の計画には「この計画の実績を記録する」リンク。
- 「更新」ボタンで再取得。読み込み中・空・エラー表示あり。

### 4.3 配車ダッシュボード（`/fleet`）

- `GET /api/fleet/overview` を `X-Demo-Identity: dispatcher` で取得（オフライン時は `localFleet`）。
- 上部の集計: ドライバー数（`totals.drivers`）、車両（車台）数（画面側で `vehicle` が非 null のドライバーを数えた値）、保存プラン数（`totals.plans`）、実績記録数（`totals.rests`）。
- プライバシー方針の注記:「表示するのは運行の予定・実績と車両センサーの運行データだけです。睡眠・体調などの個人データは表示しません。」
- ドライバーごとのカード（幅 820px 以上で 2 カラム）:
  - ドライバー名、ナンバー・車種、最新状態バッジ（`最新: 記録済み` / `最新: 予定` / `予定なし`）
  - 保存プラン数 / 実績記録数
  - 車台番号、全長・全高、冷凍機有無
  - 車両センサー（モック）: 最終観測時刻、位置、走行/停車状態、駐車場観測、停車開始時刻
  - 最新の計画: 地点名、出発・休憩予定・到着予定、保存日時
  - 最新の実績: 実績時刻・分数・駐車場フィードバック・記録方法
- タイトル横の「ライブ運行デモ」ボタンで `/simulation` を開く。
- 「更新」で再取得。エラー表示・読み込み表示あり。

### 4.4 運行シミュレーション画面（`/simulation`）

実装: `mobile/src/app/simulation.tsx`、`mobile/src/components/SimulationMap.tsx`、`mobile/src/lib/simulation.ts`。デモ車両 `veh-02`（中型冷凍トラック 02、`静岡 200 い 56-78`、車台 `RP2-DEMO-0002`）を題材に、07:00 東京出発 → A地点で 60 分休憩 → 10:20 静岡到着までの一連の流れを、**1 画面のダッシュボード**で連続再生する。

**位置づけ**: すべてクライアント内の決定論的な**合成データ**。バックエンド API・DB への書き込みや車両データの取得は行わない（`GET /health` で接続バッジを更新するのみ）。オンライン／オフラインで同じ動作。睡眠・体調データは扱わない。

#### 4.4.1 タイムライン（シミュレーション 0〜200 分 = 07:00〜10:20）

定数: `SIM_START_MINUTE = 420`（07:00）、`SIM_TOTAL_MINUTES = 200`（10:20）、`SIM_REST_STOP = 'A'`、`SIM_REST_START_MINUTE = 20`、`SIM_REST_END_MINUTE = 80`、`SIM_ARRIVAL_MINUTE = 200`。

| 経過分 | 時刻 | フェーズ（`SIM_PHASES` / `phaseAt`） | 走行・停車 |
| --- | --- | --- | --- |
| 0〜20 | 07:00〜07:20 | `driving_to_rest`「出発・走行 東京 → A地点」 | 走行中 |
| 20〜80 | 07:20〜08:20 | `resting`「A地点で休憩（60分休憩・窓開け換気）」 | A地点で停車（PブレーキON・点火OFF・速度 0）。走行進捗は 20/140 で停止 |
| 80〜165 | 08:20〜09:45 | `driving_to_destination`「再出発・走行（B・C地点を通過）」 | 走行再開（B 08:50、C 09:25 を通過） |
| 165〜200 | 09:45〜10:20 | `phaseIndex = 3`「温度調整・到着（冷凍機を強運転 → 静岡）」 | 走行継続。200 分で到着（停車） |

- 走行進捗 `routeFraction = travelMinuteAt(minute) / 140`（`FREE_FLOW_MINUTES = 140`）。休憩中（20〜80 分）は走行進捗が止まり、80 分以降に再開して到着時に 1（140/140）になる。
- 再生: 1x で実時間 60 秒（`SIM_DURATION_MS = 60000`、50 ms 間隔で `50 × speed` ms ずつ加算）。速度は 1x / 2x / 4x。到着で自動停止し、ボタンは「もう一度再生」になる。
- 再生ボタン: `再生` / `一時停止` / `もう一度再生`（到着後押下で 0 に戻して再生）。`最初から` は経過 0・速度 1x・再生状態に戻す。
- 車両状態: 停車中（休憩中・到着後）は `speedKmh = 0`、`ignitionOn = false`、`parkingBrake = true`。それ以外は `speedKmh = max(0, round(52 + 6·sin(minute/11)))`、点火 ON、Pブレーキ OFF。
- 冷凍機 `reeferLevel`: 165〜188 分未満は「強」、それ以外は「標準」。
- フェーズカードを押すとその開始時刻へ移動して再生を継続。イベントログの行を押すとその時刻へ移動して**一時停止**する。
- 進捗バーには `07:00`、`{percent}% ・ 1x で約60秒（10:20 完了）`、`10:20` を表示。

#### 4.4.2 荷室温度・車内 CO2（合成値）

| 指標 | 生成式（`minute` は 0〜200 にクランプ） | 状態・しきい値 | 画面表示 |
| --- | --- | --- | --- |
| 荷室温度 `cargoTempC` | 0〜160 分: `4.2 → 5.0°C`、160〜170 分: `5.0 → 7.2°C`、170〜190 分: `7.2 → 4.4°C`、190 分以降: `4.4°C` | 目標 2〜6°C（`SIM_TEMP_TARGET`）。6°C 超で `high`。閾値到達は約 165 分（式上）〜約 179 分 | バッジ `最適` / `要調整`、本文「今の温度は最適です」/「温度を下げましょう」、`目標 2〜6°C ・ 冷凍機 {標準\|強}運転`、0〜10°C ゲージ（目標帯 20〜60%） |
| 車内 CO2 `co2Ppm` | 0〜18 分: `620 → 1,100 ppm`、18〜22 分: `1,100 ppm`、22〜32 分: `1,100 → 650 ppm`、32〜80 分: `650 ppm`、80〜200 分: `650 → 900 ppm` | 1,000 ppm 以上で `high`（式上は約 14 分から）。22〜80 分未満は `windowOpen = true`（換気中）。それ以外は `fresh` | バッジ `要換気` / `換気中` / `快適`、本文「CO2濃度が高いです」「窓を開けて換気しましょう」/「窓を開けて換気中です」/「車内の空気は快適です」、`目安 1,000 ppm 以下`、0〜1,500 ppm ゲージ（1,000 ppm に警告線） |

#### 4.4.3 アラートバナーとイベントログ

- アラートバナーは上から優先順に判定:
  1. CO2 `high` → タグ「換気」・「CO2濃度が高いです」/「窓を開けて換気しましょう。」（警告色・`!`）
  2. 荷室温度 `high` → タグ「温度」・「温度を下げましょう」/「荷室温度が目標範囲（2〜6°C）を上回っています。冷凍機を強運転に切り替えました。」（警告色・`!`）
  3. 休憩中 → タグ「休憩中」・「A地点で休憩中です」（アクセント色・`✓`）。窓開け換気中は「窓を開けて換気しています。CO2濃度は低下中です。」、それ以外は「PブレーキON・停車を検知しました。休憩実績を自動で記録します。」
  4. 到着 → タグ「到着」・「静岡に到着しました」/「運行完了。休憩実績（車両センサー・モック）を記録しました。」
  5. 荷室温度 `optimal` → タグ「温度」・「今の温度は最適です」
  6. それ以外 → タグ「走行中」・「順調に走行中です」
- イベントログ（`SIM_EVENTS`、12 件、分: 0 / 12 / 18 / 20 / 22 / 32 / 80 / 110 / 145 / 168 / 180 / 200）:
  - 07:00 東京を出発、07:12 荷室温度 4.3°C（最適）、07:18 CO2 1,100 ppm（換気警告）、07:20 A地点に到着、07:22 窓を開けて換気、07:32 CO2 650 ppm（換気完了）、08:20 休憩終了・A地点を出発、08:50 B地点を通過、09:25 C地点を通過、09:48 荷室温度が目標を上回る（温度を下げましょう）、10:00 荷室温度が目標範囲に戻る（最適）、10:20 静岡に到着。
  - 各行は時刻・重要度ドット（info / ok / warn / danger）・タイトルを表示し、現在の行だけ詳細文を表示する。押すとその時点へジャンプして一時停止。
- 画面コピーは「今の温度は最適です」「温度を下げましょう」「CO2濃度が高いです」「窓を開けて換気しましょう。」等。デモ用の表現であり、実際の温度管理・換気・安全判断の指示ではない（`PROBLEMS.md` P-18）。

#### 4.4.4 合成マップ（`SimulationMap.tsx`）

- `react-native-svg` の `<Svg width="100%" height="100%" viewBox="0 0 800 460" preserveAspectRatio="xMidYMid meet">`。表示枠 `.mapViewport` は幅 100%・`aspectRatio: 800 / 460`。
- **実際の道路形状・方位・地形とは異なる模式図**（画面内にも「合成データ ・ 地図は模式図です」「実際の道路形状・方位とは異なります」「駿河湾（合成マップ）」と明記）。
- 描画要素: 陸地 `#F5F2E9`、海 `#E5EEE9` と海岸線 `#CADBD2`、薄いグリッド、道路、未走行ルート `#BFD6C8`、走行済みルート（アクセント緑）、停車候補 A/B/C の丸マーカー（A は休憩地点として破線リング・ラベル「A地点・休憩」）、静岡の目的地マーカー、ルート上を進行方向へ回転して移動するトラックアイコン、右上固定の現在時刻ピル（`HH:MM`）、東京・各地点・静岡のラベル。
- `SIM_ROUTE_POINTS` は 0〜1 の進捗（fraction）付きの合成ポリライン。`routePointAt(fraction)` は線形補間した座標と進行角（度）を返し、`routePointsUpTo(fraction)` は走行済み部分の点列を返す。
- アクセシビリティラベル「東京から静岡までの合成ルートマップ」。

#### 4.4.5 画面レイアウト・構成

- トップバー: 「← ホーム」（`/` へ `router.replace`）、`LIVE RUN DEMO` / 見出し「運行シミュレーション」、`ModeBadge`、`DemoBanner`。
- ヒーローカード（`Card`）: デモ時刻（大きく表示）・アラートタグバッジ、現在地、シナリオ説明「07:00 東京出発 → A地点で60分休憩 → 10:20 静岡到着（合成シナリオ）」、再生／一時停止／最初から、再生速度 1x/2x/4x、進捗バー、フェーズカード 4 枚（番号・名称・説明・時刻。`phaseRow` は `flexBasis: 140` で狭幅では 2 列）。
- メイングリッド（幅 900px 以上で 2 カラム、未満は縦積み）:
  - 地図カード: `ROUTE MAP` /「東京 → 静岡（合成ルート）」、状態ピル（`DRIVING` / `PARKED` / `ARRIVED`）、合成マップ、地図フッター（現在地・走行時間 `{travelMinute} / 140 分`・速度）。
  - 右カラム: 車両カード（`車両・センサー（合成）`、中型冷凍トラック 02、ナンバー・車台、状態バッジ `走行中` / `休憩中` / `到着`、バイタル 速度・点火・Pブレーキ・冷凍機・窓）、アラートバナー、センサーカード 2 枚（荷室温度・車内 CO2。幅 520px 未満で縦積み）、各ゲージ付き。
- 下部グリッド（幅 900px 以上で 2 カラム）:
  - イベントログ（`一連の流れ`、12 件、現在行の詳細表示、行押下でジャンプ＋一時停止）。
  - 運行サマリー（計画と実績）: 計画（出発 `07:00 東京（デモ出発地）`、休憩地点 `A地点（デモ）・60分`、休憩時間 `07:20〜08:20`、到着予定 `10:20 静岡（デモ目的地）`）、車両センサー（モック）（停車検知: 20 分以降 `A地点・PブレーキON`、休憩検知: 80 分以降 `07:20〜08:20（60分）`、記録方法: 80 分以降 `車両センサー（vehicle_sensor）`、環境センサー: `荷室温度・車内CO2（合成値）`）。プライバシー注記「睡眠・体調データは端末内のみで扱い、このダッシュボードには表示・送信しません。表示はすべて合成データです。」。
- フッター: `/driver?id=demo-02` へのリンク「ドライバー画面（demo-02）を開く →」、`/fleet` へのリンク「配車ダッシュボードを開く →」、免責文「すべて合成データのデモです。実際の運行判断・運転の可否の判断には使えません。…」。
- サーバー送信・保存なし（演算は `mobile/src/lib/simulation.ts` の純粋関数）。テストは `mobile/src/lib/simulation.test.ts`（6 件）。

---

## 5. 休憩提案ロジック仕様

実装: `backend/app/planner.py`（正）、`mobile/src/lib/planner.ts`（オフライン用の写し）。決定的（乱数なし）。

### 5.1 デモ区間の定数

| 定数 | 値 |
| --- | --- |
| 出発地 | 東京（デモ出発地） |
| 目的地 | 静岡（デモ目的地） |
| 休憩なし所要時間 `TOTAL_FREE_FLOW_MINUTES` | 140 分 |
| 停車候補 A | `A地点（デモ）`、出発から 20 分 |
| 停車候補 B | `B地点（デモ）`、出発から 50 分 |
| 停車候補 C | `C地点（デモ）`、出発から 85 分 |

### 5.2 入力（PlannerRequest）と制約

| フィールド | 型 | 制約・既定 | 説明 |
| --- | --- | --- | --- |
| `departure_time` | string | 必須、`HH:MM`（00:00〜23:59、2 桁ゼロ埋め） | 出発時刻 |
| `rest_target_minutes` | int | 必須、15〜240 | 目標休憩時間 |
| `advance_minutes` | int | 0〜240、既定 0 | 早めの休憩（差し引く分数） |
| `traffic_delay_minutes` | int | 0〜120、既定 0 | 渋滞による遅れ（差し引く分数） |
| `parking` | object | 必須、`A` / `B` / `C` 各 `available` \| `uncertain` \| `full`、余分なキー不可 | 各地点の駐車場状態 |
| `arrival_deadline` | string \| null | 任意、`HH:MM` | 納品期限 |

すべてのリクエストモデルは `extra="forbid"`（未知フィールドは 422）。これにより睡眠・体調などのヘルス系フィールドを送っても保存・受理されない。

### 5.3 計算式（バックエンド `recommend`）

```
departure = parse_hhmm(departure_time)        # 0..1439
threshold = rest_target_minutes - advance_minutes - traffic_delay_minutes

for each stop in [A(20), B(50), C(85)]:
    within   = stop.minutes_from_start <= threshold      # 境界を含む
    feasible = within and parking[stop.id] == "available"
    # uncertain / full は対象外（uncertain を確実な空きとみなさない）

selected = feasible な候補のうち minutes_from_start が最大のもの（なければ None）
outcome  = "ok" if selected else "replan"

arrival_abs = departure + 140 + traffic_delay_minutes + rest_target_minutes
estimated_arrival_time = format_hhmm(arrival_abs)      # 1440 で折り返す
delivery_conflict = (arrival_deadline is not None) and ((arrival_abs % 1440) > deadline)

if selected:
    rest_start_time = format_hhmm(departure + selected.minutes_from_start)
    rest_end_time   = format_hhmm(departure + selected.minutes_from_start + rest_target_minutes)
else:
    rest_start_time = rest_end_time = null
```

- `rest_minutes` は常に `rest_target_minutes` と等しい（**自動で延長・短縮しない**）。
- `delay_minutes` は入力の `traffic_delay_minutes` をそのまま返す。
- 納品期限の判定は、選択の有無にかかわらず計算される（バックエンド）。期限超過でも選択地点・休憩時間は変えない。

### 5.4 出力

`PlannerRecommendationOut`:

| フィールド | 内容 |
| --- | --- |
| `outcome` | `ok` / `replan` |
| `selected_stop` | `A`/`B`/`C` または null |
| `stop_name` | 例 `B地点（デモ）` または null |
| `stop_minutes_from_start` | 20/50/85 または null |
| `rest_minutes` | 目標休憩時間 |
| `departure_time` | 入力の出発時刻 |
| `rest_start_time` / `rest_end_time` | `HH:MM` または null |
| `estimated_arrival_time` | `HH:MM`（1440 分で折り返し） |
| `delay_minutes` | 入力の渋滞遅れ |
| `delivery_conflict` | 納品期限を過ぎるか |
| `reasons` | 選択理由・非選択候補の理由・replan 助言などの日本語文リスト |
| `alternatives` | A/B/C 各 `{stop_id, stop_name, status: selected\|feasible\|infeasible, reason}` |
| `message` | 1 行サマリー（選択時は地点・休憩時間・到着予定。replan 時は見直し案内） |

### 5.5 代表例

| 入力 | 閾値 | 結果 |
| --- | --- | --- |
| 08:00、60 分、早めなし、遅れなし、A/B/C 空きあり、期限なし | 60 | **B**（20 ≤ 60、50 ≤ 60、85 > 60）。休憩 08:50〜09:50、到着 11:20 |
| 同じ、B が `uncertain` | 60 | **A**（B は不確実で対象外）。08:20〜09:20、到着 11:20 |
| 同じ、B が `full`、A が `uncertain`、C 空きあり | 60 | **replan**（C は 85 > 60 で時間外） |
| 08:00、60 分、30 分早め、+11 分遅れ | 19 | **replan**（閾値 19 < A の 20 分） |
| 08:00、60 分、早めなし、遅れなし、全空き、期限 11:00 | 60 | **B** 選択のまま、`delivery_conflict = true`（到着 11:20 > 11:00） |
| 07:00、60 分、A 空きあり・B 不確実・C 満車 | 60 | **A**。07:20〜08:20、到着 10:20（`demo-02` サンプル） |

### 5.6 不変条件

1. 目標休憩時間を自動で延長・短縮しない。候補がなければ `replan` を返す。
2. `uncertain` の駐車場を確実な空きとして扱わない。
3. 納品期限超過は警告のみで、選択・休憩時間を変えない。
4. 同じ入力には常に同じ出力（決定論的）。
5. バックエンドの `POST /api/plans` はクライアントの提案結果を受け取らず、入力から再計算する。
6. 体調チェックで「不安がある」場合は計画を作らない（画面側のゲート。API には体調を送らないため API 側では判定不能）。

### 5.7 オフライン実装（`mobile/src/lib/planner.ts`）との既知の差異

| 論点 | バックエンド | モバイル（オフライン時） |
| --- | --- | --- |
| 時刻形式 | `HH:MM` 2 桁固定のみ | `H:MM` も受理（1〜2 桁） |
| 日付跨ぎの納品期限 | `arrival_abs % 1440 > deadline` で比較 | `arrivalTotal >= 1440 || arrivalTotal > deadline`（翌日以降は常に conflict） |
| `replan` 時の `delivery_conflict` | 条件を計算して true になり得る | 常に `false`、警告理由も出さない |
| 理由文の文言 | バックエンド文 | 独自の短い文（判定結果は同じ） |

詳細と修正方針は `../PROBLEMS.md` の P-01〜P-03。

---

## 6. 交通情報プロバイダー仕様

実装: `backend/app/traffic.py`、`backend/app/config.py`。環境変数で選択する。

| 変数 | 既定 | 内容 |
| --- | --- | --- |
| `TRAFFIC_PROVIDER` | `mock` | `mock` または `tomtom`。それ以外は起動時 `ValueError` |
| `TOMTOM_API_KEY` | なし | `tomtom` 選択時に必要。未指定・空は 503 |
| `RESTPILOT_CORS_ORIGINS` | `*` | CORS 許可オリジン（カンマ区切り） |
| `DATABASE_URL` | `sqlite:///./restpilot.db` | SQLAlchemy URL |
| `EXPO_PUBLIC_API_URL` | 自動推定 → `http://127.0.0.1:8000` | モバイル/Web の接続先 |

### 6.1 `MockTrafficProvider`（`name = "mock"`）

- `GET /api/traffic/eta?scenario_delay=N` の `N` を 0〜60 にクランプ（負数は 0、60 超は 60）。
- 返却: `provider: "mock"`, `is_mock: true`, `free_flow_minutes: 140`, `traffic_minutes: 140 + delay`, `delay_minutes: delay`, `captured_at`（UTC ISO8601）, `note: "開発用の合成渋滞データです"`。

### 6.2 `TomTomTrafficProvider`（`name = "tomtom"`）

- TomTom Routing API v1: `GET https://api.tomtom.com/routing/1/calculateRoute/{locations}/json`
- 固定 5 waypoint（東京 → A → B → C → 静岡の合成座標）を `travelMode=car`, `routeType=fastest` で 2 回呼ぶ:
  - `traffic=true`（交通込み）と `traffic=false`（自由流）の `routes[0].summary.travelTimeInSeconds` を分に丸める
- `free_flow_minutes = round(自由流の秒 / 60)`、`traffic_minutes = round(交通込みの秒 / 60)`、`delay_minutes = max(0, round((交通込みの秒 − 自由流の秒) / 60))`、`is_mock: false`、`note: "TomTom のリアルタイム交通データに基づく推定値です"`
- `scenario_delay` は無視する（常にライブ値）。
- **Fail closed**: キー未設定、タイムアウト（10 秒）、HTTP エラー、JSON 解析失敗、想定外例外はすべて `TrafficError` → API は **503**。モックへは黙ってフォールバックしない。
- 注意: 1 リクエストで TomTom を 2 回呼ぶため、無料枠・課金の消費は 2 倍になる。無料枠の数値は時期・情報源で表記が異なるため、契約前に公式 Pricing を確認する（`docs/restpilot-v2-research.xlsx` 参照）。

### 6.3 未接続のデータソース

- **JARTIC オープンデータ**: 未接続（交通量・規制情報等。無料枠・規約は要確認）。
- **NEXCO 中日本 / i-Highway**: リアルタイム情報の再配信はしない。アプリ内では外部リンクのみ。
- **駐車場満空**: リアルタイムデータなし。B 地点は画面のシナリオで手動切替。

---

## 7. 車両（車台）・センサー連携仕様（モック）

### 7.1 車両マスター（`Vehicle`）

| フィールド | 型 | 内容 |
| --- | --- | --- |
| `id` | string(PK) | `veh-01` / `veh-02` |
| `company_id` | FK companies | 所属会社 |
| `driver_id` | FK drivers, unique, nullable | 割当ドライバー（現在は 1 対 1） |
| `plate_number` | string | ナンバープレート |
| `chassis_number` | string, unique | 車台番号（`RP2-DEMO-0001` / `0002`） |
| `vehicle_type` | string | 車種（例: 大型ウイングトラック） |
| `length_m` / `height_m` | float | 全長・全高（m） |
| `max_payload_kg` | int | 最大積載（kg） |
| `has_reefer` | bool | 冷凍機有無 |
| `telematics_source` | string | テレマティクス提供元（表示用。現在は「車載テレマティクス（モック）」） |

### 7.2 車両センサー（テレメトリ、モック）

すべて運用データのみ。健康・睡眠・体調データは含まない。

| フィールド（DB 列） | API フィールド | 内容 |
| --- | --- | --- |
| `sensor_captured_at` | `captured_at` | 観測時刻（UTC ISO8601、シード実行時刻） |
| `sensor_location` | `location_label` | 位置ラベル（例: `B地点（デモ）付近`） |
| `sensor_stop_id` | `stop_id` | 停車地点 ID（A/B/C または null） |
| `sensor_speed_kmh` | `speed_kmh` | 車速（モック） |
| `sensor_ignition_on` | `ignition_on` | 点火状態 |
| `sensor_parking_brake` | `parking_brake` | パーキングブレーキ |
| `sensor_parked_since` | `parked_since` | 停車開始時刻 `HH:MM` |
| `sensor_odometer_km` | `odometer_km` | 走行距離（km） |
| `sensor_reefer_on` | `reefer_on` | 冷凍機稼働 |
| `sensor_parking_observation` | `parking_observation` | 駐車場観測（available/full/unknown/null） |
| `rest_detected_stop_id` ほか 4 列 | `rest_detected` | 休憩検知結果（下記） |

`rest_detected` は `stop_id`・`start_time`・`end_time`・`parking_feedback` がすべて揃っているときだけオブジェクトを返し、なければ `null`。`stop_name` は `planner.STOPS_BY_ID` から解決する。

### 7.3 休憩検知は「シード固定値」

**現時点で休憩検知の判定ロジックは実装されていない。** `seed.py` が `veh-01` / `veh-02` に固定値（`rest_detected_*`）を書き込むだけで、`main.py` はそれを読み出して返す。したがって:

- 「停車位置が候補地点」「点火 OFF」「P ブレーキ ON」「一定時間停車」を実データから判定する処理は未実装。
- DB のセンサー値を更新する API・バッチもない（センサー値はシード時のスナップショットのまま）。
- 画面の「この記録を反映する」は、保存した計画の `selected_stop` と `rest_detected.stop_id` が一致するかだけを端末側で確認してフォームへ転記する。

### 7.4 計画・実績との紐付け

- `POST /api/plans`: そのドライバーに割り当てられた車両（`vehicles.driver_id = driver_id` かつ `company_id` 一致）を検索し、`Plan.vehicle_id` に記録する。車両がなければ `null`。
- `SavedPlanOut.vehicle` は車両概要（`VehicleSummaryOut`）、`rest_record` は実績（または null）。
- `recorded_via` は `manual` / `vehicle_sensor` を保存する。`vehicle_sensor` は「車両センサーの記録を反映中」の状態で保存したことを示す**クライアント申告値**であり、バックエンドはセンサー検知との一致を検証しない（`PROBLEMS.md` P-07）。
- 履歴・配車ダッシュボードに `recorded_via` を表示する。

### 7.5 デモ車両・センサー値（初期シード）

| ドライバー | 車両 | ナンバー | 車台番号 | 寸法・積載 | 冷凍機 | センサー位置 | 停車開始 | 検知休憩 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `demo-01` | `veh-01` 大型ウイングトラック | 品川 100 あ 12-34 | `RP2-DEMO-0001` | 8.5m / 3.4m / 10,000kg | なし | B地点（デモ）付近（`stop_id=B`、停車中） | 08:50 | B、08:50〜09:50、parking_feedback=available |
| `demo-02` | `veh-02` 中型冷凍トラック | 静岡 200 い 56-78 | `RP2-DEMO-0002` | 6.2m / 3.1m / 4,000kg | あり | A地点（デモ）付近（`stop_id=A`、停車中、`reefer_on=true`） | 07:25 | A、07:25〜08:25、parking_feedback=available |

### 7.6 プライバシー境界（車両連携でも維持）

- 車両データは運行管理用（位置・点火・P ブレーキ・停車時間・ODO・冷凍機・駐車場観測・休憩検知）に限定。
- 睡眠・体調は端末内のみ。API リクエスト／レスポンス／DB に含めない。
- 配車ダッシュボードは運行・車両データのみを返し、健康データを一切含まない。
- 実運用では、取得契約（車載機ベンダー、リース会社、運行管理システム）、労使への説明・同意、目的外利用の禁止、アクセス制御、保存期間、監査ログが必要（未設計）。

---

## 8. プライバシー・データ境界

| データ | 保存場所 | API 送信 | 備考 |
| --- | --- | --- | --- |
| 睡眠（モック / 手入力） | 端末内 state のみ | なし | リロードで消える。サーバーに痕跡なし |
| 出発前の体調チェック | 端末内 state のみ | なし | 「不安がある」は計画作成をブロック |
| 計画（地点・時刻・理由・車両 ID） | サーバー DB | あり | 運行データ |
| 実績（時刻・駐車場フィードバック・記録方法） | サーバー DB | あり | 運行データ |
| 車両マスター・テレメトリ（モック） | サーバー DB | あり | 運行データのみ |
| 認証 ID | リクエストヘッダー | あり | デモ用。なりすまし可能 |

- Pydantic の全リクエストモデルは `extra="forbid"`。未知フィールドを含むリクエストは 422 となり、処理・保存されない（テストあり）。
- レスポンススキーマにも健康系フィールドは存在しない（テストあり）。
- オフラインモードのデータは端末メモリのみで、再起動で消える。

---

## 9. データモデル

実装: `backend/app/models.py`。SQLite（`PRAGMA foreign_keys=ON`）。`Base.metadata.create_all` でテーブル作成（マイグレーションなし）。全時刻は文字列。予定時刻は `HH:MM`（ローカル時計、日付なし）、`created_at` / `captured_at` は UTC ISO8601（例 `2026-12-17T14:52:00Z`）。

```
Company 1 ─── * Driver 1 ─── 0..1 Vehicle
   │ 1                │ 1
   │                  ├── * Plan 1 ─── 0..1 RestRecord
   │                  │       └── 0..1 Vehicle（Plan.vehicle_id）
   └── * Vehicle ─────┘
```

### 9.1 `companies`（Company）

| 列 | 型 | 制約 |
| --- | --- | --- |
| `id` | VARCHAR(64) | PK |
| `name` | VARCHAR(200) | NOT NULL |

### 9.2 `drivers`（Driver）

| 列 | 型 | 制約 |
| --- | --- | --- |
| `id` | VARCHAR(64) | PK |
| `company_id` | VARCHAR(64) | FK companies.id, NOT NULL, index |
| `name` | VARCHAR(200) | NOT NULL |

### 9.3 `vehicles`（Vehicle）

| 列 | 型 | 制約 |
| --- | --- | --- |
| `id` | VARCHAR(64) | PK |
| `company_id` | VARCHAR(64) | FK companies.id, NOT NULL, index |
| `driver_id` | VARCHAR(64) | FK drivers.id, nullable, UNIQUE, index |
| `plate_number` | VARCHAR(64) | NOT NULL |
| `chassis_number` | VARCHAR(64) | NOT NULL, UNIQUE |
| `vehicle_type` | VARCHAR(100) | NOT NULL |
| `length_m` | FLOAT | NOT NULL |
| `height_m` | FLOAT | NOT NULL |
| `max_payload_kg` | INTEGER | NOT NULL |
| `has_reefer` | BOOLEAN | NOT NULL, default false |
| `telematics_source` | VARCHAR(100) | NOT NULL |
| `sensor_captured_at` | VARCHAR(40) | NOT NULL |
| `sensor_location` | VARCHAR(120) | NOT NULL |
| `sensor_stop_id` | VARCHAR(1) | nullable |
| `sensor_speed_kmh` | INTEGER | NOT NULL, default 0 |
| `sensor_ignition_on` | BOOLEAN | NOT NULL, default false |
| `sensor_parking_brake` | BOOLEAN | NOT NULL, default true |
| `sensor_parked_since` | VARCHAR(5) | nullable |
| `sensor_odometer_km` | INTEGER | NOT NULL, default 0 |
| `sensor_reefer_on` | BOOLEAN | NOT NULL, default false |
| `sensor_parking_observation` | VARCHAR(16) | nullable |
| `rest_detected_stop_id` | VARCHAR(1) | nullable |
| `rest_detected_start` | VARCHAR(5) | nullable |
| `rest_detected_end` | VARCHAR(5) | nullable |
| `rest_detected_parking_feedback` | VARCHAR(16) | nullable |

### 9.4 `plans`（Plan）

| 列 | 型 | 制約 |
| --- | --- | --- |
| `id` | INTEGER | PK, autoincrement |
| `company_id` | VARCHAR(64) | FK companies.id, NOT NULL, index |
| `driver_id` | VARCHAR(64) | FK drivers.id, NOT NULL, index |
| `vehicle_id` | VARCHAR(64) | FK vehicles.id, nullable, index |
| `departure_time` | VARCHAR(5) | NOT NULL |
| `selected_stop` | VARCHAR(1) | NOT NULL（`ok` の提案のみ保存可） |
| `stop_name` | VARCHAR(100) | NOT NULL |
| `stop_minutes_from_start` | INTEGER | NOT NULL |
| `rest_minutes` | INTEGER | NOT NULL |
| `rest_start_time` | VARCHAR(5) | NOT NULL |
| `rest_end_time` | VARCHAR(5) | NOT NULL |
| `estimated_arrival_time` | VARCHAR(5) | NOT NULL |
| `delay_minutes` | INTEGER | NOT NULL |
| `delivery_conflict` | BOOLEAN | NOT NULL, default false |
| `reasons` | JSON | NOT NULL（日本語文の配列） |
| `created_at` | VARCHAR(40) | NOT NULL（UTC ISO8601） |

- `rest_record` リレーションは 1 対 0..1（`uselist=False`, cascade all, delete-orphan）。
- 保存されない入力: `advance_minutes`、目標値（`rest_minutes` に保存）、駐車場入力スナップショット、`alternatives`。理由文は保存されるが、入力の完全な再現には不足する（`PROBLEMS.md` P-12）。

### 9.5 `rest_records`（RestRecord）

| 列 | 型 | 制約 |
| --- | --- | --- |
| `id` | INTEGER | PK, autoincrement |
| `plan_id` | INTEGER | FK plans.id, NOT NULL, **UNIQUE**（1 計画 1 実績） |
| `driver_id` | VARCHAR(64) | FK drivers.id, NOT NULL, index |
| `actual_start_time` | VARCHAR(5) | NOT NULL |
| `actual_end_time` | VARCHAR(5) | NOT NULL |
| `rest_minutes` | INTEGER | NOT NULL（`end - start` を分で計算） |
| `parking_feedback` | VARCHAR(16) | NOT NULL（available/full/unknown） |
| `recorded_via` | VARCHAR(32) | NOT NULL, default `manual`（manual / vehicle_sensor） |
| `created_at` | VARCHAR(40) | NOT NULL |

---

## 10. API 仕様

- ベース URL: `http://127.0.0.1:8000`
- 形式: JSON（UTF-8）。Swagger UI: `/docs`
- エラー形式: `{"detail": "日本語メッセージ"}`（422 のバリデーションエラーは FastAPI 標準の配列）
- CORS: `allow_origins=settings.cors_origins`（既定 `*`）、`allow_credentials=False`、`allow_methods=["*"]`、`allow_headers=["*"]`
- 認証ヘッダー: 下記で「ドライバー」「配車担当者」と記したものは `X-Demo-Identity` 必須。

### 10.1 エンドポイント一覧

| メソッド | パス | 認証 | 成功時 | 説明 |
| --- | --- | --- | --- | --- |
| GET | `/health` | 不要 | 200 HealthOut | 稼働確認 |
| GET | `/api/route` | 不要 | 200 RoutePayload | デモ区間と候補 |
| GET | `/api/traffic/eta?scenario_delay=N` | 不要 | 200 TrafficEtaOut | 渋滞遅れ |
| POST | `/api/planner/recommend` | ドライバー | 200 PlannerRecommendationOut | 提案（保存なし） |
| POST | `/api/plans` | ドライバー | 200 SavedPlanOut | 再計算して計画保存 |
| POST | `/api/rests` | ドライバー | 200 SavedPlanOut | 実績記録 |
| GET | `/api/me/history` | ドライバー | 200 HistoryOut | 自分の履歴 |
| GET | `/api/me/vehicle` | ドライバー | 200 VehicleInfoOut | 自分の割当車両とテレメトリ |
| GET | `/api/fleet/overview` | 配車担当者 | 200 FleetOverviewOut | 会社全体の概要 |

> 実装は FastAPI の既定どおり、作成系（`POST /api/plans`・`POST /api/rests`）も **HTTP 200** を返す（201 ではない）。`PROBLEMS.md` P-14。

### 10.2 `GET /health`

レスポンス（200）:

```json
{
  "status": "ok",
  "app": "restpilot-api",
  "traffic_provider": "mock"
}
```

### 10.3 `GET /api/route`

レスポンス（200）:

```json
{
  "from": "東京（デモ出発地）",
  "to": "静岡（デモ目的地）",
  "total_free_flow_minutes": 140,
  "stops": [
    { "id": "A", "name": "A地点（デモ）", "minutes_from_start": 20 },
    { "id": "B", "name": "B地点（デモ）", "minutes_from_start": 50 },
    { "id": "C", "name": "C地点（デモ）", "minutes_from_start": 85 }
  ]
}
```

### 10.4 `GET /api/traffic/eta?scenario_delay=N`

- `scenario_delay`: 整数、既定 0（`mock` 時は 0〜60 にクランプ。非整数は 422）。
- レスポンス（200）: `TrafficEtaOut`

```json
{
  "provider": "mock",
  "is_mock": true,
  "free_flow_minutes": 140,
  "traffic_minutes": 151,
  "delay_minutes": 11,
  "captured_at": "2026-12-17T14:52:00Z",
  "note": "開発用の合成渋滞データです"
}
```

- エラー（503）: `{"detail": "TomTom の API キーが設定されていません（環境変数 TOMTOM_API_KEY）。"}` 等。TomTom の失敗はモックへフォールバックしない。

### 10.5 `POST /api/planner/recommend`

- 認証: ドライバー
- リクエスト（`PlannerRequest`）:

```json
{
  "departure_time": "08:00",
  "rest_target_minutes": 60,
  "advance_minutes": 0,
  "traffic_delay_minutes": 0,
  "parking": { "A": "available", "B": "available", "C": "available" },
  "arrival_deadline": null
}
```

- レスポンス（200、`ok` の例）:

```json
{
  "outcome": "ok",
  "selected_stop": "B",
  "stop_name": "B地点（デモ）",
  "stop_minutes_from_start": 50,
  "rest_minutes": 60,
  "departure_time": "08:00",
  "rest_start_time": "08:50",
  "rest_end_time": "09:50",
  "estimated_arrival_time": "11:20",
  "delay_minutes": 0,
  "delivery_conflict": false,
  "reasons": [
    "出発から50分地点で、目標60分の休憩を取れます。",
    "B地点の駐車場は空きが確認できています。",
    "A地点も条件は満たしますが、より出発から時間が経つB地点を優先しました。",
    "C地点は目標タイミング（出発後60分以内）を過ぎるため対象外です。"
  ],
  "alternatives": [
    { "stop_id": "A", "stop_name": "A地点（デモ）", "status": "feasible", "reason": "条件は満たしますが、より出発から時間が経つB地点を優先しました。" },
    { "stop_id": "B", "stop_name": "B地点（デモ）", "status": "selected", "reason": "選択しました。出発から50分地点で、目標60分の休憩が取れます（駐車場は空き）。" },
    { "stop_id": "C", "stop_name": "C地点（デモ）", "status": "infeasible", "reason": "目標タイミング（出発後60分以内）を過ぎるため対象外です。" }
  ],
  "message": "B地点（デモ）で60分の休憩を取る計画です（休憩 08:50〜09:50、到着予定 11:20）。"
}
```

- `replan` の場合も **200** で `outcome: "replan"`, `selected_stop: null`, `rest_start_time: null`, `rest_end_time: null`, `rest_minutes: rest_target_minutes` を返す。
- エラー: 401（ヘッダーなし・不明）、403（配車担当者）、422（型・範囲・時刻形式・未知フィールド・必須欠落）。`rest_target_minutes` 範囲外、`departure_time` が `7:00` や `24:00` 等は 422。

### 10.6 `POST /api/plans`

- 認証: ドライバー
- リクエスト: `PlannerRequest` と同じ。
- 処理: サーバーで `recommend(payload)` を再実行。
  - `outcome == "replan"` → **422** `{"detail": "<提案メッセージ>"}`
  - `ok` → ドライバーの割当車両を検索し `Plan` を作成（`vehicle_id` は車両があればその ID、なければ null）。`rest_record` は null。`created_at` は UTC ISO8601。
- レスポンス（200）: `SavedPlanOut`（`vehicle` は `VehicleSummaryOut` または null、`rest_record` は null）。保存のたびに新しい計画が作られる（べき等キーなし。同じ内容を再送すると複数計画になる）。
- エラー: 401 / 403 / 422。

### 10.7 `POST /api/rests`

- 認証: ドライバー
- リクエスト（`RestRecordCreate`、`extra="forbid"`）:

| フィールド | 型 | 制約 |
| --- | --- | --- |
| `plan_id` | int | 必須、1 以上 |
| `parked_confirmed` | StrictBool | 必須。`true` のみ許可（`false` は 422、`"true"` 等の非 bool も 422） |
| `actual_start_time` | string | 必須、`HH:MM` |
| `actual_end_time` | string | 必須、`HH:MM`、`actual_start_time` より後（同日） |
| `parking_feedback` | string | 必須、`available` \| `full` \| `unknown` |
| `recorded_via` | string | 任意、既定 `manual`、`manual` \| `vehicle_sensor` |

- 処理とエラー:
  1. 認証・役割 → 401 / 403
  2. 計画が存在しない → **404**
  3. 計画の `driver_id` が自分でない → **403**
  4. その計画に既に実績がある → **409**
  5. 同じドライバーの既存実績と時間帯が重複（半開区間 `[start, end)`。端点が接するだけなら重複なし） → **409**
  6. `RestRecord` を作成（`rest_minutes = end - start`）。`UNIQUE(plan_id)` 違反（競合時）も 409 に変換
- レスポンス（200）: 更新後の計画 `SavedPlanOut`（`rest_record` を含む）。
- `recorded_via` はクライアント指定をそのまま保存する（センサー検知との照合はしない）。
- 予定と異なる日時・地点の実績も受け付ける（予定との照合なし）。
- 日付をまたぐ休憩（`actual_end_time <= actual_start_time`）は 422 で記録できない。

### 10.8 `GET /api/me/history`

- 認証: ドライバー
- 処理: 自分の `Plan` を `created_at DESC, id DESC` で取得し、`vehicle` と `rest_record` を eager load。
- レスポンス（200、`HistoryOut`）:

```json
{
  "driver": { "id": "demo-02", "name": "ドライバー 02", "company_name": "デモ運輸" },
  "plans": [
    {
      "id": 1,
      "driver_id": "demo-02",
      "departure_time": "07:00",
      "selected_stop": "A",
      "stop_name": "A地点（デモ）",
      "stop_minutes_from_start": 20,
      "rest_minutes": 60,
      "rest_start_time": "07:20",
      "rest_end_time": "08:20",
      "estimated_arrival_time": "10:20",
      "delay_minutes": 0,
      "delivery_conflict": false,
      "reasons": ["...", "..."],
      "created_at": "2026-12-17T14:52:00Z",
      "vehicle": {
        "id": "veh-02",
        "plate_number": "静岡 200 い 56-78",
        "chassis_number": "RP2-DEMO-0002",
        "vehicle_type": "中型冷凍トラック",
        "length_m": 6.2,
        "height_m": 3.1,
        "max_payload_kg": 4000,
        "has_reefer": true,
        "telematics_source": "車載テレマティクス（モック）"
      },
      "rest_record": {
        "id": 1,
        "plan_id": 1,
        "actual_start_time": "07:25",
        "actual_end_time": "08:25",
        "rest_minutes": 60,
        "parking_feedback": "available",
        "recorded_via": "vehicle_sensor",
        "created_at": "2026-12-17T14:52:00Z"
      }
    }
  ]
}
```

### 10.9 `GET /api/me/vehicle`

- 認証: ドライバー
- 処理: `driver_id = 自分` かつ `company_id = 自社` の `Vehicle` を 1 件取得。
- レスポンス（200、`VehicleInfoOut`）: `VehicleSummaryOut` の全フィールド + `telemetry`（`VehicleTelemetryOut`）。

```json
{
  "id": "veh-01",
  "plate_number": "品川 100 あ 12-34",
  "chassis_number": "RP2-DEMO-0001",
  "vehicle_type": "大型ウイングトラック",
  "length_m": 8.5,
  "height_m": 3.4,
  "max_payload_kg": 10000,
  "has_reefer": false,
  "telematics_source": "車載テレマティクス（モック）",
  "telemetry": {
    "captured_at": "2026-12-17T14:52:00Z",
    "location_label": "B地点（デモ）付近",
    "stop_id": "B",
    "speed_kmh": 0,
    "ignition_on": false,
    "parking_brake": true,
    "parked_since": "08:50",
    "odometer_km": 48210,
    "reefer_on": false,
    "parking_observation": "available",
    "rest_detected": {
      "stop_id": "B",
      "stop_name": "B地点（デモ）",
      "start_time": "08:50",
      "end_time": "09:50",
      "parking_feedback": "available"
    }
  }
}
```

- エラー: 401 / 403 / **404**（割当車両なし）。

### 10.10 `GET /api/fleet/overview`

- 認証: 配車担当者（ドライバーは 403）
- 処理: 自社の全ドライバー（`id` 昇順）、全車両、全計画、全実績を取得して集計。
- レスポンス（200、`FleetOverviewOut`）:

```json
{
  "company": { "id": "demo-company", "name": "デモ運輸" },
  "totals": { "drivers": 2, "plans": 1, "rests": 1 },
  "drivers": [
    {
      "id": "demo-01",
      "name": "ドライバー 01",
      "vehicle": { "...VehicleInfoOut（telemetry 含む）...": "..." },
      "plan_count": 0,
      "rest_count": 0,
      "latest_plan": null,
      "latest_rest": null
    },
    {
      "id": "demo-02",
      "name": "ドライバー 02",
      "vehicle": { "...VehicleInfoOut...": "..." },
      "plan_count": 1,
      "rest_count": 1,
      "latest_plan": {
        "id": 1,
        "selected_stop": "A",
        "stop_name": "A地点（デモ）",
        "departure_time": "07:00",
        "rest_start_time": "07:20",
        "rest_end_time": "08:20",
        "estimated_arrival_time": "10:20",
        "created_at": "2026-12-17T14:52:00Z",
        "has_rest": true
      },
      "latest_rest": {
        "actual_start_time": "07:25",
        "actual_end_time": "08:25",
        "rest_minutes": 60,
        "parking_feedback": "available",
        "recorded_via": "vehicle_sensor",
        "created_at": "2026-12-17T14:52:00Z"
      }
    }
  ]
}
```

- `latest_plan`: そのドライバーの最新計画（`created_at DESC, id DESC` の先頭）。`latest_rest`: そのドライバーの最新実績（`RestRecord.created_at DESC, id DESC` の先頭）。
- 睡眠・体調などのフィールドは含まない。

### 10.11 共通エラー応答

| ステータス | 発生条件 | 例 |
| --- | --- | --- |
| 401 | `X-Demo-Identity` なし・空・未知 | `{"detail": "認証ヘッダー X-Demo-Identity を指定してください。"}` |
| 403 | 役割不一致、他ドライバーの計画への実績記録 | `{"detail": "この操作はドライバーアカウントでのみ利用できます。"}` |
| 404 | 計画・車両が見つからない | `{"detail": "指定された計画が見つかりません。"}` |
| 409 | 実績の二重登録・時間帯重複 | `{"detail": "この計画にはすでに休憩が記録されています。"}` |
| 422 | 入力検証エラー（型・範囲・時刻形式・`parked_confirmed=false`・未知フィールド） | FastAPI 標準の `detail` 配列、または日本語メッセージ |
| 503 | TomTom 交通情報取得失敗（キー未設定含む） | `{"detail": "TomTom の API キーが設定されていません（環境変数 TOMTOM_API_KEY）。"}` |

---

## 11. オフライン動作仕様

実装: `mobile/src/lib/client.ts`、`mobile/src/lib/offline.ts`、`mobile/src/lib/planner.ts`。

- **接続判定**: `tryNetwork` がリクエストを実行し、成功すれば `mode = api`。`ApiError`（HTTP 4xx/5xx）以外の例外（`fetch` のネットワーク失敗、タイムアウト 4 秒による Abort 等）で `mode = offline` に切り替え、呼び出し側は端末内モックの結果を返す。
- **HTTP エラーはオフライン扱いにしない**: 例: 提案が 422、認証エラーなどはそのままエラー表示。
- **接続先**: `EXPO_PUBLIC_API_URL` → Expo の `hostUri` のホスト（localhost / 127.0.0.1 以外なら `http://<host>:8000`）→ `http://127.0.0.1:8000`。
- **オフライン時のモック**:
  - ドライバー: `demo-01` / `demo-02`（デモ運輸）
  - 車両: `OFFLINE_VEHICLES` に `veh-01` / `veh-02` をシードと同じ値で固定定義（`captured_at` はモジュール読み込み時刻）
  - 計画・実績: モジュール内の配列。初期状態で `demo-02` のサンプル計画 1 件（実績つき、`recorded_via=vehicle_sensor`、`created_at` は起動 1 時間前）のみ。`demo-01` は 0 件
  - 提案: `recommendPlan`（TS 実装）。`mockEta` は遅れを 0〜60 にクランプし `is_mock: true`
  - 保存: `localSavePlan` / `localRecordRest`（`replan` は 422、他ドライバー計画は 403、二重・重複は 409、駐車確認 false や時刻不正は 422 を投げる）
  - 集計: `localHistory`、`localFleet`
- **永続化なし**: メモリのみ。ページ再読み込み・アプリ再起動で消える。`demo-02` のサンプルは再び初期状態に戻る。
- **復帰**: 次のリクエストが成功すると `mode = api` に戻る（画面右上のバッジが更新される）。オフライン中に保存した計画はサーバーへ同期されない。
- **運行シミュレーション**: クライアント内計算のみで API を使わないため、オンライン／オフラインで挙動は変わらない（接続バッジのみ `mode` に従う）。

---

## 12. 非機能要件・設計方針

### 12.1 UI / デザイン

- オフホワイト背景（`#F8F7F2`）、near-black 文字（`#1B1B18`）、落ち着いた緑 1 色のアクセント（`#2F6B50`）。警告は琥珀、危険は赤茶。
- 影ではなく細い境界線・薄い背景で区切る。角丸は大きめ（10〜24px）。余白は広め。
- ダークモードなし（`app.json` の `userInterfaceStyle: "light"`、ステータスバーは dark）。
- フォントはシステムの日本語フォント（Web は system-ui 系、RN は OS 標準）。
- 日本語 UI。マーケティング調の煽り文句を避け、いまの状態と次の操作を短く示す。
- 画面: 共通 `Screen` コンテナ（ドライバーは最大幅 620、配車ダッシュボードは最大幅 1120、幅 820px 以上で 2 カラム）。
- 運行シミュレーションは同じ配色・カード・境界線のスタイル。幅 900px 以上で地図＋車両/センサー、イベントログ＋サマリーの 2 カラム、狭幅では縦積み（フェーズカードは 2 列、幅 520px 未満でセンサーカードを縦積み）。
- `DemoBanner`（`DEMO・合成データ`）を常時表示。`ModeBadge` で `API 接続中` / `オフライン` / `確認中` を表示。

### 12.2 パフォーマンス・信頼性

- 提案ロジックは純粋関数（I/O・乱数なし）。
- 交通 API タイムアウト: TomTom 10 秒。モバイル API タイムアウト: 通常 4 秒、health 2.5 秒。
- SQLite は単一ファイル・小規模デモ向け。高同時実行や大規模データは対象外。
- トランザクション: 各リクエストで Session を開閉。実績作成は `UNIQUE(plan_id)` と `IntegrityError` 捕捉で二重登録を 409 化。時間帯重複チェックはアプリケーション側のチェックであり、厳密な同時実行直列化は保証しない。
- 監視・ログ・メトリクスは未実装。

### 12.3 セキュリティ・プライバシー（実験版の制約）

- 認証ヘッダーはなりすまし可能。認可は役割と所有者チェックのみ。
- 既定 CORS `*`、`allow_headers=*`。ローカル利用前提であり、公開しない。
- API キーは OS の環境変数で指定する（`backend/.env` は自動読込されない。詳細は `PROBLEMS.md` P-13）。Git にコミットしない。
- 健康データは端末内のみ。API は未知フィールドを 422 で拒否。
- 本番前に必要なもの: OIDC 等の認証、テナント分離、RBAC、監査ログ、暗号化、保存期間・削除、レート制限、CSRF/CORS 制限、シークレット管理。

### 12.4 対応環境・制約

- バックエンド: Python 3.11 以上想定（検証環境 3.11.9）。依存: `fastapi==0.168.1`, `uvicorn==0.58.0`, `SQLAlchemy==2.1.10`, `pydantic==2.14.4`, `httpx==0.29.0`, `pytest==9.2.0`。
- モバイル: Node.js 24 系 / npm 11 系で検証。Expo SDK 58（`expo ~58.1.4`）、React 19.3.0、React Native 0.88.2、react-native-web 0.21.4、react-native-svg 15.16.0、TypeScript 6.0.3。Lint は eslint ^9.0.0 / eslint-config-expo ~58.0.4（`mobile/eslint.config.js`、`npm.cmd run lint`）。
- Android 実機は Expo Go 想定（ネイティブ健康データ連携は未実装・開発ビルドが必要）。
- Google Chrome で Web 版の動作・スクリーンショット確認を実施。

### 12.5 シードと初期化

- アプリ起動時（`create_app`）に `init_database`（`create_all`）と `ensure_base_identities` を実行。企業 `demo-company`、ドライバー 2 名、車両 2 台が無ければ作成（計画は作らない）。
- `python -m app.seed` は `ensure_base_identities` に加え、`demo-02` の計画が 0 件のときだけサンプル計画 + 実績を 1 件作成（冪等）。出力例: `シード完了（サンプル計画を追加しました）: 企業=1 ドライバー=2 計画=1 休憩記録=1`。
- スキーマ変更時のマイグレーションは無い。古い DB は削除して再シードする。

---

## 13. 検証方法と受入確認（2026-12-18 時点）

| チェック | コマンド | 結果 |
| --- | --- | --- |
| バックエンドテスト | `backend/` で `..\.venv\Scripts\python.exe -m pytest -q` | **102 passed**（test_api 66 / test_planner 12 / test_traffic 24）、1 warning（Starlette/httpx の非推奨警告） |
| モバイル Lint | `mobile/` で `npm.cmd run lint` | 通過（エラー・警告なし） |
| モバイル型チェック | `mobile/` で `npm.cmd run typecheck` | 通過 |
| モバイルテスト | `mobile/` で `npm.cmd test` | **13 passed**（planner 7 + simulation 6） |
| Web ビルド | `mobile/` で `npm.cmd run export:web` | 成功（`mobile/dist/`） |
| 実ブラウザ確認 | ローカル API + 静的配信で Playwright（Chrome、リポジトリ外の一時スクリプト） | 画面遷移・提案・保存・実績記録・replan・配車ダッシュボード、運行シミュレーション（再生で時計が進む、CO2 高値警告、温度低下警告、到着、ホーム/配車からの遷移、モバイル幅での横スクロールなし）を確認、コンソールエラー 0（クリーンな DB で再確認） |
| ドキュメント | PDF 11 ページ（v2.1、2026-12-18 時点。運行シミュレーション・モバイル 13 テストを反映）、Excel 6 シート（Excel で再計算、数式エラー 0） | 確認済み |

テスト被覆の概要:

- 認証・権限（401/403）、CORS、プロバイダー選択と fail closed（503）、モック ETA のクランプ・422
- 提案ロジック（境界値、空き不明、満車、早め+遅れ、納期超過、日付跨ぎ、決定性、ルート）
- 計画保存（再計算、replan 拒否、遅れ・納期フラグ、車両紐付け）、履歴の並び順、未知フィールド拒否
- 実績記録（正常系、分計算、駐車確認、`recorded_via`、404/403/409、時間帯重複の半開区間、同一ドライバーのみ重複判定、他ドライバー計画）
- 車両取得（車台情報・テレメトリ・認証・役割・404）
- 配車概要（集計、健康データ非含有、空状態、シードサンプル反映）、シードの冪等性
- モバイル planner: 標準 B 選択、B 不確実で A、候補なし、早め+遅れ replan、納期超過警告、日付跨ぎ、モック ETA
- モバイル simulation（6 件）: 07:00 出発〜10:20 到着・休憩中の走行進捗停止、休憩後の進捗再開、荷室温度の最適/高値/冷却、CO2 上昇・換気警告・窓開けでの低下、フェーズとイベントの順序、ルート補間と部分パス

テストされていない範囲（手動確認・将来の課題）: オフラインモードの自動テスト、UI コンポーネントテスト、E2E の自動テスト（リポジトリ外の Playwright スクリプトで手動実施）、実機 Android、TomTom 実 API。運行シミュレーションは計算ロジックのみ自動テストされ、画面表示・アニメーションは自動テストされていない。

---

## 14. 既知の問題・制約

詳細は [`../PROBLEMS.md`](../PROBLEMS.md) を参照。仕様上重要なもの:

- **P-01〜P-03**: バックエンドとオフラインの planner の差異（日付跨ぎ納期判定、`H:MM` 許容、replan 時の `delivery_conflict`）。
- **P-04**: DB マイグレーションなし（スキーマ変更時は DB 削除が必要）。
- **P-05**: 認証ヘッダーがなりすまし可能、CORS 既定 `*`、公開不可。
- **P-06**: 休憩検知の判定ロジックは未実装で、`rest_detected` はシード固定値。
- **P-07**: `recorded_via` はクライアント申告値で、センサー検知との照合なし。
- **P-08**: 予定日・旅行日を持たず、履歴は保存時刻順。日付をまたぐ休憩は記録不可。
- **P-09**: オフラインはメモリのみで永続化なし・再同期なし。
- **P-10**: TomTom は 1 回の ETA 取得で 2 リクエスト消費（無料枠に注意）。
- **P-11**: テストギャップ（オフライン・UI・E2E 自動テストなし）。
- **P-12**: 計画に保存していない入力（早め設定・駐車場入力スナップショット）があり、監査目的では再現性が弱い。
- **P-13**: `.env` は自動読込されず、環境変数は OS / PowerShell で設定する必要がある。
- **P-14**: 作成 API が HTTP 200 を返す（201 ではない）。モック ETA のシナリオ遅れは 0〜60 に黙ってクランプされ、クエリに範囲制約がない。
- **P-15**: 車両割当は 1 ドライバー : 1 車両の固定で、割当変更 API・交代履歴がない。
- **P-16**: `POST /api/plans` にべき等性がなく、再送すると計画が重複作成される。
- **P-17**: 料金・規約・法規・外部 API・KPI の前提は一次情報で未確認（`restpilot-v2-research.xlsx`、`restpilot-v2-spec-proposal-poc.pdf` 参照）。
- **P-18**: 運行シミュレーションの地図・荷室温度・CO2 は合成値で、実テレマティクス・冷凍車温度管理基準・車内 CO2 基準には基づかない。

---

## 15. 将来拡張（概要）

詳細は [vehicle-linked-evolution.md](./vehicle-linked-evolution.md) と `restpilot-v2-research.xlsx` を参照。

- **Phase 1**: 既存テレマティクス／デジタコ／ゲートウェイから位置・点火・停車を取得（1 社・数台）
- **Phase 2**: 車両サイズ・冷凍機・停車観測を提案ルールへ組み込み、実データで精度検証
- **Phase 3**: 複数社の駐車場観測を匿名化して蓄積・共有
- **Phase 4**: デジタコ・運行管理・配車システムと連携、労務・納品期限と統合
- 本番基盤: 認証・テナント分離・監査ログ・DB マイグレーション・自動テスト拡充

---

## 16. 変更履歴

| 日付 | バージョン | 内容 |
| --- | --- | --- |
| 2026-12-17 | 1.0 | 初回実装（Expo + FastAPI の基本フロー、デモ区間、モック交通プロバイダー、オフライン動作、ドキュメント） |
| 2026-12-18 | 2.0 | 車両（車台）マスター・計画への車両紐付け・車両センサー（モック）・`recorded_via`・配車ダッシュボードの車両表示・UI 刷新・テスト 102 件・仕様書/引き継ぎ/問題一覧を整備 |
| 2026-12-18 | 2.1 | 運行シミュレーション画面（`/simulation`、合成マップ・走行アニメーション・荷室温度/CO2・イベントログ・サマリー）を追加。ホーム/配車からの導線、モバイル Lint 設定、simulation テスト 6 件追加（モバイル計 13 件） |
