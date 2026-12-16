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

import type { PluginApi, ResourceScope } from "../../api/types";
import { flackleStore, flackleUser } from "../../components/flackleStores";
import { uiIcon } from "../../components/icons";
import { tooltip } from "../../components/tooltip";
import { openExternal } from "../../components/openExternal";
import { element } from "../../components/primitives";
import { renderMarkdown } from "./markdown";

export interface LoggedMessage {
    id: string; conversation: string; content: string; sent: string | undefined;
    sender: { id?: string; username?: string; display_name?: string | null; avatar_url?: string | null } | undefined;
    files: string[];
}

const css = `.vackle-deletes{position:fixed;z-index:10000;display:flex;flex-direction:column;box-sizing:border-box;width:min(346px,calc(100vw - 24px));max-height:min(660px,calc(100vh - 64px));border:1px solid var(--ui-chrome-border);border-radius:16px;background:var(--vackle-menu,var(--ui-layer-content,#17171d));color:var(--ui-text-primary);font-size:14px;line-height:20px;box-shadow:0 0 24px #00000059,0 0 4px #00000033}
.vackle-deletes header{display:flex;align-items:center;gap:8px;padding:10px 8px 8px 18px}
.vackle-deletes h2{flex:1;height:28px;margin:0;display:flex;align-items:center;gap:6px;font-size:15px;font-weight:600;line-height:28px;white-space:nowrap}
.vackle-deletes h2 .vackle-icon{margin:0;color:var(--ui-text-primary)}
.vackle-deletes-tabs{display:flex;gap:2px;padding:4px;border-radius:12px;background:color-mix(in srgb,var(--ui-text-primary) 6%,transparent)}
.vackle-deletes-tabs button{padding:4px 12px;border:0;border-radius:8px;background:transparent;color:var(--ui-text-secondary);font:inherit;font-weight:600;cursor:pointer}
.vackle-deletes-tabs button[aria-pressed=true]{background:color-mix(in srgb,var(--ui-text-primary) 10%,transparent);color:var(--ui-text-primary)}
.vackle-deletes-list{overflow-y:auto;padding:4px 8px 8px;min-height:80px;scrollbar-width:thin;scrollbar-color:var(--ui-layer-bar-elevated) transparent}
.vackle-deletes article{padding:6px 8px 10px;border-radius:12px}
.vackle-deletes article[data-link]{cursor:pointer}
.vackle-deletes article:hover{background:color-mix(in srgb,var(--ui-text-primary) 5%,transparent)}
.vackle-deletes-place{display:flex;align-items:center;gap:6px;margin-bottom:4px;font-size:12px;color:var(--ui-text-muted)}
.vackle-deletes-server{flex:none;display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;border-radius:3px;background:var(--ui-layer-chip);font-size:10px;font-weight:600;color:var(--ui-text-secondary);object-fit:cover}
.vackle-deletes-channel{color:var(--ui-text-secondary)}
.vackle-deletes-row{display:flex;gap:9px}
.vackle-deletes-row img,.vackle-deletes-avatar{flex:none;width:28px;height:28px;margin-top:2px;border-radius:50%;background:var(--ui-layer-chip);object-fit:cover}
.vackle-deletes-row>div{min-width:0}
.vackle-deletes strong{font-weight:600}
.vackle-deletes time{margin-left:6px;font-size:11px;color:var(--ui-text-faint)}
.vackle-deletes p{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--ui-text-primary)}
.vackle-md{min-width:0;overflow-wrap:anywhere}
.vackle-md>div,.vackle-md-quote>div,.vackle-md li{white-space:pre-wrap}
.vackle-md-h1{margin:4px 0 2px;font-size:1.6em;font-weight:700;line-height:1.25}
.vackle-md-h2{margin:4px 0 2px;font-size:1.35em;font-weight:700;line-height:1.25}
.vackle-md-h3{margin:4px 0 2px;font-size:1.15em;font-weight:700;line-height:1.3}
.vackle-md-subtext{font-size:12px;line-height:16px;color:var(--ui-text-muted)}
.vackle-md-quote{margin:2px 0;padding-left:10px;border-left:3px solid color-mix(in srgb,var(--ui-text-primary) 25%,transparent)}
.vackle-md-list{margin:2px 0;padding-left:22px}
.vackle-md ul.vackle-md-list{list-style:disc}.vackle-md ol.vackle-md-list{list-style:decimal}
.vackle-md-block{margin:4px 0;padding:8px 10px;border:1px solid color-mix(in srgb,var(--ui-text-primary) 10%,transparent);border-radius:8px;background:color-mix(in srgb,var(--ui-text-primary) 6%,transparent);font:12px/18px ui-monospace,Consolas,monospace;white-space:pre;overflow-x:auto}
.vackle-md-code{padding:1px 5px;border-radius:4px;background:color-mix(in srgb,var(--ui-text-primary) 10%,transparent);font:12.5px ui-monospace,Consolas,monospace}
.vackle-md-gap{height:8px}
.vackle-md-mention{padding:0 3px;border-radius:4px;background:#6b7cff40;color:#b4bcff}
.vackle-md a{color:#5b9cff;text-decoration:none}.vackle-md a:hover{text-decoration:underline}
.vackle-md-spoiler{border-radius:3px;background:color-mix(in srgb,var(--ui-text-primary) 85%,#000);color:transparent;cursor:pointer}.vackle-md-spoiler.is-open{background:color-mix(in srgb,var(--ui-text-primary) 12%,transparent);color:inherit;cursor:auto}
.vackle-deletes-file{color:var(--ui-text-muted)}
.vackle-deletes-empty{padding:28px 16px;text-align:center;color:var(--ui-text-muted)}
.vackle-deletes-clear{display:block;margin:4px auto 0;padding:4px 12px;border:0;border-radius:8px;background:transparent;color:var(--ui-text-muted);font:inherit;font-size:12px;cursor:pointer}
.vackle-deletes-clear:hover{color:var(--ui-text-primary)}
#vackle-deletes-button{box-sizing:border-box;flex:none;display:inline-flex;align-items:center;justify-content:center;width:34px;height:32px;margin:0;padding:0;border:0;border-radius:0;background:transparent;color:rgb(255 255 255/.5);cursor:pointer}
#vackle-deletes-button:hover,#vackle-deletes-button[aria-expanded=true]{color:#fff}`;

type Filter = "all" | "servers" | "dms";

function place(server: string, channel: string): HTMLElement {
    const info = flackleStore<{ servers: { id: string; name?: string; icon_url?: string | null }[] }>("removeServer")?.getState().servers.find(entry => entry.id === server);
    const channelName = flackleStore<{ byServer: Record<string, { channels: { id: string; name?: string }[] } | undefined> }>("applyChannelCreated")?.getState().byServer[server]?.channels.find(entry => entry.id === channel)?.name;
    const name = info?.name ?? "a server", row = element("div", "vackle-deletes-place");
    const badge = info?.icon_url?.startsWith("https://") ? Object.assign(element("img", "vackle-deletes-server"), { src: info.icon_url, alt: "" }) : element("span", "vackle-deletes-server", name.charAt(0).toUpperCase());
    row.append(badge, element("span", "", name));
    if (channelName) row.append(element("span", "vackle-deletes-channel", `# ${channelName}`));
    return row;
}

export async function deletedPanel(log: LoggedMessage[], api: PluginApi, resources: ResourceScope): Promise<() => void> {
    let panel: HTMLElement | undefined, filter: Filter = "all", anchor: HTMLElement | undefined;
    const trigger = element("button");
    const close = (): void => { panel?.remove(); panel = undefined; trigger.removeAttribute("aria-expanded"); };
    const entry = (message: LoggedMessage): HTMLElement => {
        const [, server, channel] = /^g:(\d+):(\d+)$/.exec(message.conversation) ?? [];
        const user = message.sender?.username ? message.sender : flackleUser(message.sender?.id ?? "") ?? message.sender;
        const item = element("article"), row = element("div", "vackle-deletes-row"), body = element("div");
        const avatar = user?.avatar_url ? Object.assign(element("img"), { src: user.avatar_url, alt: "" }) : element("span", "vackle-deletes-avatar");
        const name = element("div");
        const sent = new Date(message.sent ?? "");
        name.append(element("strong", "", user?.display_name || user?.username || "Unknown user"));
        if (!Number.isNaN(sent.getTime())) {
            const time = sent.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(sent).setHours(0, 0, 0, 0)) / 864e5);
            name.append(element("time", "", days <= 0 ? time : days === 1 ? `Yesterday at ${time}` : `${sent.toLocaleDateString([], { month: "short", day: "numeric" })} at ${time}`));
        }
        body.append(name);
        if (message.content) body.append(renderMarkdown(message.content, id => { const found = flackleUser(id); return found?.display_name || found?.username; }));
        for (const file of message.files) body.append(element("p", "vackle-deletes-file", `Attachment: ${file}`));
        row.append(avatar, body);
        item.append(server && channel ? place(server, channel) : element("div", "vackle-deletes-place", "Direct message"), row);
        item.addEventListener("click", event => {
            const link = (event.target as Element).closest<HTMLAnchorElement>("a[data-vackle-link]");
            if (!link) return;
            event.preventDefault(); event.stopImmediatePropagation();
            openExternal(link.href, message => api.notify(message, "error"));
        });
        if (server && channel) {
            item.dataset.link = "";
            item.addEventListener("click", () => {
                close();
                (window as { next?: { router?: { push(path: string): void } } }).next?.router?.push(`/app/channels/${server}/${channel}`);
            });
        }
        return item;
    };
    const render = (): void => {
        if (!panel) return;
        const shown = log.filter(message => filter === "all" || (filter === "servers") === message.conversation.startsWith("g:"));
        const list = panel.querySelector(".vackle-deletes-list")!;
        list.replaceChildren(...shown.slice(0, 100).map(entry));
        if (!shown.length) list.append(element("div", "vackle-deletes-empty", "No deleted messages yet."));
        else {
            const clear = element("button", "vackle-deletes-clear", "Clear all");
            clear.type = "button"; clear.addEventListener("click", () => { log.length = 0; render(); });
            list.append(clear);
        }
    };
    const open = (): void => {
        if (panel) return close();
        panel = element("section", "vackle-deletes");
        panel.dataset.vackleRoot = "";
        panel.setAttribute("aria-label", "Deleted messages");
        const header = element("header"), title = element("h2", "", "Deleted"), tabs = element("div", "vackle-deletes-tabs");
        title.prepend(uiIcon("trash", 16));
        for (const [id, label] of [["all", "All"], ["servers", "Servers"], ["dms", "DMs"]] as const) {
            const tab = element("button", "", label);
            tab.type = "button"; tab.setAttribute("aria-pressed", String(filter === id));
            tab.addEventListener("click", () => {
                filter = id;
                for (const other of tabs.children) other.setAttribute("aria-pressed", String(other === tab));
                render();
            });
            tabs.append(tab);
        }
        header.append(title, tabs);
        panel.append(header, element("div", "vackle-deletes-list"));
        document.body.append(panel);
        const at = (anchor ?? trigger).getBoundingClientRect();
        panel.style.top = `${Math.round(at.bottom + 15)}px`;
        panel.style.right = `${Math.max(12, Math.round(innerWidth - at.right + 2))}px`;
        trigger.setAttribute("aria-expanded", "true");
        render();
    };

    trigger.id = "vackle-deletes-button";
    trigger.type = "button"; trigger.setAttribute("aria-label", "Deleted messages");
    trigger.replaceChildren(uiIcon("trash", 18));
    const hideTip = tooltip(trigger, "Deleted Messages", true, () => !panel);
    trigger.addEventListener("click", () => { hideTip(); open(); });
    api.observe('button[aria-label^="Inbox"]', inbox => { anchor = inbox; (document.querySelector('[data-tauri-drag-region="true"] > :has(button[aria-label="Customize theme"])') ?? inbox).before(trigger); return () => trigger.remove(); });
    api.command({ id: "deleted-messages", label: "Deleted Messages", description: "View messages that were deleted.", run: () => { if (!panel) open(); } });
    resources.listen(window, "keydown", event => {
        const key = event as KeyboardEvent;
        if (key.altKey && key.shiftKey && key.code === "KeyD") { key.preventDefault(); open(); }
        else if (key.key === "Escape" && panel) { key.preventDefault(); close(); }
    });
    const outside = (event: Event): void => {
        const target = event.target as Node;
        if (panel && !panel.contains(target) && !trigger.contains(target)) close();
    };
    document.addEventListener("pointerdown", outside, true);
    resources.add(() => document.removeEventListener("pointerdown", outside, true));
    resources.add(() => { close(); trigger.remove(); });
    await resources.style(css);
    return render;
}
