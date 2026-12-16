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

import type { Plugin } from "../../api/types";
import { flackleStore } from "../../components/flackleStores";
import { openPopupMenu } from "../../components/popupMenu";
import { button, element, settingRow } from "../../components/primitives";
import { fiberProps } from "../../components/reactFiber";

type Messages = { toggleReaction(conversationId: string, messageId: string, emoji: string): void };
const joiner = String.fromCodePoint(0x200d), variation = String.fromCodePoint(0xfe0f);
const custom = /^<a?:\w+:([\w-]+)>$/;
const urlKey = "vackle-emoji-urls";
const label = (emoji: string): string => custom.test(emoji) ? `:${emoji.split(":")[1]}:` : emoji;
function rememberUrl(id: string, url: string): void {
    let saved: Record<string, string> = {};
    try { saved = JSON.parse(localStorage.getItem(urlKey) ?? "{}") ?? {}; } catch { saved = {}; }
    localStorage.setItem(urlKey, JSON.stringify({ ...saved, [id]: url }));
}
function emojiAt(target: Element): string | undefined {
    const image = target.closest("button")?.querySelector("img") ?? target.closest("img");
    if (!image) return;
    const src = image.getAttribute("src") ?? "", alt = image.alt;
    if (src.startsWith("/emoji/")) return alt;
    const name = /^:([\w-]+):$/.exec(alt)?.[1], id = /\/([\w-]+)(?:\.\w+)?(?:\?.*)?$/.exec(src)?.[1];
    const token = custom.test(alt) ? alt : name && id ? `<${src.includes(".gif") ? "a" : ""}:${name}:${id}>` : undefined;
    if (token) rememberUrl(custom.exec(token)![1]!, src);
    return token;
}
function preview(emoji: string): HTMLElement {
    const src = emojiUrl(emoji);
    const missing = (): HTMLElement => element("span", "vackle-hint", "No preview yet");
    if (!src) return missing();
    const image = Object.assign(element("img"), { src, alt: label(emoji) });
    image.style.cssText = "width:28px;height:28px;object-fit:contain";
    image.addEventListener("error", () => image.replaceWith(missing()), { once: true });
    return image;
}
function favoritesEditor(value: unknown, save: (next: string) => void, notify: (message: string) => void): HTMLElement {
    let list = graphemes(String(value));
    const root = element("div"), rows = element("div"), form = element("div", "vackle-actions");
    const code = element("input", "vackle-input");
    code.placeholder = "<:name:id>"; code.setAttribute("aria-label", "Custom emoji code");
    const commit = (next: string[]): void => { list = next; draw(); save(list.join(" ")); };
    const draw = (): void => rows.replaceChildren(...list.map(emoji => settingRow(label(emoji), "", preview(emoji), button("Remove", () => commit(list.filter(item => item !== emoji)), "vackle-ghost"))));
    form.append(code, button("Add emoji", () => {
        const token = code.value.trim();
        if (!custom.test(token)) return notify("Use the format <:name:id>");
        code.value = "";
        commit([...new Set([...list, token])]);
    }, "vackle-primary"));
    draw();
    root.append(rows, form);
    return root;
}
function customUrl(id: string): string | undefined {
    let saved: Record<string, string> = {};
    try { saved = JSON.parse(localStorage.getItem(urlKey) ?? "{}") ?? {}; } catch { saved = {}; }
    const seen = document.querySelector<HTMLImageElement>(`img[src*="${id}"]:not(.vackle-quick-reaction)`)?.getAttribute("src");
    if (seen && seen !== saved[id]) localStorage.setItem(urlKey, JSON.stringify({ ...saved, [id]: seen }));
    if (seen ?? saved[id]) return seen ?? saved[id];
    const [known, url] = Object.entries(saved)[0] ?? [];
    return known && url ? url.replace(known, id) : undefined;
}
const emojiUrl = (emoji: string): string => custom.test(emoji) ? customUrl(custom.exec(emoji)![1]!) ?? "" : `/emoji/${[...emoji.includes(joiner) ? emoji : emoji.replaceAll(variation, "")].map(char => char.codePointAt(0)!.toString(16)).join("-")}.svg`;
function recentEmoji(count: number): string[] {
    try {
        const state = JSON.parse(localStorage.getItem("flackle-emoji") ?? "null")?.state;
        const usage: unknown = state?.reactionUsage ?? state?.usage;
        const recent: unknown = Array.isArray(state?.recent) ? state.recent : usage && typeof usage === "object"
            ? Object.entries(usage as Record<string, { score?: number }>).sort(([, a], [, b]) => (b?.score ?? 0) - (a?.score ?? 0)).map(([emoji]) => emoji) : [];
        return Array.isArray(recent) ? recent.filter((emoji): emoji is string => typeof emoji === "string").slice(0, count) : [];
    } catch { return []; }
}

const graphemes = (text: string): string[] => text.split(/(<a?:\w+:[\w-]+>)/).flatMap(chunk => custom.test(chunk) ? [chunk]
    : [...new Intl.Segmenter().segment(chunk)].map(part => part.segment).filter(part => part.trim()));
const cornerReaction = 'button[data-context-submenu="true"][aria-label^="React with "]';
function reactionTarget(row: HTMLElement): { conversationId: string, messageId: string } | undefined {
    let conversationId: unknown;
    for (const props of fiberProps(row, 3)) if (typeof props.conversationId === "string" && props.canAddReactions !== false) conversationId = props.conversationId;
    const messageId = row.dataset.messageId;
    return typeof conversationId === "string" && messageId ? { conversationId, messageId } : undefined;
}
const emojiButton = "[data-vackle-quick] button, button:has(> img[src^=\"/emoji/\"]):not([data-message-id] *)";

export default {
    id: "more-quick-reactions", name: "More Quick Reactions", description: "Adds your favorite and most used emoji to the message hover bar for one-click reactions. Right-click an emoji in the picker to favorite it.",
    version: "1.2.0", author: "Xrm0s and contributors", tags: ["Chat", "Shortcuts"], enabledByDefault: false,
    settings: {
        favorites: { label: "Favorite emoji (always shown first)", default: "",
            render: (value, save, notify) => favoritesEditor(value, save, notify) },
        "context-menu": { label: "Show your quick reactions on the right-click menu instead of Flackle's", default: false }
    },
    async start({ settings, setSetting, resources, api }) {
        const favorites = [...new Set(graphemes(String(settings.favorites ?? "")))];
        const quick = (): string[] => [...new Set([...favorites, ...recentEmoji(16)])].filter(emoji => emojiUrl(emoji));
        let closeMenu: (() => void) | undefined, clickedRow: HTMLElement | null = null;
        const menu = (event: MouseEvent): void => {
            clickedRow = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-message-id]") : null;
            const button = event.target instanceof Element ? event.target.closest(emojiButton) : null;
            const emoji = button?.querySelector<HTMLImageElement>('img[src^="/emoji/"]')?.alt ?? (event.target instanceof Element ? emojiAt(event.target) : undefined);
            if (!emoji) return;
            event.preventDefault(); event.stopPropagation();
            const favorite = favorites.includes(emoji);
            const next = favorite ? favorites.filter(item => item !== emoji) : [...favorites, emoji];
            closeMenu?.();
            closeMenu = openPopupMenu(event.clientX, event.clientY, [{ label: favorite ? "Remove from Quick Reactions" : "Add to Quick Reactions", icon: "bookmark",
                run: () => void setSetting("favorites", next.join(" ")).then(() => api.notify(favorite ? `Removed ${label(emoji)} from quick reactions` : `Added ${label(emoji)} to quick reactions`)).catch(error => api.notify(error instanceof Error ? error.message : String(error), "error")) }],
                (event.target as Element).closest('[role="dialog"]') ?? document.body);
        };
        document.addEventListener("contextmenu", menu, true);
        resources.add(() => { document.removeEventListener("contextmenu", menu, true); closeMenu?.(); });
        const messages = flackleStore<Messages>("toggleReaction");
        if (!messages) throw new Error("Flackle's message store was not found");
        api.observe('[data-message-id] div[class~="-top-3"] span.inline-flex > button[aria-label="Add reaction"]', add => {
            const row = add.closest<HTMLElement>("[data-message-id]"); const anchor = add.parentElement;
            if (add.closest("[data-vackle-quick]")) return;
            const target = row && reactionTarget(row);
            if (!target || !anchor) return;
            const { conversationId: conversation, messageId } = target;
            const bar = anchor.parentElement;
            const native = new Set([...bar?.querySelectorAll<HTMLImageElement>(':scope > button img[src^="/emoji/"]') ?? []].map(image => image.alt.replaceAll(variation, "")));
            const buttons = quick().filter(emoji => !native.has(emoji.replaceAll(variation, ""))).slice(0, Math.max(3, favorites.length)).map(emoji => {
                const wrapper = anchor.cloneNode(true) as HTMLElement; const button = wrapper.querySelector("button")!; wrapper.dataset.vackleQuick = "";
                button.title = `React with ${label(emoji)}`; button.setAttribute("aria-label", button.title);
                const image = Object.assign(document.createElement("img"), { src: emojiUrl(emoji), alt: emoji, className: "vackle-quick-reaction", draggable: false });
                image.addEventListener("error", () => { if (custom.test(emoji)) wrapper.remove(); else image.replaceWith(Object.assign(document.createElement("span"), { className: "vackle-quick-reaction", textContent: emoji })); }, { once: true });
                button.querySelector("[class*=iconWrapper]")?.replaceChildren(image);
                button.addEventListener("click", event => { event.stopPropagation(); messages.getState().toggleReaction(conversation, messageId, emoji); });
                return wrapper;
            });
            anchor.before(...buttons);
            const fit = (): void => {
                for (const button of buttons) button.style.display = "";
                for (let i = buttons.length - 1; bar && i >= 0 && bar.offsetWidth > row.offsetWidth / 2; i--) buttons[i]!.style.display = "none";
            };
            const resize = new ResizeObserver(fit); resize.observe(row); fit();
            return () => { resize.disconnect(); for (const button of buttons) button.remove(); };
        });
        if (settings["context-menu"]) api.observe(cornerReaction, button => {
            const emoji = quick()[[...document.querySelectorAll(cornerReaction)].indexOf(button)];
            const target = clickedRow && reactionTarget(clickedRow); const image = button.querySelector("img");
            if (!emoji || !target || !image) return;
            image.addEventListener("error", () => image.replaceWith(Object.assign(document.createElement("span"), { className: "vackle-quick-reaction", textContent: emoji })), { once: true });
            image.src = emojiUrl(emoji); image.alt = emoji; button.title = `React with ${emoji}`; button.setAttribute("aria-label", button.title);
            button.addEventListener("click", event => {
                event.stopPropagation();
                messages.getState().toggleReaction(target.conversationId, target.messageId, emoji);
                document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
            }, true);
        });
        await resources.style(".vackle-quick-reaction{width:18px;height:18px;color:#fff;font-size:16px;line-height:1}");
    }
} satisfies Plugin;
