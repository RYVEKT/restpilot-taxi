# RestPilot v2 仕様書

## 2026-12-19 追補：夜間・日付跨ぎと連続運転時間チェック

- 計画・提案・実績を **運行日（`service_date`、`YYYY-MM-DD`）＋絶対ローカル日時（`YYYY-MM-DDTHH:MM`）** で扱うようにした。夜間運行や翌日にかかる休憩・到着、年跨ぎを扱える。`HH:MM` の既存フィールドは表示・後方互換のため残す。
- 納品期限 `arrival_deadline`（`HH:MM`）は、出発日以降で**出発時刻以降の最初の出現**として絶対日時に解決する（例: 23:30 出発・02:00 期限 → 翌日 02:00）。レスポンスは `arrival_deadline_at`。期限ラベルは翌日なら `HH:MM（翌日）`。到着が期限ちょうどなら超過なし。
- 休憩実績は `service_date` 省略時に計画から推定する（計画出発より前の時刻は翌日）。終了時刻が開始時刻以前なら翌日とみなす。同一時刻は 422、実績が 12 時間超は 422、休憩開始が計画の出発前・到着予定後は 422。重複判定は絶対日時の半開区間 `[start, end)`。
- 改善基準告示（貨物自動車運送事業、令和4年厚生労働省告示第367号・2024-04-01 適用）のうち、**連続運転時間（4 時間、SA/PA 等に駐停車できない場合の 4 時間 30 分例外、休憩は 1 回おおむね 10 分以上・合計 30 分以上）** を参考値として評価し、`compliance` と `message` で警告する。選択ルール（閾値内で最も遅い駐車可能地点）は変えない。`reasons` の 2〜4 件の不変条件を守るため、警告文は `reasons` に混ぜない。
- 判定は `compliant`（連続運転 240 分以下かつ休憩 30 分以上）、`exception_required`（241〜270 分。4 時間 30 分例外は当日のやむを得ない事情が必要で、計画の前提にはできない）、`violation`（271 分超または休憩 30 分未満）。これは**適法性の判定ではなく**、基準の確認を促す警告。
- 停車候補の表示名を実在施設名（`港北PA（下り・デモ）`・`海老名SA（下り・デモ）`・`足柄SA（下り・デモ）`）に統一。所要時間・空き状況・地図形状は合成値。
- 調査の一次情報・未確認事項・タクシー切り分け・専門家レビュー依頼は [regulatory-notes.md](./regulatory-notes.md) を参照。`PROBLEMS.md` の P-01〜P-03・P-08 は RESOLVED、P-17・P-21（過労運転防止選定機器・補助金）・P-22（タクシーの仮眠直後問題の分離）は要確認。
- DB スキーマを変更したため、既存の `backend/restpilot.db` は削除して再シードが必要（P-04）。

## 2026-12-18 追補：東京〜岐阜羽島ICのマップ

運行の自動取得後、ドライバーの「きょうの運行」と保存した計画の記録画面に `DriverRestMap` を表示。港北PA（A・20分）、海老名SA（B・50分）、足柄SA（C・85分）のうち選定した休憩候補を強調し、休憩時刻を表示する。条件変更中・再計画時は「前回の休憩提案」と表示する。施設名は実在、道路形状・所要時間・満空は合成値。全行程の休憩計画を網羅しない。基本所要時間は300分、標準運行は08:00発・海老名SA08:50〜09:50・14:00着・納品期限15:00。バックエンドとオフラインの固定区間を揃え、選択ルールは維持する。

`npm run export:subpath` で `/restpilot` 用に出力し、`mobile/hosting/wrangler.jsonc` の Worker で既存ドメインの `/restpilot*` に配信する。既存のCloudflareプロキシ済みDNSを利用し、DNSレコード追加は不要。公開状況はセッションログを参照。


| 項目 | 内容 |
| --- | --- |
| 文書バージョン | 2.5（夜間・日付跨ぎの絶対時刻モデルと連続運転時間チェックを反映した実験版） |
| 最終更新 | 2026-12-19 |
| 対象リポジトリ | `restpilot-v2`（バックエンド + モバイル/Web） |
| 対象読者 | 開発者、将来このリポジトリを引き継ぐ AI / 人、POC 検討者 |
| 関連文書 | [how-to-use.md](./how-to-use.md)（使い方）、[regulatory-notes.md](./regulatory-notes.md)（規制・選定機器・タクシー切り分けの調査ノート）、[vehicle-linked-evolution.md](./vehicle-linked-evolution.md)（進化構想）、`../PROBLEMS.md`（既知の問題）、`../LAST_SESSION_LOG.md`（前回セッションの引き継ぎ）、`../READMEAI.txt`（AI 向け入口） |

> **免責（必ず読むこと）**
> - 本仕様は**実験用プロトタイプ**の実装仕様であり、実際の運行判断・運転の可否の判断には使えない。
> - 表示・保存するデータはすべて**合成データ**。実在の企業・ドライバー・車両・渋滞・駐車場の情報ではない。
> - 医療・法規・労務に関する助言ではない。眠気や体調に不安があるときは、予定にかかわらず安全を確保して速やかに休憩する、という前提をアプリは優先する。
> - 認証・権限管理・テナント分離は未実装（デモ用ヘッダー方式）。インターネットに公開しないこと。
> - 本仕様は実装（`backend/app/`、`mobile/src/`）と 2026-12-19 時点のテスト結果に基づく。齟齬を見つけたら `PROBLEMS.md` に追記し、実装を正とする。
> - 連続運転時間の `compliance` は改善基準告示の一部（連続運転時間）を固定デモ区間の単一休憩について評価した参考値であり、その他の拘束時間・休息期間・2日平均運転時間等や実際の適法性は判定しない。

---

## 1. 製品概要

### 1.1 目的

トラックドライバーが「いつ・どこで・どれだけ休憩するか」を、体調（端末内）と運行条件から**理由つき**で提案し、計画・実績・車両（車台）・車両センサー（モック）を紐付けて配車担当者が確認できるようにする B2B 向け実験用プロトタイプ。

### 1.2 役割と画面

| 役割 | 利用環境 | 画面 | 主な機能 |
| --- | --- | --- | --- |
| ドライバー | 端末モック（Web・実機どちらも可） | `/driver` | 1 台の端末モック内で、乗務開始 → ヘルスデバイス接続（モック）→ 配車システム（モック）から本日の運行を自動取得 → 休憩地点の自動最適化 → 条件の手動編集（折りたたみ）→ 計画確定 → 実績記録（センサー/手入力）→ 履歴確認 |
| 運行管理者（配車担当者） | PC ブラウザ | `/fleet` | 会社全体のドライバー・車両（車台）・センサー状態・最新計画・最新実績の一覧（睡眠・体調は非表示）。「ライブ運行デモ」から `/simulation` へ遷移 |
| デモ閲覧（補助画面） | PC ブラウザ・モバイル | `/simulation` | 合成データの運行シミュレーション（地図・走行アニメーション・荷室温度/CO2・イベントログ・計画/実績サマリー・合成条件からのルート最適化）。API・DB 不使用 |

ホーム画面 `/` は入口を **2 つだけ** 表示する。`role-driver`「ドライバーが見る画面」→ `/driver`、`role-dispatcher`「運行管理者が見る画面」→ `/fleet`。ドライバー 01 / 02 の選択カードと `/simulation` のカードは置かない。`/simulation` は `/fleet` の「ライブ運行デモ」から開く。`/driver` は `demo-01` 固定で、`/fleet` のドライバー一覧には `demo-01`・`demo-02` の両方が並ぶ（名簿表示であり入口選択ではない）。`/simulation` はヘッダーの「← ホーム」、フッターの `/driver`・`/fleet` リンクで移動できる。`/driver`・`/fleet`・`/simulation` の「← ホーム / ← 戻る」は履歴があれば戻り、なければ `/` に置き換える。

### 1.3 スコープ（実験版で実装済み）

- **ドライバー端末デモ（`/driver`）**: 1 台の端末枠（`DeviceFrame`）の中で、乗務開始 → ヘルスデバイス（モック `b.ring G2`）接続 → 配車システム（モック）からの運行自動取得 → 休憩地点の自動最適化 → 計画確定 → 実績記録（車両センサー/手入力）→ 履歴確認（`DriverApp`）。配車情報・健康デバイス・法定休憩 60 分はクライアント内モック（`driverDemo.ts`、`PROBLEMS.md` P-20）。条件の手動編集と手入力記録は折りたたみ内に残す
- 固定デモ区間（東京 → 岐阜羽島IC、休憩なし 300 分）の決定論的ルールによる休憩提案
- 運行日（`service_date`）＋絶対ローカル日時のデータモデル。夜間運行・日付跨ぎの休憩・到着・翌日納品期限・年跨ぎを扱える
- 改善基準告示（貨物自動車運送事業）の連続運転時間（4 時間、例外 4 時間 30 分、休憩 30 分以上）の参考判定 `compliance` と警告表示。選択ルールは変えない
- 提案の理由・代替候補の判定表示、条件を満たさない場合の再計画（`replan`）
- 計画の保存（ドライバーの割当車両へ自動紐付け）、実績記録、履歴表示
- 睡眠（モック `b.ring G2` / 手入力）は端末内のみで扱い、サーバーへ送信しない
- 車両（車台）マスターとモックの車両センサーテレメトリ、休憩検知モックの実績フォーム自動入力（`recorded_via`）
- 運行管理ダッシュボード（会社単位の集計とドライバー別カード）
- 運行シミュレーション画面（`/simulation`）: 合成区間の走行・休憩・温度調整を地図アニメーションと荷室温度/CO2 の変化で確認（クライアント内の決定論的計算のみ。API・DB 不使用）
- ルートマップ上のルート最適化パネル: 渋滞遅れ・目標休憩時間・各候補地点の駐車場空き状況（すべて合成条件の切替）から休憩地点を再計算し、`計算中…` → `最適化しました` → 最適化後のルート・タイムラインへ更新（`replan` 時は前回の有効ルートを保持して警告）
- 交通 ETA プロバイダー抽象化（既定 `mock`、`tomtom` は fail closed で 503）
- API 未接続時のオフラインモード（端末内メモリ上のモックで同一画面を操作可能）
- デモデータのシード（冪等）
- バックエンド 126 件（test_api 77 / test_compliance 11 / test_planner 14 / test_traffic 24）・モバイル 37 件（planner 13 + simulation 12 + offline 5 + driverDemo 5 + driverJourney 2）の自動テスト

### 1.4 非スコープ（未実装・本番前の必須事項）

- 本番認証（OIDC 等）、テナント分離、権限管理、監査ログ、暗号化・保存期間管理
- 実際のテレマティクス / デジタルタコグラフ / CAN・J1939 / OBD / ETC2.0 / ドライブレコーダーとの接続
- 車両センサー値のリアルタイム更新（現在は固定のシード値）
- 休憩検知の判定ロジック（停車位置・点火 OFF・P ブレーキ ON・停車継続時間から計算する処理は未実装。`rest_detected_*` はシード固定値）
- 車両サイズ・冷凍機・駐車マス制約による候補フィルタ
- リアルタイムの駐車場満空情報、経路探索、任意区間のルーティング
- 数理最適化エンジンや時間依存の旅行時間予測に基づく経路・休憩計画の厳密解探索（シミュレーションのルート最適化は固定候補 A/B/C に対する閾値ルール選択）
- 改善基準告示の全項目の評価（拘束時間・休息期間・2日平均/2週間平均運転時間、複数休憩をまたぐ連続運転時間、4時間30分例外の事後記録・除外時間、分割休息・2人乗務等の特例）。現在は固定区間の単一休憩に対する連続運転時間の参考チェックのみで、適法性は判定しない
- 過労運転防止選定機器への適合・連携、補助金申請対応、ドライバーの疲労・眠気の測定（`PROBLEMS.md` P-21）
- タクシー（一般乗用旅客自動車運送事業）向けの改善基準・仮眠直後事故への対応（`PROBLEMS.md` P-22。トラックの休憩計画と分離して別途検討）
- 車両・ドライバーの交代履歴（現在は 1 ドライバー : 1 車両）
- DB マイグレーション（`create_all` のみ。スキーマ変更時は DB 再作成が必要）
- 休憩実績の修正・削除、計画の取り消し、複数休憩日の管理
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
| 運行日（`service_date`） | 計画・実績の基準日 `YYYY-MM-DD`。計画リクエストで省略時はサーバー（オフラインでは端末）のローカル当日 |
| 絶対ローカル日時 | `YYYY-MM-DDTHH:MM`。タイムゾーンを持たない単一ローカルタイムゾーン前提の日時（例 `2026-12-20T00:20`） |
| `compliance` | 改善基準告示の連続運転時間（4 時間・例外 4 時間 30 分・休憩 30 分以上）の参考判定。`compliant` / `exception_required` / `violation`。適法性の判定ではない |
| 閾値（threshold） | `目標休憩時間 − 早めの休憩 − 渋滞による遅れ`。候補地点が対象になる時間的窓 |
| `replan` | 条件を満たす候補がない状態。休憩時間は自動で延長・削減せず、条件見直しを促す |
| 車台番号 | 車両識別のための番号。モデル上は `chassis_number`（一意） |
| 車両センサー（モック） | 車載テレマティクスを模した固定の合成スナップショット。健康・睡眠データは含まない |
| オフラインモード | API へのネットワーク到達失敗時に端末内メモリ上のモックへ切り替える動作 |
| デモ区間 | 東京（デモ出発地）→ 岐阜羽島IC（デモ目的地）、休憩なし 300 分の合成区間 |
| 運行シミュレーション（`/simulation`） | 合成データで 07:00 出発〜13:00 到着の走行・休憩・温度/CO2 変化を再生し、合成条件から休憩地点を計算し直せるクライアント内デモ画面。バックエンド API・DB を使わない |
| ルート最適化（シミュレーション） | `optimizeSimulationRoute` / `OptimizerPanel`。固定区間 A/B/C の候補を、閾値ルール（`planner.ts` の `recommendPlan` を再利用）と手動切替の合成条件（渋滞遅れ・目標休憩時間・駐車場空き状況）で判定し、休憩地点とタイムラインを更新する機能。数理最適化やリアルタイム交通・駐車場情報の取得ではない |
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
| 連続運転時間チェック | Python（正）/ TypeScript（写し） | `backend/app/compliance.py`、`mobile/src/lib/planner.ts` | 改善基準告示の連続運転時間（240/270/30 分）の参考判定 `compliance` |
| DB | SQLite（既定 `sqlite:///./restpilot.db`、`backend/` 起動時） | `backend/restpilot.db`（Git 無視） | 企業・ドライバー・車両・計画・実績 |

モバイル側は同じ提案ルールを `mobile/src/lib/planner.ts` に TypeScript で実装している（オフライン用）。両者は規則・理由文・絶対日時の扱い・`compliance` 判定まで統一済み（2026-12-19、`PROBLEMS.md` の P-01〜P-03 は RESOLVED）。オンライン時はバックエンドの結果を正とし、オフライン計算は参考情報として同じ形で扱う。連続運転時間の判定は `backend/app/compliance.py` が正で、`planner.ts` の `evaluateContinuousDriving` が写し。運行シミュレーションは `mobile/src/lib/simulation.ts` の純粋関数だけで計算し、バックエンドへ運行データを送信しない（`checkHealth()` で接続バッジを更新するのみ）。ルート最適化も `simulation.ts` が `planner.ts` の `recommendPlan` を呼び出すクライアント内計算で、合成条件（渋滞遅れ・目標休憩時間・駐車場の空き状況）を手動で切り替えて計算する。実交通データ・SA/PA のリアルタイム満空情報は取得しない。Cloudflare Pages 等の `https` 静的配信では、`EXPO_PUBLIC_API_URL` 未設定のときクライアントを `OFFLINE_ONLY` とし、`/health` を含む API リクエストを一切送らず端末内モックで動作する（画面の接続バッジは「オフライン」）。SPA フォールバック用に `mobile/public/_redirects`（`/* /index.html 200`）を `mobile/dist/` へコピーする。手順は `docs/deploy-cloudflare-pages.md`。

### 3.2 実行環境・ポート

- バックエンド: `http://127.0.0.1:8000`（ループバック限定。`--host 127.0.0.1`）
- モバイル Web（開発）: Expo 開発サーバー（既定 `http://localhost:8081`）。静的書き出しは `mobile/dist/`
- API 接続先（モバイル）: `EXPO_PUBLIC_API_URL` → 未設定なら Expo の `hostUri` から推定 → 既定 `http://127.0.0.1:8000`。ただし `https` 配信かつ `EXPO_PUBLIC_API_URL` 未設定の場合は `OFFLINE_ONLY`（API リクエストなし、端末内モックのみ）
- 静的デモ公開（現行）: 既存ドメインの Cloudflare Worker `restpilot-subpath`（route `ryumakojima.com/restpilot*`）へ `mobile/dist/restpilot/` を配信する。ビルドは `npm.cmd run export:subpath`、デプロイは `npx.cmd wrangler deploy --config hosting/wrangler.jsonc`（バックエンド・DB は公開しない）。旧 Cloudflare Pages 方式（`restpilot-v2.pages.dev`）は `docs/deploy-cloudflare-pages.md` に参考として残す
- バックエンドは `backend/` ディレクトリで起動する前提（既定 DB パスが相対パスのため）
- 公開 Web デモ: `https://ryumakojima.com/restpilot/`（2026-12-19 デプロイ済み、Worker version `93e3ac43-22db-47a9-bfd5-bdce76a957e9`）。`mobile/dist/restpilot/` の静的配信のみで、FastAPI バックエンドは公開しない（`/driver`・`/fleet` はオフラインモック動作、`/simulation` はクライアント完結で動作）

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
- 入口カードは **2 つだけ**:
  - `01 ドライバーが見る画面`（testID `role-driver`）→ `/driver`。説明「乗務開始から、休憩計画の自動作成・実績記録まで（端末モック）」
  - `02 運行管理者が見る画面`（testID `role-dispatcher`）→ `/fleet`。説明「配車・運行状況と車両センサーを確認（PC ブラウザ向け）」
- 注記「合成地図・温度/CO2 のライブ運行デモは、運行管理者画面の「ライブ運行デモ」から開けます。」
- 起動時に `GET /health` で接続確認（タイムアウト 2.5 秒。`OFFLINE_ONLY` 時は送信しない）

### 4.2 ドライバー画面（`/driver`）

実装: `mobile/src/app/driver.tsx`（薄いラッパー）、`mobile/src/components/DeviceFrame.tsx`（端末枠）、`mobile/src/components/DriverApp.tsx`（本体）、`mobile/src/lib/driverDemo.ts`（配車・健康デバイスのモック）。1 台の端末モック（幅最大 430px・高さ最大 800px 程度）の中で完結し、`demo-01` 固定で動作する。画面は端末内のボトムタブ「きょうの運行」（`tab-trip`）と「記録」（`tab-record`）に分かれる。

> 配車情報（運行番号 `RP-204`、東京営業所（デモ）→ 岐阜羽島IC（デモ）、出発 `08:00`、納品期限 `15:00`、車両・法定休憩 60 分）と、ヘルスデバイス接続（`b.ring G2（モック）`、睡眠 6時間40分、23:10〜05:50）は**クライアント内の固定モック**。実際の配車システム API・Health Connect・実法令の解釈には接続していない。法定休憩 60 分はデモ用固定値で「要確認」と明記する（`PROBLEMS.md` P-20）。

#### 4.2.1 乗務開始〜自動取得（`boarding → health → dispatch → optimizing → ready`）

1. 初期表示（`boarding`）: ブランド表示、見出し「乗務を開始して、きょうの休憩を計画する。」、3 ステップの説明（ヘルスデバイスと接続 / 配車システムから運行を取得 / 休憩地点を自動で最適化）、「乗務を開始する」ボタン（`start-shift-button`）、プライバシー注記。
2. ボタン押下でヘルスデバイス（モック）への接続をシミュレート（約 0.4 秒）。`b.ring G2（モック）` に接続済みになる。
3. 続けて配車システム（モック）から本日の運行を自動取得（約 0.5 秒）。運行番号 `RP-204` を取得。
4. 取得した条件（運行日は端末のローカル当日、出発 `08:00`・目標休憩 `60` 分・早め `0`・渋滞遅れ `0`・駐車場 A/B `available`・C `uncertain`・納品期限 `15:00`）で `recommendPlan` を自動実行（約 0.4 秒）し、`ready` に遷移する。通常は **海老名SA（下り・デモ）（B）・08:50〜09:50・到着予定 14:00** が選ばれ、「最適化しました」と表示される。基本ケース（B・60 分）は休憩後の連続運転が 250 分となり `compliance.status = exception_required` の警告を表示する（C・90 分なら 215 分で `compliant`、A は 280 分で `violation`）。
5. 自動取得に失敗して `replan` になる場合は、その警告を表示して保存を無効にする。

#### 4.2.2 「きょうの運行」タブ

- ヘッダー: `DRIVER ・ きょうの運行`、ドライバー 01、`DEMO` バッジ。
- 取得元バー: `配車システム（モック）から自動取得`。
- 本日の運行カード: 運行番号 `RP-204`（`自動取得` バッジ）、出発 東京営業所（デモ） `08:00`、目的地 岐阜羽島IC（デモ）・納品期限 `15:00`、車両 `品川 100 あ 12-34 ・ 大型ウイングトラック`（車台 `RP2-DEMO-0001`）、法定休憩（デモ値）`60分`（注記「デモ設定・要確認」）、注意文「法定休憩 60分はデモ用の固定値です。実際の適用時間は法令・会社の規定に基づき要確認です。基本ケース（B地点・60分休憩）は休憩後の連続運転が250分となり4時間を超えるため例外扱いです。C地点（目標90分）を選ぶと連続運転は215分で4時間以内になります。」。
- ヘルス接続サマリー（`health-summary`）: `b.ring G2（モック） 接続済み`、睡眠 6時間40分（23:10〜05:50）・端末内のみ。
- 休憩計画セクション（`自動最適化` バッジ）と状態ボックス（`optimize-status`）:
  - `optimized`: 「最適化しました」（自動計算直後）または「最適化済み」。選定地点・休憩時間・到着予定と、計算式「目標60分 − 早め0分 − 渋滞0分 = 出発後60分以内」を表示。
  - `dirty`: 条件を編集したが未計算の状態。「条件が変わりました。『この条件で計算』を押すと、休憩地点とルートを更新します。表示中は前回の最適化結果です。」
  - `calculating`: 「計算中…」とスピナー。前回の提案を表示したまま、計算完了後に更新する。
  - `replan`: 「条件の見直しが必要」と `replan` バッジ、メッセージと理由（先頭 2 件）、前回の有効な提案を表示中である旨。保存ボタンは無効。
- 提案カード: 「おすすめの休憩」、選定地点（例 `海老名SA（下り・デモ）`）、`空き確認済み` バッジ、ルート図（`RouteStrip`）、休憩時間帯・分数・到着予定・出発時刻（翌日にまたがる時刻は `12/20 00:20` のように日付付き）、納品期限超過時の警告（地点・休憩時間は変えない）、`compliance.status` が `compliant` 以外のときの警告カード（`exception_required` は「連続運転時間が4時間を超えます（例外扱い）」、`violation` は「連続運転時間が改善基準告示の上限を超えます」と `note`。地点・休憩時間は変えない）、理由文（先頭 2 件）。計算中は半透明オーバーレイ（`driver-calculating-overlay`、「計算中…」）と提案カード上部に「前回の提案を表示中 / 前回の最適化結果を表示中」を表示。
- 「この休憩で計画を確定する」（`save-plan-button`）: `POST /api/plans`（オフライン時は `localSavePlan`）で保存。`optimized` 以外では無効。保存後は「計画を確定しました」と実績内容を表示し、「実績の記録へ」ボタンで「記録」タブへ移動する。
- 条件の手動編集（`manual-edit-toggle`「条件を手動で編集」）: 初期状態は折りたたみ。展開すると次を編集できる:
  - 出発時刻 `07:00` / `08:00` / `09:00` / `10:00` / `11:00`（testID `departure-*`）
  - 目標の休憩時間 `60` / `75` / `90` 分（testID `target-*`）
  - 渋滞による遅れ `遅れなし(0)` / `+11分` / `+20分`（testID `delay-*`）
  - 駐車場 A/B/C の空き状況 `空きあり` / `空き不明` / `満車`（testID `parking-{A|B|C}-{available|uncertain|full}`）
  - 納品期限 `指定なし` / `13:00` / `14:00` / `15:00`（testID `deadline-*`）
  - 「この条件で計算」（`optimize-button`、計算中は「計算中…」）で `recommendPlan` を再実行（約 0.6 秒）。成功で提案を更新し「最適化しました」、候補なしは `replan` 警告を出し前回の有効な提案を保持。
  - 「自動設定に戻して計算」（`reset-auto-button`）で配車システム（モック）の初期条件に戻して再計算。
  - 画面の初期値は手入力ではなく配車システム（モック）から自動取得した条件。手動編集はあくまで補助。

#### 4.2.3 「記録」タブ（実績の記録）

計画確定後に自動で切り替わる（未確定でも「記録」タブから履歴・未記録計画を選んで記録可能）。

- 対象計画は `selectedPlan`（選択・保存した計画）、なければ履歴から未記録の計画、なければ先頭の計画。計画が無い場合は「確定済みの計画はまだありません。」。
- 実績未記録の計画:
  - 「確定済みの休憩計画」、地点・`記録待ち` バッジ、予定時刻（例 `08:50〜09:50`。翌日にまたがる場合は `12/20 00:20〜01:20`）・到着予定、出発時刻・ナンバー。
  - **車両センサー（モック）ボックス**: `GET /api/me/vehicle` の `rest_detected` と計画の `selected_stop` を照合。
    - 一致する場合（`demo-01` の自動条件では 海老名SA（下り・デモ） 08:50〜09:50）: 「PブレーキON」バッジ、「{地点}で {開始}〜{終了} の停車を検知しました。」、駐車場観測、停車開始時刻、「センサー検知で記録する」（`sensor-record-button`）。押すと `parked_confirmed=true`・検知時刻・検知した駐車場フィードバック・`recorded_via='vehicle_sensor'` で `POST /api/rests`（オフライン時は `localRecordRest`）。日付は送らず、サーバー／オフラインが計画の `service_date` と出発時刻から推定する（夜間運行で翌日0時以降の検知時刻は翌日として扱われる）。
    - 地点が一致しない場合: 車両の停車地点が計画と異なる旨を表示し、ワンタップ記録ボタンは出さない。
    - 検知データが無い場合: 手入力での記録案内のみ。
  - **手入力で記録する**（`manual-record-toggle`）: 初期状態は折りたたみ。展開すると「駐車できたことを確認しました」チェック（`parked-checkbox`、初期 OFF。ON でないと保存不可）、休憩開始・終了（`actual-start-input` / `actual-end-input`、初期値は計画の予定時刻、`HH:MM`）、駐車場フィードバック（`空いていた` / `満車だった` / `わからない`、testID `feedback-*`）、「実績を記録する」（`save-rest-button`、`recorded_via='manual'`）。日付入力欄はなく、画面に「日付をまたぐ休憩は、終了時刻を開始時刻より前にすると翌日として記録されます（例: 23:50〜00:50）。夜間運行で翌日0時以降に開始する場合は、そのままの時刻で記録できます。」と表示する。サーバー／オフラインは計画の出発・到着予定を基準に、開始時刻が出発より前なら翌日、終了時刻が開始時刻以前なら翌日と推定する。開始＝終了、12 時間超、計画の出発前・到着予定後は 422 で拒否する。
  - 保存後は「記録済み」バッジと「休憩を記録しました」、実績時刻（翌日は日付付き）・分数・駐車場フィードバック・記録方法（車両センサー（モック）/ 手入力）を表示し、履歴を再読込する。
- これまでの記録: `GET /api/me/history` を運行日の新しい順（`service_date DESC, departure_at DESC, id DESC`）で表示。各計画に地点名・分数、`記録済み` / `予定` バッジ、出発・休憩予定・到着予定（翌日は日付付き）、実績があれば実績時刻・分数・駐車場フィードバック・記録方法、保存日時、ナンバー。別の計画を選ぶリンク（`history-plan-{id}`）で対象を切り替えられる。「更新」で再取得。
- フッター注記: 睡眠・体調データは端末内だけで扱い、記録や運行管理者画面には表示しないこと、すべて合成データであることを表示。
- エラー（422・403・404・409 等）は画面内に表示する。

補足: 履歴から未記録計画を選んだ場合も、予定時刻を手入力フォームの初期値として `manual` 状態で開始する（車両センサーが同じ地点を検知していればワンタップ記録も可能）。

### 4.3 運行管理ダッシュボード（`/fleet`）

- `GET /api/fleet/overview` を `X-Demo-Identity: dispatcher` で取得（オフライン時は `localFleet`）。
- 上部の集計: ドライバー数（`totals.drivers`）、車両（車台）数（画面側で `vehicle` が非 null のドライバーを数えた値）、保存プラン数（`totals.plans`）、実績記録数（`totals.rests`）。
- プライバシー方針の注記:「表示するのは運行の予定・実績と車両センサーの運行データだけです。睡眠・体調などの個人データは表示しません。」
- ドライバーごとのカード（幅 820px 以上で 2 カラム）:
  - ドライバー名、ナンバー・車種、最新状態バッジ（`最新: 記録済み` / `最新: 予定` / `予定なし`）
  - 保存プラン数 / 実績記録数
  - 車台番号、全長・全高、冷凍機有無
  - 車両センサー（モック）: 最終観測時刻、位置、走行/停車状態、駐車場観測、停車開始時刻
  - 最新の計画: 地点名（例 `海老名SA（下り・デモ）`）、出発・休憩予定・到着予定（翌日にまたがる時刻は `12/20 00:20` のように日付付き）、保存日時。最新計画は `service_date DESC, departure_at DESC, id DESC` の先頭
  - 最新の実績: 実績時刻（翌日は日付付き）・分数・駐車場フィードバック・記録方法。最新実績は `actual_start_at DESC, id DESC` の先頭
- 見出しは `運行管理ダッシュボード`。タイトル横の「ライブ運行デモ」ボタンで `/simulation` を開く。
- 「更新」で再取得。エラー表示・読み込み表示あり。
- オフライン時は `OFFLINE_ONLY` / メモリ内モックで動作し、同じ SPA セッション内で `/driver` が保存した計画・記録を一覧に反映する（`OFFLINE_PLANS` 共有。計画は保存時の配列順＝新しい順、最新実績は `created_at` 降順）。ページ再読み込みで初期化される。

### 4.4 運行シミュレーション画面（`/simulation`）

実装: `mobile/src/app/simulation.tsx`、`mobile/src/components/SimulationMap.tsx`、`mobile/src/lib/simulation.ts`。デモ車両 `veh-02`（中型冷凍トラック 02、`静岡 200 い 56-78`、車台 `RP2-DEMO-0002`）を題材に、既定の合成シナリオとして 07:00 東京出発 → A地点で 60 分休憩 → 13:00 岐阜羽島IC到着の流れを、**1 画面のダッシュボード**で連続再生する。地図カード下部の「ルート最適化（合成条件）」パネルで条件を変えて計算すると、休憩地点・休憩時刻・到着時刻・地図の強調地点・フェーズ・イベントログ・サマリーが計算結果に切り替わる（B/C 選択や `replan` を含む）。

**位置づけ**: すべてクライアント内の決定論的な**合成データ**。バックエンド API・DB への書き込みや車両データの取得は行わない（`GET /health` で接続バッジを更新するのみ）。オンライン／オフラインで同じ動作。睡眠・体調データは扱わない。実行時の条件・最適化結果は端末内 state のみで保持し、再読み込みで既定条件（A地点・60分・渋滞遅れなし）に戻る。

#### 4.4.1 タイムライン（既定 0〜200 分 = 07:00〜13:00、動的生成）

定数: `SIM_START_MINUTE = 420`（07:00）、`SIM_REST_MINUTES = 60`、`SIM_DURATION_MS = 60000`、`SIM_TEMP_TARGET = { min: 2, max: 6 }`、`SIM_CO2_WARN_PPM = 1000`、`DEFAULT_SIM_CONDITIONS = { trafficDelayMinutes: 0, restTargetMinutes: 60, parking: { A: 'available', B: 'uncertain', C: 'full' } }`。既定タイムラインは `DEFAULT_SIM_TIMELINE` で、後方互換のため `SIM_REST_STOP = 'A'`、`SIM_REST_START_MINUTE = 20`、`SIM_REST_END_MINUTE = 80`、`SIM_ARRIVAL_MINUTE = 360`、`SIM_TOTAL_MINUTES = 360`、`SIM_PHASES`、`SIM_EVENTS` をエクスポートする。実際の表示は `buildSimulationTimeline(plan)` が休憩地点・休憩分数・渋滞遅れから生成する `SimulationTimeline` を使い、ルート最適化の成功時に差し替わる。

一般式: 休憩地点の出発後分数を `s`、休憩分数を `r`、渋滞遅れを `d` とすると、`restStartMinute = s`、`restEndMinute = s + r`、`totalMinutes = 300 + r + d`、`arrivalMinute = totalMinutes`。到着時刻は休憩地点の位置ではなく `r` と `d` で決まる。走行進捗は `routeFraction = travelMinuteAt(minute) / 300` で、休憩中は `s / 300` に停止し、休憩後に再開して到着時に 1 になる。

既定タイムライン（A地点・60分・遅れなし・360分 = 07:00〜13:00）:

| 経過分 | 時刻 | フェーズ（`phaseAt` / `phaseIndexAt`） | 走行・停車 |
| --- | --- | --- | --- |
| 0〜20 | 07:00〜07:20 | `driving_to_rest`「出発・走行 東京 → A地点」 | 走行中 |
| 20〜80 | 07:20〜08:20 | `resting`「A地点で休憩（60分休憩・窓開け換気）」 | A地点で停車（PブレーキON・点火OFF・速度 0）。走行進捗は 20/300 で停止 |
| 80〜325 | 08:20〜12:25 | `driving_to_destination`「再出発・走行（B・C地点を通過）」 | 走行再開（B 08:50、C 09:25 を通過） |
| 325〜360 | 12:25〜13:00 | `phaseIndex = 3`「温度調整・到着（冷凍機を強運転 → 岐阜羽島IC）」 | 走行継続。360 分で到着（停車） |

- フェーズ定義: `restStartMinute` 未満が `driving_to_rest`、`restEndMinute` 未満が `resting`、`totalMinutes - 35` 未満が `driving_to_destination`、それ以降が温度調整・到着。`phaseIndex = 0 / 1 / 2 / 3` も同じ境界。`driving_to_destination` の説明文は休憩後に通過する候補地点（A 休憩なら「B・C地点を通過」、B 休憩なら「C地点を通過」、C 休憩なら「岐阜羽島ICへ向けて走行」）。
- 再生: 1x で実時間 60 秒（`SIM_DURATION_MS = 60000`、50 ms 間隔で `50 × speed` ms ずつ加算）。速度は 1x / 2x / 4x。到着で自動停止し、ボタンは「もう一度再生」になる。
- 再生ボタン: `再生` / `一時停止` / `もう一度再生`（到着後押下で 0 に戻して再生）。`最初から` は経過 0・速度 1x・再生状態に戻す。
- 車両状態: 停車中（休憩中・到着後）は `speedKmh = 0`、`ignitionOn = false`、`parkingBrake = true`。それ以外は `speedKmh = max(0, round(52 + 6·sin(minute/11)))`、点火 ON、Pブレーキ OFF。
- 冷凍機 `reeferLevel`: `totalMinutes - 35` 〜 `totalMinutes - 12` 未満は「強」、それ以外は「標準」（既定では 325〜348 分）。
- フェーズカードを押すとその開始時刻へ移動して再生を継続。イベントログの行を押すとその時刻へ移動して**一時停止**する。
- 進捗バーには `timeline.departureClock`、`{percent}% ・ 1x で約60秒（{arrivalClock} 完了）`、`timeline.arrivalClock` を表示。
- ヒーローのシナリオ説明は `{departureClock} 東京出発 → {restStop}地点で{restMinutes}分休憩 → {arrivalClock} 岐阜羽島IC到着（合成シナリオ）` を動的表示する。

#### 4.4.2 ルート最適化（合成条件・ルートマップ内パネル）

実装: `optimizeSimulationRoute(conditions)`（`mobile/src/lib/simulation.ts`）と `OptimizerPanel`（`mobile/src/app/simulation.tsx`）。地図カードの地図フッター直下に配置する。

**アルゴリズム**: 既存の休憩提案ルール（`mobile/src/lib/planner.ts` の `recommendPlan`。バックエンド `backend/app/planner.py` と同じ決定論的ルール）をそのまま再利用する。新しい最適化エンジンや数理最適化ではなく、以下の候補選択ルールである。

1. 入力を `PlanRequest` に変換する: `service_date = 端末のローカル当日`（省略時と同じ）、`departure_time = '07:00'`、`rest_target_minutes = 目標休憩時間`（15〜240 に正規化）、`advance_minutes = 0`（固定）、`traffic_delay_minutes = 渋滞遅れ`（0〜120 に正規化）、`parking = 各候補の駐車場空き状況`、`arrival_deadline = null`。
2. 到着枠（閾値） `thresholdMinutes = 目標休憩時間 − 0 − 渋滞遅れ` を計算する。
3. 各候補地点（A=20分、B=50分、C=85分）について、`minutes_from_start <= threshold` かつ `parking[地点] === 'available'` のときだけ「休憩可（feasible）」とする。`uncertain`（空き不明）と `full`（満車）は対象外。
4. 休憩可の候補のうち、`minutes_from_start` が**最も大きい**（＝最も遅い）地点を 1 つ選ぶ。休憩可がなければ `outcome = 'replan'`、`timeline = null`。
5. 休憩分数は要求した目標休憩時間のまま（自動で延長・短縮しない）。提案は決定的（乱数なし）。

**UI で切り替えられる合成条件**（すべて手動のチップ。実交通 API・SA/PA のリアルタイム満空情報・実駐車場センサーは取得しない）:

| 条件 | 選択肢（testID） | 初期値 |
| --- | --- | --- |
| 渋滞による遅れ | なし `delay-0` / +11分 `delay-11` / +20分 `delay-20` | なし（0） |
| 目標休憩時間 | 60分 `target-60` / 90分 `target-90` | 60分 |
| A/B/C地点の駐車場 | 空きあり `parking-{A\|B\|C}-available` / 空き不明 `...-uncertain` / 満車 `...-full` | A=空きあり、B=空き不明、C=満車 |

**計算結果の例**（固定区間 300 分・早め 0 分）:

| 条件 | 結果 |
| --- | --- |
| 目標60分・遅れ0・A空きあり/B空き不明/C満車（初期値） | A 選定。休憩 07:20〜08:20、到着 13:00 |
| 目標60分・遅れ0・B空きあり | B 選定（50 ≤ 60）。休憩 07:50〜08:50、到着 13:00 |
| 目標60分・遅れ+11・B空きあり | 閾値 49 で B（50分）は対象外。A が空きありなら A 選定、到着 13:11 |
| 目標60分・遅れ+20・A満車/B空きあり | 閾値 40 で B（50分）も対象外。休憩可なしで `replan` |
| 目標60分・A空き不明/B満車/C満車 | 休憩可なしで `replan` |
| 目標90分・遅れ0・A/B/Cすべて空きあり | C 選定（85 ≤ 90）。休憩 08:25〜09:55（90分）、到着 13:30 |
| 目標90分・遅れ+11・A/B/Cすべて空きあり | 閾値 79 で C は対象外、B 選定。休憩 07:50〜09:20、到着 11:01 |

- 目標60分・早め0分・遅れ0以上では閾値が最大 60 分のため、C地点（85分）は常に対象外になる（C を選ぶには目標90分など閾値を 85 以上にする必要がある）。
- 休憩地点が変わっても、到着時刻は `300 + 休憩分数 + 渋滞遅れ` で決まる（既定の60分・遅れ0なら A/B とも 13:00）。一方で休憩時間帯・休憩中の停車位置・後続候補の通過時刻・CO2/温度イベントの時刻は変わる。
- ルート最適化パネルでは、提案の `compliance.status` が `compliant` 以外のとき `compliance.note` を結果の計算式の下に表示する（例: 初期の A・60分は連続運転 280 分で `violation`、B・60分は 250 分で `exception_required`、C・90分は 215 分で `compliant`）。警告表示のみで選択ルールは変えない。候補ピルと地図のラベルは合成マップ用に `A`/`B`/`C` 地点表記のまま（実在施設名は `/driver` と `/fleet` の計画・実績表示で使う）。
- **「最適化」の位置づけ**: ここでの最適化は、固定区間の候補から「時間枠内かつ駐車場が空いている最も遅い地点」を選ぶ決定論的ルールであり、走行時間・到着時刻・費用の数理最適化や、リアルタイム交通・SA 混雑予測に基づく探索ではない。条件は画面上の合成チップで与える。

**画面の状態遷移**（`OptimizeStatus = 'optimized' | 'dirty' | 'calculating' | 'replan'`）:

| 状態 | パネル表示・ボタン | 地図・再生 |
| --- | --- | --- |
| `optimized`（初期・成功直後） | 成功時は「最適化しました」、初期は「最適化済み」。到着枠バッジ、`{地点}地点で{分数}分休憩（{開始}〜{終了}）→ {到着} 岐阜羽島IC到着`、計算式 `到着枠 = 目標{目標}分 − 早め0分 − 渋滞{遅れ}分 = 出発後{閾値}分以内`、候補ピル（`選定` / `休憩可` / `対象外`）、理由文最大2件。ボタンは「ルートを計算」 | 前回の計算結果（`activeTimeline` / `activeRecommendation`）を表示。成功直後は再生位置を先頭に戻し再生を開始 |
| `dirty`（条件変更後・未計算） | 「条件が変わりました」「『この条件で計算』を押すと、休憩地点とルートを更新します。地図は前回の最適化結果を表示中です。」ボタンは「この条件で計算」 | 前回の最適化結果を表示したまま（地図・タイムラインは変えない） |
| `calculating`（ボタン押下から約 1.1 秒） | ボタン・パネルとも「計算中…」、ボタン無効。地図にオーバーレイ（testID `map-calculating`）「計算中…」とスピナーを表示 | 再生を一時停止。計算完了後に結果を反映 |
| `replan`（候補なし） | 警告色で「条件の見直しが必要」、バッジ `replan`、メッセージ・理由文・「地図は前回の最適化結果（{地点}地点・{開始}〜{終了}）を表示中です。」 | 前回の有効ルートを保持（地図・タイムラインは書き換えない）。再生は停止のまま。条件を変更すると `dirty` に戻り再計算できる |

- 計算は `optimizeSimulationRoute(conditions)` をボタン押下時に同期的に呼ぶ（遅延表示は 1100 ms のタイマー）。サーバー通信・DB 保存はない。アンマウント時にタイマーを破棄。
- testID: `route-optimizer`、`optimize-button`、`optimize-status`、`map-calculating`、各条件チップは上表のとおり。

#### 4.4.3 荷室温度・車内 CO2（合成値）

`totalMinutes` を `T`、休憩開始を `S`、休憩終了を `E`、`minute` は 0〜`T` にクランプする。

| 指標 | 生成式 | 状態・しきい値 | 画面表示 |
| --- | --- | --- | --- |
| 荷室温度 `cargoTempC` | `T-40` 分まで: `4.2 → 5.0°C`、`T-40`〜`T-30` 分: `5.0 → 7.2°C`、`T-30`〜`T-10` 分: `7.2 → 4.4°C`、`T-10` 分以降: `4.4°C`（既定 `T=200` では 0〜160 分: `4.2 → 5.0°C`、160〜170 分: `5.0 → 7.2°C`、170〜190 分: `7.2 → 4.4°C`、190 分以降: `4.4°C`） | 目標 2〜6°C（`SIM_TEMP_TARGET`）。6°C 超で `high`。閾値到達は式上 `T-35` 分付近〜`T-21` 分付近（既定では約 165 分〜約 179 分） | バッジ `最適` / `要調整`、本文「今の温度は最適です」/「温度を下げましょう」、`目標 2〜6°C ・ 冷凍機 {標準\|強}運転`、0〜10°C ゲージ（目標帯 20〜60%） |
| 車内 CO2 `co2Ppm` | `S-2` 分まで: `620 → 1,100 ppm`、`S-2`〜`S+2` 分: `1,100 ppm`、`S+2`〜`S+12` 分: `1,100 → 650 ppm`、`S+12` 分〜`E` 分: `650 ppm`、`E` 分〜`T` 分: `650 → 900 ppm`（既定 `S=20, E=80, T=200` では 0〜18 分: `620 → 1,100 ppm`、18〜22 分: `1,100 ppm`、22〜32 分: `1,100 → 650 ppm`、32〜80 分: `650 ppm`、80〜200 分: `650 → 900 ppm`） | 1,000 ppm 以上で `high`（既定の式上は約 14 分から）。`S+2` 分以上 `E` 分未満は `windowOpen = true`（換気中）。それ以外は `fresh` | バッジ `要換気` / `換気中` / `快適`、本文「CO2濃度が高いです」「窓を開けて換気しましょう」/「窓を開けて換気中です」/「車内の空気は快適です」、`目安 1,000 ppm 以下`、0〜1,500 ppm ゲージ（1,000 ppm に警告線） |

#### 4.4.4 アラートバナーとイベントログ

- アラートバナーは上から優先順に判定:
  1. CO2 `high` → タグ「換気」・「CO2濃度が高いです」/「窓を開けて換気しましょう。」（警告色・`!`）
  2. 荷室温度 `high` → タグ「温度」・「温度を下げましょう」/「荷室温度が目標範囲（2〜6°C）を上回っています。冷凍機を強運転に切り替えました。」（警告色・`!`）
  3. 休憩中 → タグ「休憩中」・「{timeline.restStop}地点で休憩中です」（アクセント色・`✓`）。窓開け換気中は「窓を開けて換気しています。CO2濃度は低下中です。」、それ以外は「PブレーキON・停車を検知しました。休憩実績を自動で記録します。」
  4. 到着 → タグ「到着」・「岐阜羽島ICに到着しました」/「運行完了。休憩実績（車両センサー・モック）を記録しました。」
  5. 荷室温度 `optimal` → タグ「温度」・「今の温度は最適です」
  6. それ以外 → タグ「走行中」・「順調に走行中です」
- イベントログは `timeline.events`（`buildSimulationTimeline` が生成、休憩後に通過する候補地点の数に応じて 10〜12 件）:
  - 共通: 0分 出発（計画: `{地点}地点で{分数}分休憩・到着予定 {到着時刻}`）、12分 荷室温度 4.3°C（最適）、`restStart - 2`分 CO2 1,100 ppm（換気警告）、`restStart`分 `{地点}地点に到着`（駐車場「空きあり」を確認）、`restStart + 2`分 窓を開けて換気、`restStart + 12`分 CO2 650 ppm（換気完了）、`restEnd`分 休憩終了・出発、`T - 32`分 荷室温度が目標を上回る、`T - 20`分 荷室温度が目標範囲に戻る、`T`分 静岡に到着。
  - 休憩地点より後ろの候補地点を通過するごとに `{通過時刻} {id}地点を通過` イベントを追加（A 休憩なら B・C の2件、B 休憩なら C の1件、C 休憩ならなし）。通過イベントの経過分は `restEnd + freeDelta + round(渋滞遅れ × freeDelta / 残り無休憩分数)`（`freeDelta = 候補の出発後分数 − 休憩地点の出発後分数`、`残り無休憩分数 = 140 − 休憩地点の出発後分数`）。詳細には「駐車場の状況: {空きあり/空きが不確実/満車}（計画では利用しない判断）。」（最後の候補 C は「目的地まで順調に走行中です。」）。
  - 既定（A地点・60分・遅れなし・360分）の12件の時刻は 0 / 12 / 18 / 20 / 22 / 32 / 80 / 110 / 145 / 168 / 180 / 200 分（07:00 / 07:12 / 07:18 / 07:20 / 07:22 / 07:32 / 08:20 / 08:50 / 09:25 / 09:48 / 10:00 / 13:00）。例: B地点・60分・遅れなしでは 11 件（B到着 07:50、C通過 09:25、到着 13:00）。C地点・90分・遅れなしでは 10 件（C到着 08:25、C出発 09:55、到着 13:30）。
  - 各行は時刻・重要度ドット（info / ok / warn / danger）・タイトルを表示し、現在の行だけ詳細文を表示する。押すとその時点へジャンプして一時停止。
- 画面コピーは「今の温度は最適です」「温度を下げましょう」「CO2濃度が高いです」「窓を開けて換気しましょう。」等。デモ用の表現であり、実際の温度管理・換気・安全判断の指示ではない（`PROBLEMS.md` P-18）。

#### 4.4.5 合成マップ（`SimulationMap.tsx`）

- `react-native-svg` の `<Svg width="100%" height="100%" viewBox="0 0 800 460" preserveAspectRatio="xMidYMid meet">`。表示枠 `.mapViewport` は幅 100%・`aspectRatio: 800 / 460`。
- **実際の道路形状・方位・地形とは異なる模式図**（画面内にも「合成データ ・ 地図は模式図です」「実際の道路形状・方位とは異なります」「駿河湾（合成マップ）」と明記）。
- 描画要素: 陸地 `#F5F2E9`、海 `#E5EEE9` と海岸線 `#CADBD2`、薄いグリッド、道路、未走行ルート `#BFD6C8`、走行済みルート（アクセント緑）、停車候補 A/B/C の丸マーカー、静岡の目的地マーカー、ルート上を進行方向へ回転して移動するトラックアイコン、右上固定の現在時刻ピル（`HH:MM`）、東京・各地点・静岡のラベル。
- 休憩地点は `timeline.restStop` に応じて動的に切り替わる: 該当地点に破線リングとラベル「{id}地点・休憩」、休憩中は近傍に「休憩 {restStartClock}-{restEndClock}」のチップを表示（A は地点の下、B/C は上）。通過済みの地点はアクセント色で塗り、`alternatives` で `infeasible` の未通過地点は薄く表示する。東京の下に `{departureClock} 出発`、岐阜羽島ICの上に `{arrivalClock} 到着予定` を表示。
- `SIM_ROUTE_POINTS` は 0〜1 の進捗（fraction）付きの合成ポリライン。`routePointAt(fraction)` は線形補間した座標と進行角（度）を返し、`routePointsUpTo(fraction)` は走行済み部分の点列を返す。
- アクセシビリティラベル「東京から岐阜羽島ICまでの合成ルートマップ（{restStop}地点で休憩）」。
- ルート最適化の計算中は地図全体に半透明のオーバーレイ（`map-calculating`、スピナー・「計算中…」・説明文）を重ねる。

#### 4.4.6 画面レイアウト・構成

- トップバー: 「← ホーム」（`/` へ `router.replace`）、`LIVE RUN DEMO` / 見出し「運行シミュレーション」、`ModeBadge`、`DemoBanner`。
- ヒーローカード（`Card`）: デモ時刻（大きく表示）・アラートタグバッジ、現在地、動的なシナリオ説明（既定「07:00 東京出発 → A地点で60分休憩 → 13:00 岐阜羽島IC到着（合成シナリオ）」）、再生／一時停止／最初から、再生速度 1x/2x/4x、進捗バー、フェーズカード 4 枚（番号・名称・説明・時刻。`phaseRow` は `flexBasis: 140` で狭幅では 2 列。選択中の休憩地点・分数・遅れに応じて内容と時刻が変わる）。
- メイングリッド（幅 900px 以上で 2 カラム、未満は縦積み）:
  - 地図カード: `ROUTE MAP` /「東京 → 岐阜羽島IC（合成ルート）」、状態ピル（`DRIVING` / `PARKED` / `ARRIVED`）、合成マップ、地図フッター（現在地・休憩予定 `{地点}地点 {開始}〜{終了}`・走行時間 `{travelMinute} / 300 分`・速度）、その下に**ルート最適化パネル**（`ルート最適化（合成条件）`、条件チップ、計算ボタン `ルートを計算` / `この条件で計算` / `計算中…`、結果パネル `optimize-status`）。
  - 右カラム: 車両カード（`車両・センサー（合成）`、中型冷凍トラック 02、ナンバー・車台、状態バッジ `走行中` / `休憩中` / `到着`、バイタル 速度・点火・Pブレーキ・冷凍機・窓）、アラートバナー、センサーカード 2 枚（荷室温度・車内 CO2。幅 520px 未満で縦積み）、各ゲージ付き。
- 下部グリッド（幅 900px 以上で 2 カラム）:
  - イベントログ（`一連の流れ`、10〜12 件、現在行の詳細表示、行押下でジャンプ＋一時停止）。
  - 運行サマリー（計画と実績）: 計画（出発 `{departureClock} 東京（デモ出発地）`、休憩地点 `{timeline.restStop}地点（デモ）・{restMinutes}分`、休憩時間 `{restStartClock}〜{restEndClock}`、渋滞遅れ `+{delay}分（合成条件）` / `なし（合成条件）`、到着予定 `{arrivalClock} 岐阜羽島IC（デモ目的地）`）、車両センサー（モック）（停車検知: `restStartMinute` 以降 `{地点}地点・PブレーキON`、休憩検知: `restEndMinute` 以降 `{restStartClock}〜{restEndClock}（{restMinutes}分）`、記録方法: `restEndMinute` 以降 `車両センサー（vehicle_sensor）`、環境センサー: `荷室温度・車内CO2（合成値）`）。プライバシー注記「睡眠・体調データは端末内のみで扱い、このダッシュボードには表示・送信しません。表示はすべて合成データです。」。
- フッター: `/driver` へのリンク「ドライバー端末（モック）を開く →」、`/fleet` へのリンク「運行管理ダッシュボードを開く →」、免責文「すべて合成データのデモです。実際の運行判断・運転の可否の判断には使えません。…」。
- サーバー送信・保存なし（演算は `mobile/src/lib/simulation.ts` の純粋関数）。テストは `mobile/src/lib/simulation.test.ts`（12 件）。

---

## 5. 休憩提案ロジック仕様

実装: `backend/app/planner.py`（正）、`backend/app/compliance.py`（連続運転時間チェックの正）、`mobile/src/lib/planner.ts`（オフライン用の写し）。決定的（乱数なし）。

時刻モデル: 入力は運行日 `service_date` と `HH:MM`、内部計算とレスポンスは単一ローカルタイムゾーン前提の絶対ローカル日時 `YYYY-MM-DDTHH:MM`（`backend/app/timeutils.py` / `planner.ts`）。タイムゾーン変換は行わない。

### 5.1 デモ区間の定数

| 定数 | 値 |
| --- | --- |
| 出発地 | 東京（デモ出発地） |
| 目的地 | 岐阜羽島IC（デモ目的地） |
| 休憩なし所要時間 `TOTAL_FREE_FLOW_MINUTES` | 300 分 |
| 停車候補 A | `港北PA（下り・デモ）`、出発から 20 分 |
| 停車候補 B | `海老名SA（下り・デモ）`、出発から 50 分 |
| 停車候補 C | `足柄SA（下り・デモ）`、出発から 85 分 |

施設名は実在の SA/PA 名を使ったデモ表記。所要時間・位置関係・駐車場の空き状況は合成値で、実際の道路形状・時刻・満空情報ではない。

### 5.2 入力（PlannerRequest）と制約

| フィールド | 型 | 制約・既定 | 説明 |
| --- | --- | --- | --- |
| `service_date` | string（date） | 任意、`YYYY-MM-DD` の実在日付、省略時はサーバーのローカル当日（オフラインは端末のローカル当日） | 運行日 |
| `departure_time` | string | 必須、`HH:MM`（00:00〜23:59、2 桁ゼロ埋め） | 出発時刻（`service_date` 上の時刻） |
| `rest_target_minutes` | int | 必須、15〜240 | 目標休憩時間 |
| `advance_minutes` | int | 0〜240、既定 0 | 早めの休憩（差し引く分数） |
| `traffic_delay_minutes` | int | 0〜120、既定 0 | 渋滞による遅れ（差し引く分数） |
| `parking` | object | 必須、`A` / `B` / `C` 各 `available` \| `uncertain` \| `full`、余分なキー不可 | 各地点の駐車場状態 |
| `arrival_deadline` | string \| null | 任意、`HH:MM` | 納品期限。出発日以降で出発時刻以降の最初の出現に解決（例: 23:30 出発・02:00 期限 → 翌日 02:00）。翌日になる場合はラベルに `（翌日）` を付ける |

すべてのリクエストモデルは `extra="forbid"`（未知フィールドは 422）。これにより睡眠・体調などのヘルス系フィールドを送っても保存・受理されない。時刻は 2 桁ゼロ埋めの `HH:MM` のみ受理し、`7:00`・`24:00` 等は 422。

### 5.3 計算式（バックエンド `recommend`）

```
service_date  = request.service_date                  # date
departure_at  = combine_local(service_date, departure_time)   # YYYY-MM-DDTHH:MM
threshold     = rest_target_minutes - advance_minutes - traffic_delay_minutes

for each stop in [A(20), B(50), C(85)]:
    within   = stop.minutes_from_start <= threshold      # 境界を含む
    feasible = within and parking[stop.id] == "available"
    # uncertain / full は対象外（uncertain を確実な空きとみなさない）

selected = feasible な候補のうち minutes_from_start が最大のもの（なければ None）
outcome  = "ok" if selected else "replan"

arrival_at = departure_at + 300 + traffic_delay_minutes + rest_target_minutes

deadline_at = None
if arrival_deadline is not None:
    deadline_at = combine_local(service_date, arrival_deadline)
    if deadline_at < departure_at:
        deadline_at += 1 day          # 出発より前の HH:MM は翌日
delivery_conflict = deadline_at is not None and arrival_at > deadline_at   # 同時刻は超過なし

if selected:
    rest_start_at = departure_at + selected.minutes_from_start
    rest_end_at   = rest_start_at + rest_target_minutes
    compliance = evaluate_continuous_driving(
        first_leg_minutes  = selected.minutes_from_start,
        second_leg_minutes = 300 - selected.minutes_from_start,
        rest_minutes       = rest_target_minutes,
    )
else:
    rest_start_at = rest_end_at = compliance = None
```

- `rest_minutes` は常に `rest_target_minutes` と等しい（**自動で延長・短縮しない**）。
- `delay_minutes` は入力の `traffic_delay_minutes` をそのまま返す。
- 納品期限の判定は選択の有無にかかわらず行い、期限超過でも選択地点・休憩時間は変えない。`reasons` と `message` の期限ラベルは、期限が翌日なら `HH:MM（翌日）`、同じ日なら `HH:MM`。
- 表示用の `*_time` は `HH:MM`（`strftime('%H:%M')`、日付を跨ぐと 0 時に折り返す）。日付をまたぐ比較・表示には絶対日時の `*_at` を使う。
- `compliance` は選択時のみ計算し、`replan` では `null`。`compliance` は選択ルールに影響しない。

### 5.4 出力

`PlannerRecommendationOut`:

| フィールド | 内容 |
| --- | --- |
| `outcome` | `ok` / `replan` |
| `service_date` | 入力の運行日 `YYYY-MM-DD` |
| `selected_stop` | `A`/`B`/`C` または null |
| `stop_name` | 例 `海老名SA（下り・デモ）` または null |
| `stop_minutes_from_start` | 20/50/85 または null |
| `rest_minutes` | 目標休憩時間 |
| `departure_time` | 入力の出発時刻 `HH:MM` |
| `departure_at` | 絶対ローカル日時 `YYYY-MM-DDTHH:MM` |
| `rest_start_time` / `rest_end_time` | `HH:MM` または null（日付跨ぎは 0 時折り返し） |
| `rest_start_at` / `rest_end_at` | 絶対ローカル日時または null |
| `estimated_arrival_time` | `HH:MM`（日付跨ぎは 0 時折り返し） |
| `estimated_arrival_at` | 絶対ローカル日時 |
| `arrival_deadline_at` | 解決後の納品期限の絶対ローカル日時または null |
| `delay_minutes` | 入力の渋滞遅れ |
| `delivery_conflict` | 到着が納品期限を過ぎるか（同時刻は false） |
| `compliance` | 連続運転時間の参考判定（下記）。`replan` では null |
| `reasons` | 選択理由・非選択候補の理由・replan 助言などの日本語文リスト（選択理由は 2〜4 件。納品期限超過の追記あり。`compliance` 警告は含めない） |
| `alternatives` | A/B/C 各 `{stop_id, stop_name, status: selected\|feasible\|infeasible, reason}` |
| `message` | 1 行サマリー。選択時は地点（実在施設名）・休憩時間・到着予定。`compliance.status != compliant` なら `連続運転時間が4時間を超えるため、休憩地点の確認が必要です。` を追記。納品期限超過なら期限ラベル付きの追記。replan 時は見直し案内 |

`compliance`（`ComplianceOut`）の形:

| フィールド | 内容 |
| --- | --- |
| `rule` | `改善基準告示 第4条第1項第7号・第8号（連続運転時間）` |
| `max_continuous_driving_minutes` | 240 |
| `exception_max_continuous_driving_minutes` | 270 |
| `continuous_driving_minutes` | 休憩前後の長い方の運転時間（分） |
| `rest_minutes` | 計画休憩時間 |
| `rest_meets_minimum` | 休憩が 30 分以上か |
| `status` | `compliant` \| `exception_required` \| `violation` |
| `note` | 判定理由の日本語文（例外は計画の前提にできない旨を含む） |

### 5.5 代表例

| 入力 | 閾値 | 結果 |
| --- | --- | --- |
| 2026-12-19、08:00、60 分、早めなし、遅れなし、A/B/C 空きあり、期限なし | 60 | **B（海老名SA（下り・デモ））**（20 ≤ 60、50 ≤ 60、85 > 60）。休憩 08:50〜09:50、到着 14:00、`compliance = exception_required`（休憩後 250 分） |
| 同じ、90 分、A/B/C 空きあり | 90 | **C（足柄SA（下り・デモ））**。休憩 08:25〜09:55、到着 13:30、`compliance = compliant`（休憩後 215 分） |
| 同じ、B が `uncertain` | 60 | **A（港北PA（下り・デモ））**（B は不確実で対象外）。08:20〜09:20、到着 14:00、`compliance = violation`（休憩後 280 分） |
| 同じ、B が `full`、A が `uncertain`、C 空きあり | 60 | **replan**（C は 85 > 60 で時間外） |
| 08:00、60 分、30 分早め、+11 分遅れ | 19 | **replan**（閾値 19 < A の 20 分） |
| 08:00、60 分、早めなし、遅れなし、全空き、期限 11:00 | 60 | **B** 選択のまま、`delivery_conflict = true`（到着 14:00 > 11:00） |
| 2026-12-19、23:30、60 分、全空き、期限 02:00 | 60 | **B**。休憩 12-20 00:20〜01:20、到着 12-20 05:30、期限 `12-20T02:00`、`delivery_conflict = true`、`compliance = exception_required` |
| 07:00、60 分、A 空きあり・B 不確実・C 満車 | 60 | **A**。07:20〜08:20、到着 13:00（`demo-02` サンプル）、`compliance = violation`（280 分） |

### 5.6 不変条件

1. 目標休憩時間を自動で延長・短縮しない。候補がなければ `replan` を返す。
2. `uncertain` の駐車場を確実な空きとして扱わない。
3. 納品期限超過と `compliance` 警告は警告のみで、選択・休憩時間を変えない。
4. 同じ入力には常に同じ出力（決定論的）。
5. バックエンドの `POST /api/plans` はクライアントの提案結果を受け取らず、入力から再計算する。
6. ドライバー端末デモ（`/driver`）の体調・睡眠は端末内表示のみで、計画の可否判定や API 送信には使わない。眠気・体調に不安があるときは予定にかかわらず安全確保を優先する注意文を画面に残す（旧画面の体調チェックによる計画ブロックは、自動取得フローの端末デモでは使用しない）。
7. `compliance` の警告文は `reasons` に追加せず、`compliance` と `message` で伝える（選択理由 2〜4 件の形を保つ）。
8. 時刻は `service_date` と絶対日時で解決し、日付をまたぐ場合も `*_at` を正とする。

### 5.7 オフライン実装（`mobile/src/lib/planner.ts`）との整合（2026-12-19）

バックエンドとオフラインは同じ規則・同じ日本語文言・同じ絶対日時/compliance 判定を返すよう統一した（`PROBLEMS.md` P-01〜P-03 は RESOLVED）。

| 論点 | 現在の扱い（両実装で共通） |
| --- | --- |
| 時刻形式 | `HH:MM` 2 桁ゼロ埋めのみ受理（`7:00`・空白付き・`24:00` は拒否）。`service_date` は実在日付のみ |
| 日付跨ぎの納品期限 | 出発日以降で出発時刻以降の最初の出現に解決し、絶対日時で `arrival > deadline` を比較 |
| `replan` 時 | `delivery_conflict` と `arrival_deadline_at` を計算し、期限超過なら理由文も追加。`compliance` は null |
| 理由文・代替候補・`message` | 同じ文言・同じ順序。`compliance` 警告は `reasons` に入れず `message` に追記 |
| `compliance` | 同じ定数（240/270/30/10）・同じ status・同じ note 文言 |
| 検証 | オンライン時はバックエンドが正。オフラインは端末内の参考計算で、食い違いを見つけたら新しい問題 ID を `PROBLEMS.md` に追加する |

### 5.8 連続運転時間チェック（`compliance`）

改善基準告示（貨物自動車運送事業。平成元年労働省告示第7号、令和4年厚生労働省告示第367号による改正、2024-04-01 適用）のうち、RestPilot が固定デモ区間の単一休憩から評価できる **連続運転時間** のみを参考値として判定する。一次情報・解釈・残る確認事項は [regulatory-notes.md](./regulatory-notes.md)。

- 連続運転時間 = 1 回おおむね連続 10 分以上、合計 30 分以上の運転の中断をすることなく連続して運転する時間。**4 時間（240 分）を超えない**。
- SA/PA 等に駐停車できないためやむを得ず超える場合に限り **4 時間 30 分（270 分）** まで延長できるが、**一の連続運転時間につき 1 回限り**で、あらかじめ計画の前提にできない（Q&A 3-11③、基発1223第3号）。
- RestPilot は休憩前の運転を `first_leg_minutes = selected.minutes_from_start`、休憩後の運転を `second_leg_minutes = 300 - selected.minutes_from_start` とし、長い方を `continuous_driving_minutes` とする（途中の休憩なし前提）。

| 条件 | `status` |
| --- | --- |
| 長い方の運転 ≤ 240 分 かつ 休憩 ≥ 30 分 | `compliant` |
| 長い方の運転 241〜270 分 かつ 休憩 ≥ 30 分 | `exception_required`（4 時間 30 分例外は当日のやむを得ない事情が必要。計画の前提にできない） |
| 長い方の運転 ≥ 271 分、または休憩 < 30 分 | `violation` |

- 休憩の最小判定は合計 30 分以上のみを見る（1 回おおむね 10 分以上の分割は計画が単一休憩のため未評価）。
- 実装は `backend/app/compliance.py` の `evaluate_continuous_driving`（定数 240/270/30/10）。オフラインは `planner.ts` の `evaluateContinuousDriving`。
- 画面では `compliance.status != compliant` のとき警告カード（`/driver`・`/simulation`）や `message` 追記で知らせる。**適法性の判定ではなく**、運行管理者・ドライバーが休憩地点や運用を確認するための参考情報。
- 未評価の項目: 拘束時間・休息期間・2 日平均/2 週間平均運転時間、複数休憩をまたぐ連続運転時間、4 時間 30 分例外の当日記録・事後確認、分割休息・2 人乗務等の特例、予期し得ない事象の除外。`docs/regulatory-notes.md` 2.4 参照。

---

## 6. 交通情報プロバイダー仕様

実装: `backend/app/traffic.py`、`backend/app/config.py`。環境変数で選択する。

| 変数 | 既定 | 内容 |
| --- | --- | --- |
| `TRAFFIC_PROVIDER` | `mock` | `mock` または `tomtom`。それ以外は起動時 `ValueError` |
| `TOMTOM_API_KEY` | なし | `tomtom` 選択時に必要。未指定・空は 503 |
| `RESTPILOT_CORS_ORIGINS` | `*` | CORS 許可オリジン（カンマ区切り） |
| `DATABASE_URL` | `sqlite:///./restpilot.db` | SQLAlchemy URL |
| `EXPO_PUBLIC_API_URL` | 自動推定 → `http://127.0.0.1:8000`（`https` 静的配信で未設定なら `OFFLINE_ONLY`） | モバイル/Web の接続先 |

### 6.1 `MockTrafficProvider`（`name = "mock"`）

- `GET /api/traffic/eta?scenario_delay=N` の `N` を 0〜60 にクランプ（負数は 0、60 超は 60）。
- 返却: `provider: "mock"`, `is_mock: true`, `free_flow_minutes: 300`, `traffic_minutes: 300 + delay`, `delay_minutes: delay`, `captured_at`（UTC ISO8601）, `note: "開発用の合成渋滞データです"`。

### 6.2 `TomTomTrafficProvider`（`name = "tomtom"`）

- TomTom Routing API v1: `GET https://api.tomtom.com/routing/1/calculateRoute/{locations}/json`
- 固定 5 waypoint（東京 → A → B → C → 岐阜羽島ICの合成座標）を `travelMode=car`, `routeType=fastest` で 2 回呼ぶ:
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
| `sensor_location` | `location_label` | 位置ラベル（例: `海老名SA（下り・デモ）付近`） |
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
| `demo-01` | `veh-01` 大型ウイングトラック | 品川 100 あ 12-34 | `RP2-DEMO-0001` | 8.5m / 3.4m / 10,000kg | なし | `海老名SA（下り・デモ）付近`（`stop_id=B`、停車中） | 08:50 | B（`海老名SA（下り・デモ）`）、08:50〜09:50、parking_feedback=available |
| `demo-02` | `veh-02` 中型冷凍トラック | 静岡 200 い 56-78 | `RP2-DEMO-0002` | 6.2m / 3.1m / 4,000kg | あり | `港北PA（下り・デモ）付近`（`stop_id=A`、停車中、`reefer_on=true`） | 07:25 | A（`港北PA（下り・デモ）`）、07:25〜08:25、parking_feedback=available |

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
| ヘルスデバイス接続（`b.ring G2（モック）`） | 端末内 state のみ | なし | 接続・睡眠表示はクライアント内モック。実機 API 不使用 |
| 計画（地点・運行日・絶対日時・理由・`compliance`・車両 ID） | サーバー DB | あり | 運行データ |
| 実績（運行日・絶対日時・駐車場フィードバック・記録方法） | サーバー DB | あり | 運行データ |
| 車両マスター・テレメトリ（モック） | サーバー DB | あり | 運行データのみ |
| 認証 ID | リクエストヘッダー | あり | デモ用。なりすまし可能 |

- Pydantic の全リクエストモデルは `extra="forbid"`。未知フィールドを含むリクエストは 422 となり、処理・保存されない（テストあり）。
- レスポンススキーマにも健康系フィールドは存在しない（テストあり）。
- オフラインモードのデータは端末メモリのみで、再起動で消える。

---

## 9. データモデル

実装: `backend/app/models.py`。SQLite（`PRAGMA foreign_keys=ON`）。`Base.metadata.create_all` でテーブル作成（マイグレーションなし）。全時刻は文字列。計画・実績は運行日 `service_date`（`YYYY-MM-DD`）と絶対ローカル日時 `YYYY-MM-DDTHH:MM`（例 `2026-12-20T00:20`）を持ち、表示・後方互換用に `HH:MM` 列も残す。`created_at` / `captured_at` は UTC ISO8601（例 `2026-12-17T14:52:00Z`）。スキーマ変更に伴い、既存 DB は削除・再シードが必要（P-04）。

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
| `service_date` | VARCHAR(10) | NOT NULL, index（運行日 `YYYY-MM-DD`） |
| `departure_time` | VARCHAR(5) | NOT NULL（表示用 `HH:MM`） |
| `departure_at` | VARCHAR(16) | NOT NULL（絶対ローカル日時） |
| `selected_stop` | VARCHAR(1) | NOT NULL（`ok` の提案のみ保存可） |
| `stop_name` | VARCHAR(100) | NOT NULL（実在施設名のデモ表記） |
| `stop_minutes_from_start` | INTEGER | NOT NULL |
| `rest_minutes` | INTEGER | NOT NULL |
| `rest_start_time` | VARCHAR(5) | NOT NULL（表示用 `HH:MM`） |
| `rest_end_time` | VARCHAR(5) | NOT NULL（表示用 `HH:MM`） |
| `rest_start_at` | VARCHAR(16) | NOT NULL（絶対ローカル日時） |
| `rest_end_at` | VARCHAR(16) | NOT NULL（絶対ローカル日時） |
| `estimated_arrival_time` | VARCHAR(5) | NOT NULL（表示用 `HH:MM`） |
| `estimated_arrival_at` | VARCHAR(16) | NOT NULL（絶対ローカル日時） |
| `arrival_deadline_at` | VARCHAR(16) | nullable（解決後の納品期限の絶対ローカル日時） |
| `delay_minutes` | INTEGER | NOT NULL |
| `delivery_conflict` | BOOLEAN | NOT NULL, default false |
| `compliance` | JSON | nullable（`ComplianceOut` の形の参考判定。`ok` の提案保存時は設定） |
| `reasons` | JSON | NOT NULL（日本語文の配列） |
| `created_at` | VARCHAR(40) | NOT NULL（UTC ISO8601） |

- `rest_record` リレーションは 1 対 0..1（`uselist=False`, cascade all, delete-orphan）。
- 保存されない入力: `advance_minutes`、目標値（`rest_minutes` に保存）、駐車場入力スナップショット、`alternatives`、`arrival_deadline` の元の `HH:MM`（解決後の `arrival_deadline_at` のみ保存）。理由文は保存されるが、入力の完全な再現には不足する（`PROBLEMS.md` P-12）。

### 9.5 `rest_records`（RestRecord）

| 列 | 型 | 制約 |
| --- | --- | --- |
| `id` | INTEGER | PK, autoincrement |
| `plan_id` | INTEGER | FK plans.id, NOT NULL, **UNIQUE**（1 計画 1 実績） |
| `driver_id` | VARCHAR(64) | FK drivers.id, NOT NULL, index |
| `service_date` | VARCHAR(10) | NOT NULL, index（休憩開始日の運行日） |
| `actual_start_time` | VARCHAR(5) | NOT NULL（表示用 `HH:MM`） |
| `actual_end_time` | VARCHAR(5) | NOT NULL（表示用 `HH:MM`） |
| `actual_start_at` | VARCHAR(16) | NOT NULL（絶対ローカル日時） |
| `actual_end_at` | VARCHAR(16) | NOT NULL（絶対ローカル日時） |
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
  "to": "岐阜羽島IC（デモ目的地）",
  "total_free_flow_minutes": 300,
  "stops": [
    { "id": "A", "name": "港北PA（下り・デモ）", "minutes_from_start": 20 },
    { "id": "B", "name": "海老名SA（下り・デモ）", "minutes_from_start": 50 },
    { "id": "C", "name": "足柄SA（下り・デモ）", "minutes_from_start": 85 }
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
  "free_flow_minutes": 300,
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
  "service_date": "2026-12-19",
  "departure_time": "08:00",
  "rest_target_minutes": 60,
  "advance_minutes": 0,
  "traffic_delay_minutes": 0,
  "parking": { "A": "available", "B": "available", "C": "available" },
  "arrival_deadline": null
}
```

- `service_date` は省略可能。省略時はサーバーのローカル当日（`date.today()`）が使われる。オフライン計算では端末のローカル当日。
- レスポンス（200、`ok` の例）:

```json
{
  "outcome": "ok",
  "service_date": "2026-12-19",
  "selected_stop": "B",
  "stop_name": "海老名SA（下り・デモ）",
  "stop_minutes_from_start": 50,
  "rest_minutes": 60,
  "departure_time": "08:00",
  "departure_at": "2026-12-19T08:00",
  "rest_start_time": "08:50",
  "rest_end_time": "09:50",
  "rest_start_at": "2026-12-19T08:50",
  "rest_end_at": "2026-12-19T09:50",
  "estimated_arrival_time": "14:00",
  "estimated_arrival_at": "2026-12-19T14:00",
  "arrival_deadline_at": null,
  "delay_minutes": 0,
  "delivery_conflict": false,
  "compliance": {
    "rule": "改善基準告示 第4条第1項第7号・第8号（連続運転時間）",
    "max_continuous_driving_minutes": 240,
    "exception_max_continuous_driving_minutes": 270,
    "continuous_driving_minutes": 250,
    "rest_minutes": 60,
    "rest_meets_minimum": true,
    "status": "exception_required",
    "note": "連続運転時間が最大250分となり、4時間を超えます。SA・PA等に駐停車できない場合の4時間30分の例外は、一の連続運転時間につき1回限りで、あらかじめ計画の前提にはできません。"
  },
  "reasons": [
    "出発から50分地点で、目標60分の休憩を取れます。",
    "B地点の駐車場は空きが確認できています。",
    "A地点も条件は満たしますが、より出発から時間が経つB地点を優先しました。",
    "C地点は目標タイミング（出発後60分以内）を過ぎるため対象外です。"
  ],
  "alternatives": [
    { "stop_id": "A", "stop_name": "港北PA（下り・デモ）", "status": "feasible", "reason": "条件は満たしますが、より出発から時間が経つB地点を優先しました。" },
    { "stop_id": "B", "stop_name": "海老名SA（下り・デモ）", "status": "selected", "reason": "選択しました。出発から50分地点で、目標60分の休憩が取れます（駐車場は空き）。" },
    { "stop_id": "C", "stop_name": "足柄SA（下り・デモ）", "status": "infeasible", "reason": "目標タイミング（出発後60分以内）を過ぎるため対象外です。" }
  ],
  "message": "海老名SA（下り・デモ）で60分の休憩を取る計画です（休憩 08:50〜09:50、到着予定 14:00）。連続運転時間が4時間を超えるため、休憩地点の確認が必要です。"
}
```

- 夜間例: `service_date=2026-12-19`、`departure_time=23:30`、`rest_target_minutes=60`、全空き、`arrival_deadline=02:00` のとき、`rest_start_at=2026-12-20T00:20`、`rest_end_at=2026-12-20T01:20`、`estimated_arrival_at=2026-12-20T05:30`、`arrival_deadline_at=2026-12-20T02:00`、`delivery_conflict=true`。表示用の `rest_start_time` 等は `00:20` のように 0 時折り返し。
- `replan` の場合も **200** で `outcome: "replan"`, `selected_stop: null`, `stop_name: null`, `stop_minutes_from_start: null`, `rest_start_time: null`, `rest_end_time: null`, `rest_start_at: null`, `rest_end_at: null`, `compliance: null`, `rest_minutes: rest_target_minutes` を返す。納品期限の解決・`delivery_conflict`・`arrival_deadline_at` は選択の有無にかかわらず計算する。
- エラー: 401（ヘッダーなし・不明）、403（配車担当者）、422（型・範囲・時刻形式・日付形式・未知フィールド・必須欠落）。`rest_target_minutes` 範囲外、`departure_time` が `7:00` や `24:00` 等、`service_date` が `2026-02-30` や形式違いは 422。`arrival_deadline` も `7:00`・`24:00` 等は 422。

### 10.6 `POST /api/plans`

- 認証: ドライバー
- リクエスト: `PlannerRequest` と同じ。
- 処理: サーバーで `recommend(payload)` を再実行し、`service_date`・絶対日時（`*_at`）・`arrival_deadline_at`・`compliance` を含めて保存する。`service_date` 省略時はサーバーのローカル当日で解決・保存する。
  - `outcome == "replan"` → **422** `{"detail": "<提案メッセージ>"}`
  - `ok` → ドライバーの割当車両を検索し `Plan` を作成（`vehicle_id` は車両があればその ID、なければ null）。`rest_record` は null。`created_at` は UTC ISO8601。
- レスポンス（200）: `SavedPlanOut`（`PlannerRecommendationOut` の全フィールドに `id`・`driver_id`・`created_at`・`vehicle`・`rest_record` を加えた形。`vehicle` は `VehicleSummaryOut` または null、`rest_record` は null）。保存のたびに新しい計画が作られる（べき等キーなし。同じ内容を再送すると複数計画になる）。
- エラー: 401 / 403 / 422。

### 10.7 `POST /api/rests`

- 認証: ドライバー
- リクエスト（`RestRecordCreate`、`extra="forbid"`）:

| フィールド | 型 | 制約 |
| --- | --- | --- |
| `plan_id` | int | 必須、1 以上 |
| `parked_confirmed` | StrictBool | 必須。`true` のみ許可（`false` は 422、`"true"` 等の非 bool も 422） |
| `service_date` | string（date）\| 省略 | 任意、`YYYY-MM-DD` の実在日付。休憩開始日の指定。省略時は計画の `service_date` と出発時刻から推定 |
| `actual_start_time` | string | 必須、`HH:MM`（2 桁ゼロ埋め） |
| `actual_end_time` | string | 必須、`HH:MM`（2 桁ゼロ埋め）。開始と同一時刻は 422 |
| `parking_feedback` | string | 必須、`available` \| `full` \| `unknown` |
| `recorded_via` | string | 任意、既定 `manual`、`manual` \| `vehicle_sensor` |

- 日付・絶対日時の解決:
  - `service_date` 指定時: 開始は `service_date` + `actual_start_time`。
  - 省略時: まず計画の `service_date` + `actual_start_time` とし、計画出発の絶対日時より前なら翌日とする（夜間運行で翌日 0 時以降の休憩にも対応）。
  - 開始が計画の出発時刻より前 → **422** `休憩開始は計画の出発時刻以降にしてください。`
  - 開始が計画の到着予定時刻より後 → **422** `休憩開始が計画の到着予定時刻を過ぎています。`
  - 終了は開始と同じ日付の `actual_end_time`。開始以前（同等以下）なら翌日とする。開始＝終了はモデル検証で **422**。
  - 実績が 12 時間（720 分）を超える → **422** `休憩時間が長すぎます。終了時刻は開始時刻と同じ日か翌日（最大12時間）にしてください。`（12 時間ちょうどは許可）
  - `rest_records.service_date` は解決後の開始日の日付を保存する。
- 処理とエラー:
  1. 認証・役割 → 401 / 403
  2. 計画が存在しない → **404**
  3. 計画の `driver_id` が自分でない → **403**
  4. その計画に既に実績がある → **409**
  5. 日時解決・検証（上記の 422）
  6. 同じドライバーの既存実績と絶対日時の時間帯が重複（半開区間 `[actual_start_at, actual_end_at)`。端点が接するだけなら重複なし） → **409** `既存の休憩記録（{interval}）と時間帯が重複しています。`（`interval` は同一日なら `HH:MM〜HH:MM`、日付跨ぎは `M/D HH:MM〜M/D HH:MM`）
  7. `RestRecord` を作成（`rest_minutes = end - start`、`actual_start_at` / `actual_end_at` を保存）。`UNIQUE(plan_id)` 違反（競合時）も 409 に変換
- レスポンス（200）: 更新後の計画 `SavedPlanOut`（`rest_record` を含む）。
- `recorded_via` はクライアント指定をそのまま保存する（センサー検知との照合はしない）。
- 地点の一致は検証しない（予定と異なる地点の実績も受け付ける）。日時は計画の出発〜到着予定の範囲で、12 時間以内の日付跨ぎを扱える。

### 10.8 `GET /api/me/history`

- 認証: ドライバー
- 処理: 自分の `Plan` を `service_date DESC, departure_at DESC, id DESC`（運行日の新しい順、同じ運行日は出発日時の新しい順）で取得し、`vehicle` と `rest_record` を eager load。
- レスポンス（200、`HistoryOut`）:

```json
{
  "driver": { "id": "demo-02", "name": "ドライバー 02", "company_name": "デモ運輸" },
  "plans": [
    {
      "id": 1,
      "driver_id": "demo-02",
      "service_date": "2026-12-19",
      "departure_time": "07:00",
      "departure_at": "2026-12-19T07:00",
      "selected_stop": "A",
      "stop_name": "港北PA（下り・デモ）",
      "stop_minutes_from_start": 20,
      "rest_minutes": 60,
      "rest_start_time": "07:20",
      "rest_end_time": "08:20",
      "rest_start_at": "2026-12-19T07:20",
      "rest_end_at": "2026-12-19T08:20",
      "estimated_arrival_time": "13:00",
      "estimated_arrival_at": "2026-12-19T13:00",
      "arrival_deadline_at": null,
      "delay_minutes": 0,
      "delivery_conflict": false,
      "compliance": {
        "rule": "改善基準告示 第4条第1項第7号・第8号（連続運転時間）",
        "max_continuous_driving_minutes": 240,
        "exception_max_continuous_driving_minutes": 270,
        "continuous_driving_minutes": 280,
        "rest_minutes": 60,
        "rest_meets_minimum": true,
        "status": "violation",
        "note": "連続運転時間が最大280分となり、4時間30分を超えます。休憩地点または休憩前後の運転時間を見直してください。"
      },
      "reasons": ["...", "..."],
      "created_at": "2026-12-19T00:00:00Z",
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
        "service_date": "2026-12-19",
        "actual_start_time": "07:25",
        "actual_end_time": "08:25",
        "actual_start_at": "2026-12-19T07:25",
        "actual_end_at": "2026-12-19T08:25",
        "rest_minutes": 60,
        "parking_feedback": "available",
        "recorded_via": "vehicle_sensor",
        "created_at": "2026-12-19T00:00:00Z"
      }
    }
  ]
}
```

- 夜間・日付跨ぎの実績例: `actual_start_time="23:50"`、`actual_end_time="00:50"`、計画の `service_date="2026-12-19"` の場合、`service_date="2026-12-19"`、`actual_start_at="2026-12-19T23:50"`、`actual_end_at="2026-12-20T00:50"`、`rest_minutes=60`。計画が 23:30 出発なら `actual_start_time="00:20"` も翌日扱いとなる。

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
    "location_label": "海老名SA（下り・デモ）付近",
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
      "stop_name": "海老名SA（下り・デモ）",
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
- 処理: 自社の全ドライバー（`id` 昇順）、全車両、全計画、全実績を取得して集計。計画は `service_date DESC, departure_at DESC, id DESC`、実績は `actual_start_at DESC, id DESC` の順に並べ、各ドライバーの先頭を最新として返す。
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
        "service_date": "2026-12-19",
        "selected_stop": "A",
        "stop_name": "港北PA（下り・デモ）",
        "departure_time": "07:00",
        "departure_at": "2026-12-19T07:00",
        "rest_start_time": "07:20",
        "rest_end_time": "08:20",
        "rest_start_at": "2026-12-19T07:20",
        "rest_end_at": "2026-12-19T08:20",
        "estimated_arrival_time": "13:00",
        "estimated_arrival_at": "2026-12-19T13:00",
        "created_at": "2026-12-19T00:00:00Z",
        "has_rest": true
      },
      "latest_rest": {
        "service_date": "2026-12-19",
        "actual_start_time": "07:25",
        "actual_end_time": "08:25",
        "actual_start_at": "2026-12-19T07:25",
        "actual_end_at": "2026-12-19T08:25",
        "rest_minutes": 60,
        "parking_feedback": "available",
        "recorded_via": "vehicle_sensor",
        "created_at": "2026-12-19T00:00:00Z"
      }
    }
  ]
}
```

- `latest_plan`: そのドライバーの最新計画（運行日・出発日時順で先頭。保存時刻順ではない）。`latest_rest`: そのドライバーの最新実績（`actual_start_at DESC, id DESC` の先頭）。オフラインの `localFleet` も同じ順序。
- 睡眠・体調などのフィールドは含まない。

### 10.11 共通エラー応答

| ステータス | 発生条件 | 例 |
| --- | --- | --- |
| 401 | `X-Demo-Identity` なし・空・未知 | `{"detail": "認証ヘッダー X-Demo-Identity を指定してください。"}` |
| 403 | 役割不一致、他ドライバーの計画への実績記録 | `{"detail": "この操作はドライバーアカウントでのみ利用できます。"}` |
| 404 | 計画・車両が見つからない | `{"detail": "指定された計画が見つかりません。"}` |
| 409 | 実績の二重登録・時間帯重複 | `{"detail": "この計画にはすでに休憩が記録されています。"}` |
| 422 | 入力検証エラー（型・範囲・時刻/日付形式・`parked_confirmed=false`・未知フィールド・休憩開始が計画の出発前/到着予定後・開始＝終了・12 時間超） | FastAPI 標準の `detail` 配列、または日本語メッセージ |
| 503 | TomTom 交通情報取得失敗（キー未設定含む） | `{"detail": "TomTom の API キーが設定されていません（環境変数 TOMTOM_API_KEY）。"}` |

---

## 11. オフライン動作仕様

実装: `mobile/src/lib/client.ts`、`mobile/src/lib/offline.ts`、`mobile/src/lib/planner.ts`。

- **接続判定**: `tryNetwork` がリクエストを実行し、成功すれば `mode = api`。`ApiError`（HTTP 4xx/5xx）以外の例外（`fetch` のネットワーク失敗、タイムアウト 4 秒による Abort 等）で `mode = offline` に切り替え、呼び出し側は端末内モックの結果を返す。
- **HTTP エラーはオフライン扱いにしない**: 例: 提案が 422、認証エラーなどはそのままエラー表示。
- **接続先**: `EXPO_PUBLIC_API_URL` → Expo の `hostUri` のホスト（localhost / 127.0.0.1 以外なら `http://<host>:8000`）→ `http://127.0.0.1:8000`。
- **オフライン時のモック**:
  - ドライバー: `demo-01` / `demo-02`（デモ運輸）
  - 車両: `OFFLINE_VEHICLES` に `veh-01` / `veh-02` をシードと同じ値（`海老名SA（下り・デモ）付近` / `港北PA（下り・デモ）付近` 等）で固定定義（`captured_at` はモジュール読み込み時刻）
  - 計画・実績: モジュール内の配列。初期状態で `demo-02` のサンプル計画 1 件（計画日はモジュール読み込み時のローカル当日、実績つき、`recorded_via=vehicle_sensor`、`created_at` は起動 1 時間前）のみ。`demo-01` は 0 件
  - 提案: `recommendPlan`（TS 実装）。バックエンドと同じ規則・文言・絶対日時・`compliance` 判定。`service_date` 省略時は端末のローカル当日。時刻は `HH:MM` 2 桁ゼロ埋めのみ受理。`mockEta` は遅れを 0〜60 にクランプし `is_mock: true`
  - 保存: `localSavePlan` / `localRecordRest`。`replan` は 422、他ドライバー計画は 403、二重・重複は 409。実績は `service_date` 省略時に計画の運行日・出発／到着予定から日付を推定し（計画出発より前は翌日、終了が開始以前なら翌日）、開始＝終了・計画の出発前/到着予定後・12 時間超・時刻形式不正は 422。重複は絶対日時の半開区間 `[actual_start_at, actual_end_at)` で判定
  - 集計: `localHistory`（`service_date DESC, departure_at DESC, id DESC`）、`localFleet`（計画は同じ順、実績は `actual_start_at DESC, id DESC`）
- **永続化なし**: メモリのみ。ページ再読み込み・アプリ再起動で消える。`demo-02` のサンプルは再び初期状態に戻る。
- **復帰**: 次のリクエストが成功すると `mode = api` に戻る（画面右上のバッジが更新される）。オフライン中に保存した計画はサーバーへ同期されない。
- **運行シミュレーション**: クライアント内計算のみで API を使わないため、オンライン／オフラインで挙動は変わらない（接続バッジのみ `mode` に従う）。ルート最適化は端末のローカル当日を `service_date` として `recommendPlan` を呼ぶ。

---

## 12. 非機能要件・設計方針

### 12.1 UI / デザイン

- オフホワイト背景（`#F8F7F2`）、near-black 文字（`#1B1B18`）、落ち着いた緑 1 色のアクセント（`#2F6B50`）。警告は琥珀、危険は赤茶。
- 影ではなく細い境界線・薄い背景で区切る。角丸は大きめ（10〜24px）。余白は広め。
- ダークモードなし（`app.json` の `userInterfaceStyle: "light"`、ステータスバーは dark）。
- フォントはシステムの日本語フォント（Web は system-ui 系、RN は OS 標準）。
- 日本語 UI。マーケティング調の煽り文句を避け、いまの状態と次の操作を短く示す。
- 画面: 共通 `Screen` コンテナ（配車ダッシュボード・シミュレーションは最大幅 1120 等、幅 820px 以上で 2 カラム）。ドライバー画面（`/driver`）は `DeviceFrame`（暗色ベゼル・モックステータスバー 8:00 / 5G・ホームインジケータ、幅最大 430px・高さ最大 800px）内に `DriverApp` を表示し、ボトムタブ 2 つ（きょうの運行 / 記録）を端末内下部に固定する。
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
- モバイル: Node.js 24 系 / npm 11 系で検証。Expo SDK 58（`expo ~58.1.4`）、React 19.3.0、React Native 0.88.2、react-native-web 0.21.4、react-native-svg 15.16.0、TypeScript 6.0.3。Lint は eslint ^9.0.0 / eslint-config-expo ~58.0.4（`mobile/eslint.config.js`、`npx eslint src`。`expo lint` ラッパーはハングするため直接実行）。
- Android 実機は Expo Go 想定（ネイティブ健康データ連携は未実装・開発ビルドが必要）。
- ドライバー端末デモの実装: `mobile/src/app/driver.tsx`、`mobile/src/components/DeviceFrame.tsx`、`mobile/src/components/DriverApp.tsx`、`mobile/src/lib/driverDemo.ts`（モック配車・健康デバイス、testID 一覧は `docs/how-to-use.md`）。旧 `VehicleCard.tsx` は残存（新端末デモでは未使用）。
- Google Chrome で Web 版の動作・スクリーンショット確認を実施。

### 12.5 シードと初期化

- アプリ起動時（`create_app`）に `init_database`（`create_all`）と `ensure_base_identities` を実行。企業 `demo-company`、ドライバー 2 名、車両 2 台が無ければ作成（計画は作らない）。
- `python -m app.seed` は `ensure_base_identities` に加え、`demo-02` の計画が 0 件のときだけサンプル計画 + 実績を 1 件作成（冪等）。出力例: `シード完了（サンプル計画を追加しました）: 企業=1 ドライバー=2 計画=1 休憩記録=1`。
- サンプル計画はシード実行日のローカル当日を `service_date` とし、07:00 出発・目標 60 分・A 空きあり / B 不確実 / C 満車で A（`港北PA（下り・デモ）`）を選択。休憩 07:20〜08:20、到着 13:00、`compliance` は連続運転 280 分で `violation`。実績は同日 07:25〜08:25・60 分・`vehicle_sensor`。車両のセンサー位置は `海老名SA（下り・デモ）付近` / `港北PA（下り・デモ）付近`。
- スキーマ変更時のマイグレーションは無い。古い DB は削除して再シードする。2026-12-19 の `service_date`・絶対日時・`compliance` 列追加に伴い、既存の `backend/restpilot.db` は削除・再シードが必要（P-04）。

---

## 13. 検証方法と受入確認（2026-12-19 時点）

| チェック | コマンド | 結果 |
| --- | --- | --- |
| バックエンドテスト | `backend/` で `..\.venv\Scripts\python.exe -m pytest -q` | **126 passed**（test_api 77 / test_compliance 11 / test_planner 14 / test_traffic 24）、1 warning（Starlette/httpx の非推奨警告） |
| モバイル Lint | `mobile/` で `npx eslint src`（`expo lint` ラッパーはハングするため直接実行） | 通過（終了コード 0、出力なし） |
| モバイル型チェック | `mobile/` で `npm.cmd run typecheck` | 通過 |
| モバイルテスト | `mobile/` で `npm.cmd test` | **37 passed**（planner 13 + simulation 12 + offline 5 + driverDemo 5 + driverJourney 2） |
| Web ビルド | `mobile/` で `npm.cmd run export:web` | 成功（`mobile/dist/`） |
| サブパスビルド・公開デプロイ（2026-12-19） | `mobile/` で `npm.cmd run export:subpath` → `npx.cmd wrangler deploy --config hosting/wrangler.jsonc` | 成功（Worker `restpilot-subpath` version `93e3ac43-22db-47a9-bfd5-bdce76a957e9`）。`/restpilot/`・`/restpilot/driver`・`/restpilot/fleet`・`/restpilot/simulation` が 200、配信バンドルに `exception_required`・`service_date` を含むことを確認 |
| 実ブラウザ確認（前回 2026-12-18、今回の変更後は未再実施） | ローカル API + 静的配信で Playwright（Chrome、リポジトリ外の一時スクリプト） | 画面遷移・提案・保存・実績記録・replan・配車ダッシュボード、運行シミュレーション（再生で時計が進む、CO2 高値警告、温度低下警告、到着、ホーム/配車からの遷移、モバイル幅での横スクロールなし）を確認。ルート最適化（初期 A → B空きありで計算 → 計算中オーバーレイ → 最適化しました → Bルート・07:50〜08:50 → 渋滞+11分で Aへ → 目標90分・C空きありで Cルート・08:25〜09:55・13:30着 → 候補なしで replan 警告・前回Cルート保持、モバイル幅）も確認。コンソールエラー 0 |
| 静的デモ（HTTPS 模擬、前回 2026-12-18） | 自己署名 HTTPS で `mobile/dist/` を配信し Playwright（一時スクリプト `verify-static-https.cjs`） | `OFFLINE_ONLY` 動作: API リクエスト 0（`:8000`・`/health` なし）、バッジ「オフライン」、`/`・`/simulation`・`/driver?id=demo-01`・`/fleet` の直リンクが 200、コンソールエラー 0。`mobile/dist/_redirects` に SPA フォールバックを確認 |
| ドライバー端末デモ（静的 HTTPS 配信、前回 2026-12-18） | 自己署名 HTTPS で `mobile/dist/` を配信し Playwright（一時スクリプト `verify-gifu-demo.cjs`） | 59 チェック全合格: ホーム入口 2 件のみ（旧 driver-01/02・simulation カードなし）、`/driver` の端末枠・乗務開始→ヘルス接続（`b.ring G2（モック）`）→配車自動取得（RP-204・東京/岐阜羽島IC（デモ）・08:00・15:00・品川 100 あ 12-34・法定休憩 60 分デモ値/要確認）→自動最適化（`最適化しました`・B地点 08:50〜09:50・到着 14:00）・`DriverRestMap` の港北PA/海老名SA/足柄SA表示と走行デモ、手動編集（遅れ+11分で A 08:20〜09:20・14:11・閾値49）、`計算中…`オーバーレイ、replan で前回有効提案保持、自動設定リセットで B に復帰、計画確定→記録タブでセンサー検知（PブレーキON・空きあり）→ワンタップ記録（実績 08:50〜09:50・`vehicle_sensor`）、手入力フォームは折りたたみ、履歴反映、同一 SPA セッションで `/fleet` が記録済み計画・実績を反映し健康データ非表示、`/simulation` のルート最適化継続、モバイル幅 390px で横溢れなし、API リクエスト 0、コンソールエラー 0 |
| ドキュメント | PDF 12 ページ（v2.3、2026-12-18 時点。入口 2 つ・ドライバー端末デモ・モバイル 27 テストを反映。岐阜羽島ICルート・DriverRestMap は未反映の前版）、Excel 6 シート（Excel で再計算、数式エラー 0）、Cloudflare Pages / Worker 手順（`docs/deploy-cloudflare-pages.md`）、調査ノート `docs/regulatory-notes.md`（2026-12-19） | 確認済み（PDF は前版のまま） |

テスト被覆の概要:

- 認証・権限（401/403）、CORS、プロバイダー選択と fail closed（503）、モック ETA のクランプ・422
- 提案ロジック（境界値、空き不明、満車、早め+遅れ、納期超過、日付跨ぎ、夜間・翌日納品期限・年跨ぎ、決定性、ルート、実在施設名）
- 連続運転時間チェック（test_compliance 11 件: 定数 240/270/30、240/241/270/271 分の境界、休憩 29/30 分、compliant/exception_required/violation の note、負数拒否）
- 計画保存（再計算、replan 拒否、遅れ・納期フラグ、`service_date`・絶対日時・`compliance` 保存、車両紐付け）、履歴の並び順（運行日・出発日時順）、未知フィールド拒否
- 実績記録（正常系、分計算、駐車確認、`recorded_via`、404/403/409、日付跨ぎ・翌日開始・開始＝終了・12 時間超・計画の出発前/到着予定後、絶対日時の時間帯重複（半開区間・翌日にまたがる重複）、同一ドライバーのみ重複判定、他ドライバー計画）
- 車両取得（車台情報・テレメトリ・認証・役割・404）
- 配車概要（集計、健康データ非含有、空状態、シードサンプル反映、最新計画・最新実績の並び順）、シードの冪等性
- モバイル planner（13 件）: 標準 B 選択（絶対日時・`compliance=exception_required`）、B 不確実で A（`violation`）、候補なし、早め+遅れ replan、納期超過警告、C・90 分で `compliant`、30 分未満休憩の `violation`、連続運転境界（240/241/270/271・休憩 29/30）、時計の 0 時折り返し・`HH:MM` 厳格検証、夜間納品期限の翌日解決、運行日の妥当性・年跨ぎ、表示ヘルパー（翌日のみ日付付き）、モック ETA
- モバイル offline（5 件）: オフラインストアの計画保存・実績記録と不変性、実績記録の駐車確認・所有者・重複検査、夜間計画の翌日推定・絶対日時重複・履歴/配車の並び順、日付・時刻順・計画範囲・形式の検証と明示日付、オフライン配車概要の集計（シード計画＋新規計画・実績）
- モバイル simulation（12 件）: 07:00 出発〜13:00 到着・休憩中の走行進捗停止、休憩後の進捗再開、荷室温度の最適/高値/冷却、CO2 上昇・換気警告・窓開けでの低下、フェーズとイベントの順序、ルート補間と部分パス、初期条件で A 選定・既定タイムライン維持、B空きありで B 選定・B地点で停車、渋滞+11分で閾値49・B対象外・A選定・到着13:11、駐車場なし/時間不足で replan、目標90分・C空きありで C 選定（08:25〜09:55・13:30着・イベント10件）、目標90分・渋滞+11分で C 対象外・B 選定（09:59 C通過・11:01着）
- モバイル driverDemo（5 件）: モック配車の初期条件で出発 08:00・固定 60 分、自動最適化で B地点 08:50〜09:50・到着 14:00（期限内）、渋滞+11分で A地点へ変更、駐車場未確認なら replan（不安全な地点を選ばない）、リクエスト比較・保存計画と提案の一致判定
- テストされていない範囲（手動確認・将来の課題）: UI コンポーネントテスト、E2E の自動テスト（リポジトリ外の Playwright スクリプトで手動実施）、実機 Android、TomTom 実 API、実配車システム API・Health Connect 接続。運行シミュレーションは計算ロジックのみ自動テストされ、画面表示・アニメーションは自動テストされていない。夜間・日付跨ぎと `compliance` 表示の画面確認は今回の自動テスト範囲外（ロジックは API・planner・offline テストで確認）。

---

## 14. 既知の問題・制約

詳細は [`../PROBLEMS.md`](../PROBLEMS.md) を参照。仕様上重要なもの:

- **P-01〜P-03（RESOLVED）**: バックエンドとオフラインの planner の差異（日付跨ぎ納期判定、`H:MM` 許容、replan 時の `delivery_conflict`）は 2026-12-19 に統一。
- **P-04**: DB マイグレーションなし（スキーマ変更時は DB 削除が必要）。2026-12-19 の列追加後、既存 DB は再シードが必要。
- **P-05**: 認証ヘッダーがなりすまし可能、CORS 既定 `*`、公開不可。
- **P-06**: 休憩検知の判定ロジックは未実装で、`rest_detected` はシード固定値。
- **P-07**: `recorded_via` はクライアント申告値で、センサー検知との照合なし。
- **P-08（RESOLVED）**: 予定日・旅行日を持たず、履歴は保存時刻順。日付をまたぐ休憩は記録不可 → `service_date`・絶対日時・翌日/日付跨ぎ対応・運行日順に変更。
- **P-09**: オフラインはメモリのみで永続化なし・再同期なし。
- **P-10**: TomTom は 1 回の ETA 取得で 2 リクエスト消費（無料枠に注意）。
- **P-11**: テストギャップ（UI・E2E 自動テストなし、夜間・`compliance` の画面確認は手動未実施）。バックエンド 126 件・モバイル 37 件。
- **P-12**: 計画に保存していない入力（早め設定・駐車場入力スナップショット、元の納品期限 `HH:MM`）があり、監査目的では再現性が弱い。
- **P-13**: `.env` は自動読込されず、環境変数は OS / PowerShell で設定する必要がある。
- **P-14**: 作成 API が HTTP 200 を返す（201 ではない）。モック ETA のシナリオ遅れは 0〜60 に黙ってクランプされ、クエリに範囲制約がない。
- **P-15**: 車両割当は 1 ドライバー : 1 車両の固定で、割当変更 API・交代履歴がない。
- **P-16**: `POST /api/plans` にべき等性がなく、再送すると計画が重複作成される。
- **P-17（要確認・一部確認済み）**: 改善基準告示の連続運転時間（4 時間・例外 4 時間 30 分・休憩 30 分以上）は一次情報で確認し `compliance` に反映したが、評価は固定区間の単一休憩のみで適法性判定ではない。料金・規約・その他の法規・外部 API・KPI の前提は未確認。労働・運行の専門家レビュー待ち（`docs/regulatory-notes.md` 6 章）。
- **P-18**: 運行シミュレーションの地図・荷室温度・CO2、ルート最適化の条件（渋滞遅れ・駐車場の空き状況）は合成値・手動切替で、実テレマティクス・冷凍車温度管理基準・車内 CO2 基準・リアルタイム交通/駐車場情報には基づかない。
- **P-20**: ドライバー端末デモ（`/driver`）の配車情報・ヘルスデバイス接続・法定休憩 60 分はクライアント内の固定モック／デモ値。実配車システム API・Health Connect・実法令の解釈には接続していない（要確認）。B・60 分が `exception_required` になる旨は画面の注意文に反映済み。
- **P-21（要確認）**: 国交省「過労運転防止選定機器」（旧称・通称「認定機器」）の要件と補助金（R8 補助制度は申請受付終了）を確認したが、RestPilot は選定機器ではなく、機能を選定要件へ寄せるかは事業判断待ち。詳細は `docs/regulatory-notes.md` 3〜4 章。
- **P-22（要確認）**: タクシー（一般乗用旅客自動車運送事業）の仮眠直後事故（京王自動車 テーマ 2609-07 等）はトラックの休憩計画と切り分け。ドライバーインタビューとケース整理が必要（`docs/regulatory-notes.md` 5 章）。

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
| 2026-12-18 | 2.2 | ルートマップ内にルート最適化パネルを追加（合成条件: 渋滞遅れ・目標休憩時間・A/B/C 駐車場空き状況、`計算中…`→`最適化しました`→ルート・タイムライン更新、replan 時は前回ルート保持）。`buildSimulationTimeline` を任意の休憩地点・分数・遅れに対応させ、`optimizeSimulationRoute` が `planner.ts` の `recommendPlan` を再利用。simulation テスト 6 件追加（モバイル計 19 件） |
| 2026-12-18 | 2.3 | 仲間内向けの静的デモ公開に対応。`mobile/public/_redirects` による SPA フォールバック、`https` 配信かつ `EXPO_PUBLIC_API_URL` 未設定時の `OFFLINE_ONLY`（API リクエストなし・端末内モックのみ）、Cloudflare Pages 手順 `docs/deploy-cloudflare-pages.md` を追加。HTTPS 模擬環境で API リクエスト 0・直リンク 200・コンソールエラー 0 を確認 |
| 2026-12-18 | 2.4 | ホームを入口 2 つ（ドライバーが見る画面 / 運行管理者が見る画面）に整理し、ドライバー 01/02・シミュレーションのカードを削除。`/driver` を `DeviceFrame` + `DriverApp` の単一端末モックに刷新し、乗務開始→ヘルスデバイス（モック）接続→配車システム（モック）からの自動取得→自動最適化（B地点 08:50〜09:50・到着 14:00）→計画確定→記録タブ（車両センサー ワンタップ / 折りたたみ手入力）→履歴の流れを実装。条件の手動編集は折りたたみ。`/fleet` の見出しを運行管理ダッシュボードに変更し、オフライン時は同一 SPA セッション内のドライバー操作を反映。`offline` テスト 3 件・`driverDemo` テスト 5 件追加（モバイル計 27 件）、P-20 追加。あわせて PR #1〜#5 の UI 刷新・モジュール分割・Cloudflare Pages 設定を統合 |
| 2026-12-19 | 2.5 | 夜間・日付跨ぎ対応（`service_date` ＋絶対ローカル日時、翌日納品期限の解決と `（翌日）` ラベル、休憩実績の日付推定・日付跨ぎ・12 時間上限・絶対日時重複、履歴/配車の運行日順）。改善基準告示（令和4年厚生労働省告示第367号）の一次情報を確認し、連続運転時間の参考判定 `compliance`（240/270/30 分、`compliant` / `exception_required` / `violation`）と警告を API・`/driver`・`/simulation` に追加（選択ルールは不変、`reasons` には混ぜない）。停車候補名を実在施設名（港北PA・海老名SA・足柄SA）に統一。`docs/regulatory-notes.md` 追加、P-01〜P-03・P-08 を RESOLVED、P-17 更新、P-21（過労運転防止選定機器・補助金）・P-22（タクシー仮眠直後問題の分離）追加。バックエンドテスト 126 件（test_compliance 11 件含む）・モバイル 37 件（planner 13・offline 5） |
