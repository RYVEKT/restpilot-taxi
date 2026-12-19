【2026-12-19 更新・最新状態】
公開先は https://ryumakojima.com/restpilot/ 。Worker restpilot-subpath を既存ドメインの /restpilot* にデプロイ済み。DNS変更なし。
東京〜岐阜羽島IC、基本300分、港北PA/海老名SA/足柄SAの休憩候補。DriverRestMapで選択候補と休憩時刻を表示。
夜間・日付跨ぎ対応（service_date＋絶対ローカル日時）と、改善基準告示の連続運転時間チェック（compliance: 240/270/30分）を追加した。
2026-12-19 の変更はコミット `d13a3bb` として `origin/main` へ Push 済み。静的デモ（Worker `restpilot-subpath`）も 2026-12-19 ビルドに更新済み。
バックエンド 126 テスト・モバイル 37 テスト合格。PDF/Excel は前版の参考資料。最新の実装仕様は docs/SPEC.md・docs/regulatory-notes.md・最新セッションログを参照。

================================================================
RestPilot v2 — AI 引き継ぎ用 README（READMEAI.txt）
================================================================
最終更新: 2026-12-19
セッション: 2026-12-17〜19
想定読者: このリポジトリを引き継ぐ AI / 開発者
言語: 日本語（コード・API フィールド名は英語）

----------------------------------------------------------------
0. 最初に読む順番（必ずこの順で）
----------------------------------------------------------------
1. このファイル（READMEAI.txt）… 全体像・不変条件・作業手順
2. docs/SPEC.md … 実装に基づく仕様書（バックエンド／モバイル／API／データモデル）
3. LAST_SESSION_LOG.md … 直前セッションの作業内容・検証結果・現状・未解決事項
4. PROBLEMS.md … 既知の問題・制約・要確認事項（ID: P-01〜P-22）
5. docs/how-to-use.md … 起動方法・画面の操作手順・API・トラブル対処
6. docs/deploy-cloudflare-pages.md … 仲間内に見せる Cloudflare Pages 静的デモの公開手順
7. mobile/AGENTS.md … Expo SDK 58 での変更ルール（mobile を触る前に必ず読む）

参考（必要に応じて）:
- docs/vehicle-linked-evolution.md … 車両（車台）・センサー連携の進化構想と段階案
- docs/regulatory-notes.md … 改善基準告示・過労運転防止選定機器・補助金・タクシー仮眠直後問題の一次情報調査ノート（2026-12-19）
- docs/restpilot-v2-spec-proposal-poc.pdf … 仕様・事業提案・POC フロー（12 ページ、2026-12-18 時点の前版）
- docs/restpilot-v2-research.xlsx … 調査・料金試算・出典（Excel、仮説と要確認を含む）

----------------------------------------------------------------
1. プロジェクト要約
----------------------------------------------------------------
- 名称: RestPilot v2（実験用プロトタイプ）
- 目的: トラックドライバーの休憩計画を「理由つき」で提案し、計画・実績・車両（車台）・
  車両センサー（モック）を紐付けて配車担当者が確認できるようにする B2B 向け POC。
- 構成:
  - backend/ … FastAPI + Pydantic v2 + SQLAlchemy 2 + SQLite（Python 3.11）
  - mobile/ … Expo SDK 58 + expo-router + React Native + TypeScript（Android 優先、Web も可）
  - docs/ … 仕様書・使い方・進化構想・PDF・Excel
- 画面:
  - / … 入口 2 つ（ドライバーが見る画面 / 運行管理者が見る画面）。ドライバー01/02 の選択カードと
    運行シミュレーションのカードは置かない
  - /driver … 1 台の端末モック（DeviceFrame / DriverApp、demo-01 固定）。端末内スクロールなしの固定レイアウト。
    乗務開始 → ヘルスデバイス接続（モック）→ 配車システム（モック）から本日の運行を自動取得
    → 休憩地点の自動最適化（地図はまだ出さない）→ 計画確定 → 確定地図（再生/一時停止・速度 1×/8×/32×・リセットのバーは端末枠の外側上部）
    → 記録・履歴（ページャー）。条件の手動編集は固定オーバーレイ、手入力記録は折りたたみ。
    法定休憩 60 分はデモ用固定値（要確認）。「運行プレビュー」「走行デモを再生」等のデモ説明やツアーは端末内に出さない。
    初期の海老名SA（B）・60分は連続運転250分で exception_required、C・90分は215分で compliant、Aは280分で violation
  - /fleet … 運行管理ダッシュボード（PC ブラウザ向け）。ドライバー一覧に demo-01 / demo-02、
    「ライブ運行デモ」ボタンから /simulation へ遷移。同一 SPA セッション内のオフライン操作は反映される
  - /simulation … 運行シミュレーション（合成マップ・走行アニメ・荷室温度/CO2・ルート最適化、API/DB 不使用）
- 現状: 実験版として動作。PR #1〜#5（UI 刷新・バックエンド/モバイルのモジュール分割・Cloudflare Pages 設定・PDF 軽量化）を rebase で統合済み。
  2026-12-19 に夜間・日付跨ぎモデルと連続運転時間チェックを追加。バックエンド 126 テスト（test_api 77 / test_compliance 11 /
  test_planner 14 / test_traffic 24）・モバイル 37 テスト（planner 13 + simulation 12 + offline 5 + driverDemo 5 + driverJourney 2）合格、
  `npx eslint src`・型チェック合格、Web エクスポート成功。2026-12-19 にドライバー端末 UI を固定非スクロール化し、
  確定前は地図を出さないフロー・端末枠外上部のコンパクト再生バー（1×/8×/32×）・履歴ページャーへ変更（作業ツリーに未コミット）。
  ローカル HTTPS 静的版で desktop/laptop/最小幅 300×620 の 3 サイズを Playwright 確認（スクロール・はみ出しなし、コンソールエラー 0）。
  静的デモは https://ryumakojima.com/restpilot/ に 2026-12-19 時点の旧ビルドをデプロイ済み（Worker `restpilot-subpath` version `93e3ac43-22db-47a9-bfd5-bdce76a957e9`、新 UI は未デプロイ）。
  直近のコミットは `72eeb18`（ドキュメント、`origin/main` へ Push 済み）。新 UI のコミット・Push・デプロイは未実施（承認待ち）。
  公開は既存ドメイン配下の Worker `restpilot-subpath`（route `ryumakojima.com/restpilot*`）で行っており、DNS 追加は不要。
  旧 Cloudflare Pages プロジェクト（`restpilot-v2`、`https://restpilot-v2.pages.dev`）は前のデプロイとして残っている。

重要: このアプリは実験用であり、実際の運行判断・運転の可否の判断には使えない。
表示・保存するデータはすべて合成データ。医療・法規・労務・投資の助言ではない。

----------------------------------------------------------------
2. 絶対に守る不変条件
----------------------------------------------------------------
(1) プライバシー境界
    - 睡眠・体調などの健康データは端末内 state のみ。API リクエスト／レスポンス／DB に入れない。
    - 全リクエスト Pydantic モデルは extra="forbid"。健康系フィールドは 422 で拒否される。
    - 配車ダッシュボードが返すのは運行・車両データのみ。
(2) 合成データ・モックであることの明示
    - 車両センサー（位置・点火・P ブレーキ・停車時間・ODO・冷凍機・駐車場観測・休憩検知）は
      すべてモック／シード固定値。実際のテレマティクスやデジタコには接続していない。
    - 既存の UI 表記「モック」「合成データ」「デモ」を消さない。
    - ドライバー端末デモ（/driver）の配車情報（運行番号 RP-204・営業所・車両・出発 08:00・納期 15:00）と
      ヘルスデバイス接続（b.ring G2 モック、睡眠 6時間40分）は配車システム／実機の API ではなく
      クライアント内の固定モック（mobile/src/lib/driverDemo.ts）。法定休憩 60 分はデモ用固定値で要確認。
      実配車 API・Health Connect・実センサーには接続していない（PROBLEMS.md P-20）。
(3) 休憩提案のルールを勝手に変えない
    - デモ区間: 東京 → 岐阜羽島IC、休憩なし 300 分。候補 A=港北PA(20 分後) / B=海老名SA(50 分後) / C=足柄SA(85 分後)。
      施設名は実在 SA/PA 名のデモ表記。所要時間・位置・満空は合成値。
    - 閾値 threshold = rest_target_minutes − advance_minutes − traffic_delay_minutes。
    - feasible = (minutes_from_start <= threshold) かつ (parking == "available")。
      uncertain / full は対象外。threshold は境界を含む。
    - feasible の中から minutes_from_start が最大の地点を 1 つ選ぶ。なければ outcome="replan"。
    - rest_minutes は要求された rest_target_minutes のまま。自動で延長・短縮しない。
    - 納品期限超過（delivery_conflict）は警告のみで、地点・休憩時間を変えない。
    - 提案は決定的（乱数なし）。バックエンド POST /api/plans は必ず同じ入力で再計算する。
    - 計画・実績は運行日 service_date（YYYY-MM-DD）＋絶対ローカル日時（YYYY-MM-DDTHH:MM）で扱う。
      HH:MM 列は表示・後方互換用。納品期限 HH:MM は出発日以降で出発時刻以降の最初の出現に解決する。
    - 実績は service_date 省略時に計画の運行日・出発から日付を推定（出発より前は翌日、終了が開始以前なら翌日）。
      開始＝終了・12 時間超・計画の出発前/到着予定後は 422。重複は絶対日時の半開区間で判定。
    - 旧画面の体調チェックによる計画ブロックは端末デモでは使わない。眠気・体調に不安があるときは
      予定にかかわらず安全確保を優先する注意文を残す（健康データは送らない）。
    - backend/app/planner.py を正とし、mobile/src/lib/planner.ts のオフライン実装は規則・文言・絶対日時・
      compliance まで写す（P-01〜P-03 は 2026-12-19 に RESOLVED）。変える場合は両方＋テストを更新。
(4) 交通プロバイダーは fail closed
    - 既定は MockTrafficProvider。TRAFFIC_PROVIDER=tomtom のときのみ TomTom を使用。
    - キー未設定・タイムアウト・HTTP エラー・解析失敗は 503。モックへ黙ってフォールバックしない。
    - TomTom は 1 回の ETA 取得で 2 リクエスト呼ぶ（無料枠に注意、PROBLEMS.md P-10）。
    - NEXCO 中日本のリアルタイム情報は再配信しない。外部リンク（i-Highway）のみ。
(5) 環境変数とシークレット
    - API キー等は OS / PowerShell の環境変数で設定する。backend/.env は自動読込されない（P-13）。
    - API キー・トークンをコミットしない。実キーをログ・スクリーンショット・ドキュメントに書かない。
(6) デモ認証は本番不可
    - X-Demo-Identity ヘッダーはなりすまし可能なデモ用識別子。127.0.0.1 以外に公開しない。
(7) 他不変条件
    - DB は SQLite の create_all のみ。スキーマ変更時は DB 削除・再シード（P-04）。
    - POST /api/plans と POST /api/rests は HTTP 200 を返す（201 ではない、P-14）。
    - POST /api/rests は parked_confirmed=true（StrictBool）必須。二重記録・時間帯重複は 409、
      同一ドライバーの既存実績と絶対日時の半開区間 [actual_start_at, actual_end_at) で重複判定。
      service_date は任意（省略時は計画から推定）。開始＝終了・12 時間超・計画の出発前/到着予定後は 422。
      recorded_via は manual / vehicle_sensor。
    - 端末の sleep モード・出発前体調チェックはサーバーへ送らない。
(8) 運行シミュレーションはクライアント内の合成データのみ
    - /simulation の地図・走行状態・荷室温度・CO2・イベントは mobile/src/lib/simulation.ts の合成値。
      バックエンド API・DB に送信・保存しない（GET /health で接続バッジを更新するだけ）。
    - 地図は模式図（実道路形状・方位と異なる）。温度目標 2〜6°C・CO2 目安 1,000 ppm 等はデモ用の仮の値で、
      実際の冷凍車温度管理基準・車内 CO2 基準・実センサー仕様ではない（PROBLEMS.md P-18）。
    - 画面の「合成データ」「地図は模式図です」等の表記と免責文を消さない。
    - ルート最適化は合成条件を手動切替して既存ルール `recommendPlan` を再利用する（実交通・SA 満空データなし）。
(9) 静的デモ（Cloudflare Pages）
    - `mobile/public/_redirects`（`/* /index.html 200`）を維持する。
    - `https` 配信かつ `EXPO_PUBLIC_API_URL` 未設定のビルドは `OFFLINE_ONLY`。API リクエスト（`/health` を含む）を
      送らず、端末内メモリのモックで動作する（共有・永続化なし、P-19）。
    - バックエンド（FastAPI + SQLite）は公開しない。デモ認証（X-Demo-Identity）は公開不可（P-05）。
    - `mobile/dist/`・`.env*` はコミットしない。Cloudflare Pages の設定・手順は docs/deploy-cloudflare-pages.md。
(10) ホームは入口 2 つを維持する
    - `/` は「ドライバーが見る画面」(/driver) と「運行管理者が見る画面」(/fleet) の 2 枚だけ。
      ドライバー 01 / 02 の選択カードや /simulation のカードを戻さない。
    - /simulation への導線は /fleet の「ライブ運行デモ」ボタンなど画面内アプリからの遷移を保つ。
    - /driver は demo-01 固定の端末モック。demo-02 のサンプルは /fleet・API 用に残す。
(11) 連続運転時間チェック（compliance）は参考値。適法性を判定しない
    - 改善基準告示（貨物自動車運送事業、令和4年厚生労働省告示第367号、2024-04-01 適用）の連続運転時間のみを
      固定区間の単一休憩について評価する。定数は 240 分 / 例外 270 分 / 休憩 30 分以上 / 10 分。
    - compliant（≤240 かつ休憩≥30）、exception_required（241〜270。4時間30分例外は当日のやむを得ない事情が必要で、
      計画の前提にできない）、violation（≥271 または休憩<30）。休憩目標 15〜29 分も violation 扱い。
    - first_leg = selected.minutes_from_start、second_leg = 300 − selected.minutes_from_start、長い方を連続運転時間とする。
    - 警告は compliance と message（必要なら画面の警告カード）で伝え、reasons の 2〜4 件には混ぜない。
      選択ルール（閾値内で最も遅い駐車可能地点）は変えない。
    - backend/app/compliance.py を正とし、mobile/src/lib/planner.ts の evaluateContinuousDriving が写し。
    - 拘束時間・休息期間・2日平均/2週間平均運転時間・複数休憩・4時間30分例外の事後記録・分割休息等は未評価。
      一次情報と残る確認事項は docs/regulatory-notes.md。

----------------------------------------------------------------
3. 触ってはいけないもの・作業範囲
----------------------------------------------------------------
- このリポジトリ（restpilot-v2）のみを編集する。
- 兄弟ディレクトリの ../restpilot（旧 v1）や他のプロジェクト（../africa, ../brkk など）を変更しない。
- ユーザー承認なしに git commit / git push をしない。
  （Push する場合も GCM アカウント ryumakojima を使う。他の保存アカウントを使わない。）
- backend/restpilot.db は Git 無視。テスト後・作業後にクリーンなシード状態に戻す。
- node_modules/, dist/, .venv/, .env, *.db はコミットしない。
- Excel の再計算・PDF の再生成スクリプトは一時フォルダにあり、リポジトリには含まれない。
  再生成が必要な場合は現在の docs/SPEC.md 等と整合を取ってから行う。

----------------------------------------------------------------
4. 実行コマンド（Windows PowerShell、リポジトリルート基準）
----------------------------------------------------------------
前提: Python 3.11.9（.venv）、Node.js v24 / npm 11。検証済み: 2026-12-19。
Japanese 文字化け対策: PowerShell の既定 cp932 で日本語を扱うと化ける。
コードや日本語文書は write/edit ツールで UTF-8 保存し、日本語を含む Python を実行するときは
  .\.venv\Scripts\python.exe -X utf8 <script.py>
のように -X utf8 を付ける。シェルに日本語を直接書き込むのも避ける。

注意: PowerShell を開いた直後は C:\Users\kojim にいる。必ず最初に
  Set-Location C:\Users\kojim\aiaii\unten\restpilot-v2
を実行してから下のコマンドを実行する（別の場所に置いた場合は読み替え）。
Set-Location backend / mobile のあと、次に別の場所へ移るときはパスに注意する。

【バックエンド初期化・起動】
Set-Location C:\Users\kojim\aiaii\unten\restpilot-v2
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Set-Location backend
..\.venv\Scripts\python.exe -m app.seed
..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

- /health: http://127.0.0.1:8000/health
- Swagger UI: http://127.0.0.1:8000/docs
- DB を作り直す場合（サーバー停止後）:
    Remove-Item C:\Users\kojim\aiaii\unten\restpilot-v2\backend\restpilot.db
    Set-Location C:\Users\kojim\aiaii\unten\restpilot-v2\backend; ..\.venv\Scripts\python.exe -m app.seed
- シード出力（正常時）:
    シード完了（サンプル計画を追加しました）: 企業=1 ドライバー=2 計画=1 休憩記録=1
  （2 回目以降は「既存データを維持しました」）。
- 重要: create_app() は起動時にテーブル作成と基本デモデータ（企業・ドライバー 2 名・車両 2 台）を
  自動作成する。サンプル計画は app.seed 実行時のみ追加される。

【バックエンドテスト】
Set-Location C:\Users\kojim\aiaii\unten\restpilot-v2\backend
..\.venv\Scripts\python.exe -m pytest -q
期待: 126 passed（test_api 77 / test_compliance 11 / test_planner 14 / test_traffic 24）。Starlette/httpx の警告 1 件は既知。

【モバイル（Expo）】
Set-Location C:\Users\kojim\aiaii\unten\restpilot-v2\mobile
npm.cmd install
npx eslint src             # expo lint ラッパーはハングするため直接実行
npm.cmd run typecheck        # tsc --noEmit
npm.cmd test                 # tsx --test src/lib/planner.test.ts src/lib/simulation.test.ts src/lib/offline.test.ts src/lib/driverDemo.test.ts src/lib/driverJourney.test.ts（37 件）
npm.cmd start                # Expo Go / 開発サーバー
npm.cmd run web              # Web 開発
npm.cmd run export:web       # mobile/dist に静的出力

【Web 静的版でオンライン画面を確認する場合】
1) backend を :8000 で起動
2) ルートで: .\.venv\Scripts\python.exe -m http.server 5599 --bind 127.0.0.1 --directory mobile\dist
3) ブラウザで http://127.0.0.1:5599/ を開く
   ドライバー（端末モック）: /driver、運行管理者: /fleet、シミュレーション: /simulation（/fleet からも遷移可能）
   （既定 API URL は http://127.0.0.1:8000。変える場合は EXPO_PUBLIC_API_URL）
4) Playwright 手動確認スクリプトが残っていれば利用可能:
   C:\Users\kojim\AppData\Local\Temp\opencode\shoot-restpilot.cjs（ドライバー/配車）
   C:\Users\kojim\AppData\Local\Temp\opencode\shoot-simulation.cjs（シミュレーション）
   （旧 restpilot の playwright モジュールを利用。一時フォルダなので無ければ再作成する）
5) 確認後はバックエンド・静的サーバーを停止し、DB をクリーンに戻す。

【Excel / PDF の再計算・再生成（任意）】
- LibreOffice は無い。Excel COM（Excel.Application）が利用可能。
- PDF 生成スクリプト: C:\Users\kojim\AppData\Local\Temp\opencode\make_restpilot_pdf.py
  実行: .\.venv\Scripts\python.exe -X utf8 make_restpilot_pdf.py
  注意: 現行 PDF（v2.3・12 ページ）は 2026-12-18 時点の内容で、2026-12-19 の夜間・compliance は未反映。
  画面・数値・テスト件数を変えた場合は同スクリプト内の該当箇所も更新して再生成すること。
- Excel 生成: C:\Users\kojim\AppData\Local\Temp\opencode\make_research_xlsx.py（Excel COM で再計算）
- 生成後は pypdf / pypdfium2 でページ数・描画・文字化けを確認する。

----------------------------------------------------------------
5. デモアカウント・車両（初期状態）・環境変数
----------------------------------------------------------------
X-Demo-Identity ヘッダー:
  demo-01    … ドライバー。初期状態は計画・実績なし。割当 veh-01（大型ウイングトラック）
              ナンバー: 品川 100 あ 12-34 / 車台: RP2-DEMO-0001
              8.5m / 3.4m / 10,000kg / 冷凍機なし
              センサー: 海老名SA（下り・デモ）付近、停車中（点火 OFF・P ブレーキ ON）、08:50 から停車、
              検知休憩 B（海老名SA）08:50〜09:50（available）
  demo-02    … ドライバー。初期状態はサンプル計画 1 件＋実績 1 件（車両センサー記録）。
              計画: シード実行日のローカル当日、07:00 出発、目標 60 分、早めなし、遅れなし、
              駐車場 A 空き / B 不確実 / C 満車 → A（港北PA）選択、休憩 07:20〜08:20、到着 13:00、
              compliance=violation（休憩後 280 分）。実績 07:25〜08:25（available、vehicle_sensor、同日）。
              割当 veh-02（中型冷凍トラック）、ナンバー: 静岡 200 い 56-78 / 車台: RP2-DEMO-0002
              6.2m / 3.1m / 4,000kg / 冷凍機あり
              センサー: 港北PA（下り・デモ）付近、停車中、07:25 から停車、検知休憩 A 07:25〜08:25（available）
  dispatcher … 配車担当者。GET /api/fleet/overview のみ利用可能。
  /simulation … 上記いずれの認証も不要。デモ車両 veh-02 と同名の「中型冷凍トラック 02」を
                クライアント内の合成値で表示（API の車両データは取得しない）。

権限:
  - ヘッダーなし・空・未知 ID → 401
  - ドライバーが /api/fleet/overview → 403
  - 配車担当者がドライバー API → 403
  - 認証不要: GET /health, GET /api/route, GET /api/traffic/eta

環境変数（backend、OS / PowerShell で設定）:
  DATABASE_URL            既定 sqlite:///./restpilot.db（backend/ で起動した場合）
  TRAFFIC_PROVIDER        既定 mock。mock | tomtom。それ以外は起動時 ValueError
  TOMTOM_API_KEY          tomtom 選択時に必須。未設定・空は 503
  RESTPILOT_CORS_ORIGINS  既定 *（カンマ区切り）
  EXPO_PUBLIC_API_URL     モバイル/Web の接続先。未指定なら hostUri 推定 → http://127.0.0.1:8000
（backend/.env は自動読込されない。dotenv は未導入。README/SPEC/PDF は修正済み、PROBLEMS.md P-13）

----------------------------------------------------------------
6. ファイル構成（主要ファイル）
----------------------------------------------------------------
backend/
  app/
    main.py             FastAPI アプリ組み立て・ルート定義、create_app
    deps.py             デモ認証（X-Demo-Identity）依存・権限チェック
    services.py         計画作成・実績記録・配車概要などのサービス層
    serializers.py      API レスポンス整形（SavedPlan / Vehicle / Fleet など）
    planner.py          純粋関数の休憩提案（STOPS / threshold / replan / reasons / alternatives、service_date・絶対日時・compliance 付与）
    compliance.py       連続運転時間チェック（改善基準告示の 240/270/30 分。RULE_LABEL、参考判定）
    traffic.py          TrafficProvider Protocol、MockTrafficProvider、TomTomTrafficProvider、fail closed
    models.py           Company / Driver / Vehicle（車台＋モックセンサー列）/ Plan / RestRecord
    schemas.py          Pydantic 入出力（全リクエスト extra="forbid"、rest_target 15..240 等）
    seed.py             ensure_base_identities()（企業・ドライバー2名・車両2台）、seed_database()
    config.py           Settings.from_env()（os.environ のみ）
    database.py         make_engine / make_session_factory / init_database（create_all）
    timeutils.py        strict HH:MM / YYYY-MM-DD / 絶対ローカル日時（YYYY-MM-DDTHH:MM）の parse・正規化・加算、utc_now_iso
  tests/
    conftest.py         一時 SQLite・TestClient フィクスチャ
    test_api.py         認証/権限、CORS、提案 API、計画保存、実績、履歴、車両、配車概要、シード
    test_planner.py     提案ルール境界値・決定性・納期・日付跨ぎ・絶対日時（14 件）
    test_compliance.py  連続運転時間 240/270/30 分の境界・参考判定（11 件）
    test_traffic.py     モッククランプ・TomTom fail closed・transport モック
  requirements.txt      fastapi==0.168.1 uvicorn==0.58.0 SQLAlchemy==2.1.10 pydantic==2.14.4 httpx==0.29.0 pytest==9.2.0
  .env.example          環境変数の見本（自動読込されない注意書きあり）

mobile/
  AGENTS.md             Expo SDK 58 ルール（Expo API は公式 v58 ドキュメントを確認、expo-router 使用、
                        lint/typecheck 実行、native ディレクトリを手編集しない、Expo Go は同梱モジュールのみ）
  app.json              userInterfaceStyle: "light"、scheme restpilot など
  package.json          scripts: start / web / typecheck / test / lint / export:web、react-native-svg、eslint
  wrangler.toml         Cloudflare Pages 設定（旧方式・プロジェクト名 restpilot-v2、出力 dist）
  hosting/wrangler.jsonc  既存ドメイン配下 /restpilot 用 Worker 設定（現行の公開先 restpilot-subpath）
  hosting/worker.js      Worker（/restpilot を末尾スラッシュへリダイレクトし SPA HTML を返す）
  eslint.config.js      eslint-config-expo/flat の設定（dist を無視）
  src/
    app/_layout.tsx     Stack レイアウト、StatusBar dark
    app/index.tsx       ホーム（入口 2 カード: role-driver → /driver、role-dispatcher → /fleet）、起動時 checkHealth()
    app/driver.tsx      ドライバー画面の薄いラッパー（DeviceFrame + DriverApp、demo-01 固定）
    app/fleet.tsx       運行管理ダッシュボード（PC 向け、幅 820px 以上で 2 カラム、「ライブ運行デモ」リンク）
    app/simulation.tsx  運行シミュレーション画面（ヒーロー、地図、車両、温度/CO2、ログ、サマリー、ルート最適化パネル）
    components/DriverApp.tsx  端末内 UI（固定非スクロール。乗務開始→自動最適化→計画確定→確定地図→記録・履歴ページャー）
    components/DriverRestMap.tsx 東京〜岐阜羽島ICの模式図・休憩候補・走行トラック（合成データ。確定後のみ表示）
    components/DriverJourneyControls.tsx 端末枠外上部のコンパクト再生バー（再生/一時停止・速度 1×/8×/32×・リセット・時刻/進捗）
    components/DriverTour.tsx 旧ツアー部品（現在は未使用）
    components/DeviceFrame.tsx 端末ベゼル・モックステータスバー枠
    components/VehicleCard.tsx  車両（車台）・センサーカード（旧画面の部品として残存）
    components/RouteStrip.tsx   ルート図（出発→A→B→C→到着、選択地点を強調）
    components/SimulationMap.tsx 合成マップ（react-native-svg、800×460 viewBox、トラック移動、最適化結果の地点表示）
    components/ui.tsx  共通 UI の re-export（実体は下の ui/ 3 ファイル）
    components/ui/Controls.tsx   ボタン・チップ・入力などの操作部品
    components/ui/Feedback.tsx   Badge / ModeBadge / DemoBanner / Callout など feedback 部品
    components/ui/Layout.tsx     Screen / Card / InsetGroup などのレイアウト部品
    components/driver/*.tsx      PR #2 で分割されたドライバー画面部品（TripInputs / Condition / Recommendation / RestRecord / History。現行 driver.tsx は DriverApp を使用）
    components/simulation/SimulationWidgets.tsx  シミュレーションのセンサーカード・イベントログ・サマリー
    hooks/useDriverSession.ts    PR #2 のドライバー状態フック（現行 driver.tsx は DriverApp 内 state を使用）
    lib/planner.ts      オフライン用に写した提案ロジック（FREE_FLOW_MINUTES=300、STOPS、mockEta、defaultParking、絶対日時、evaluateContinuousDriving）
    lib/simulation.ts   運行シミュレーションの決定論的計算（フェーズ、温度、CO2、ルート、12 イベント、ルート最適化 `optimizeSimulationRoute`）
    lib/driverDemo.ts   ドライバー端末デモのモック配車（RP-204 等）・モック健康デバイス（b.ring G2）・条件ビルダー
    lib/driverJourney.ts 東京〜岐阜羽島ICの走行デモ時刻・位置・フェーズ計算（合成値）
    lib/offline.ts      オフライン用インメモリモック（OFFLINE_DRIVERS / OFFLINE_VEHICLES / plans / local* 関数、絶対日時・日付跨ぎ検証）
    lib/client.ts       API クライアント（rawRequest タイムアウト 4 秒、checkHealth 2.5 秒、tryNetwork、useApiMode、https 静的配信は OFFLINE_ONLY）
    lib/types.ts        DriverId, ParkingStatus, RecordedVia, PlanRequest, SavedPlan, VehicleInfo など
    lib/theme.ts        colors（bg #F8F7F2, ink #1B1B18, accent #2F6B50 等）, space, fontSize, maxWidth
    lib/format.ts       formatDuration, feedbackLabel, formatTimestamp
    lib/errors.ts       ApiError, errorMessage
    lib/planner.test.ts node:test による計算ロジック 13 テスト（日付跨ぎ・compliance 含む）
    lib/simulation.test.ts node:test によるシミュレーション計算 12 テスト（最適化含む）
    lib/offline.test.ts node:test によるオフラインストア 5 テスト
    lib/driverDemo.test.ts node:test によるモック配車の自動選択 5 テスト
    lib/driverJourney.test.ts node:test による走行デモの停車・再出発 2 テスト
  public/_redirects     Cloudflare Pages 用 SPA フォールバック（/* /index.html 200）

docs/
  SPEC.md                         仕様書（このリポジトリの実装仕様。最初に読む）
  how-to-use.md                   起動・画面操作・API・モック範囲・トラブルの使い方
  vehicle-linked-evolution.md     車両・センサー連携の進化構想
  deploy-cloudflare-pages.md      Cloudflare Pages 静的デモ公開手順（バックエンド非公開・オフライン固定）
  README.md                       ドキュメント索引
  regulatory-notes.md             改善基準告示・過労運転防止選定機器・補助金・タクシー仮眠直後問題の一次情報調査ノート（2026-12-19）
  restpilot-v2-spec-proposal-poc.pdf   仕様・提案・POC フロー（v2.3・12 ページ、2026-12-18 時点の前版。2026-12-19 の夜間・compliance は未反映）
  restpilot-v2-research.xlsx      調査・試算・出典（6 シート、仮説・要確認含む）

ルート:
  README.md              入口・起動方法・ルール概要・ドキュメントリンク
  READMEAI.txt           このファイル（AI 引き継ぎ用）
  LAST_SESSION_LOG.md    セッションログ（追記式、冒頭に現在の状態と未解決事項）
  PROBLEMS.md            既知の問題・制約一覧（P-01〜P-22、状態・証拠・対応方針）
  .gitignore             .venv/, node_modules/, dist/, *.db, .env, __pycache__ 等を無視

----------------------------------------------------------------
7. 変更時のルールとテスト
----------------------------------------------------------------
- 仕様に影響する変更は docs/SPEC.md を更新する（実装と食い違う場合は実装を正として直すか、
  PROBLEMS.md に問題として記録する）。
- 提案ルールを変える場合は backend/app/planner.py、mobile/src/lib/planner.ts、
  backend/tests（test_planner.py / test_api.py）、mobile/src/lib/planner.test.ts を
  セットで更新し、オフライン差異（P-01〜P-03 は RESOLVED）を再発させない。
- 連続運転時間チェックを変える場合は backend/app/compliance.py、mobile/src/lib/planner.ts
  （evaluateContinuousDriving）、backend/tests/test_compliance.py、planner.test.ts を
  セットで更新する。定数（240/270/30 分）は docs/regulatory-notes.md の一次情報と対応させる。
- schema・API・models を変えたら backend/tests を追加・更新し、全テストを実行。
- モバイルを触る前に mobile/AGENTS.md を読む。Expo SDK 58 では API 名・挙動が変わっているため、
  公式ドキュメント v58 を確認してから書く。native dirs（ios/ android/）は手編集しない。
- モバイル変更後は lint（`npx eslint src`。`expo lint` ラッパーはハングするため直接実行）・typecheck・test を実行する。
- 運行シミュレーションの表示・数値を変える場合は mobile/src/lib/simulation.ts と
  simulation.test.ts を更新し、合成データ・模式図である旨の表記を維持する（P-18）。
- UI はオフホワイト背景・near-black 文字・落ち着いた緑 1 色（#2F6B50）・広い余白・細い境界線。
  影やダークモード、マーケティング調の誇張は入れない。日本語 UI、合成データ表示を維持。
- 健康データを API/DB に追加しない。extra="forbid" を緩めない。
- 新しい問題を見つけたら PROBLEMS.md に新しい ID（次の番号）で追加し、既存 ID は再利用しない。
  修正したら状態を RESOLVED にし、修正内容・確認したテスト・関連ファイルを残す。
- テスト実行の実結果（件数・警告・失敗）を LAST_SESSION_LOG.md に記録する。

----------------------------------------------------------------
8. 既知の注意点（詳細は PROBLEMS.md）
----------------------------------------------------------------
- P-01〜P-03: バックエンドとオフライン planner の細部差異（2026-12-19 に RESOLVED。
  日付跨ぎ納品期限判定・H:MM 許容・replan 時の delivery_conflict / 理由文を統一）。
- P-04: DB マイグレーションなし。スキーマ変更時は backend/restpilot.db を削除して再シード。
- P-05: 認証はデモ用ヘッダーでなりすまし可能。CORS 既定 *。ローカル専用。
- P-06: 休憩検知の判定ロジックは未実装。rest_detected_* はシード固定値。
- P-07: recorded_via=vehicle_sensor はクライアント申告値をそのまま保存（照合なし）。
- P-08: 運行日・日付跨ぎ（2026-12-19 に RESOLVED）。service_date＋絶対日時で扱い、
  納品期限は出発以降の最初の出現に解決、実績は日付省略時に計画から推定、重複は絶対日時の半開区間で判定。
- P-09: オフラインはメモリのみ。永続化・同期なし。
- P-10: TomTom は 1 回の ETA で 2 リクエスト、固定座標、scenario_delay 無視。
- P-11: オフライン・UI・E2E の自動テストなし（planner 13 件・simulation 計算 12 件・offline ストア 5 件・driverDemo 5 件・driverJourney 2 件＝計 37 件の単体テストのみ）。Playwright はリポジトリ外の一時スクリプト。
- P-12: 計画に advance_minutes / parking / alternatives を保存していない。
- P-13: .env 自動読込なし（ドキュメントは修正済み、コードは未対応）。
- P-14: 作成 API は 200 を返す。モック ETA の scenario_delay は 0〜60 に黙ってクランプ。
- P-15: 車両割当は 1:1 固定。割当変更 API・交代履歴なし。
- P-16: POST /api/plans にべき等性なし。再送で重複作成。
- P-17: 料金・規約・法規・外部 API・KPI は一次情報で未確認。契約・投資判断前に確認必須。
  改善基準告示など一部は一次情報を確認済み（docs/regulatory-notes.md）。労務専門家レビューは未実施。
- P-18: 運行シミュレーションの地図・温度・CO2・ルート最適化条件は合成値。実テレマティクス・冷凍車温度管理基準・車内 CO2 基準・リアルタイム交通/駐車場情報ではない。
- P-19: 静的デモ公開（Cloudflare Pages 等）は端末内メモリのみで共有・永続化されず、公開範囲の制限も未設定（限定公開は Cloudflare Access 等）。
- P-20: ドライバー端末デモの配車情報・ヘルスデバイス接続・法定休憩 60 分はクライアント内モック／デモ固定値。実配車システム API・Health Connect・実法令解釈には接続していない（要確認）。
- P-21: 過労運転防止選定機器（旧・運行記録計の一部）の要件と現行機能の適合は未確認。
  選定機器の認定は enstem が取得済みだが、補助金要件・機器構成・導入効果はパートナー／事業判断が必要（要確認）。
- P-22: タクシー（京王自動車 2609-07 等）の仮眠直後の確認・休憩問題はトラックの固定区間休憩計画とは前提が異なり、
  本プロトタイプの対象外。運転者への聞き取りと事例整理が未実施（要確認）。

----------------------------------------------------------------
9. セッション終了時のルーティン
----------------------------------------------------------------
1. 変更後に必ず実行:
   - backend/ で ..\.venv\Scripts\python.exe -m pytest -q
   - mobile/ で npx eslint src、npm.cmd run typecheck、npm.cmd test
   - 必要なら npm.cmd run export:web とブラウザ確認
2. LAST_SESSION_LOG.md:
   - 冒頭の「現在の状態」「未解決事項・次の優先順位」を最新化する。
   - 新しいセッションの記録は既存記録を消さずに追記する（過去ログは書き換えない）。
   - 実施内容、検証コマンドと実結果、決定事項、未コミット変更、次の一手を書く。
3. PROBLEMS.md: 発見・修正した問題を追加／状態更新する。
4. docs/SPEC.md: 仕様変更を反映する。食い違いは残さない。
5. DB をクリーンなシード状態に戻す（必要に応じて削除→app.seed）。サーバー・プレビューを停止。
6. git status / git diff を確認し、コミット・Push はユーザーに確認してから行う。
   Push は ryumakojima のアカウントのみ使用。

----------------------------------------------------------------
10. 次のセッションで優先したいこと（2026-12-19 時点）
----------------------------------------------------------------
1. 改善基準告示の適用解釈について労務専門家レビューを受ける（P-17。論点は docs/regulatory-notes.md）。
2. タクシー運転者への仮眠前後の確認インタビューと事例整理（P-22。質問項目は docs/regulatory-notes.md）。
3. 過労運転防止選定機器・補助金の要件整理と、パートナーとの適合・事業判断（P-21）。
4. デモ認証・テナント分離・監査ログ・DB マイグレーション（P-04, P-05）の設計着手。
5. 実テレマティクス／デジタコ連携の調査と、休憩検知判定・recorded_via 検証（P-06, P-07）の設計。
6. 実配車システム API・Health Connect 連携と法定休憩時間の確認（P-20）。現在はクライアント内モック。
7. TomTom 実キーでの動作確認（無料枠・2 リクエスト消費・利用規約を確認、P-10, P-17）。
8. 料金・外部データの一次情報確認と、docs/restpilot-v2-research.xlsx・PDF の更新（夜間・compliance を反映）。
9. 次の変更分は、ユーザー承認後にコミットと Push（ryumakojima アカウント）。
