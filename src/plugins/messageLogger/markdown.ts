/*
 * Vackle, a modification for Flackle's desktop app
 * Copyright (c) 2026 Xrm0s and contributors
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */


const inlinePattern = new RegExp([
    "`([^`\\n]+)`",
    "\\[([^\\]\\n]+)\\]\\((https?:\\/\\/[^\\s)]+)\\)",
    "(https?:\\/\\/[^\\s<]+[^\\s<.,;:!?)\\]'\"])",
    "\\*\\*([\\s\\S]+?)\\*\\*",
    "__([\\s\\S]+?)__",
    "~~([\\s\\S]+?)~~",
    "\\|\\|([\\s\\S]+?)\\|\\|",
    "(?<![\\w*])\\*([^*\\n]+)\\*(?!\\*)",
    "(?<![\\w_])_([^_\\n]+)_(?![\\w_])",
    "(@everyone|@here)",
    "<@!?(\\d+)>"
].join("|"), "g");

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className = ""): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    if (className) node.className = className;
    return node;
}

function inline(text: string, parent: HTMLElement, resolve: (id: string) => string | undefined): void {
    let last = 0;
    for (const match of text.matchAll(inlinePattern)) {
        if (match.index > last) parent.append(text.slice(last, match.index));
        last = match.index + match[0].length;
        const [, code, label, labelUrl, bare, bold, underline, strike, spoiler, starred, underscored, everyone, userId] = match;
        const wrap = <K extends keyof HTMLElementTagNameMap>(tag: K, inner: string, className = ""): void => { const node = make(tag, className); inline(inner, node, resolve); parent.append(node); };
        if (code !== undefined) { const node = make("code", "vackle-md-code"); node.textContent = code; parent.append(node); }
        else if (labelUrl !== undefined || bare !== undefined) {
            const link = make("a"); link.href = labelUrl ?? bare!; link.rel = "noopener noreferrer"; link.dataset.vackleLink = "";
            if (label !== undefined) inline(label, link, resolve); else link.textContent = bare!;
            parent.append(link);
        }
        else if (bold !== undefined) wrap("strong", bold);
        else if (underline !== undefined) wrap("u", underline);
        else if (strike !== undefined) wrap("s", strike);
        else if (spoiler !== undefined) { const node = make("span", "vackle-md-spoiler"); inline(spoiler, node, resolve); node.addEventListener("click", event => { event.stopPropagation(); node.classList.add("is-open"); }); parent.append(node); }
        else if (starred !== undefined || underscored !== undefined) wrap("em", (starred ?? underscored)!);
        else if (everyone !== undefined) { const node = make("span", "vackle-md-mention"); node.textContent = everyone; parent.append(node); }
        else if (userId !== undefined) { const node = make("span", "vackle-md-mention"); node.textContent = `@${resolve(userId) ?? "user"}`; parent.append(node); }
    }
    if (last < text.length) parent.append(text.slice(last));
}

export function renderMarkdown(source: string, resolve: (id: string) => string | undefined = () => undefined): HTMLElement {
    const root = make("div", "vackle-md");
    const all = source.split("```"), paired = all.length - 1 - (all.length - 1) % 2;
    const parts = [...all.slice(0, paired), all.slice(paired).join("```")];
    parts.forEach((part, at) => {
        if (at % 2 === 0) return blocks(part, root, resolve);
        const body = part.replace(/^[\w+#.-]*\n(?=[\s\S])/, "").replace(/^\n|\n$/g, "");
        const block = make("pre", "vackle-md-block"), code = make("code");
        code.textContent = body; block.append(code); root.append(block);
    });
    return root;
}

function blocks(text: string, root: HTMLElement, resolve: (id: string) => string | undefined): void {
    const lines = text.split("\n");
    let list: HTMLElement | undefined, quote: HTMLElement | undefined;
    for (let index = 0; index < lines.length; index++) {
        const line = lines[index]!;
        const bullet = /^\s*[-*] (.+)$/.exec(line), number = /^\s*(\d+)[.)] (.+)$/.exec(line), quoted = /^>(?:>>)? ?(.*)$/.exec(line);
        if (bullet || number) {
            const tag = bullet ? "ul" : "ol";
            if (list?.tagName.toLowerCase() !== tag) { list = make(tag, "vackle-md-list"); if (number) list.setAttribute("start", number[1]!); root.append(list); }
            const item = make("li"); inline((bullet ?? number)![bullet ? 1 : 2]!, item, resolve); list.append(item); quote = undefined; continue;
        }
        list = undefined;
        if (quoted) {
            if (!quote) { quote = make("blockquote", "vackle-md-quote"); root.append(quote); }
            const row = make("div"); inline(quoted[1]!, row, resolve); quote.append(row); continue;
        }
        quote = undefined;
        const heading = /^(#{1,3}) (.+)$/.exec(line), subtext = /^-# (.+)$/.exec(line);
        if (heading) { const node = make("div", `vackle-md-h${heading[1]!.length}`); inline(heading[2]!, node, resolve); root.append(node); }
        else if (subtext) { const node = make("div", "vackle-md-subtext"); inline(subtext[1]!, node, resolve); root.append(node); }
        else if (line === "") { if (index > 0 && index < lines.length - 1) root.append(make("div", "vackle-md-gap")); }
        else { const node = make("div"); inline(line, node, resolve); root.append(node); }
    }
}
