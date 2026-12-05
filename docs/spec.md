# 📚 BookPoolContexts 要件定義書

**読みたい本の管理アプリケーション**

---

## 1. プロジェクト概要

### 1.1 背景と目的

読みたい本が多くなると、次にどの本を読めばいいかわからなくなることがあります。どこかで見かけただけの本がある日急に読みたくなることもあり、ちょっとでもいいと思った本は忘れないようにメモしておきたいものです。

本プロジェクトでは、読みたい本を登録・管理し、ジャンルや文脈ごとにグルーピングできるアプリケーションを開発します。読書は自分の中の文脈を増やす作業であり、文脈ごとに本を仕分け、ある文脈について勉強したくなったらそのグループの本を読んでいく、という読書スタイルをサポートします。

### 1.2 プロジェクトスコープ

| 項目 | 内容 |
|------|------|
| プロジェクト名 | BookPoolContexts |
| 開発期間 | Phase 1: 4週間（MVP） |
| 対象ユーザー | 読書好きな個人ユーザー |
| プラットフォーム | Webアプリケーション（SPA、レスポンシブ対応） |

### 1.3 用語定義

| 用語 | 定義 |
|------|------|
| Book | 読みたい本として登録された1冊のデータ |
| Group | 文脈やテーマごとに本をまとめるグルーピング単位（文脈グループ） |
| Tag | 本のジャンル（小説、新書、技術書など）を分類するラベル |
| Location | 本が読める場所（図書館、ブックオフ、本屋、Kindle Unlimitedなど） |
| PurchasedBy | 本の購入場所・手段（物理本、Kindle、オフィスなど） |
| SharedGroup | グループを外部に公開共有するためのデータ。共有リンクを通じて認証不要で閲覧可能 |
| ScrapingStatus | Amazonからの情報取得状態を表すステータス（`scraping` / `completed` / `failed` / `skipped`） |
| UpdatedBy | Bookドキュメント更新の操作主（`user` / `trigger`）。連鎖トリガー防止のために使用する |

---

## 2. 機能要件

### 2.1 認証機能

#### FR-AUTH-001: Googleログイン

| 項目 | 内容 |
|------|------|
| 概要 | Firebase AuthenticationによるGoogleアカウントログイン |
| 優先度 | 必須 |

**詳細要件:**
- Firebase Authenticationを使用したGoogleアカウントでのログイン機能を提供する
- 未ログイン状態ではログイン画面のみを表示する
- ログイン成功後、自動的に本の一覧画面へ遷移する
- ログアウト機能を提供し、セッションを完全にクリアする

#### FR-AUTH-002: セッション管理

| 項目 | 内容 |
|------|------|
| 概要 | ログイン状態の永続化と管理 |
| 優先度 | 必須 |

**詳細要件:**
- ログイン状態をブラウザセッションで維持する
- セッション有効期限は30日間とする
- 複数デバイスからの同時ログインを許可する
- TanStack Routerのルートガードで認証状態を検証する

---

### 2.2 本の管理機能

#### FR-BOOK-001: 本の登録

| 項目 | 内容 |
|------|------|
| 概要 | 読みたい本の新規登録機能 |
| 優先度 | 必須 |

**入力フィールド仕様:**

| フィールド名 | 必須/任意 | データ型 | バリデーション |
|-------------|----------|---------|---------------|
| タイトル (title) | 自動取得 | string \| null | Cloud Functionsが自動取得。登録時はnull |
| 著者 (author) | 自動取得 | string \| null | Cloud Functionsが自動取得。登録時はnull |
| 表紙画像URL (coverImageUrl) | 自動取得 | string \| null | Cloud Functionsが自動取得。登録時はnull |
| ページ数 (pages) | 自動取得 | number \| null | Cloud Functionsが自動取得。登録時はnull |
| AmazonURL (amazonUrl) | 条件付き必須 | string | URL または amazonHtml のいずれかが必須。入力時は有効なURL形式 |
| AmazonページのHTML (amazonHtml) | 条件付き必須 | string | 登録画面専用のフォーム項目。DBには保存しない。詳細は FR-BOOK-002 参照 |
| タグ (tags) | 任意 | string[] | 各タグ50文字以下、最大10個。`normalizeTagLabel` で正規化・重複除去される |
| どこで見つけたか (foundBy) | 任意 | string | 500文字以下 |
| どこで読めるか (location) | 任意 | string | 200文字以下 |
| 購入場所 (purchasedBy) | 任意 | string[] | 選択肢: 物理本, Kindle, オフィス |
| メモ (note) | 任意 | string | 2000文字以下 |
| グループ (groups) | 任意 | string[] | 既存グループ label の配列（label ベースで管理） |
| 読了フラグ (isRead) | 任意 | boolean | 登録時点で読了済みとしてマークすることも可能 |

**処理フロー:**
1. ユーザーがモーダル上で「AmazonのURL」または「AmazonページのHTML」と、タグ・グループ等のメタ情報を入力する（どちらか一方あれば登録可能）
2. クライアント側で Zod によるバリデーション（URL 形式・HTML 有無の相互補完チェック）
3. `amazonHtml` が入力されていれば、クライアント側で `parseAmazonHtml` により title / author / coverImageUrl / pages を抽出し、`scrapingStatus: 'skipped'` として保存する（Cloud Functions はスクレイピングを実行しない）
4. `amazonHtml` が入力されていなければ、title / author / coverImageUrl / pages は `null`、`scrapingStatus: 'scraping'` として保存する（Cloud Functions が後続で自動取得）
5. `updatedBy: 'user'` を明示して Firestore に保存する
6. モーダルを閉じ、一覧画面で楽観的にカード表示される
7. Cloud Functions の `onCreateBook` トリガーが、`scrapingStatus !== 'skipped'` の場合に限り Amazon 詳細ページをスクレイピングして結果を反映する
8. 同じ `onCreateBook` トリガーが、入力された tags/groups の count をサブコレクションに同期する（不在のタグは新規作成）

#### FR-BOOK-002: AmazonURLからの本情報自動取得

| 項目 | 内容 |
|------|------|
| 概要 | 本の登録後にAmazon詳細ページからタイトル・著者名・表紙画像URL・ページ数を自動取得する機能 |
| 優先度 | 必須 |

**詳細要件:**
- Cloud Functions の `onCreateBook` トリガーが、保存された `amazonUrl` を使って Amazon 詳細ページをスクレイピングする
- タイトル（title）、著者名（author）、表紙画像URL（coverImageUrl）、ページ数（pages）を自動取得し、Firestore の該当 Book ドキュメントを更新する
- 取得成否に応じて `scrapingStatus` を遷移させる：
  - 登録直後は `scraping`
  - 少なくとも1つのフィールドが取得できれば `completed`
  - すべて取得できなかった場合は `failed`
  - クライアントが HTML から取得済みで登録した場合は `skipped`（スクレイピング自体を実行しない）
- 取得処理の更新は `updatedBy: 'trigger'` を明示して保存し、`onUpdateBook` トリガーの連鎖発火を防ぐ
- 取得できなかったフィールドは `null` のまま維持する（エラーにはしない）
- スクレイピングには puppeteer-core + @sparticuz/chromium を使用する（Cloud Functions のメモリは 2GiB 設定）
- Amazon 検索 API（POST /books/search）は廃止。クライアント側での検索は行わない

**HTML 直接入力によるフォールバック:**
- スクレイピングが Amazon 側のブロックなどで失敗することを考慮し、本の登録モーダルには「Amazon 詳細ページのHTML」フィールドを用意する
- ユーザーがブラウザで Amazon ページを開き「ページのソース表示」から取得した HTML を貼り付けると、クライアントの `parseAmazonHtml` ユーティリティがタイトル・著者・表紙画像URL・ページ数を抽出する
- HTML から取得できた情報をそのまま Firestore に保存し、`scrapingStatus: 'skipped'` とする。Cloud Functions 側のスクレイピングは実行されない

#### FR-BOOK-006: 本の情報再取得（リフェッチ）

| 項目 | 内容 |
|------|------|
| 概要 | スクレイピング失敗状態の本について、ユーザーの手動操作で再度 Amazon から情報を取得し直す機能 |
| 優先度 | 必須 |

**詳細要件:**
- 一覧画面の BookCard 上で `scrapingStatus === 'failed'` の本は「取得失敗」バッジと再取得ボタンを表示する
- 再取得ボタンを押すと、クライアントは該当 Book の `scrapingStatus` を `'scraping'` に更新する（`updatedBy: 'user'`）
- Cloud Functions の `onUpdateBook` トリガーが「`scrapingStatus` が `'scraping'` に遷移した」ことを検知し、`scrapeAndUpdateBook` を実行して結果に応じて `completed` / `failed` に再遷移させる

#### FR-BOOK-003: 本の編集

| 項目 | 内容 |
|------|------|
| 概要 | 登録済みの本の情報を編集する機能 |
| 優先度 | 必須 |

**詳細要件:**
- 一覧画面の BookCard をクリックすると BookEditModal が開き、タグ・グループ・foundBy・location・購入場所・メモ・読了フラグを編集できる
- title / author / coverImageUrl / pages / amazonUrl はスクレイピング結果に依存するためユーザー編集の対象外（モーダル上部に表紙・タイトル・著者を表示のみ）
- 更新日時（updatedAt）を自動更新する
- `updatedBy: 'user'` を明示して保存する（トリガーによる更新と区別するため）
- タグ・グループの変更時はカウントを Cloud Functions（`onUpdateBook`）が差分同期する

#### FR-BOOK-004: 本の削除

| 項目 | 内容 |
|------|------|
| 概要 | 登録済みの本を削除する機能 |
| 優先度 | 必須 |

**詳細要件:**
- BookEditModal から「削除」ボタンで AlertDialog を表示し、確認後に本を削除する
- 削除は物理削除（復元不可）とする
- 削除後はモーダルを閉じ、一覧画面に即時反映される
- 関連するタグ・グループのカウントは Cloud Functions（`onDeleteBook`）が自動同期する。`count` が 0 になるタグはドキュメント自体を削除する

#### FR-BOOK-005: 読了フラグ

| 項目 | 内容 |
|------|------|
| 概要 | 読み終わった本に読了マークをつける機能 |
| 優先度 | 必須 |

**詳細要件:**
- 本の登録モーダル・編集モーダルの両方から読了フラグをトグルできる
- 読了済みの本は BookCard の右上に緑色のチェックバッジで視覚的に区別される
- 設定画面で「読了済みの本を一覧に表示しない」をトグルでき、設定は localStorage で永続化される（FR-SETTINGS-002）

---

### 2.3 一覧・フィルタリング機能

#### FR-LIST-001: 本の一覧表示

| 項目 | 内容 |
|------|------|
| 概要 | ログイン後のデフォルト画面 |
| 優先度 | 必須 |

**詳細要件:**
- ログイン後のデフォルト画面として本の一覧を表示する
- 登録日時の降順（最新順）でソートする
- カードグリッド表示（モバイル 3 列、sm 4 列、md 5 列、lg 6 列）で、1 カード = 1 冊
- 各 BookCard は表紙画像・タグ・読了バッジ・スクレイピング状態（取得中スピナー／取得失敗リトライボタン）を表示する
- 初期表示は 30 件とし、一覧末尾が画面に入ったら 30 件ずつ自動で追加取得する（無限スクロール）
- 1 ページ目（30 件）は Firestore の `onSnapshot` でリアルタイム購読し、2 ページ目以降はカーソルベースの `getDocs` で追加取得する
- 新規登録した本は `createdAt` 降順で必ず 1 ページ目に入るため、Cloud Functions による情報取得の完了はリアルタイムに反映される
- 追加取得した 2 ページ目以降はリアルタイム同期の対象外のため、その範囲の本を編集・削除しても再読み込みまで一覧に反映されない
- タグ／グループのフィルタを切り替えたときは取得済みのページを破棄し、30 件から取得し直す
- 画面右下の FAB から本の登録モーダルを開ける。キーボードショートカット `c` でも同様にモーダルを開ける

#### FR-LIST-002: タグによるフィルタリング

| 項目 | 内容 |
|------|------|
| 概要 | タグで本を絞り込む機能 |
| 優先度 | 必須 |

**詳細要件:**
- サイドナビ（SideNav）にタグ一覧を件数付きで表示する
- ホーム画面上部にもタグチップのフィルタバーを表示する
- タグを選択すると URL の search params `?tag=<label>` が更新され、そのタグが付いた本のみ表示する
- 現在選択中のタグはハイライト表示される

#### FR-LIST-003: グループビュー

| 項目 | 内容 |
|------|------|
| 概要 | グループ単位で本を閲覧する機能 |
| 優先度 | 必須 |

**詳細要件:**
- サイドナビ（SideNav）にグループ一覧を件数付きで表示する（「文脈グループ」セクション）
- グループを選択するとホーム画面に `?group=<label>` が付与され、そのグループに属する本の一覧を表示する
- ホーム画面とは別にグループ管理画面（`/groups`）を提供し、グループの新規作成・編集・削除ができる
- グループフィルタ中でも読了フラグによる絞り込みは有効

#### FR-LIST-004: 読了済みの本の非表示設定

| 項目 | 内容 |
|------|------|
| 概要 | 読了済みの本を一覧から除外する機能 |
| 優先度 | 必須 |

**詳細要件:**
- 設定画面から「読了済みの本を一覧に表示しない」トグルを切り替えられる
- トグル状態は localStorage（`hideReadBooks`）に永続化される
- ホーム画面・タグフィルタ・グループフィルタのすべてで、設定が ON の場合は `isRead === true` の本を一覧から除外する

---

### 2.4 グループ管理機能

#### FR-GROUP-001: グループの作成

| 項目 | 内容 |
|------|------|
| 概要 | 本をまとめるグループを作成する機能 |
| 優先度 | 必須 |

**入力フィールド仕様:**

| フィールド名 | 必須/任意 | データ型 | バリデーション |
|-------------|----------|---------|---------------|
| グループ名 (label) | **必須** | string | 1文字以上、100文字以下 |

**詳細要件:**
- グループ名を入力して新規グループを作成できる
- 作成時のカウントは0とする

#### FR-GROUP-002: グループの編集・削除

| 項目 | 内容 |
|------|------|
| 概要 | 既存グループの名前変更・削除機能 |
| 優先度 | 必須 |

**詳細要件:**
- グループ名を変更できる
- グループを削除できる（確認ダイアログあり）
- グループ削除時、そのグループに属していた本のgroupsフィールドからグループIDを除去する

#### FR-GROUP-003: 本のグループへの追加・除去

| 項目 | 内容 |
|------|------|
| 概要 | 既存の本をグループに追加・除去する機能 |
| 優先度 | 必須 |

**詳細要件:**
- 本の登録モーダル・編集モーダルの GroupSelectDropdown からグループを追加・除去できる
- 1 冊の本は複数のグループに所属できる
- グループ側の `count` フィールドは Cloud Functions の `onCreateBook` / `onUpdateBook` / `onDeleteBook` / `onDeleteGroup` トリガーが差分で自動同期する
- グループが削除された場合、`onDeleteGroup` トリガーがそのグループに属していた全ての本の `groups` フィールドから該当 label を除去する

---

### 2.5 グループ共有機能

#### FR-SHARE-001: グループの共有リンク生成

| 項目 | 内容 |
|------|------|
| 概要 | 文脈グループを外部に公開共有するリンクを生成する機能 |
| 優先度 | 必須 |

**詳細要件:**
- グループ管理画面（`/groups`）の各グループカードに「共有」ボタンを設置する
- グループで絞り込んだホーム画面（`/?group=<label>`）のヘッダーにも同じ「共有」ボタンを設置する
- 共有ボタンを押すと、クライアントが Firestore の `sharedGroups` トップレベルコレクションにドキュメントを直接作成する
- 作成時にグループに属する本の公開情報（タイトル・著者・表紙画像URL・タグ）をスナップショットとして `sharedGroups` ドキュメントに保存する
- 作成時にユーザーの `displayName` を `ownerName` として `sharedGroups` ドキュメントに保存する
- 共有リンクの形式は `/shared/{sharedGroupId}` とする
- 生成された共有リンクをクリップボードにコピーする機能を提供する
- すでに共有済みのグループは「共有リンクをコピー」ボタンと「共有を解除」ボタンを表示する
- 共有ボタンは共有済みかどうかで見た目を切り替える（共有済み: リンクアイコン + primary 色 / 未共有: 共有アイコン）。一覧でどのグループを公開中か判別できるようにする
- 共有ボタンとダイアログの開閉は `ShareGroupButton` コンポーネントに集約し、すべての入口から再利用する

#### FR-SHARE-002: 共有グループの閲覧

| 項目 | 内容 |
|------|------|
| 概要 | 共有リンクを開いた外部ユーザーがグループの本一覧を閲覧できる機能 |
| 優先度 | 必須 |

**詳細要件:**
- `/shared/{sharedGroupId}` は認証不要でアクセスできるパブリックページとする
- 共有ページには `ownerName` が存在する場合「{ownerName} の {groupLabel}」、存在しない場合はグループ名のみを見出しとして表示し、所属する本のカードグリッドを表示する
- 各カードに表示する情報はタイトル・著者・表紙画像・タグのみとする（メモ・foundBy・location・purchasedBy・読了フラグなどの個人情報は含めない）
- 共有ページのヘッダーにはアプリ名とロゴを表示し、「このアプリを使ってみる」リンクでログイン画面へ誘導する

#### FR-SHARE-003: 共有グループの自動同期

| 項目 | 内容 |
|------|------|
| 概要 | 元グループや所属する本が更新・削除された際に、共有グループのスナップショットを自動同期する機能 |
| 優先度 | 必須 |

**詳細要件:**
- グループの label が変更された場合、Cloud Functions の `onUpdateGroup` トリガーが該当する `sharedGroups` ドキュメントの `groupLabel` を同期する
- グループが削除された場合、Cloud Functions の `onDeleteGroup` トリガーが該当する `sharedGroups` ドキュメントも削除する
- グループに属する本が追加・更新・削除された場合、Cloud Functions の `onCreateBook` / `onUpdateBook` / `onDeleteBook` トリガーが、その本が属するグループに紐づく `sharedGroups` ドキュメントの `books` 配列を最新状態に再構築する
- `books` 配列の再構築は、該当グループの label を `groups` に含む全 Book を取得し、公開情報（title, author, coverImageUrl, tags, amazonUrl）のみを抽出して上書きする

#### FR-SHARE-004: 共有の解除

| 項目 | 内容 |
|------|------|
| 概要 | 共有済みグループの共有を手動で解除する機能 |
| 優先度 | 必須 |

**詳細要件:**
- グループ管理画面またはグループで絞り込んだホーム画面から共有済みグループの「共有を解除」ボタンを押すと確認ダイアログを表示し、確認後にクライアントが Firestore から `sharedGroups` ドキュメントを直接削除する
- 共有解除後、共有リンクにアクセスすると「このページは公開されていません」と表示する

---

### 2.6 タグ管理機能

#### FR-TAG-001: タグの作成

| 項目 | 内容 |
|------|------|
| 概要 | 本に付けるタグを管理する機能 |
| 優先度 | 必須 |

**詳細要件:**
- 本の登録・編集モーダルでタグを自由入力で追加できる（Enter キーで確定）
- TagSuggestionDropdown により、入力中のテキストにマッチする既存タグをオートコンプリートで表示する
- タグ label は `normalizeTagLabel`（前後空白除去・Unicode NFC 正規化）で正規化され、重複は弾く
- タグの Firestore ドキュメントはクライアントからは作成しない。Cloud Functions の `onCreateBook` / `onUpdateBook` トリガーが、本の保存時に未知のタグを `count: 1` で新規作成する（Firestore ルールでもクライアントからの `create` を禁止している）

#### FR-TAG-002: タグの編集・削除

| 項目 | 内容 |
|------|------|
| 概要 | 既存タグの名前変更・削除機能 |
| 優先度 | 必須 |

**詳細要件:**
- 専用のタグ管理画面（`/tags`）を提供する
- タグ label を変更でき、変更時は関連する全ての本の `tags` フィールドも一括更新する
- タグを削除でき、Cloud Functions の `onDeleteTag` トリガーが関連する全ての本からその label を除去する
- タグの `count` フィールドは Cloud Functions（`onCreateBook` / `onUpdateBook` / `onDeleteBook`）が差分で自動同期する。`count` が 0 になるタグはドキュメント自体が削除される

---

### 2.7 設定機能

#### FR-SETTINGS-001: テーマモードの切り替え

| 項目 | 内容 |
|------|------|
| 概要 | ライト／ダーク／デバイスに合わせる の 3 モードを切り替え |
| 優先度 | 必須 |

**詳細要件:**
- 設定画面にてテーマモードを選択できる
- 選択値は localStorage に永続化され、アプリ起動時に復元される
- `auto` モードの場合は OS の `prefers-color-scheme` に従う

#### FR-SETTINGS-002: 読了済みの本の非表示設定

FR-LIST-004 を参照。

#### FR-SETTINGS-003: ログアウト

設定画面にログアウトボタンを設置し、Firebase Authentication のセッションをクリアする。

#### FR-SETTINGS-004: 表示名の設定

| 項目 | 内容 |
|------|------|
| 概要 | グループ共有ページなどで表示されるユーザー名を設定する機能 |
| 優先度 | 必須 |

**詳細要件:**
- 設定画面に「表示名」入力フィールドを追加する
- 入力値は users コレクションの `displayName` フィールドに保存する
- 未設定の場合は空文字とする
- 共有グループ閲覧ページで「{displayName} の {グループ名}」のように表示される

---

### 2.8 PWA 対応

#### FR-PWA-001: インストール可能な PWA としての提供

| 項目 | 内容 |
|------|------|
| 概要 | Webアプリをホーム画面にインストール可能にする |
| 優先度 | 必須 |

**詳細要件:**
- Service Worker（`sw.js`）とマニフェスト、アイコン（favicon.ico / favicon.svg / apple-touch-icon.png / icon-192.png / icon-512.png / icon-maskable-192.png / icon-maskable-512.png）を提供する
- Android のホーム画面では maskable アイコンを使う。地色 `#10131A` をキャンバスの端まで塗り、ロゴは中央の直径 80% の円に収める。favicon と apple-touch-icon は四隅が透過した角丸のままにする
- `beforeinstallprompt` イベントをフックしてインストール可能な環境ではサイドナビに「アプリをインストール」ボタンを表示する
- インストールボタン押下で `prompt()` を呼び出しネイティブのインストールフローを起動する

---

### 2.9 読みたい本ランキング機能

未読の本同士を「どちらがより読みたいか」の 2 択で比較し、読みたい順に並べたランキングを作る機能。比較の組み合わせはソートアルゴリズムが要求する順に提示し、必要最小限の回答でソートを完了させる。

ランキングはユーザーごとに 1 つ。対象は未読（`isRead === false`）の本のみ。ソートの途中状態は Firestore に保存し、別端末・別セッションからでも再開できる。

#### FR-RANK-001: ランキングの作成（2 択ソート）

| 項目 | 内容 |
|------|------|
| 概要 | 未読の本を 2 択比較で並び替え、読みたい順のランキングを作る |
| 優先度 | 必須 |

**詳細要件:**
- ランキング画面（`/ranking`）で「ランキングを作成」を押すと、その時点の未読本（除外済みを除く）を対象にソートを開始する
- 未読本が 2 冊未満のときは作成ボタンを無効化する
- 本を 2 冊（表紙・タイトル・著者）並べて表示し、より読みたい方をタップで選ぶ。`←` / `→` キーでも選べる
- 各本に「ランキングに含めない」ボタンを置き、押すとその本を除外して次の 2 択に進む（FR-RANK-003）
- 「1 つ戻る」で直前の回答を取り消せる
- 進捗を「回答数 / 最大比較回数」で表示する
- すべての比較が終わるとランキングが確定し、ランキング表示に切り替わる
- ソート中に画面を離れても状態は保持され、次に `/ranking` を開くと続きから再開する
- 「ソートを破棄」で進行中のソートを捨てられる（確認ダイアログあり）
- すでにランキングがある状態で「作り直す」を選んだ場合、新しいソートが完了するまで旧ランキングを保持する。中断中は旧ランキングを表示し、上部に「中断中のソートを再開」バナーを出す

**比較アルゴリズム:**
- 新規作成時は**ボトムアップ**のマージソート
- トップダウン（再帰）にしない理由は出題順。再帰では前半の数冊を完全に並べ終えてから後半に移るため、全体の 1/4 を答え終わってもまだ見ていない本が残り、「全体像が見えないまま細部の順位付けに入る」体験になる。ボトムアップは幅優先に進むので、最初の `⌈n/2⌉` 問で全冊が 1 回ずつ登場し、そこから段階的に精度が上がる
- ランの数が奇数のとき、余った 1 本を次の段へ素通しすると、その中の本が終盤まで出題されない（n=9 なら 9 冊目が 16 問目まで登場しない）。余りは最短のランへ畳むことで、全冊が `⌈n/2⌉` 問で登場することを保証する
- 最悪比較回数はラン構造をたどって各マージのコスト（左の長さ + 右の長さ − 1）を積み上げて求める。n=1〜9 は全順列を網羅した実測値と一致（n=5 → 8、n=8 → 17、n=9 → 21、n=100 → 577）
- 「同じくらい」の選択肢は設けない。必ずどちらかを選ぶ
- 左右の表示順はアルゴリズムが返す順で固定する
- 候補 ID の重複はエンジンの入口で除去する。重複があると自分自身との比較が発生し、2 択の左右に同じ本が並ぶ

#### FR-RANK-002: ランキングの表示と更新

| 項目 | 内容 |
|------|------|
| 概要 | 確定したランキングを表示し、未追加の本を組み込む |
| 優先度 | 必須 |

**詳細要件:**
- ランキングは順位・表紙・タイトル・著者のリストで表示する
- ランキング確定後に読了になった本・削除された本は表示から外す。あわせて Cloud Functions のトリガー（`onUpdateBook` / `onDeleteBook`）が `rankings/current` の各配列からも ID を取り除く
- ランキングに含まれていない未読本を「ランキング未追加の本」として件数付きで表示する
- 「ランキングを更新（未追加 N 冊）」を押すと、未追加の本だけを比較対象として既存ランキングに組み込むソートを開始する。未追加が 0 冊なら無効化
- 「作り直す」を押すと、確認ダイアログの後に現時点の未読本全体を対象にソートし直す（FR-RANK-001）
- ソート中に新しく登録された本はそのソートに含めない。次回の「更新」で組み込む

**更新時の比較アルゴリズム:**
- 既存ランキングの順序は確定済みの比較結果として扱い、既存の本同士は再比較しない
- 未追加の本を 1 冊ずつ既存ランキングへ二分探索で挿入する
- 最大比較回数は累積和 `Σ_{i=1..k} ⌈log₂(n+i)⌉`（n = 既存ランキング冊数、k = 未追加冊数）。挿入ごとにリストが伸びるため `k × ⌈log₂(n+1)⌉` では実測を下回る

#### FR-RANK-003: ランキングからの除外

| 項目 | 内容 |
|------|------|
| 概要 | 特定の本をランキング対象から外す |
| 優先度 | 必須 |

**詳細要件:**
- 2 択画面の「ランキングに含めない」で本を除外できる。除外した本はそのソートの対象から即座に外れる
- 除外は永続的で、作り直し・更新のいずれでも対象外になる
- ランキング画面の「除外した本」セクションから除外を解除できる。解除した本は「ランキング未追加の本」に戻る
- 除外解除は `status === 'idle'` のときのみ可能。ソート進行中は解除ボタンを無効化する（解除するとその本に関する比較が改めて要求され、進捗が巻き戻って見えるため）
- ランキング表示のリストから個別の本を除外できる。本をタップするとアクションモーダルが開き、「ランキングから除外」を押すと確認ダイアログを経て除外される（FR-RANK-004）
- 順位の手動変更は提供しない

**実装上の注意（`arrayUnion` の重複排除）:**

firebase-js-sdk の `arrayUnion` は `valueEquals` による深い等価比較で重複を排除するため、`{ winner, loser }` は配列内に 1 つしか入らない。このため回答の記録は冪等である一方、`onSnapshot` の到着を待って確定処理を呼ぶ設計にすると、スナップショット到着前の再回答が無視され進捗が止まる。回答と確定は 1 回の `updateDoc` にまとめる。

#### FR-RANK-004: ランキングの本へのアクション

| 項目 | 内容 |
|------|------|
| 概要 | ランキング表示の本から除外・読了・単品のソートし直しの操作を行う |
| 優先度 | 必須 |

**詳細要件:**
- ランキング表示（状態 C）のリストの本をタップするとアクションモーダルを開く。モーダルには表紙・タイトル・著者と「ソートし直す」「読了にする」「ランキングから除外」を並べる
- 「読了にする」は本の `isRead` を `true` に更新する。ランキングの各配列からの除去は `onUpdateBook` トリガーが行う（4.7 参照）ため、クライアントは `isRead` のみを更新する
- 「ランキングから除外」は確認ダイアログを挟んでから除外する。除外の挙動は FR-RANK-003 と同じで、`excludedBookIds` に追加し `rankedBookIds` から取り除く永続的な除外である
- 「ソートし直す」は、その本だけを `rankedBookIds` から取り除く。永続的な除外ではないため `excludedBookIds` には追加せず、新しく登録した本と同じく「ランキング未追加の本」に戻る。そこから「ランキングを更新」の二分挿入ソート（FR-RANK-002）で順位を決め直す
  - 専用のソートを開始しないのは、「未追加の本を既存ランキングへ二分挿入する」という既存の更新フローと必要な処理が同一で、入口を分ける理由がないため。最大比較回数も既存ランキング n 冊に対し `⌈log₂(n)⌉` で同じ
  - 確認ダイアログは挟まない。永続的な影響がなく、取り消したい場合は「ランキングを更新」で元の位置を選び直せる
- ソート進行中（`status === 'sorting'`）は「ソートし直す」「ランキングから除外」を無効化する。理由は FR-RANK-003 の除外解除と同じで、進捗が巻き戻って見えるため（「ソートし直す」は進行中のソートが前提にしている既存ランキングが変わってしまうため）
- 本の内容そのものの編集・削除はこのモーダルでは提供しない（本の一覧の編集モーダルで行う）
- アクションモーダルを開けるのはランキング表示のリストのみ。「ランキング未追加の本」「除外した本」セクションの本はタップ対象にしない

---

### 2.10 キーボードショートカット

| ショートカット | 動作 |
|---------------|------|
| `c` | 本の登録モーダルを開く（登録モーダルが開いていないとき） |
| `←` | ランキングのソート中、左の本を選ぶ |
| `→` | ランキングのソート中、右の本を選ぶ |

---

## 3. 非機能要件

### 3.1 パフォーマンス要件

| 項目 | 目標値 | 測定方法 |
|------|--------|---------|
| 初期ページ読み込み | 3秒以内 | LCP (Largest Contentful Paint) |
| 本の一覧表示 | 1秒以内 | Firestoreクエリ〜表示まで |
| 本の保存 | 1秒以内 | バリデーション〜保存完了まで |
| 同時接続ユーザー数 | 100人 | Phase 1目標 |
| バンドルサイズ | 200KB以下 | gzip圧縮後、初期ロード |

### 3.2 セキュリティ要件

#### NFR-SEC-001: 認証・認可

- Firebase Authenticationによる認証を必須とする
- Firestoreセキュリティルールにより、ユーザーは自身のデータのみアクセス可能

#### NFR-SEC-002: データ保護

- 通信はHTTPS（TLS 1.3）を使用する
- Firestoreのデータは保存時に自動暗号化される

### 3.3 可用性・信頼性

| 項目 | 目標値 |
|------|--------|
| 目標稼働率 | 99.5%（月間ダウンタイム約3.6時間以内） |
| SLA | Firebase/GCPのSLAに準拠 |
| データバックアップ | Firestoreの自動バックアップ（日次） |

### 3.4 スケーラビリティ

| 項目 | 初期 | 将来 |
|------|------|------|
| ユーザー数 | 1,000人 | 10,000人 |
| 本の登録数/ユーザー | 最大5,000件 | - |
| ストレージ | Firestore無料枠 | 自動スケール |

---

## 4. データモデル

### 4.1 Firestoreコレクション構造

```
firestore/
├── users/
│   └── {uid}/
│       ├── createdAt: Timestamp
│       ├── displayName: string              // 表示名（共有ページ等で使用）
│       ├── email: string
│       ├── updatedAt: Timestamp
│       ├── books/  (サブコレクション)
│       │   └── {bookId}/
│       │       ├── amazonUrl: string
│       │       ├── author: string | null
│       │       ├── coverImageUrl: string | null
│       │       ├── createdAt: Timestamp
│       │       ├── foundBy: string
│       │       ├── groups: string[]         // group label の配列
│       │       ├── isRead: boolean
│       │       ├── location: string
│       │       ├── note: string
│       │       ├── pages: number | null
│       │       ├── purchasedBy: string[]
│       │       ├── scrapingStatus: 'scraping' | 'completed' | 'failed' | 'skipped'
│       │       ├── tags: string[]           // tag label の配列
│       │       ├── title: string | null
│       │       ├── updatedAt: Timestamp
│       │       └── updatedBy: 'user' | 'trigger'
│       ├── groups/  (サブコレクション)
│       │   └── {groupId}/
│       │       ├── count: number
│       │       ├── createdAt: Timestamp
│       │       ├── label: string
│       │       └── updatedAt: Timestamp
│       ├── tags/  (サブコレクション)
│       │   └── {tagId}/
│       │       ├── count: number
│       │       ├── createdAt: Timestamp
│       │       ├── label: string           // normalizeTagLabel で正規化済み
│       │       └── updatedAt: Timestamp
│       └── rankings/  (サブコレクション)
│           └── current/                    // ドキュメントIDは固定
│               ├── status: 'idle' | 'sorting'
│               ├── mode: 'create' | 'update' | null
│               ├── candidateBookIds: string[]   // ソート開始時の比較対象
│               ├── decisions: { winner: string, loser: string }[]
│               ├── rankedBookIds: string[]      // 確定済みランキング（上位から）
│               ├── excludedBookIds: string[]
│               ├── createdAt: Timestamp
│               └── updatedAt: Timestamp
├── sharedGroups/
│   └── {sharedGroupId}/
│       ├── uid: string                      // 共有元ユーザーの UID
│       ├── groupId: string                  // 元の group ドキュメントID
│       ├── groupLabel: string               // グループ名
│       ├── ownerName: string                // 共有元ユーザーの表示名
│       ├── books: SharedBook[]              // 本の公開情報スナップショット
│       ├── createdAt: Timestamp
│       └── updatedAt: Timestamp
```

### 4.2 users コレクション

| フィールド | 型 | 説明 |
|-----------|-----|------|
| uid | string | Firebase Auth UID（ドキュメントID） |
| createdAt | Timestamp | 作成日時 |
| displayName | string | 表示名（共有ページ等で使用。未設定の場合は空文字） |
| email | string | 認証に使用したメールアドレス |
| updatedAt | Timestamp | 更新日時 |

### 4.3 books サブコレクション

| フィールド | 型 | 説明 |
|-----------|-----|------|
| bookId | string | 自動生成ID（ドキュメントID） |
| amazonUrl | string | Amazon詳細ページのURL（ユーザー入力。HTML 直接入力時は空文字の場合あり） |
| author | string \| null | 本の著者（Cloud Functions もしくはクライアントの `parseAmazonHtml` が取得、初期値 null） |
| coverImageUrl | string \| null | 表紙の画像URL（Cloud Functions もしくは `parseAmazonHtml` が取得、初期値 null） |
| createdAt | Timestamp | 登録日時 |
| foundBy | string | どこで見つけたか（誰に勧められたかなど） |
| groups | string[] | 所属するグループの label 配列 |
| isRead | boolean | 読了かどうか |
| location | string | どこで読めるか（図書館、ブックオフ、本屋、Kindle Unlimitedなど） |
| note | string | 自由記述のメモ |
| pages | number \| null | ページ数（Cloud Functions もしくは `parseAmazonHtml` が取得、初期値 null） |
| purchasedBy | string[] | 購入場所（物理本、Kindle、オフィス） |
| scrapingStatus | `'scraping' \| 'completed' \| 'failed' \| 'skipped'` | Amazon情報取得の進行状態 |
| tags | string[] | タグ label の配列（`normalizeTagLabel` で正規化） |
| title | string \| null | 本のタイトル（Cloud Functions もしくは `parseAmazonHtml` が取得、初期値 null） |
| updatedAt | Timestamp | 更新日時 |
| updatedBy | `'user' \| 'trigger'` | 直近の更新操作主。Firestore ルールではクライアント書き込み時 `'user'` のみ許可する |

### 4.4 groups サブコレクション

| フィールド | 型 | 説明 |
|-----------|-----|------|
| groupId | string | 自動生成ID（ドキュメントID） |
| count | number | グループに登録されている本の数（Cloud Functions により差分同期） |
| createdAt | Timestamp | 作成日時 |
| label | string | グループ名（本の `groups` 配列で参照されるキー） |
| updatedAt | Timestamp | 更新日時 |

### 4.5 tags サブコレクション

| フィールド | 型 | 説明 |
|-----------|-----|------|
| tagId | string | 自動生成ID（ドキュメントID） |
| count | number | タグに登録されている本の数（Cloud Functions により差分同期） |
| createdAt | Timestamp | 作成日時 |
| label | string | タグ名（`normalizeTagLabel` で正規化済み） |
| updatedAt | Timestamp | 更新日時 |

> ℹ️ `tags` コレクションのドキュメントはクライアントからは作成しない。Cloud Functions の Admin SDK 経由でのみ作成される（Firestore ルールでクライアント `create` を禁止）。

### 4.6 sharedGroups コレクション

| フィールド | 型 | 説明 |
|-----------|-----|------|
| sharedGroupId | string | 自動生成ID（ドキュメントID） |
| uid | string | 共有元ユーザーの Firebase Auth UID |
| groupId | string | 元の group ドキュメントID |
| groupLabel | string | グループ名（スナップショット時点） |
| ownerName | string | 共有元ユーザーの表示名（スナップショット時点。未設定の場合は空文字） |
| books | SharedBook[] | 本の公開情報の配列（スナップショット） |
| createdAt | Timestamp | 共有作成日時 |
| updatedAt | Timestamp | 共有更新日時 |

**SharedBook 型（books 配列の各要素）:**

| フィールド | 型 | 説明 |
|-----------|-----|------|
| title | string \| null | 本のタイトル |
| author | string \| null | 著者名 |
| coverImageUrl | string \| null | 表紙画像URL |
| tags | string[] | タグ label の配列 |
| amazonUrl | string | Amazon 詳細ページの URL |

> ℹ️ `sharedGroups` はトップレベルコレクションとする（ユーザーのサブコレクションではない）。認証不要で読み取り可能にするため。書き込みは Cloud Functions（Firestore トリガー）および認証済みクライアントからのみ許可する。

### 4.7 rankings サブコレクション

ユーザーごとに 1 ドキュメント。ドキュメントIDは固定で `current`。

| フィールド | 型 | 説明 |
|-----------|-----|------|
| rankingId | string | 固定値 `current`（ドキュメントID） |
| status | `'idle' \| 'sorting'` | `sorting` = ソート進行中（中断中を含む） |
| mode | `'create' \| 'update' \| null` | `create`: 候補全体をマージソート。`update`: 候補を `rankedBookIds` に二分挿入。`idle` のとき `null` |
| candidateBookIds | string[] | ソート開始時のスナップショット。`create` では未読本全体、`update` では未追加の本のみ |
| decisions | `{ winner: string, loser: string }[]` | 比較の回答ログ。ソート状態はこのログから再計算する |
| rankedBookIds | string[] | 確定済みランキング（上位から）。`create` のソート中は旧ランキングを保持し、完了時に置き換える |
| excludedBookIds | string[] | 除外リスト。永続的 |
| createdAt | Timestamp | 作成日時 |
| updatedAt | Timestamp | 更新日時 |

**「回答ログ + 再計算」方式を採る理由:**
- Firestore は配列の中に配列を保存できないため、マージソートのラン（部分列）の状態をそのまま保存すると構造が煩雑になる
- 除外・削除・読了で候補が減っても、残った本同士の回答ログはそのまま有効。状態の整合性を保つ処理が不要
- ソート処理が純粋関数になり、Vitest で「同じ入力なら同じ 2 択が出る」ことを検証できる

**読了・削除時の同期:**

本を読了にしたとき（`onUpdateBook` で `isRead` が `true` に変化）と削除したとき（`onDeleteBook`）、Cloud Functions が `rankedBookIds` / `candidateBookIds` / `excludedBookIds` から対象の ID を `FieldValue.arrayRemove` で取り除く。`arrayRemove` は残りの要素の順序を保つため、ランキングの順位は崩れない。ランキングが未作成のユーザーでは何もしない。

クライアントは元々これらの配列を「現在も未読として存在する本」に絞り込んでから使っているため、同期の有無で表示やソートの挙動は変わらない。データ側に使われない ID が蓄積するのを防ぐための処理。

**制約:**
- 1 回答につき Firestore 書き込み 1 回
- ドキュメント上限 1MB から、実用上の上限は未読 1000 冊前後（decisions 約 1 万件）

**状態遷移:**

```
[ドキュメントなし]
   │ ランキングを作成
   ▼
[sorting / create] ──回答を繰り返す──▶ 完了 ──▶ [idle] rankedBookIds = 新ランキング
   │ ソートを破棄
   ▼
[idle]（rankedBookIds は変更しない）

[idle] ──ランキングを更新──▶ [sorting / update] ──完了──▶ [idle] rankedBookIds = 挿入後の順序
[idle] ──作り直す────────▶ [sorting / create]（rankedBookIds は完了まで保持）
```

### 4.8 TypeScript 型定義

共通型は `packages/common/src/entities/` に配置し、`@bookpoolcontexts/common` として web と functions の両方から参照する。Entity 型と DTO 型を分離し、タイムスタンプは Entity 側では `Date`、DTO 側では `FieldValue` で表現する（Firestore 実装ルールに準拠）。

```typescript
// packages/common/src/entities/Book.ts
import type { FieldValue } from 'firebase/firestore'

export const bookCollection = 'books' as const
export type BookId = string

export type UpdatedBy = 'trigger' | 'user'
export type ScrapingStatus = 'scraping' | 'completed' | 'failed' | 'skipped'

export type Book = {
  bookId: BookId
  amazonUrl: string
  author: string | null
  coverImageUrl: string | null
  createdAt: Date
  foundBy: string
  groups: string[]
  isRead: boolean
  location: string
  note: string
  pages: number | null
  purchasedBy: string[]
  scrapingStatus: ScrapingStatus
  tags: string[]
  title: string | null
  updatedAt: Date
  updatedBy: UpdatedBy
}

export type CreateBookDto = Omit<Book, 'bookId' | 'createdAt' | 'updatedAt'> & {
  createdAt: FieldValue
  updatedAt: FieldValue
}

export type UpdateBookDto = {
  amazonUrl?: Book['amazonUrl']
  author?: Book['author']
  coverImageUrl?: Book['coverImageUrl']
  foundBy?: Book['foundBy']
  groups?: Book['groups']
  isRead?: Book['isRead']
  location?: Book['location']
  note?: Book['note']
  pages?: Book['pages']
  purchasedBy?: Book['purchasedBy']
  scrapingStatus?: Book['scrapingStatus']
  tags?: Book['tags']
  title?: Book['title']
  updatedAt: FieldValue
  updatedBy: UpdatedBy
}
```

Group / Tag / User も同様のパターンで `groupId` / `tagId` / `uid` を ID フィールドとして持ち、CreateDto / UpdateDto を定義する。Cloud Functions 側（firebase-admin）用には `UpdateBookDtoFromAdmin` / `UpdateGroupDtoFromAdmin` / `CreateTagDtoFromAdmin` / `UpdateTagDtoFromAdmin` などの Admin 用 DTO を別途定義している。

```typescript
// packages/common/src/entities/SharedGroup.ts
import type { FieldValue } from 'firebase/firestore'

export const sharedGroupCollection = 'sharedGroups' as const
export type SharedGroupId = string

export type SharedBook = {
  title: string | null
  author: string | null
  coverImageUrl: string | null
  tags: string[]
  amazonUrl: string
}

export type SharedGroup = {
  sharedGroupId: SharedGroupId
  uid: string
  groupId: string
  groupLabel: string
  ownerName: string
  books: SharedBook[]
  createdAt: Date
  updatedAt: Date
}

export type CreateSharedGroupDto = Omit<SharedGroup, 'sharedGroupId' | 'createdAt' | 'updatedAt'> & {
  createdAt: FieldValue
  updatedAt: FieldValue
}

export type UpdateSharedGroupDtoFromAdmin = {
  groupLabel?: string
  ownerName?: string
  books?: SharedBook[]
  updatedAt: AdminFieldValue
}
```

**Ranking エンティティ（`packages/common/src/entities/Ranking.ts`）:**

```typescript
import type { FieldValue } from 'firebase/firestore'
import type { BookId } from './Book'

export const rankingCollection = 'rankings' as const
export const currentRankingId = 'current' as const
export type RankingId = string

export type RankingStatus = 'idle' | 'sorting'
export type RankingMode = 'create' | 'update'

export type RankingDecision = {
  winner: BookId
  loser: BookId
}

export type Ranking = {
  rankingId: RankingId
  status: RankingStatus
  mode: RankingMode | null
  candidateBookIds: Array<BookId>
  decisions: Array<RankingDecision>
  rankedBookIds: Array<BookId>
  excludedBookIds: Array<BookId>
  createdAt: Date
  updatedAt: Date
}

export type CreateRankingDto = Omit<Ranking, 'rankingId' | 'createdAt' | 'updatedAt'> & {
  createdAt: FieldValue
  updatedAt: FieldValue
}

// decisions / excludedBookIds は arrayUnion / arrayRemove を許可する
export type UpdateRankingDto = {
  status?: Ranking['status']
  mode?: Ranking['mode']
  candidateBookIds?: Ranking['candidateBookIds']
  decisions?: Ranking['decisions'] | FieldValue
  rankedBookIds?: Ranking['rankedBookIds']
  excludedBookIds?: Ranking['excludedBookIds'] | FieldValue
  updatedAt: FieldValue
}

/** firebase-admin を使用した更新用DTO（読了・削除時の同期で使用） */
export type UpdateRankingDtoFromAdmin = {
  candidateBookIds?: Ranking['candidateBookIds'] | AdminFieldValue
  rankedBookIds?: Ranking['rankedBookIds'] | AdminFieldValue
  excludedBookIds?: Ranking['excludedBookIds'] | AdminFieldValue
  updatedAt: AdminFieldValue
}
```

---

## 5. 画面設計

### 5.1 画面一覧

| 画面ID | 画面名 | パス | 認証 | 概要 |
|--------|--------|------|------|------|
| SCR-001 | ログイン画面 | `/login` | 不要 | Google ログインボタンを表示 |
| SCR-002 | 本の一覧画面（ホーム） | `/` | 必要 | 登録した本のカードグリッド表示。`?tag=` / `?group=` でフィルタ |
| SCR-003 | グループ管理画面 | `/groups` | 必要 | グループの一覧、作成、編集、削除 |
| SCR-004 | タグ管理画面 | `/tags` | 必要 | タグの一覧、編集、削除 |
| SCR-005 | 設定画面 | `/settings` | 必要 | テーマ、読了非表示、ログアウト |
| SCR-007 | 共有グループ閲覧画面 | `/shared/$sharedGroupId` | 不要 | 共有リンクから閲覧するパブリックページ |
| SCR-008 | 読みたい本ランキング | `/ranking` | 必要 | 未読本の 2 択ソートとランキング表示 |

> 本の登録／編集／削除は画面遷移ではなくホーム画面上のモーダル（`BookRegistrationModal` / `BookEditModal` / `DeleteBookAlertDialog`）で行う。そのため `/new` や `/book/$bookId`、`/group/$groupId` といった固有の画面ルートは持たない。

### 5.2 画面遷移図

```
[ログイン画面] ──(認証成功)──▶ [ホーム（本の一覧）]
                                    │
          ┌─────────────┬──────────┼──────────┬────────────┐
          │             │          │          │            │
          ▼             ▼          ▼          ▼            ▼
    (?tag=xxx でフィルタ)         [本の登録/編集モーダル]
                                                  │
                                                  ▼
                                         [削除確認ダイアログ]

  [サイドナビ] ──▶ [グループ管理] / [タグ管理] / [設定]
                └─▶ [読みたい本ランキング]
                        │
                        ├─(未作成)──▶ [作成の案内]
                        ├─(ソート中)─▶ [2択比較画面]
                        └─(確定済み)─▶ [ランキングリスト]
```

### 5.3 SCR-001: ログイン画面

**レイアウト:**
- 中央揃えのシンプルなレイアウト
- アプリロゴ + タイトル
- 「Googleでログイン」ボタン
- 簡単な説明テキスト

**コンポーネント:**
- AppLogo
- GoogleSignInButton
- FeatureDescription

### 5.4 SCR-002: 本の一覧画面（ホーム）

**レイアウト:**
```
┌────────────────────────────────────────────────────┐
│ [SideNav]                    [Header]              │
│ ┌─────────┐  ┌────────────────────────────────┐    │
│ │ すべて  │  │ [タグフィルタ: すべて | #小説 ..] │    │
│ │ ─────── │  ├────────────────────────────────┤    │
│ │ 文脈    │  │  ┌───┐ ┌───┐ ┌───┐ ┌───┐ ┌───┐ │    │
│ │ グループ │  │  │📕 │ │🔄 │ │📘 │ │❌ │ │📗 │ │    │
│ │ ・Web   │  │  │   │ │取得│ │ ✓ │ │再 │ │   │ │    │
│ │   開発  │  │  │#タグ│ │中 │ │#タ│ │取得│ │#タ│ │    │
│ │ ・キャリア│  │  └───┘ └───┘ └───┘ └───┘ └───┘ │    │
│ │ ─────── │  │  ...                            │    │
│ │ タグ    │  │                          [+ FAB] │    │
│ │ ・#新書 │  └────────────────────────────────┘    │
│ │ ・#技術 │                                         │
│ └─────────┘                                         │
└────────────────────────────────────────────────────┘
```

**レイアウト（`?group=` でグループ絞り込み中）:**
```
┌────────────────────────────────────────────────────┐
│ [SideNav]                    [Header]              │
│ ┌─────────┐  ┌────────────────────────────────┐    │
│ │ すべて  │  │ 📁 Web開発               [🔗]  │    │
│ │ ─────── │  ├────────────────────────────────┤    │
│ │ 文脈    │  │  ┌───┐ ┌───┐ ┌───┐            │    │
│ │ グループ │  │  │📕 │ │📘 │ │📗 │            │    │
│ │ ▸Web開発│  │  └───┘ └───┘ └───┘            │    │
│ │ ・キャリア│  │                          [+ FAB] │    │
│ └─────────┘  └────────────────────────────────┘    │
└────────────────────────────────────────────────────┘
```
> タグフィルタの代わりにグループ名の見出しと共有ボタンを表示する。共有済みのグループは🔗アイコン + primary 色になる。

**特徴:**
- サイドナビのグループ／タグには件数バッジを表示し、選択中の項目はハイライトする
- `?group=` でグループ絞り込み中はタグフィルタを隠し、代わりにグループ名の見出しと共有ボタン（`ShareGroupButton`）をヘッダーに表示する
- BookCard は `scrapingStatus` に応じて表示を切り替える
  - `scraping`: スピナー + 「取得中...」
  - `completed`: 表紙画像（なければ `No Image`）
  - `failed`: 赤い「取得失敗」 + 再取得ボタン
  - `skipped`: 通常の表示（表紙画像など）
- 読了済みの本はカード右上に緑色のチェックバッジ
- タグはカード下部の横スクロール行に表示

**コンポーネント:**
- SideNav（グループ / タグ / PWA インストール）
- Header
- TagFilter（タグチップ、`?group=` 指定時は非表示）
- グループヘッダー（`?group=` 指定時のグループ名見出し + ShareGroupButton。`index.tsx` にインラインで実装）
- BookList / BookCard（リアルタイム購読）
- BookRegistrationModal / BookEditModal / DeleteBookAlertDialog
- FloatingActionButton（`c` キーでも開く）

### 5.5 本の登録モーダル（BookRegistrationModal）

ホーム画面に重ねて表示するダイアログ。URL ベース画面ではない。

**レイアウト:**
```
┌─────────────────────────────────────────────┐
│  本を登録                                    │
├─────────────────────────────────────────────┤
│  AmazonのURL                                │
│  ┌─────────────────────────────────────┐   │
│  │ https://www.amazon.co.jp/dp/...      │   │
│  └─────────────────────────────────────┘   │
│  URL または下のHTMLのいずれかを入力してください│
│                                             │
│  Amazon詳細ページのHTML（任意）              │
│  ┌─────────────────────────────────────┐   │
│  │ <html>...（ソースを貼り付け）        │   │
│  └─────────────────────────────────────┘   │
│                                             │
│  タグ  [小説] [技術書] (サジェスト)          │
│  どこで見つけたか                            │
│  どこで読めるか                              │
│  購入場所 ☐物理本 ☐Kindle ☐オフィス         │
│  グループ [Web開発] [キャリア] ▼            │
│  メモ                                        │
│  読了状態 ☐読み終わった                     │
│                                             │
│              [キャンセル] [登録]            │
└─────────────────────────────────────────────┘
```

**コンポーネント:**
- Dialog（`@/components/ui/dialog`）
- Amazon URL / HTML テキストエリア
- TagSuggestionDropdown（既存タグのサジェスト）
- GroupSelectDropdown（複数選択）
- PurchasedBy Checkbox
- Read Checkbox
- Submit / Cancel ボタン

**本の編集モーダル（BookEditModal）:** 上記に加え、上部にスクレイピング済みの表紙・タイトル・著者を表示する。`amazonUrl` / `amazonHtml` フィールドは持たない。フッターに「削除」ボタンを配置し、押下で `DeleteBookAlertDialog` を開く。

### 5.6 SCR-003: グループ管理画面

**レイアウト:**
```
┌─────────────────────────────────────────────┐
│  [←戻る]          グループ                  │
├─────────────────────────────────────────────┤
│                                             │
│  ┌─────────────────────────────────────┐   │
│  │ Web開発            (12冊) [共有] [編集]│   │
│  └─────────────────────────────────────┘   │
│  ┌─────────────────────────────────────┐   │
│  │ キャリア論          ( 5冊) [🔗コピー][編集]│  ← 共有済み
│  └─────────────────────────────────────┘   │
│  ┌─────────────────────────────────────┐   │
│  │ 哲学・思想          ( 8冊) [共有] [編集]│   │
│  └─────────────────────────────────────┘   │
│                                             │
│                    [+]                      │  ← グループ追加
└─────────────────────────────────────────────┘
```

**コンポーネント:**
- GroupList
- GroupCard (label, count, ShareGroupButton)
- ShareGroupButton（共有状態に応じた見た目の切り替え + ShareGroupDialog の開閉。ホーム画面と共用）
- CreateGroupDialog / EditGroupDialog / DeleteGroupAlertDialog
- ShareGroupDialog（共有確認・共有リンクコピー・共有更新・共有解除）

### 5.7 SCR-004: タグ管理画面

- タグの一覧を件数付きで表示する
- 各タグに編集ボタン・削除ボタンを設置
- 編集ダイアログで label を変更でき、変更時は関連する本の `tags` を一括更新する
- 削除は `DeleteTagAlertDialog` で確認後、タグのドキュメントを削除し、Cloud Functions の `onDeleteTag` が関連する本から label を除去する

**コンポーネント:**
- TagList
- EditTagDialog
- DeleteTagAlertDialog

### 5.8 SCR-005: 設定画面

**セクション:**
- **プロフィール**: 表示名の入力フィールド（共有ページ等で「○○の」と表示される）
- **テーマ**: ライト / ダーク / デバイスに合わせる の 3 択ボタン
- **本の表示**: 「読了済みの本を一覧に表示しない」チェックボックス
- **アカウント**: ログアウトボタン

### 5.9 SCR-007: 共有グループ閲覧画面

**レイアウト:**
```
┌─────────────────────────────────────────────┐
│  [BookPoolContexts ロゴ]   [このアプリを使う] │
├─────────────────────────────────────────────┤
│                                             │
│  📚 ○○の Web開発                        │  ← ownerName + グループ名
│                                             │
│  ┌───┐ ┌───┐ ┌───┐ ┌───┐ ┌───┐           │
│  │📕 │ │📘 │ │📗 │ │📙 │ │📕 │           │
│  │   │ │   │ │   │ │   │ │   │           │
│  │タイトル│タイトル│タイトル│タイトル│タイトル│           │
│  │著者│ │著者│ │著者│ │著者│ │著者│           │
│  │#タグ│ │#タグ│ │#タグ│ │#タグ│ │#タグ│           │
│  └───┘ └───┘ └───┘ └───┘ └───┘           │
│                                             │
└─────────────────────────────────────────────┘
```

**特徴:**
- 認証不要のパブリックページ
- ヘッダーにアプリロゴと「このアプリを使ってみる」リンク（→ `/login`）を表示
- グループ名を見出しとして表示
- カードグリッドで本の表紙画像・タイトル・著者・タグを表示
- メモ・foundBy・location・purchasedBy・読了フラグなどの個人情報は表示しない
- 存在しない `sharedGroupId` の場合は「このページは公開されていません」と表示

**コンポーネント:**
- SharedGroupHeader（ロゴ + CTA リンク）
- SharedBookList / SharedBookCard（表紙・タイトル・著者・タグのみ）

### 5.10 SCR-008: 読みたい本ランキング画面

`useRankingProgress` の結果で以下の 3 状態を分岐表示する。

**状態 A: ランキング未作成**（ドキュメントなし、または確定済みランキングが空）

```
┌─────────────────────────────────────────────┐
│  読みたい本ランキング                        │
├─────────────────────────────────────────────┤
│                   🏆                        │
│  未読の本を 2 択で比べて、読みたい順に        │
│  並べましょう。                              │
│  対象: 未読 12 冊 / 最大 33 回の比較          │
│                                             │
│           [ランキングを作成]                 │
├─────────────────────────────────────────────┤
│  ▸ 除外した本 (2)                           │
└─────────────────────────────────────────────┘
```

**状態 B: 2 択比較画面**（`status === 'sorting'` かつ次の比較がある）

```
┌─────────────────────────────────────────────┐
│  どちらをより読みたい？        [あとで続ける] │
│  ████████░░░░░░░░  12 / 最大 33             │
├──────────────────────┬──────────────────────┤
│  ┌────────────────┐  │  ┌────────────────┐  │
│  │      📕        │  │  │      📘        │  │
│  └────────────────┘  │  └────────────────┘  │
│  タイトルA            │  タイトルB            │
│  著者A                │  著者B                │
│  [ランキングに含めない]│  [ランキングに含めない]│
├──────────────────────┴──────────────────────┤
│  [← 1つ戻る]                  [ソートを破棄] │
└─────────────────────────────────────────────┘
```

- カード全体がボタン。`←` / `→` キーでも選択できる
- 「あとで続ける」はホームに戻るだけ（状態は保存済み）
- 「ソートを破棄」は確認ダイアログを表示する
- 回答・除外・1つ戻るの処理中はカードを無効化し、連打を防ぐ
- モバイルは縦 2 段、`sm:` 以上で横並び

**状態 C: ランキング表示**（確定済みランキングがある）

```
┌─────────────────────────────────────────────┐
│  読みたい本ランキング                        │
│  [ランキングを更新（未追加 3冊）] [作り直す]  │
├─────────────────────────────────────────────┤
│  ⚠ 中断中のソートがあります（12 / 最大 33 問）│
│                        [中断中のソートを再開] │
├─────────────────────────────────────────────┤
│  1  📕 タイトル / 著者                       │
│  2  📘 タイトル / 著者                       │
│  3  📗 タイトル / 著者                       │
├─────────────────────────────────────────────┤
│  ▸ ランキング未追加の本 (3)                  │
│  ▸ 除外した本 (2)              [除外を解除]  │
└─────────────────────────────────────────────┘
```

- `create` モードのソートを中断している場合は、リストの上に「中断中のソートを再開」バナーを表示する。再開を押すと状態 B に切り替わる
- `update` モードは旧ランキングを置き換える前提なので、画面を開くと即座に状態 B に入る
- 読了・削除された本はリストに出さない
- 「作り直す」は確認ダイアログを表示する
- 折りたたみセクションは `details` / `summary` で実装する
- ランキングリストの各行は全体がボタン。タップするとアクションモーダルを開く（FR-RANK-004）

**アクションモーダル（ランキングの本をタップ）**

```
┌──────────────────────────┐
│  ランキング 1 位の本      │
│  📕  タイトル            │
│      著者                │
│  [ソートし直す]          │
│  [読了にする]            │
│  [ランキングから除外]    │
│           [閉じる]       │
└──────────────────────────┘
```

- 「ソートし直す」は確認ダイアログなしでランキングから外し、モーダルを閉じる
- 「ランキングから除外」は確認ダイアログ（`ExcludeFromRankingAlertDialog`）を重ねて表示する
- ソート中は「ソートし直す」「ランキングから除外」を無効化し、理由を文言で添える

**コンポーネント:**
- `RankingEmptyState`
- `ComparisonView` / `ComparisonCard` / `SortProgressBar`
- `RankingList` / `RankingListItem`
- `RankingBookActionModal` / `ExcludeFromRankingAlertDialog`
- `UnrankedBooksSection` / `ExcludedBooksSection`
- `RebuildRankingAlertDialog` / `DiscardSortAlertDialog`（いずれも `Dialog` ベース）

---

## 6. API設計

### 6.1 アーキテクチャ概要

```
┌─────────────────┐     ┌──────────────────┐
│  TanStack Start │     │ Firebase         │
│  (SPA)          │────▶│ Functions (v2)   │
│                 │     │                  │
│  TanStack Query │◀────│                  │
└─────────────────┘     └──────────────────┘
         │                      │
         │                      │
         ▼                      ▼
┌─────────────────┐     ┌──────────────────┐
│ Firebase Auth   │     │ Cloud Firestore  │
│ (Google OAuth)  │     │                  │
└─────────────────┘     └──────────────────┘
```

### 6.2 Firebase Functions エンドポイント

すべてのトリガーは `triggerOnce` ラッパーで冪等性を担保し、リージョンは `asia-northeast1`。スクレイピングを行う関数は `memory: 2GiB`。

#### onCreateBook

| 項目 | 内容 |
|------|------|
| 関数名 | `onCreateBook` |
| タイプ | Firestore onDocumentCreated トリガー |
| トリガーパス | `users/{uid}/books/{bookId}` |

**処理内容:**
1. 作成されたBookの `scrapingStatus` を判定し、`'skipped'` 以外のときだけ `scrapeAndUpdateBook` を呼び出して Amazon 詳細ページをスクレイピング
2. スクレイピング結果で Book を更新（`updatedBy: 'trigger'`）。成否に応じて `scrapingStatus` を `completed` / `failed` に遷移
3. 本の `groups` 配列に含まれる各 group label の `count` をインクリメント
4. 本の `tags` 配列を正規化し、各タグの `count` をインクリメント（未知のタグは `count: 1` で新規作成）
5. 本の `groups` に含まれる label に紐づく `sharedGroups` ドキュメントが存在する場合、`books` 配列を最新状態に再構築する

#### onUpdateBook

| 項目 | 内容 |
|------|------|
| 関数名 | `onUpdateBook` |
| タイプ | Firestore onDocumentUpdated トリガー |
| トリガーパス | `users/{uid}/books/{bookId}` |

**処理内容:**
1. `after.updatedBy === 'trigger'` の更新は連鎖発火防止のためスキップ
2. `scrapingStatus` が `'scraping'` に遷移したときは再フェッチとして `scrapeAndUpdateBook` を実行
3. `groups` の差分を算出し、追加されたラベルの `count` をインクリメント、削除されたラベルの `count` をデクリメント
4. `tags` の差分を算出し、追加タグは count +1（未知のタグは新規作成）、削除タグは count -1（count<=1 ならドキュメント削除）
5. 本の `groups`（変更前・変更後いずれか）に含まれる label に紐づく `sharedGroups` ドキュメントが存在する場合、`books` 配列を最新状態に再構築する
6. `isRead` が `true` に変化した場合、`rankings/current` の `rankedBookIds` / `candidateBookIds` / `excludedBookIds` から該当 ID を取り除く

#### onDeleteBook

| 項目 | 内容 |
|------|------|
| 関数名 | `onDeleteBook` |
| タイプ | Firestore onDocumentDeleted トリガー |
| トリガーパス | `users/{uid}/books/{bookId}` |

**処理内容:**
- 削除された Book の `groups` / `tags` を取り出し、それぞれの count を -1 する
- count<=1 のタグはドキュメント自体を削除する
- 削除された本の `groups` に含まれる label に紐づく `sharedGroups` ドキュメントが存在する場合、`books` 配列を最新状態に再構築する
- `rankings/current` の `rankedBookIds` / `candidateBookIds` / `excludedBookIds` から該当 ID を取り除く

#### onUpdateGroup

| 項目 | 内容 |
|------|------|
| 関数名 | `onUpdateGroup` |
| タイプ | Firestore onDocumentUpdated トリガー |
| トリガーパス | `users/{uid}/groups/{groupId}` |

**処理内容:**
- `label` が変更された場合、該当 `groupId` に紐づく `sharedGroups` ドキュメントの `groupLabel` を同期する

#### onDeleteGroup

| 項目 | 内容 |
|------|------|
| 関数名 | `onDeleteGroup` |
| タイプ | Firestore onDocumentDeleted トリガー |
| トリガーパス | `users/{uid}/groups/{groupId}` |

**処理内容:**
- 削除された group の label を読み出し、ユーザーの全 Book から当該 label を `groups` 配列から除去する
- 削除された group の `groupId` に紐づく `sharedGroups` ドキュメントが存在する場合、そのドキュメントも削除する

#### onDeleteTag

| 項目 | 内容 |
|------|------|
| 関数名 | `onDeleteTag` |
| タイプ | Firestore onDocumentDeleted トリガー |
| トリガーパス | `users/{uid}/tags/{tagId}` |

**処理内容:**
- 削除された tag の label を読み出し、ユーザーの全 Book から当該 label を `tags` 配列から除去する

#### HTTP API（`api`）

| 項目 | 内容 |
|------|------|
| 関数名 | `api` |
| タイプ | HTTPS（Express / express-promise-router） |
| リージョン | `asia-northeast1` |
| メモリ | 2GiB |

**現在のエンドポイント:**
- `POST /health` — ヘルスチェック用のテストエンドポイント

**備考:**
- スクレイピングには puppeteer-core + @sparticuz/chromium を使用する
- 取得できなかったフィールドは null のまま維持する（エラーにはしない）
- Amazon 検索 API（POST /books/search）は廃止

### 6.3 クライアントサイドAPI（Firestore 直接アクセス）

クライアントは Firestore の `onSnapshot` によるリアルタイム購読を中心に実装されている（Operations 層と `useEffect` ベースのカスタムフックで管理）。TanStack Query はインストールされているが、主要なデータ層には使用していない。データ操作は `apps/web/src/infrastructure/firestore/` の Operations 層にカプセル化する。

| 操作 | フック / Operation | 説明 |
|------|--------------------|------|
| 本の一覧購読 | `useBooks` / `subscribeBooksOperation` | 登録日時降順、上限 100 件 |
| 本の一覧（タグ絞り込み）| `subscribeBooksByTagOperation` | `tags` 配列に含むものを購読 |
| 本の一覧（グループ絞り込み）| `subscribeBooksByGroupOperation` | `groups` 配列に含むものを購読 |
| 本の作成 | `useCreateBookMutation` / `createBookOperation` | `scrapingStatus` 決定はフック側 |
| 本の更新 | `useUpdateBookMutation` / `updateBookOperation` | `updatedBy: 'user'` を付与 |
| 本の再フェッチ | `useRefetchBookMutation` | `scrapingStatus` を `'scraping'` に更新 |
| 本の削除 | `useDeleteBookMutation` | count 同期は `onDeleteBook` トリガーが担当 |
| グループ一覧購読 | `useGroups` | 全件取得 |
| グループ作成／更新／削除 | `features/groups/hooks` | label ベース管理 |
| タグ一覧購読 | `useTags` | 全件取得 |
| タグ編集／削除 | `features/tags/hooks` | 作成はトリガー経由のみ |
| 共有グループ作成 | `useCreateSharedGroupMutation` / `createSharedGroupOperation` | Firestore に直接書き込み。グループの本を取得しスナップショットを作成 |
| 共有グループ解除 | `useDeleteSharedGroupMutation` / `deleteSharedGroupOperation` | Firestore から直接削除 |
| 共有グループ取得 | `useSharedGroup` / `getSharedGroupOperation` | Firestore から直接読み取り（認証不要） |
| 共有状態の購読 | `useSharedGroups` / `subscribeSharedGroupsOperation` | 自分が作成した共有グループ一覧をリアルタイム購読 |
| ランキング購読 | `useRanking` / `subscribeRankingOperation` | `users/{uid}/rankings/current` を購読。未作成なら `null` |
| 未読本の全件購読 | `useUnreadBooks` / `subscribeUnreadBooksOperation` | `where('isRead','==',false)` のみ。`limit` なしのためランキング画面でのみ使用 |
| ランキングの派生値計算 | `useRankingProgress` | 削除・読了・除外を除いた候補でソート進捗を再計算。状態を持たない |
| ソート開始 | `useStartRankingMutation` | `startCreate` / `startUpdate`。未作成なら `setDoc`、既存なら `updateDoc` |
| 2択の回答 | `useAnswerComparisonMutation` | 次の進捗をローカル計算し、完了なら回答と確定を 1 回の `updateDoc` にまとめる |
| 1つ戻る | `useUndoComparisonMutation` | `decisions` の末尾を `arrayRemove` |
| 除外／除外解除 | `useExcludeBookMutation` / `useUnexcludeBookMutation` | 解除は `status === 'idle'` のときのみ |
| 読了にする | `useMarkBookAsReadMutation` | `isRead` のみを更新。ランキング配列からの除去は `onUpdateBook` に任せる |
| ソート破棄 | `useDiscardSortMutation` | `rankedBookIds` は保持する |

**ソートエンジン（`features/ranking/utils/sortEngine.ts`）:**

React / Firestore に依存しない純粋関数として実装し、Vitest でテストする（`pnpm --filter web test`）。

| 関数 | 説明 |
|------|------|
| `computeSortProgress(input)` | 回答ログから次の 2 択または確定順序を再計算する。決定的なので同じ入力なら常に同じ 2 択を返す |
| `estimateMaxComparisons(mode, candidateCount, baseCount)` | 最悪比較回数。`create` はマージソートの式、`update` は二分挿入の累積和 |

---

## 7. 技術スタック

### 7.1 フロントエンド

| 技術 | 用途 |
|------|------|
| TanStack Start | フルスタックReactフレームワーク（SPAモード） |
| TanStack Router | 型安全なファイルベースルーティング（`/_authed` レイアウトによる認証ガード） |
| TypeScript | 型安全な開発 |
| Tailwind CSS | ユーティリティファースト CSS |
| shadcn/ui | 再利用 UI コンポーネント（Dialog / Sidebar / AlertDialog など） |
| React Hook Form | フォーム状態管理 |
| Zod | スキーマバリデーション |
| sonner | トースト通知 |
| lucide-react | アイコン |
| Firebase SDK (web) | Firestore / Auth のクライアント SDK |
| dayjs | 日付操作ライブラリ |
| Vite | ビルドツール（TanStack Start 内蔵） |
| Service Worker（PWA）| インストール可能な PWA 対応 |

### 7.2 バックエンド / インフラ

| 技術 | 用途 |
|------|------|
| Firebase Authentication | ユーザー認証（Google OAuth） |
| Cloud Firestore | NoSQL データベース（`onSnapshot` によるリアルタイム同期） |
| Firebase Functions v2 | サーバーレス関数（Firestore トリガー、HTTPS API）、Node.js 22 ランタイム |
| puppeteer-core + @sparticuz/chromium | Cloud Functions 上での Amazon 詳細ページのスクレイピング |
| express + express-promise-router | HTTPS API ルーティング |
| express-validator | リクエストバリデーション |
| Firebase Hosting | 静的ホスティング + CDN |

### 7.3 開発ツール

| ツール | 用途 |
|--------|------|
| pnpm | パッケージマネージャー |
| Turborepo | モノレポタスクランナー |
| Biome | コード品質・フォーマット（Lint + Format） |
| tsup | Cloud Functions ビルドツール |
| Vitest | ユニットテスト |
| GitHub Actions | CI/CD |
| Firebase Emulator Suite | ローカル開発環境 |

### 7.4 モノレポ構成

pnpm workspace によるモノレポ構成。

```
bookpoolcontexts/
├── apps/
│   ├── web/                               # フロントエンド（TanStack Start SPA）
│   │   └── src/
│   │       ├── routes/
│   │       │   ├── __root.tsx
│   │       │   ├── login.tsx              # /login
│   │       │   ├── _authed.tsx            # 認証ガード用レイアウト
│   │       │   ├── shared/
│   │       │   │   └── $sharedGroupId.tsx # /shared/$sharedGroupId（認証不要）
│   │       │   └── _authed/
│   │       │       ├── index.tsx          # / (ホーム)
│   │       │       ├── groups.tsx         # /groups
│   │       │       ├── tags.tsx           # /tags
│   │       │       ├── settings.tsx       # /settings
│   │       │       └── ranking.tsx        # /ranking
│   │       ├── features/
│   │       │   ├── books/
│   │       │   │   ├── components/        # BookList, BookCard, BookRegistrationModal, BookEditModal, DeleteBookAlertDialog
│   │       │   │   ├── hooks/              # useBooks, useCreateBookMutation, useUpdateBookMutation, useDeleteBookMutation, useRefetchBookMutation
│   │       │   │   ├── schemas/            # bookRegistrationSchema / bookEditSchema (Zod)
│   │       │   │   └── utils/              # parseAmazonHtml
│   │       │   ├── groups/                  # GroupList, GroupCheckboxList, GroupSelectDropdown, CreateGroupDialog, EditGroupDialog, DeleteGroupAlertDialog, ShareGroupDialog, useGroups
│   │       │   ├── ranking/
│   │       │   │   ├── components/        # ComparisonView, ComparisonCard, SortProgressBar, RankingList, RankingListItem, UnrankedBooksSection, ExcludedBooksSection, RankingEmptyState, RebuildRankingAlertDialog, DiscardSortAlertDialog, RankingBookActionModal, ExcludeFromRankingAlertDialog
│   │       │   │   ├── hooks/              # useRanking, useUnreadBooks, useRankingProgress, useStartRankingMutation, useAnswerComparisonMutation, useUndoComparisonMutation, useExcludeBookMutation, useUnexcludeBookMutation, useDiscardSortMutation, useMarkBookAsReadMutation, useRemoveFromRankingMutation
│   │       │   │   └── utils/              # sortEngine（マージソート / 二分挿入の純粋関数）+ sortEngine.test.ts
│   │       │   ├── shared/                  # SharedBookList, SharedBookCard, SharedGroupHeader, useSharedGroup
│   │       │   └── tags/                    # TagList, TagSuggestionDropdown, EditTagDialog, DeleteTagAlertDialog, useTags, useRecentTags
│   │       ├── components/                  # 共通コンポーネント（SideNav, Header, Footer, AppLogo, ui/）
│   │       ├── hooks/                       # useHideReadBooks, useThemeMode, useKeyboardShortcut, useDisclosure, usePWAInstall, useServiceWorker, use-mobile など
│   │       ├── infrastructure/
│   │       │   └── firestore/               # books.ts, groups.ts, rankings.ts, tags.ts, users.ts（Operations 層）
│   │       ├── providers/
│   │       │   └── FirebaseAuthProvider.tsx
│   │       ├── lib/
│   │       │   └── firebase.ts              # Firebase 初期化
│   │       └── utils/
│   │           ├── array.ts                 # 配列ユーティリティ
│   │           ├── convertDate.ts           # Timestamp → Date 変換
│   │           └── errorMessage.ts          # エラーメッセージ整形
│   └── functions/                           # Firebase Functions v2
│       └── src/
│           ├── index.ts                     # エクスポート集約
│           ├── router.ts                    # Express ルーター
│           ├── triggers/
│           │   ├── onCreateBook.ts
│           │   ├── onUpdateBook.ts
│           │   ├── onDeleteBook.ts
│           │   ├── onUpdateGroup.ts
│           │   ├── onDeleteGroup.ts
│           │   └── onDeleteTag.ts
│           ├── services/
│           │   └── scrapeBook.ts
│           ├── api/
│           │   └── health/test.ts
│           ├── infrastructure/
│           │   └── firestore/               # books, groups, rankings, tags, sharedGroups の Admin SDK Operations
│           ├── lib/
│           │   ├── amazon.ts                # Amazon スクレイピング
│           │   └── firebase.ts
│           ├── config/firebase.ts
│           ├── middleware/auth.ts
│           └── utils/
│               ├── convertDate.ts           # Timestamp → Date 変換
│               ├── ogp.ts                   # OGP情報取得ユーティリティ
│               └── triggerOnce.ts           # 冪等性担保
├── packages/
│   └── common/                              # 共通型定義（@bookpoolcontexts/common）
│       └── src/
│           ├── entities/
│           │   ├── Auth.ts
│           │   ├── Book.ts
│           │   ├── Group.ts
│           │   ├── Ranking.ts
│           │   ├── SharedGroup.ts
│           │   ├── Tag.ts
│           │   └── User.ts
│           └── utils/                       # normalizeTagLabel など
├── firebase.json
├── firestore.rules
├── pnpm-workspace.yaml
└── package.json
```

パスエイリアスは `@/` を使用する（`#/` は禁止）。

---

## 8. セキュリティ設計

### 8.1 Firestoreセキュリティルール

各コレクションに対してスキーマバリデーション関数を用意し、`size()` / 型 / 必須フィールド の過不足をチェックする。Book は `updatedBy == 'user'` のみ許可し、`tags` サブコレクションは `create` を禁止する（Cloud Functions が Admin SDK で作成するため）。

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function requestData() { return request.resource.data; }
    function isSignedIn() { return request.auth.uid != null; }
    function isUser(userId) { return request.auth.uid == userId; }

    function isValidBookSchema(d) {
      return d.size() == 16
        && 'amazonUrl' in d && d.amazonUrl is string
        && 'author' in d && (d.author is string || d.author == null)
        && 'coverImageUrl' in d && (d.coverImageUrl is string || d.coverImageUrl == null)
        && 'createdAt' in d && d.createdAt is timestamp
        && 'foundBy' in d && d.foundBy is string
        && 'groups' in d && d.groups is list
        && 'isRead' in d && d.isRead is bool
        && 'location' in d && d.location is string
        && 'note' in d && d.note is string
        && 'pages' in d && (d.pages is number || d.pages == null)
        && 'purchasedBy' in d && d.purchasedBy is list
        && 'scrapingStatus' in d && d.scrapingStatus is string
        && 'tags' in d && d.tags is list
        && 'title' in d && (d.title is string || d.title == null)
        && 'updatedAt' in d && d.updatedAt is timestamp
        && 'updatedBy' in d && d.updatedBy == 'user';
    }

    // Group / Tag / User のスキーマバリデーションも size()・各フィールド型を検証

    match /users/{userId} {
      allow read: if isSignedIn() && isUser(userId);
      allow create, update: if isSignedIn() && isUser(userId) && isValidUserSchema(requestData());

      match /books/{bookId} {
        allow read: if isSignedIn() && isUser(userId);
        allow create, update: if isSignedIn() && isUser(userId) && isValidBookSchema(requestData());
        allow delete: if isSignedIn() && isUser(userId);
      }

      match /groups/{groupId} {
        allow read: if isSignedIn() && isUser(userId);
        allow create, update: if isSignedIn() && isUser(userId) && isValidGroupSchema(requestData());
        allow delete: if isSignedIn() && isUser(userId);
      }

      match /tags/{tagId} {
        allow read: if isSignedIn() && isUser(userId);
        allow update: if isSignedIn() && isUser(userId) && isValidTagSchema(requestData());
        allow delete: if isSignedIn() && isUser(userId);
        // create は Cloud Functions（Admin SDK）のみ許可
      }

      match /rankings/{rankingId} {
        allow read: if isSignedIn() && isUser(userId);
        allow create, update: if isSignedIn() && isUser(userId) && isValidRankingSchema(requestData());
        allow delete: if isSignedIn() && isUser(userId);
      }
    }

    match /sharedGroups/{sharedGroupId} {
      allow read: if true;  // 認証不要でパブリック読み取り可能
      allow create: if isSignedIn() && requestData().uid == request.auth.uid && isValidSharedGroupSchema(requestData());
      allow delete: if isSignedIn() && resource.data.uid == request.auth.uid;
      // update は Cloud Functions（Admin SDK）のみ許可
    }
  }
}
```

> ℹ️ `isValid*Schema` はいずれも `size()` でフィールド数を固定し、過不足のある書き込みを拒否する。`update` 操作では `request.resource.data` にマージ後のドキュメント全体が入る（[公式ドキュメント](https://firebase.google.com/docs/firestore/security/rules-conditions)）ため、部分更新でも `size()` の検証が成立する。

### 8.2 入力値検証

**クライアントサイド（Zod）:**

登録フォームと編集フォームでスキーマを分けている。登録フォームでは `amazonUrl` または `amazonHtml` のいずれかが入力されていることを `refine` で保証する。

```typescript
import { z } from 'zod'

export const bookRegistrationSchema = z
  .object({
    amazonUrl: z.string().default(''),
    amazonHtml: z.string().default(''),
    tags: z.array(z.string().max(50)).max(10).default([]),
    foundBy: z.string().max(500).default(''),
    location: z.string().max(200).default(''),
    purchasedBy: z.array(z.string()).default([]),
    groups: z.array(z.string()).default([]),
    note: z.string().max(2000).default(''),
    isRead: z.boolean().default(false),
  })
  .refine(
    (d) => d.amazonUrl.trim() !== '' || d.amazonHtml.trim() !== '',
    { message: 'AmazonのURLまたはHTMLのいずれかを入力してください', path: ['amazonUrl'] },
  )
  .refine(
    (d) => {
      if (d.amazonUrl.trim() === '') return true
      try { new URL(d.amazonUrl); return true } catch { return false }
    },
    { message: '有効なURLを入力してください', path: ['amazonUrl'] },
  )

export const bookEditSchema = z.object({
  tags: z.array(z.string().max(50)).max(10).default([]),
  foundBy: z.string().max(500).default(''),
  location: z.string().max(200).default(''),
  purchasedBy: z.array(z.string()).default([]),
  groups: z.array(z.string()).default([]),
  note: z.string().max(2000).default(''),
  isRead: z.boolean().default(false),
})

export const groupSchema = z.object({
  label: z.string().min(1).max(100),
})
```

---

## 9. 開発計画

### 9.1 Phase 1: MVP（4週間）

| 週 | タスク | 成果物 |
|----|--------|--------|
| Week 1 | 環境構築、Firebase設定、認証実装 | ログイン機能、Firestore接続、TanStack Start初期設定 |
| Week 2 | 本のCRUD、一覧画面実装 | 本の登録/編集/削除/一覧表示、TanStack Query統合 |
| Week 3 | グループ・タグ機能、フィルタリング実装 | グループCRUD、タグフィルタ、グループビュー |
| Week 4 | UI/UX改善、読了フラグ、テスト、デプロイ | 本番環境リリース |

### 9.2 Phase 2: 機能拡張（将来）

| 優先度 | 機能 | 概要 |
|--------|------|------|
| 高 | 読書ログ | 読了した本に感想やレビューを記録する機能 |
| 中 | 並び替え | 登録日時以外のソート（タイトル順、著者順、ページ数順） |
| 中 | 検索機能 | タイトル・著者によるテキスト検索 |
| 低 | 読書統計 | 月間読了数、ジャンル別の読書傾向をグラフ表示 |
| 低 | 共有機能 | 読みたい本リストを他のユーザーと共有 |
| 低 | ISBNバーコード読み取り | カメラでバーコードをスキャンして本を登録 |

### 9.3 リリース基準

- [ ] 全機能要件（FR-*）の実装完了
- [ ] 主要画面のE2Eテスト合格
- [ ] パフォーマンス目標値の達成（Lighthouse スコア 90+）
- [ ] セキュリティレビュー完了

---

## 10. 付録

### 10.1 環境変数

**`.env.local`（開発環境）:**
```env
VITE_FIREBASE_API_KEY=xxx
VITE_FIREBASE_AUTH_DOMAIN=xxx.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=xxx
VITE_FIREBASE_STORAGE_BUCKET=xxx.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=xxx
VITE_FIREBASE_APP_ID=xxx
```

### 10.2 コスト概算

| サービス | 無料枠 | 超過時料金 |
|---------|--------|-----------|
| Firestore | 1GB保存、50K読み取り/日 | $0.18/100K読み取り |
| Firebase Functions | 200万呼び出し/月 | $0.40/100万呼び出し |
| Firebase Hosting | 10GB保存、360MB/日転送 | $0.026/GB |

**月間コスト試算（1,000ユーザー、各100冊登録）:**
- Firestore: 無料枠内
- Functions: 無料枠内
- 合計: 無料枠内で運用可能

### 10.3 改訂履歴

| 日付 | バージョン | 変更内容 | 担当者 |
|------|-----------|---------|--------|
| 2026-04-07 | 1.0 | 初版作成 | - |
| 2026-04-08 | 1.1 | 本の登録フローをAmazon検索方式からURL直接入力方式に変更。title/author/coverImageUrl/pagesはクライアントからnullで登録し、onCreateBookトリガーで自動取得する方式に変更。Amazon検索API廃止 | - |
| 2026-04-11 | 1.2 | 実装に合わせて全面更新。Book に `scrapingStatus` / `updatedBy` 追加、HTML 直接入力フォールバック、再フェッチ機能、`onUpdateBook` / `onDeleteBook` / `onDeleteGroup` / `onDeleteTag` トリガー、タグ管理画面、設定画面（テーマ／読了非表示）、PWA 対応、キーボードショートカット、モノレポ構成・フィールド命名（`bookId` / `tagId` / `groupId`）、Firestore スキーマバリデーションルールを追記 | - |
| 2026-06-15 | 1.3 | グループ共有機能（FR-SHARE-001〜004）を追加。`sharedGroups` トップレベルコレクション、共有リンク生成・閲覧・自動同期・解除機能、`onUpdateGroup` トリガー新設、既存トリガーに共有グループ同期処理を追加、公開ページ（`/shared/{sharedGroupId}`）、Firestore セキュリティルール追加 | - |
| 2026-09-24 | 1.4 | 実態との乖離を修正。開発ツールを ESLint+Prettier → Biome に変更、Turborepo・tsup・dayjs・express-validator を追記、Functions ランタイムを Node.js 22 に明記、Firestore ルールの sharedGroups を実態（クライアント create/delete 可能）に修正、`normalizeTagLabel` の説明を Unicode NFC 正規化に修正、ファイル構成に `onUpdateGroup.ts`・`ogp.ts`・`convertDate.ts`・`array.ts`・`errorMessage.ts`・`GroupCheckboxList`・`useRecentTags` 等を追加、未実装の `api/sharedGroups/` を削除 | - |
| 2026-10-14 | 1.5 | 読みたい本ランキング機能（FR-RANK-001〜003）を追加。`rankings` サブコレクション（ドキュメントID固定 `current`）、回答ログ + 再計算方式のソートエンジン（create はマージソート、update は二分挿入）、SCR-008 ランキング画面、`features/ranking/`（コンポーネント 10 / フック 9 / sortEngine + Vitest テスト 33 件）、`subscribeUnreadBooksOperation`、Firestore セキュリティルール追加。`arrayUnion` の深い重複排除に対応し回答と確定を 1 回の `updateDoc` にまとめる設計、update の最大比較回数を累積和 `Σ⌈log₂(n+i)⌉` に修正、除外解除は `idle` 時のみ許可 | - |
| 2026-10-16 | 1.6 | 読了・削除した本をランキングのデータからも取り除くようにした（Issue #3）。`onUpdateBook`（`isRead` が `true` に変化）と `onDeleteBook` に `rankings/current` の同期処理を追加し、`UpdateRankingDtoFromAdmin` と `apps/functions` 側の rankings Operations を新設。`FieldValue.arrayRemove` は残りの要素の順序を保つためランキングの順位は崩れない | - |
| 2026-11-06 | 1.7 | ランキングの本を 1 冊だけソートし直せるようにした（FR-RANK-004）。アクションモーダルに「ソートし直す」を追加し、`useRemoveFromRankingMutation` で `rankedBookIds` から当該 ID のみを取り除く。永続除外（`excludedBookIds`）とは別扱いで、取り除いた本は「ランキング未追加の本」に戻り既存の「ランキングを更新」の二分挿入ソートで順位を決め直す。専用のソート経路を作らないのは更新フローと処理が同一のため | - |
| 2026-12-05 | 1.8 | アプリのトンマナを「読了のC」ロゴ（氷の青）に統一。`apps/web/src/styles.css` のデザイントークンをロゴ 3 色（地 `#10131A` / 文字 `#E8EEF6` / 読了チェック `#5EC8F8`）由来の色相だけで組み直し、ダークは `--background` と `--primary` がロゴ色と完全一致。ライトは `text-primary` のコントラスト確保のため同一色相で明度を落とした `oklch(0.55 0.11 230.446)` を採用。ヘッダーとログイン画面に `AppLogo` を配置。スターター残骸（About 画面 SCR-006、TanStack Query デモ、未使用の `ThemeToggle`、未使用の `--line`）を削除 | - |

---

**— 以上 —**
