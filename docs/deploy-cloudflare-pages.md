# 既存ドメインの /restpilot で公開する（推奨）

既存の `ryumakojima.com` のCloudflareプロキシ済みDNSをそのまま利用します。新しいDNSレコードやサブドメインは不要です。

```powershell
cd C:\Users\kojim\aiaii\unten\restpilot-v2\mobile
npm.cmd run export:subpath
npx.cmd wrangler deploy --config hosting/wrangler.jsonc
```

配信先: `https://ryumakojima.com/restpilot/`。`/driver`・`/fleet`・`/simulation` もこのパス配下になります。
Worker は `/restpilot` を末尾スラッシュへリダイレクトし、既知の画面にはSPAのHTMLを返します。その他のサイトパスは既存配信を通します。
静的成果物だけを公開し、バックエンド・DB・秘密情報は含めません。ルート用のPagesビルドとサブパス用ビルドを混同しないでください。
公開後に入口・直リンク・再読み込み・地図・休憩記録・APIリクエスト0を確認します。

参考: [Cloudflare Routes](https://developers.cloudflare.com/workers/configuration/routing/routes/)。公開の実施状況は `LAST_SESSION_LOG.md` を参照してください。

---

# Cloudflare Pages への静的デモ公開手順（旧方式・参考）

> 現在の公開先は上記の既存ドメイン配下の `/restpilot`（Worker `restpilot-subpath`）です。以下の Cloudflare Pages（`restpilot-v2.pages.dev`）手順は前のデプロイ方式として参考に残しています。

友達・仲間内に RestPilot v2 のデモを見せるための、**フロント静的配信のみ**の手順です。
バックエンド（FastAPI / SQLite）は公開しません。

> 公開するのは合成データのデモ画面だけです。表示・保存内容はすべて合成データで、実際の運行判断・温度管理・安全判断には使えません。
> 静的デモは各ブラウザのメモリ内だけで動作し、計画・実績は保存・共有されません（リロードで初期化）。

## 1. 前提

- Cloudflare アカウント（独自ドメインの DNS ゾーンが Cloudflare にあること）
- Node.js 24 系 / npm 11 系
- 初回のみ `npx wrangler login` で Cloudflare にログイン（ブラウザが開きます）
- `wrangler` はリポジトリの依存に含めない（`npx` で一時利用）

## 2. ビルド

```powershell
Set-Location C:\Users\kojim\aiaii\unten\restpilot-v2\mobile
npm.cmd install
npm.cmd run export:web
```

`mobile/dist/` に静的ファイルが出力されます。`mobile/public/_redirects`（`/* /index.html 200`）が `mobile/dist/_redirects` にコピーされ、`/simulation`・`/driver`・`/fleet` への直リンクでも Expo web の画面が返ります。

## 3. Cloudflare Pages へデプロイ（Direct Upload）

初回のみプロジェクトを作成します（プロジェクト名は Pages 全体で一意。`restpilot-v2` が使えない場合は別名にする）。

```powershell
Set-Location C:\Users\kojim\aiaii\unten\restpilot-v2\mobile
npx.cmd wrangler login
npx.cmd wrangler pages project create restpilot-v2 --production-branch main --force
npx.cmd wrangler pages deploy dist --project-name restpilot-v2 --branch main --commit-dirty=true
```

- **実測メモ（wrangler 4.176.0 / 2026-12-18）**: `pages project create` を `--force` なしで実行すると Cloudflare Workers 側へ委譲されて失敗した（`Missing entry-point`）。`--force` を付けると従来の Pages プロジェクトとして作成できた。`--force` は作成時の 1 回だけで、`pages deploy` には不要。
- 作成済みプロジェクト（`restpilot-v2`）への再デプロイは `npm.cmd run export:web` → `npx.cmd wrangler pages deploy ...` のみ。
- 発行される URL は `https://restpilot-v2.pages.dev`（プロジェクト名による）。
- Cloudflare Pages の無料枠で足りる想定ですが、上限・規約は最新の公式情報を確認してください（要確認）。

### Git 連携にする場合（任意）

Cloudflare Dashboard の Workers & Pages → Create → Pages → Git 連携でリポジトリを選び、以下を設定します。

| 項目 | 値 |
| --- | --- |
| Root directory | `mobile` |
| Build command | `npm run export:web` |
| Build output directory | `dist` |
| 環境変数 | 何も設定しない（`EXPO_PUBLIC_API_URL` は設定しない） |

## 4. 独自ドメインの割り当て

Cloudflare Dashboard → Workers & Pages → 対象プロジェクト → Custom domains → Set up a custom domain で、例えば `restpilot.example.com` のようなサブドメインを指定します。

- 同じ Cloudflare アカウントのゾーンなら、通常は DNS レコードと HTTPS 証明書が自動作成されます。ただし `wrangler login` の OAuth スコープには DNS 編集権限が含まれないため、CLI / API だけで追加した場合は **DNS の CNAME を Cloudflare Dashboard で手動追加**する必要があります（2026-12-18 実測: API でカスタムドメイン追加後も `pending` のまま）。
  - 例: `restpilot.ryumakojima.com` の場合、ゾーン `ryumakojima.com` の DNS → Records で `CNAME` / Name `restpilot` / Target `restpilot-v2.pages.dev` / Proxy status `Proxied` を追加。
- ダッシュボードの Custom domains 画面から追加すれば、通常は DNS レコードも自動で作成されます。
- 追加後、ドメインのステータスが `active` になり HTTPS で開けるようになります。
- Cloudflare Pages の Custom domains は**ホスト名単位**の割り当てで、`https://example.com/restpilot/` のような**パス配下**では配信できません（パス配信には Worker 等の追加構成が必要）。DNS 変更を避けたい場合は、当面発行済みの `https://restpilot-v2.pages.dev` をそのまま使うのが簡単です。

仲間内だけに限定したい場合は、Cloudflare Zero Trust の Access で対象ドメインにメール認証等を付けられます（必須ではありません）。

## 5. 静的デモの動作（実装上の扱い）

- `https://` で配信され、ビルド時に `EXPO_PUBLIC_API_URL` が未設定の場合、クライアントは **OFFLINE_ONLY** として動作し、`GET /health` を含む API リクエストを一切送りません（`mobile/src/lib/client.ts`）。
- 画面上の接続バッジは「オフライン」になり、以下はすべて端末内モックで動作します。
  - `/simulation`: 走行アニメーション・荷室温度/CO2 警告・ルート最適化（合成条件）。全機能が動作。
  - `/driver`: 休憩提案（`planner.ts`）・計画保存・実績記録・履歴はブラウザ内メモリのみ。リロードで初期化。
  - `/fleet`: ダッシュボードはオフライン用モックを表示。他端末の操作は反映されない。
- ローカル開発（`http://localhost` / Expo Go）や、`EXPO_PUBLIC_API_URL` を明示指定したビルドでは従来どおり API に接続します。
- バックエンドを公開する場合のデモ認証（`X-Demo-Identity`）はなりすまし可能なため、そのままインターネットに公開しないでください（`PROBLEMS.md` P-05, P-19）。
- `mobile/dist/` と `.env*` はコミットしません。

## 6. 確認

```powershell
# ローカルで HTTPS 配信を模擬する場合の確認観点
# - https 配信かつ EXPO_PUBLIC_API_URL 未設定 → API リクエスト 0、バッジ「オフライン」、コンソールエラー 0
# - /simulation を直接開ける（_redirects の SPA フォールバック）
```

デプロイ後は、Cloudflare の URL で `/`・`/simulation`・`/driver`・`/fleet` を開き、オフライン表示で動作することと、ルート最適化（例: B 地点を「空きあり」→「計算」→「最適化しました」）を確認してください。
