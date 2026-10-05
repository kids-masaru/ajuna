# げーむのおへや

子ども向けゲームアプリ。GitHub Pages で公開中。

---

## ページ一覧

| ファイル | 内容 |
|---|---|
| index.html | ホーム画面 |
| eawase.html | えあわせ |
| hiragana.html | ひらがな |
| kaimono.html | かいもの |
| karuta.html | かるた |
| kazukazoe.html | かずかぞえ |
| oekaki.html | おえかき |
| piano.html | ピアノ |
| puzzle.html | パズル |
| snow.html | ゆき |
| tebiki.html | てびき |
| woodPuzzle.html | もくせいパズル |
| carrace.html | カーレース |
| graingame.html | クレーンゲーム |
| yukinokuni.html | 雪の国 |
| programming.html | プログラミングめいろ |
| sushi.html | 回転寿司 |
| waniwani.html | ワニワニパニック |
| fishing.html | 魚釣り |
| kart.html | ドットカート |
| osewa.html | おせわごっこ |
| toyfreeze.html | おもちゃは うごかない！ |
| forestflight.html | もりのこま そらのたび |
| yurayura.html | ゆらゆら おへやチャレンジ |
| slide.html | すべりだいめいろ（おせわごっこ内） |
| swing.html | ブランコ（おせわごっこ内） |

---

## PWA（オフライン対応）について

このアプリはオフラインでも動くよう Service Worker でキャッシュしています。

### 仕組み

- `sw.js`：Service Worker。キャッシュするファイルを管理する
- `manifest.json`：アプリ名・アイコンなどの設定
- 初回はホーム画面に必要な最小限のファイルだけを保存する（起動を速くするため）
- 各ゲームの画像・音声は、そのゲームを開いたときに初めて保存し、2回目以降は通信せず端末から読み込む
- HTML・JavaScript・CSS は毎回最新版を確認し、通信できないときだけ保存版を使う
- **オフラインで遊べるのは、一度オンラインで開いたことのあるゲームだけ**

### ファイルを追加・変更したときのルール（重要）

#### 新しいファイルを追加したとき

`sw.js` への登録は不要。開いたときに自動で保存される。

#### 画像・音声を差し替えるとき

**ファイル名を変えること**（例：`girl_v1.png` → `girl_v2.png`）。
画像・音声は端末の保存版を優先するため、同じ名前のまま上書きすると古い端末に反映されない。

#### HTML・JavaScript・CSS を更新したとき

`index.html` の表示バージョンと、Service Worker の登録URL（`sw.js?v=141` の数字）を上げる。

`sw.js` の `CACHE_NAME` は変えない。変えると、端末に保存済みの画像・音声がすべて消えて再ダウンロードになる。

### ユーザー側の手順

1. Wi-Fi がある状態でURLを開く
2. オフラインで遊びたいゲームを、Wi-Fi があるうちに一度ずつ開いておく
3. アプリ更新時は、次にオンラインでURLを開いたとき自動で更新される

---

## 外部リソース

全ページで以下を使用（オフライン時は初回アクセス時のキャッシュを利用）。

- Tailwind CSS：`https://cdn.tailwindcss.com`
- Google Fonts（M PLUS Rounded 1c）：`https://fonts.googleapis.com`
