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

import type { MediaState, ResourceScope } from "../api/types";
import { element, toggle } from "../components/primitives";
import { tooltip } from "../components/tooltip";

const key = "vackle-browser-music";
const tag = 777;
const soundcloud = '<svg viewBox="1.5 5 21 14" fill="currentColor" class="size-3.5 text-white/60" aria-hidden="true" data-vackle-soundcloud="" width="1em" height="1em"><rect x="2" y="12" width="1.3" height="5" rx=".65"/><rect x="4.2" y="10" width="1.3" height="7" rx=".65"/><rect x="6.4" y="9" width="1.3" height="8" rx=".65"/><rect x="8.6" y="8" width="1.3" height="9" rx=".65"/><path d="M11 17V8.4a5.3 5.3 0 0 1 3.1-1.3c2.7 0 4.9 1.8 5.4 4.2h.4a2.9 2.9 0 0 1 0 5.7H11Z"/></svg>';
const browsers = /chrome|msedge|firefox|brave|opera|vivaldi/i;
type Event = { event?: string; payload?: unknown };
type Callback = ((data: Event) => void) & { original?: Callback };
type Tauri = { callbacks?: Map<number, Callback> };

async function jpeg(cover: string | null): Promise<string> {
    if (!cover) return "";
    try {
        const image = new Image();
        image.src = cover;
        await image.decode();
        const canvas = new OffscreenCanvas(128, 128);
        canvas.getContext("2d")?.drawImage(image, 0, 0, 128, 128);
        let binary = "";
        for (const byte of new Uint8Array(await (await canvas.convertToBlob({ type: "image/jpeg", quality: 0.8 })).arrayBuffer())) binary += String.fromCharCode(byte);
        const text = btoa(binary);
        return text.length <= 21000 ? text : "";
    } catch { return ""; }
}

export function browserMusic(resources: ResourceScope): void {
    const tauri = (window as { __TAURI_INTERNALS__?: Tauri }).__TAURI_INTERNALS__;
    const callbacks = tauri?.callbacks;
    if (!callbacks) return;
    const enabled = (): boolean => localStorage.getItem(key) === "1";
    let state: MediaState | null = null, at = 0, have = "", art = "", since = 0;

    const patch = (data: Event): Event => {
        const track = state;
        if (data?.event !== "now-playing" || data.payload != null || !enabled() || !track || !browsers.test(track.app) || performance.now() - at > 10000 || !art && performance.now() - since < 3000) return data;
        const position = track.position + (track.playing ? (performance.now() - at) / 1000 : 0);
        return { ...data, payload: { app: "spotify", title: track.title, artist: track.artist, album: track.album, durationMs: track.duration ? Math.floor(track.duration) * 1000 + tag : 0, positionMs: Math.round(Math.min(position, track.duration || position) * 1000), noPosition: !track.duration, playing: track.playing } };
    };
    const wrap = (callback: Callback): Callback => callback.original ? callback : Object.assign((data: Event) => callback(patch(data)), { original: callback });
    for (const [id, callback] of callbacks) callbacks.set(id, wrap(callback));
    const set = callbacks.set;
    callbacks.set = function (this: Map<number, Callback>, id, callback) { return set.call(this, id, wrap(callback)); };
    resources.add(() => { delete (callbacks as { set?: unknown }).set; for (const [id, callback] of callbacks) if (callback.original) callbacks.set(id, callback.original); });

    const send = WebSocket.prototype.send;
    WebSocket.prototype.send = function (this: WebSocket, data: Parameters<WebSocket["send"]>[0]) {
        if (art && typeof data === "string" && data.includes('"set_activity"') && data.includes('"art":""') && enabled() && state && browsers.test(state.app)) {
            try { const message = JSON.parse(data); if (message.payload?.activity?.app === "spotify") { message.payload.activity.art = art; data = JSON.stringify(message); } } catch {}
        }
        return send.call(this, data);
    };
    resources.add(() => { WebSocket.prototype.send = send; });

    let busy = false;
    const poll = async (): Promise<void> => {
        if (!enabled() || busy) return;
        busy = true;
        try {
            const next = await resources.media({ action: "state", have: art ? have : "" });
            if (next) { if (next.cover !== undefined) art = await jpeg(next.cover); if (next.key !== have) since = performance.now(); have = next.key; }
            state = next; at = performance.now();
        } catch { state = null; }
        busy = false;
    };
    const timer = window.setInterval(() => void poll(), 1000);
    resources.add(() => clearInterval(timer));

    const row = (): HTMLElement => {
        const root = element("div", "flex items-center justify-between gap-4 py-1");
        root.dataset.vackleBrowserMusic = "";
        const text = element("div", "min-w-0 flex-1"), name = element("p", "text-sm font-medium text-ui-primary"), label = element("span", "flex items-center gap-2");
        label.insertAdjacentHTML("beforeend", soundcloud.replace('class="size-3.5 text-white/60"', 'class="size-4 shrink-0 text-ui-secondary"'));
        const info = element("span", "inline-flex"); info.style.cssText = "color:rgba(255,255,255,.4);cursor:default;transition:color .15s";
        info.insertAdjacentHTML("beforeend", '<svg viewBox="2.25 2.25 19.5 19.5" fill="currentColor" width="14" height="14" aria-hidden="true"><path fill-rule="evenodd" d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12Zm8.706-1.442c1.146-.573 2.437.463 2.126 1.706l-.709 2.836.042-.02a.75.75 0 0 1 .67 1.34l-.04.022c-1.147.573-2.438-.463-2.127-1.706l.71-2.836-.042.02a.75.75 0 1 1-.671-1.34l.041-.022ZM12 9a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Z" clip-rule="evenodd"/></svg>');
        info.addEventListener("mouseenter", () => { info.style.color = "rgba(255,255,255,.7)"; });
        info.addEventListener("mouseleave", () => { info.style.color = "rgba(255,255,255,.4)"; });
        const amazon = document.querySelector('[aria-label*="Amazon Music barely"] svg');
        if (amazon) info.replaceChildren(amazon.cloneNode(true));
        tooltip(info, "Not officially supported by Flackle.\nAdded by Vackle.", () => "above", () => true, true);
        label.append("SoundCloud", info);
        name.append(label); text.append(name);
        const end = element("div", "shrink-0");
        end.append(toggle("SoundCloud", enabled(), on => { localStorage.setItem(key, on ? "1" : "0"); if (on) void poll(); else state = null; }));
        root.append(text, end);
        return root;
    };
    let queued = false;
    const retheme = (): void => {
        for (const bar of document.querySelectorAll('[role="progressbar"][aria-label="Song progress"]')) {
            if (Number(bar.getAttribute("aria-valuemax")) % 1000 !== tag) continue;
            const icon = bar.closest(".rounded-xl")?.querySelector<SVGElement>(".absolute.right-3.top-3 svg:not([data-vackle-soundcloud])");
            if (!icon || icon.parentElement?.querySelector("[data-vackle-soundcloud]")) continue;
            icon.style.display = "none";
            icon.insertAdjacentHTML("afterend", soundcloud);
        }
    };
    const inject = (): void => {
        queued = false;
        retheme();
        const dialog = document.querySelector('[role="dialog"][aria-label="Settings"]');
        if (!dialog || dialog.querySelector("[data-vackle-browser-music]")) return;
        [...dialog.querySelectorAll("section")].find(entry => entry.textContent?.includes("Pick which music apps"))?.append(row());
    };
    const observer = new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(inject); } });
    observer.observe(document.body, { childList: true, subtree: true });
    resources.add(() => observer.disconnect());
    void poll();
}
