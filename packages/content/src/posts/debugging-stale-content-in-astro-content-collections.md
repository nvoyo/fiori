---
title: "A few things that tripped me up while building with Astro"
description: "Why Astro kept showing old content after a rebuild"
pubDate: "2026-12-31"
tags: [Astro, Web Development]
heroImage: "../../../../apps/web/src/assets/blog/astro-content-layer.webp"
translations:
  zh:
    title: "魔改了 Astro 的内容加载器，重新构建还是旧正文"
    description: "为什么 Astro 重新构建后显示的还是旧内容"
  ja:
    title: "Astro を作っていてハマっ たことあれこれ"
    description: "Astro で再ビルドしても古い内容が表示されていた理由"
---

While reviewing how Fiori handles blog posts in multiple languages, I tried to reproduce [an old bug](https://github.com/nvoyo/fiori/commit/f79af51). I used a post I’d written in English and Chinese but hadn’t translated into Japanese. The Japanese page had no body text, but its URL still showed up in the sitemap.

In a copy of the project, I rolled back the content loader and the sitemap code to `207e135`, just before the fix. Sure enough, I could reproduce both problems. I switched back to `571f18c` and rebuilt. The Japanese URL was gone from the sitemap, but the body was still blank.

Fiori lets you read the original English post without switching the site’s menus and navigation to English. So `/ja/blog/only-en-zh/` should exist. We just don’t want to tell search engines it’s a Japanese translation.

After that second build, I should’ve been able to find the words “English source” on the page. Here’s the entire test post, `only-en-zh.md`, minus the frontmatter:

<pre><code class="language-markdown">&lt;!-- locale:en --&gt;

English source

&lt;!-- locale:zh --&gt;

中文正文
</code></pre>

The loader splits the Markdown file at those comments and writes three entries to Astro’s `blog` collection: `en/only-en-zh`, `zh/only-en-zh`, and `ja/only-en-zh`. For the Japanese page, the old code boiled down to this:

```ts
sections.get("ja") ?? sections.get("__default__") ?? body
```

`__default__` is a bit of a misnomer. It means “whatever comes before the first comment.” If you start typing in English and put <code>&lt;!-- locale:zh --&gt;</code> where the Chinese starts, that works out fine. If you go to the trouble of labeling the English section with <code>&lt;!-- locale:en --&gt;</code>, as I did here, all you get back is whitespace.

The fix was to look for the site’s default language first, in this case `en`:

```ts
const defaultBody =
  sections.get(defaultLocale) ?? sections.get("__default__") ?? body;
const localeBody = sections.get(locale) ?? defaultBody;
```

## What carried over between builds?

I’d bypassed Turbo and run `astro build` directly from `apps/web`. I pointed `--outDir` at a fresh directory each time and checked `ja/blog/only-en-zh/index.html` in that directory. I didn’t need a browser to check the output.

One file lives outside the build directory, though:

```text
apps/web/node_modules/.astro/data-store.json
```

I moved it out of the way and rebuilt with the new code. There was the English text. Then I kept the `data-store.json` from that build and switched back to the old code.

| Code | `data-store.json` from | Body on the Japanese page | Japanese URL in sitemap? |
| --- | --- | --- | --- |
| Old | No existing file | Blank | Yes |
| New | Old code | Blank | No |
| New | No existing file | English | No |
| Old | New code | English | Yes |

That last row narrowed it down. If I’d stopped at the second row, I might have blamed the fallback logic. But here was the old code, which I knew couldn’t find the English section, producing a page in English. Whichever version ran first got to pick the body text for both builds.

The sitemap made sense, too. `apps/web/config/sitemap-i18n.mjs` reads the Markdown files directly and looks for language markers in the body. The post template gets its entries from `getCollection("blog")`. Only one of the two reads from the store.

## `store.set()` returned `false`

[Astro keeps its data store around between builds](https://astro.build/blog/content-layer-deep-dive/). But on every build, Fiori’s loader walks the posts directory, reads each file, splits it by language, renders the Markdown, and calls `store.set()`. Why didn’t that overwrite the old entry?

I was running Astro 7.4.14. Here’s what I found in `scopedStore()` in `node_modules/astro/dist/content/mutable-data-store.js`:

```js
if (digest) {
  const existing = this.get(collectionName, id);
  if (existing && existing.digest === digest && existing.filePath === filePath) {
    return false;
  }
}
```

And here’s how we calculated the `digest` we passed in, over in `apps/web/src/lib/content/loader.ts`:

```ts
const contents = await fs.readFile(filePath, "utf-8");
// ...
const digest = generateDigest(contents);
```

We were hashing the entire Markdown file, exactly as it was on disk. Between builds I’d changed the TypeScript, but I hadn’t touched the post. The store already had an entry for `ja/only-en-zh`. Same path, same digest. One version of `rendered.html` had a whole paragraph of English and the other was empty, but `store.set()` returned `false` before it ever looked at the HTML.

To check, I left the sitemap code and page template alone and switched just the line that picked the body text. This time I logged the return value of `store.set()`, which we’d been ignoring. I ran the old version first, then the new one. Here’s the log for `ja/only-en-zh` on the second build:

```json
{
  "digest": "0edba41366558950",
  "prev": "0edba41366558950",
  "rendered": "<p>English source</p>",
  "changed": false,
  "saved": ""
}
```

`rendered` is the HTML the loader just generated. `changed` is what `store.set()` returned, and `saved` is the HTML I got back from `store.get(id)` immediately afterward.

There’s an even easier way to check. I put back the old data store with the blank entry, kept the new loader, and **added a single newline at the end of the Markdown file**. That’s after the Chinese text. I didn’t touch the English section.

```json
{
  "digest": "f8f036bfe69385ee",
  "prev": "0edba41366558950",
  "rendered": "<p>English source</p>",
  "changed": true,
  "saved": "<p>English source</p>"
}
```

Same English paragraph both times. This time the file had a different digest, so the write went through.

## What to do about it

If you’ve just switched branches in Fiori and want to see what the page should look like, move `apps/web/node_modules/.astro/data-store.json` out of the way and rebuild. Pointing the build at a new output directory won’t help.

There’s a simple change you can make to the loader, too. [The `digest` field is optional](https://docs.astro.build/en/reference/content-loader-reference/#dataentrydigest). I kept passing it to `render()` but left it out of the call to `store.set()`. With the original Markdown file and the old data store, the English paragraph showed up. The trade-off is that the store can no longer skip the write when nothing’s changed.

To keep that check, you can include a version number for the language-splitting logic in the digest:

```diff
- const digest = generateDigest(contents);
+ const digest = generateDigest({ version: 2, contents });
```

Starting with the old data store, I ran two builds back-to-back. On the first, `set()` returned `true` and the English paragraph replaced the blank body. I changed nothing and ran it again. This time `set()` returned `false`, and the paragraph was still there. That’s a write we actually wanted to skip.

I’ve only tried these two changes in a copy of the project. Adding a version number is a one-line fix, but whoever changes the fallback rules next has to remember to bump that `2`. And by the time Fiori calls `store.set()`, it’s already rendered the Markdown. I haven’t measured how much build time skipping the write actually saves.

<!-- locale:zh -->

整理 Fiori 的多语言博客时，我想复现一下[之前修过的一个问题](https://github.com/nvoyo/fiori/commit/f79af51)。用一篇只有英文和中文的文章来测，生成的日文页正文是空的，sitemap 里却有地址

我在项目副本里把加载器和生成 sitemap 的代码换成了修复前的版本（`207e135`）。两个问题都能复现。换回新版（`571f18c`）再构建，sitemap 里的日文地址没了，正文还是空的

这里有个容易误会的地方。Fiori 允许读者在日文界面里看英文原文，所以 `/ja/blog/only-en-zh/` 这个页面得留着，只是不把它当成日文译本提交给搜索引擎。按说第二次构建完，在这个页面里应该能找到一段英文，我用来测试的 `only-en-zh.md` 去掉 frontmatter 就这么几行：

<pre><code class="language-markdown">&lt;!-- locale:en --&gt;

English source

&lt;!-- locale:zh --&gt;

中文正文
</code></pre>

一份 Markdown 按注释拆开，往 Astro 的 `blog` 集合里写三条记录，ID 分别是 `en/only-en-zh`、`zh/only-en-zh` 和 `ja/only-en-zh`。旧版取日文正文的逻辑相当于：

```ts
sections.get("ja") ?? sections.get("__default__") ?? body
```

`__default__` 这个名字起得不太好。它指的是第一条注释前面的文字。如果开头直接写英文，写完再标 <code>&lt;!-- locale:zh --&gt;</code>，这样取刚好没问题。像测试文章这样，特意给英文也标上 <code>&lt;!-- locale:en --&gt;</code>，取到的反而是空白。

后来改成了先找默认语言，也就是这里的 `en`：

```ts
const defaultBody =
  sections.get(defaultLocale) ?? sections.get("__default__") ?? body;
const localeBody = sections.get(locale) ?? defaultBody;
```

## 两次构建之间留下了什么

做对照时我没走 Turbo，直接在 `apps/web` 下跑的 `astro build`。每次用 `--outDir` 指定一个新目录，查的也是里面的 `ja/blog/only-en-zh/index.html`，不用开浏览器。

有一个文件不在输出目录里：

```text
apps/web/node_modules/.astro/data-store.json
```

把它挪走，用新版再构建一次，英文就出来了。接着保留这次生成的 `data-store.json`，把代码换回旧版。结果如下：

| 这次用的代码 | 沿用哪个版本的 `data-store.json` | 日文页正文 | sitemap 里有日文地址吗 |
| --- | --- | --- | --- |
| 旧版 | 无 | 空白 | 有 |
| 新版 | 旧版 | 空白 | 无 |
| 新版 | 无 | 英文 | 无 |
| 旧版 | 新版 | 英文 | 有 |

最后一行挺有用。单看第二行，还可能是回退逻辑没修好。但现在连明知道取不到英文的旧代码，都能构建出带英文的页面。这几次测试里，先用哪个版本构建，后来看到的就一直是那个版本的正文。

至于 sitemap，它在 `apps/web/config/sitemap-i18n.mjs` 里自己读 Markdown，找正文里的语言标记。文章页用的却是 `getCollection("blog")` 取出来的条目。两边读的地方不同，难怪换了代码只有一边生效。

## `store.set()` 返回了 `false`

Astro 的[内容存储会保留到下一次构建](https://astro.build/blog/content-layer-deep-dive/)。不过 Fiori 的加载器每次都会遍历一遍文章目录，读文件、拆正文、渲染，再调 `store.set()`。旧条目怎么没被覆盖掉？

在这次用的 Astro 7.4.14 里，`node_modules/astro/dist/content/mutable-data-store.js` 的 `scopedStore()` 有这么几行：

```js
if (digest) {
  const existing = this.get(collectionName, id);
  if (existing && existing.digest === digest && existing.filePath === filePath) {
    return false;
  }
}
```

再看我们自己在 `apps/web/src/lib/content/loader.ts` 里传的 `digest`：

```ts
const contents = await fs.readFile(filePath, "utf-8");
// ...
const digest = generateDigest(contents);
```

算摘要用的是整份 Markdown 的原文。两次构建之间我只改了 TypeScript，文章一个字都没改。对于 `ja/only-en-zh`，旧条目找得到，文件路径相同，摘要也相同。至于这次传进去的 `rendered.html` 和上次差了整段英文，执行到 `return false` 时压根没比较过。

后来为了确认这一点，我把 sitemap 和页面模板都固定在同一个版本，只切换取正文的那行代码。这次还把 `store.set()` 的返回值打了出来，原来的代码没接这个返回值。下面是先跑旧写法、再跑新写法时，第二次构建里 `ja/only-en-zh` 这一条的日志：

```json
{
  "digest": "0edba41366558950",
  "prev": "0edba41366558950",
  "rendered": "<p>English source</p>",
  "changed": false,
  "saved": ""
}
```

`rendered` 是刚渲染好的 HTML，`changed` 是 `store.set()` 的返回值，`saved` 是紧接着用 `store.get(id)` 读回来的 HTML。

还有个更省事的验证办法。我放回那份存着空白正文的旧数据，用新加载器，**只在 Markdown 末尾多加了一个换行**。注意，加在中文正文后面，英文那一段没碰。

```json
{
  "digest": "f8f036bfe69385ee",
  "prev": "0edba41366558950",
  "rendered": "<p>English source</p>",
  "changed": true,
  "saved": "<p>English source</p>"
}
```

两次渲染出来的英文完全一样。这回文件摘要变了，写进去了。

## 怎么处理

如果只是本地切了分支，想确认页面该长什么样，在仓库根目录把 `apps/web/node_modules/.astro/data-store.json` 移到别处再构建就行。只换 `dist` 目录没用。

加载器里还有个更简单的改法。[`digest` 是选填的](https://docs.astro.build/zh-cn/reference/content-loader-reference/#dataentrydigest)。我试过保留传给 `render()` 的 `digest`，只去掉 `store.set()` 参数里的那一个。再用原来那篇文章和旧存储构建，英文也能正常写进去。代价是以后即使文章没变，写入时也不会再走上面那条捷径。

如果想保留这个判断，可以把分段规则的版本也算进去：

```diff
- const digest = generateDigest(contents);
+ const digest = generateDigest({ version: 2, contents });
```

从那份旧存储开始，连续构建两次。第一次跑新版，`set()` 返回 `true`，把空白换成了英文。接着什么也不改再跑一次，返回 `false`，页面上仍然有英文。这次跳过写入就没问题了。

这两种改法都只在副本里试过。加版本号只需要改一行，不过以后谁再改回退规则，得记得回来改这个 `2`。而 Fiori 现在连 Markdown 都已经渲染完了才调 `store.set()`。至于保留这项判断究竟能省多少构建时间，我还没测过

<!-- locale:ja -->

Fiori のブログの多言語対応を見直していて、[以前直した不具合](https://github.com/nvoyo/fiori/commit/f79af51)を改めて再現してみました。英語と中国語の本文しかない記事をビルドすると、日本語版のページは本文が空なのに、サイトマップには日本語版の URL が載ってしまう、というものです。

プロジェクトを別のディレクトリにコピーして、コンテンツローダーとサイトマップの生成処理を修正前の `207e135` に戻すと、どちらも再現しました。ところが、修正後の `571f18c` に戻してもう一度ビルドすると、サイトマップから日本語版の URL は消えたのに、本文は空のままです。

そもそも、日本語訳がないのになぜ日本語版のページを作るのかというと、Fiori ではメニューなどの表示は日本語のまま、英語の原文を読めるようにしているからです。なので `/ja/blog/only-en-zh/` は必要です。ただ、検索エンジンに日本語訳として知らせる必要はありません。

2 回目のビルドで、このページに `English source` と表示されるはずでした。テストに使った `only-en-zh.md` は、フロントマターを除くとこれだけです。

<pre><code class="language-markdown">&lt;!-- locale:en --&gt;

English source

&lt;!-- locale:zh --&gt;

中文正文
</code></pre>

ローダーはこのコメントを目印に Markdown を分割し、Astro の `blog` コレクションに `en/only-en-zh`、`zh/only-en-zh`、`ja/only-en-zh` の 3 件を登録します。修正前の処理を日本語版に当てはめると、こうなります。

```ts
sections.get("ja") ?? sections.get("__default__") ?? body
```

`__default__` という名前が紛らわしいですね。ここに入るのは、最初のコメントより前に書いた文章です。いきなり英語で書き始めて、中国語に切り替わるところに <code>&lt;!-- locale:zh --&gt;</code> を入れる分には、これでうまくいきます。ところが、今回のようにわざわざ英語の冒頭にも <code>&lt;!-- locale:en --&gt;</code> を入れると、空白しか取れません。

そこで、まずサイトのデフォルト言語（ここでは `en`）の本文を探すように直しました。

```ts
const defaultBody =
  sections.get(defaultLocale) ?? sections.get("__default__") ?? body;
const localeBody = sections.get(locale) ?? defaultBody;
```

## 次のビルドに何が引き継がれていたのか

動作を比べるときは Turbo を通さず、`apps/web` で直接 `astro build` を実行しました。毎回 `--outDir` で別のディレクトリを指定し、そこに出力された `ja/blog/only-en-zh/index.html` を直接確認しています。ブラウザは開いていません。

ただ、出力先を変えても、次のファイルは同じ場所に残ります。

```text
apps/web/node_modules/.astro/data-store.json
```

このファイルをいったん別の場所に移して、修正後のコードでもう一度ビルドすると、英語の本文が出てきました。今度はそのときにできた `data-store.json` を残したまま、コードを修正前に戻してみました。

| ビルドに使ったコード | `data-store.json` を作ったコード | 日本語版の本文 | サイトマップに日本語版の URL が載るか |
| --- | --- | --- | --- |
| 修正前 | ファイルなし | 空白 | 載る |
| 修正後 | 修正前 | 空白 | 載らない |
| 修正後 | ファイルなし | 英語 | 載らない |
| 修正前 | 修正後 | 英語 | 載る |

手がかりになったのは最後の行です。2 行目だけなら、フォールバック処理を直しきれていない可能性もあります。ところが、英語の本文を取れないはずの古いコードでビルドしても、英語が出てきます。どちらを先に試しても、最初のビルドで決まった本文がそのまま残っていました。

一方、サイトマップの生成処理は `apps/web/config/sitemap-i18n.mjs` で Markdown を直接読み、本文中の言語指定を探しています。記事ページが使うのは `getCollection("blog")` で取得したエントリです。参照先が違うので、サイトマップにだけ修正が反映されたのも納得です。

## `store.set()` が `false` を返していた

Astro では[データストアが次のビルドにも引き継がれます](https://astro.build/blog/content-layer-deep-dive/)。ただ、Fiori のローダーはビルドのたびに記事ディレクトリを走査して、ファイルを読み、言語ごとに本文を切り出し、Markdown をレンダリングしてから `store.set()` を呼んでいます。それなら、古いエントリは上書きされるはずです。

今回使った Astro 7.4.14 の `node_modules/astro/dist/content/mutable-data-store.js` を開くと、`scopedStore()` にこんな処理がありました。

```js
if (digest) {
  const existing = this.get(collectionName, id);
  if (existing && existing.digest === digest && existing.filePath === filePath) {
    return false;
  }
}
```

では、Fiori 側で渡している `digest` はどうやって計算しているか。`apps/web/src/lib/content/loader.ts` を見ると、こうなっています。

```ts
const contents = await fs.readFile(filePath, "utf-8");
// ...
const digest = generateDigest(contents);
```

ダイジェストの計算に使っていたのは、ファイルから読み込んだ Markdown 全文です。ビルドの合間に変更したのは TypeScript だけで、記事には一文字も手を加えていません。`ja/only-en-zh` のエントリはすでにあり、ファイルのパスもダイジェストも一致します。`rendered.html` は片方が空で、もう片方には英語の段落が丸ごと入っているのに、そこを見比べる前に `return false` で処理が終わっていました。

この点を確かめるため、後でサイトマップの生成処理とページのテンプレートはそのままにして、本文を選ぶ 1 行だけを切り替えてみました。今度は、これまで使っていなかった `store.set()` の戻り値もログに出しました。修正前、修正後の順にビルドしたときの、2 回目の `ja/only-en-zh` のログです。

```json
{
  "digest": "0edba41366558950",
  "prev": "0edba41366558950",
  "rendered": "<p>English source</p>",
  "changed": false,
  "saved": ""
}
```

`rendered` はレンダリングしたばかりの HTML、`changed` は `store.set()` の戻り値、`saved` はその直後に `store.get(id)` で読み出した HTML です。

もっと手軽に確かめる方法もあります。本文が空だったときのデータストアに戻し、ローダーは修正後のまま、**Markdown の末尾に改行を一つだけ追加しました**。改行を入れたのは中国語の本文の後です。英語の部分には触っていません。

```json
{
  "digest": "f8f036bfe69385ee",
  "prev": "0edba41366558950",
  "rendered": "<p>English source</p>",
  "changed": true,
  "saved": "<p>English source</p>"
}
```

レンダリングされた英文はさっきとまったく同じです。今度はファイルのダイジェストが変わったので、書き込まれました。

## 対処法

ローカルでブランチを切り替えた後に、本来の表示を確認したいだけなら、`apps/web/node_modules/.astro/data-store.json` を別の場所に移してからビルドし直せば十分です。出力先の `dist` を変えるだけでは直りません。

ローダー側で対処するなら、[`digest` は省略できます](https://docs.astro.build/ja/reference/content-loader-reference/#dataentrydigest)。`render()` にはこれまでどおり `digest` を渡し、`store.set()` に渡すほうだけを外してみました。元の Markdown と古いデータストアの組み合わせでも、英語の本文が書き込まれました。ただし、記事に変更がなくても、先ほどの判定で書き込みを省くことはできなくなります。

この判定を残すなら、本文を言語ごとに切り分けるルールにバージョンを付けて、ダイジェストの計算に含める方法もあります。

```diff
- const digest = generateDigest(contents);
+ const digest = generateDigest({ version: 2, contents });
```

古いデータストアを使って、続けて 2 回ビルドしました。1 回目は `set()` が `true` を返し、空だった本文が英語の原文に置き換わりました。何も変更せずにもう一度ビルドすると、今度は `false`。ページにはちゃんと英文が残っています。これなら書き込みを省いても問題ありません。

どちらの方法も、まだプロジェクトのコピーで試しただけです。バージョンを付けるなら変更は 1 行で済みますが、次にフォールバックのルールを変えるときは、この `2` も忘れずに更新する必要があります。それに、Fiori では `store.set()` を呼ぶ時点で Markdown のレンダリングはもう終わっています。書き込みを省くだけでビルド時間がどのくらい短くなるのかは、まだ測っていません。