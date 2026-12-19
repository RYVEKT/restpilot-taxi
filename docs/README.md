# RestPilot v2 ドキュメント

> **公開 Web デモ（Cloudflare Pages）**: <https://restpilot-v2.pages.dev/>（静的ビルド配信・オフラインモック動作。`/simulation` はバックエンド不要で全機能動作）

- [SPEC.md](./SPEC.md) — 実装に基づく仕様書（画面、休憩提案ルール、連続運転時間チェック、車両・センサー連携、運行シミュレーション、プライバシー境界、データモデル、API、オフライン、テスト、既知の問題、将来拡張）
- [regulatory-notes.md](./regulatory-notes.md) — 改善基準告示・過労運転防止選定機器・補助金・タクシー仮眠直後問題の一次情報調査ノート（未確認事項・専門家レビュー依頼・インタビュー項目を含む）
- [how-to-use.md](./how-to-use.md) — 起動方法、デモアカウント、画面の使い方（1 台の端末モックのドライバー画面・運行管理ダッシュボード・運行シミュレーションを含む）、API、車両・センサー連携のモック範囲、トラブルシューティング
- [deploy-cloudflare-pages.md](./deploy-cloudflare-pages.md) — フロント静的版を Cloudflare Pages で仲間内に公開する手順（バックエンド非公開・オフライン固定）
- [vehicle-linked-evolution.md](./vehicle-linked-evolution.md) — 車両（車台）・センサー連携で RestPilot を進化させる構想（できること、データモデル、段階的な進め方、リスク）
- [restpilot-v2-spec-proposal-poc.pdf](./restpilot-v2-spec-proposal-poc.pdf) — 仕様書・事業提案・POC フロー（PDF、12ページ。数値・料金・KPI は特記なき限り仮説）
- [restpilot-v2-research.xlsx](./restpilot-v2-research.xlsx) — 調査・検討シート（Excel。調査項目、デモシナリオ、車両連携ロードマップ、料金試算（仮説・数式）、出典・確認先）
- [../READMEAI.txt](../READMEAI.txt) — AI 引き継ぎ用 README（全体像、不変条件、コマンド、注意点）
- [../LAST_SESSION_LOG.md](../LAST_SESSION_LOG.md) — セッションログ（作業内容、検証結果、現在の状態、未解決事項）
- [../PROBLEMS.md](../PROBLEMS.md) — 既知の問題・制約・要確認事項（P-01〜P-22）
