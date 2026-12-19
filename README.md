> 最新デモ: https://ryumakojima.com/restpilot/ （DNS追加不要）。ドライバーで乗務開始すると東京〜岐阜羽島ICの休憩マップを表示します。

# RestPilot v2（実験版）

トラックドライバーの休憩計画を支援する B2B 向けアプリの**実験用プロトタイプ**です。
Expo（モバイルアプリ + Web 配車ダッシュボード）と FastAPI（バックエンド）で構成しています。

> **注意（実験版について）**
> - 表示しているデータはすべて**合成データ**です。実際の運行判断・運転の可否の判断には使えません。
> - 眠気や体調に不安があるときは、予定にかかわらず安全を確保して速やかに休憩してください。
> - 認証・権限管理は未実装です（デモ用の `X-Demo-Identity` ヘッダーで切り替えるだけで、なりすまし可能です）。
> - 車両センサー（位置・点火・パーキングブレーキ・停車時間など）は**モック（合成値）**で、実際の車載機やデジタルタコグラフには接続していません。睡眠・体調データは引き続き端末内のみで扱います。
> - `/simulation`（運行シミュレーション）の地図・走行状態・荷室温度・CO2、ルート最適化の渋滞・駐車場条件も**すべて合成値**です。地図は模式図で、実際の道路形状・方位や冷凍車の温度管理基準・車内 CO2 基準、リアルタイムの交通・駐車場情報に基づきません。
> - 医療・法規・労務に関する助言を行うものではありません。

## 構成

```
restpilot-v2/
├─ backend/            FastAPI + SQLAlchemy + SQLite
│  ├─ app/             planner / traffic / models / main など
│  └─ tests/           pytest
├─ mobile/             Expo (expo-router) + TypeScript
│  └─ src/
│     ├─ app/          index（入口 2 つ）/ driver（端末モックのドライバー画面）/ fleet（運行管理ダッシュボード）/ simulation（運行シミュレーション）
│     ├─ components/   UI 部品、DriverApp、DeviceFrame、ルート図、合成マップ（SimulationMap）
│     └─ lib/          API クライアント、オフラインモック、配車/健康デバイスのモック（driverDemo）、planner 計算、simulation 計算、テーマ
└─ README.md
```

- ドライバーは `mobile/` を **Android 優先**の Expo Go で確認（Web でも動作）。
- 配車担当者は PC ブラウザで `/fleet`（同じ Expo アプリの Web 版）を開く想定。
- バックエンドに接続できないとき、アプリは「オフライン表示」として端末内のモックデータで動作します（保存内容は永続化されません）。

## 公開 Web デモ（既存ドメインの `/restpilot`）

バックエンドを起動せずにブラウザからすぐ確認できる静的 Web デモを、既存ドメイン配下の Worker（`restpilot-subpath`）で公開しています（DNS 追加不要。バックエンドは公開しません）。

- **ホーム（ロール選択）**: <https://ryumakojima.com/restpilot/>
- **ドライバー画面**: <https://ryumakojima.com/restpilot/driver>（1 台の端末モック、`demo-01` 固定）
- **配車ダッシュボード**: <https://ryumakojima.com/restpilot/fleet>
- **運行シミュレーション**: <https://ryumakojima.com/restpilot/simulation>

> **補足**: `mobile/` を `npm run export:subpath` でビルドしたフロントエンドのみを配信しています。`/driver` と `/fleet` は自動的に端末内モックデータによる「オフライン表示」で動作し、保存内容は永続化されません。`/simulation` はバックエンド不要のためそのまま全機能が動作します。旧 Cloudflare Pages プロジェクト（`restpilot-v2`、`restpilot-v2.pages.dev`）は前のデプロイとして残っていますが、現在の公開先は上記です。

再デプロイ手順（`mobile/` で実行、Cloudflare にログイン済みの場合）:

```powershell
npm.cmd run export:subpath
npx.cmd wrangler deploy --config hosting/wrangler.jsonc
```

詳細は [docs/deploy-cloudflare-pages.md](docs/deploy-cloudflare-pages.md) を参照してください。

## ドキュメント

- **[仕様書（SPEC）](docs/SPEC.md)** — 実装に基づく画面・提案ルール・連続運転時間チェック・車両/センサー・プライバシー境界・データモデル・API・テストの仕様（最終更新 2026-12-19）
- **[使い方（How to use）](docs/how-to-use.md)** — 起動方法、デモアカウント、ドライバー端末モック・運行管理ダッシュボード・運行シミュレーションの操作手順、API、車両（車台）・センサー連携のモック範囲、トラブルシューティング
- **[既知の問題・制約（PROBLEMS）](PROBLEMS.md)** — 既知の問題・制約・要確認事項の一覧（P-01〜P-22、優先度・状態・根拠・対応方針）
- **[規制・選定機器・タクシー調査ノート](docs/regulatory-notes.md)** — 改善基準告示・過労運転防止選定機器・補助金・タクシー仮眠直後問題の一次情報整理（未確認事項・専門家レビュー待ちを含む）
- **[Cloudflare Pages 公開手順](docs/deploy-cloudflare-pages.md)** — フロント静的版を仲間内に公開する手順（バックエンド非公開・オフライン固定）
- **[車両（車台）・センサー連携の進化構想](docs/vehicle-linked-evolution.md)** — 車両・センサーで何ができるか、データモデル、段階的な進め方、リスク
- **[AI 引き継ぎ用 README（READMEAI.txt）](READMEAI.txt)** — AI / 開発者が最初に読む全体像、不変条件、コマンド、注意点
- **[セッションログ（LAST_SESSION_LOG.md）](LAST_SESSION_LOG.md)** — 作業内容、検証結果、現在の状態、次の優先順位（追記式）
- [ドキュメント一覧](docs/README.md)

## 必要なもの

- Node.js 24 / npm 11
- Python 3.11
- （任意）Google Chrome（Web 版の確認用）

## バックエンドの起動

PowerShell を開いた直後はホームディレクトリ（`C:\Users\kojim`）にいるため、**最初にリポジトリへ移動**します（別の場所に置いた場合はパスを読み替えてください）。

```powershell
Set-Location C:\Users\kojim\aiaii\unten\restpilot-v2

# 初回のみ: 仮想環境と依存関係
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt

Set-Location backend
..\.venv\Scripts\python.exe -m app.seed        # デモデータ投入（何度実行しても重複しません）
..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- ヘルスチェック: <http://127.0.0.1:8000/health>
- API ドキュメント（Swagger UI）: <http://127.0.0.1:8000/docs>
- テスト: `Set-Location C:\Users\kojim\aiaii\unten\restpilot-v2\backend; ..\.venv\Scripts\python.exe -m pytest -q`

## モバイルアプリの起動

PowerShell（**別のウィンドウでも最初にリポジトリへ移動**）:

```powershell
Set-Location C:\Users\kojim\aiaii\unten\restpilot-v2
Set-Location mobile
npm.cmd install
npm.cmd start          # Expo Go / 開発サーバー
npm.cmd run web        # PC ブラウザで Web 版を確認
```

- 実機の Expo Go から使う場合は、PC とスマホを同じ Wi-Fi に接続し、`EXPO_PUBLIC_API_URL` で PC の IP を指定してください（例: `$env:EXPO_PUBLIC_API_URL="http://192.168.1.10:8000"`）。未指定時は Expo の開発サーバーのホストから自動推定し、だめなら `http://127.0.0.1:8000` を使います。
- Web 版を静的ビルドする場合: `npm.cmd run export:web`（`mobile/dist/` に出力）
- Cloudflare Pages で仲間内に静的デモを公開する手順: [docs/deploy-cloudflare-pages.md](docs/deploy-cloudflare-pages.md)（バックエンドは公開せず、`https` 配信では自動でオフライン固定になります）
- Lint: `npx eslint src`（`expo lint` ラッパーはハングするため直接実行）
- 型チェック: `npm.cmd run typecheck`
- 計算ロジック・オフラインストア・運行マップのテスト: `npm.cmd test`（planner 13 件 + simulation 12 件 + offline 5 件 + driverDemo 5 件 + driverJourney 2 件 = 37 件）
- 画面:
  - `/` — 入口 2 つ（「ドライバーが見る画面」→ `/driver`、「運行管理者が見る画面」→ `/fleet`）。`/simulation` は `/fleet` の「ライブ運行デモ」から開きます
  - `/driver` — 1 台の端末モックの中で、乗務開始 → ヘルスデバイス接続（モック）→ 配車システムから本日の運行を自動取得（モック）→ 休憩地点の自動最適化 → 計画確定 → 記録まで操作（`demo-01` 固定）
  - `/fleet` — 運行管理ダッシュボード（PC ブラウザ向け）。ドライバー一覧に `demo-01` / `demo-02` を表示
  - `/simulation` — 運行シミュレーション（合成マップ・走行アニメ・荷室温度/CO2、API/DB 不使用）
- ドライバー端末デモの初期値: 配車システム（モック）から運行番号 `RP-204`・東京営業所（デモ）→岐阜羽島IC（デモ）・出発 08:00・納品期限 15:00・大型ウイングトラック（`品川 100 あ 12-34`）・法定休憩 60 分（デモ用固定値・要確認）を自動取得。駐車場 A 空きあり / B 空きあり / C 空き不明・渋滞遅れなしで自動最適化し、海老名SA（下り・デモ） 08:50〜09:50・到着予定 14:00 を提案。この場合、休憩後の連続運転は 250 分で 4 時間を超えるため `exception_required` の警告を表示します（C・90 分なら 215 分で 4 時間以内）。条件の手動編集は折りたたみ内に残しています。

## 環境変数

`backend/.env.example` を参照。設定は OS / PowerShell の環境変数で行います（`.env` ファイルは自動読込されません。`.env` 自体はコミットしません）。

| 変数 | 既定値 | 説明 |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///./restpilot.db` | SQLite の接続先（`backend/` で起動した場合） |
| `TRAFFIC_PROVIDER` | `mock` | `mock` または `tomtom` |
| `TOMTOM_API_KEY` | （なし） | TomTom API キー。`tomtom` 指定時に必須 |
| `RESTPILOT_CORS_ORIGINS` | `*` | CORS 許可オリジン（カンマ区切り） |

フロントエンド: `EXPO_PUBLIC_API_URL`（既定 `http://127.0.0.1:8000`）

## デモアカウント（`X-Demo-Identity`）

| ID | 役割 | 初期状態 |
| --- | --- | --- |
| `demo-01` | ドライバー | 記録なし（`/driver` の端末デモはこのアカウント固定） |
| `demo-02` | ドライバー | 完了済みのサンプル計画 + 実績 1 件（`/fleet` の一覧・API 用。ホームの入口には出さない） |
| `dispatcher` | 配車担当者 | 会社全体の概要を閲覧可能 |

## 休憩計画のルール（デモ区間）

東京（デモ出発地）→ 岐阜羽島IC（デモ目的地）、休憩なし 300 分。停車候補は A（20 分）・B（50 分）・C（85 分）。

- 閾値 = 目標休憩時間 − 早めの休憩 − 渋滞の遅れ
- 停車候補は「閾値以内」かつ「駐車場の空きが `available`」のときだけ対象（`uncertain` は確実な空きとみなさない）
- 対象があれば最も遅い地点を選択。なければ **replan**（目標休憩時間は自動で延長しない）
- 納品期限を過ぎる場合は警告フラグを立てるだけで、選択地点や休憩時間は変えない
- 計算ロジックはバックエンド（`backend/app/planner.py`）とフロントのオフライン用モック（`mobile/src/lib/planner.ts`）で同じ規則を実装

## 交通情報

- 既定は `MockTrafficProvider`（合成渋滞データ、`is_mock: true`）。
- `TRAFFIC_PROVIDER=tomtom` で TomTom Routing API（無料枠）を使用。キー未設定や API 失敗時は **503 を返し、モックへは黙ってフォールバックしません**（fail closed）。
- NEXCO 中日本のリアルタイム情報は API の自由な再配信ができないため、アプリ内では外部サイト（i-Highway）へのリンクのみ掲載しています。

## 運行シミュレーション（`/simulation`）

配車ダッシュボードの「ライブ運行デモ」から開ける 1 画面の合成デモです（バックエンド不要・API/DB 不使用）。デモ車両（中型冷凍トラック 02）で 07:00 東京出発 → A地点で 60 分休憩 → 13:00 岐阜羽島IC到着までの流れを、合成マップ上の走行アニメーション、荷室温度（目標 2〜6°C）、車内 CO2（目安 1,000 ppm 以下）、イベントログ、計画/実績サマリーと連動して再生します（1x で約 60 秒、1x / 2x / 4x、一時停止、イベント位置へのジャンプ）。

ルートマップ下の「ルート最適化（合成条件）」で、渋滞遅れ（なし / +11分 / +20分）・目標休憩時間（60分 / 90分）・A/B/C 地点の駐車場空き状況（空きあり / 空き不明 / 満車）を切り替えて **「ルートを計算」** を押すと、地図に **「計算中…」** が表示されたあと **「最適化しました」** と結果が出て、休憩地点・休憩時間・到着予定・地図・フェーズ・イベントログ・サマリーが新しいルートに切り替わります（例: B地点を空きありにすると B地点 07:50〜08:50、渋滞 +11分 では到着枠 49分 のため A地点へ、目標90分・C地点空きありなら C地点 08:25〜09:55）。候補がない場合は replan の警告を出し、地図は前回の有効なルートを保持します。計算は端末内の既存ルール（`planner.ts` の `recommendPlan`）を使い、実際の交通情報や駐車場満空情報は取得しません。

> 地図は模式図で、走行状態・荷室温度・CO2・休憩検知・ルート最適化の条件はすべてデモ用の合成値です。実際のテレマティクス、実センサー、冷凍車の温度管理基準や車内 CO2 基準、リアルタイムの交通・駐車場情報に基づくものではありません（`PROBLEMS.md` P-18）。

## プライバシー方針

- 睡眠・体調などのヘルスデータは**端末内でのみ**扱い、サーバーへは送信しません。現在の睡眠表示は `b.ring G2（モック）` または手入力です。
- API のリクエストスキーマは未知のフィールドを拒否（`extra="forbid"`）するため、ヘルス系フィールドを送ると 422 になります。
- 配車ダッシュボードには運行の予定・実績のみを表示し、睡眠・体調データは含みません。

## 今後の予定

1. デベロップメントビルド（EAS / ローカル）で Android Health Connect から b.ring の睡眠データを端末内取得（`react-native-health-connect`）
2. TomTom API キーを設定して実データでの動作確認
3. iOS HealthKit 対応（`@kingstinct/react-native-healthkit`）
4. 認証・テナント分離・監査ログなど B2B 運用に必要な基盤
