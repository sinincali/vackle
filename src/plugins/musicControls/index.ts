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

import type { MediaRequest, MediaState, Plugin } from "../../api/types";
import { element } from "../../components/primitives";

const css = `.vackle-music{position:absolute;left:0;right:0;bottom:calc(100% - 1px);box-sizing:border-box;display:flex;flex-direction:column;gap:8px;padding:10px 12px;border:1px solid var(--ui-chrome-border);border-bottom:0;background:#17171d;color:var(--ui-text-primary);font-size:13px;line-height:18px}
.vackle-music[hidden]{display:none}
.vackle-music[data-floating]{position:fixed;right:auto;z-index:9}
.vackle-music[data-voice] .vackle-music-seek{padding-left:0}
.vackle-music-top{display:flex;align-items:center;gap:10px;min-width:0}
.vackle-music-cover{flex:none;width:48px;height:48px;border-radius:8px;object-fit:cover;background:var(--ui-layer-chip)}
.vackle-music-text{flex:1;min-width:0}
.vackle-music-title,.vackle-music-artist{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.vackle-music-title{font-weight:600}
.vackle-music-artist{font-size:12px;color:var(--ui-text-secondary)}
.vackle-music-buttons{display:flex;align-items:center;gap:2px}
.vackle-music-buttons button{display:inline-flex;align-items:center;justify-content:center;width:32px;height:28px;padding:0;border:0;border-radius:8px;background:transparent;color:rgb(255 255 255/.5);cursor:pointer;transition:color .15s}
.vackle-music-buttons button:hover:not(:disabled){color:#fff}
.vackle-music-buttons button:disabled{opacity:.35;cursor:default}
.vackle-music-seek{display:flex;align-items:center;gap:8px;padding-left:76px;font-size:11px;font-variant-numeric:tabular-nums;color:var(--ui-text-muted)}
.vackle-music-bar{position:relative;flex:1;height:14px;cursor:pointer;touch-action:none}
.vackle-music-bar[data-locked]{cursor:default}
.vackle-music-bar::before{content:"";position:absolute;left:0;right:0;top:5px;height:4px;border-radius:2px;background:color-mix(in srgb,var(--ui-text-primary) 15%,transparent)}
.vackle-music-fill{position:absolute;left:0;top:5px;height:4px;border-radius:2px;background:var(--ui-text-accent)}`;

const glyphs = {
    play: '<path d="M7 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 7 5.2Z"/>',
    pause: '<rect x="6" y="5" width="4.2" height="14" rx="1.4"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.4"/>',
    next: '<path d="M5 5.4v13.2a.9.9 0 0 0 1.4.75l9.6-6.6a.9.9 0 0 0 0-1.5L6.4 4.65A.9.9 0 0 0 5 5.4Z"/><rect x="17.5" y="4.8" width="2.8" height="14.4" rx="1.2"/>',
    previous: '<path d="M19 5.4v13.2a.9.9 0 0 1-1.4.75L8 12.75a.9.9 0 0 1 0-1.5l9.6-6.6A.9.9 0 0 1 19 5.4Z"/><rect x="3.7" y="4.8" width="2.8" height="14.4" rx="1.2"/>'
};
const glyph = (name: keyof typeof glyphs): SVGSVGElement => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("width", "18"); svg.setAttribute("height", "18"); svg.setAttribute("fill", "currentColor"); svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = glyphs[name];
    return svg;
};
const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export default {
    id: "music-controls", name: "Music Controls", description: "Control your music from Flackle.",
    version: "1.1.0", author: "Xrm0s and contributors", tags: ["Utility"], enabledByDefault: false,
    async start({ resources, log }) {
        const player = element("div", "vackle-music");
        player.hidden = true; player.dataset.vackleRoot = "";
        const cover = element("img", "vackle-music-cover"), title = element("div", "vackle-music-title"), artist = element("div", "vackle-music-artist");
        const buttons = element("div", "vackle-music-buttons");
        const make = (label: string, name: keyof typeof glyphs, run: () => void): HTMLButtonElement => {
            const node = element("button"); node.type = "button"; node.setAttribute("aria-label", label); node.title = label; node.append(glyph(name));
            node.addEventListener("click", run); return node;
        };
        const text = element("div", "vackle-music-text"); text.append(title, artist);
        const previous = make("Previous", "previous", () => void act({ action: "previous" }));
        const toggle = make("Play / Pause", "play", () => void act({ action: "toggle" }));
        const skip = make("Next", "next", () => void act({ action: "next" }));
        buttons.append(previous, toggle, skip);
        const top = element("div", "vackle-music-top"); top.append(cover, text, buttons);
        const elapsed = element("span"), total = element("span"), bar = element("div", "vackle-music-bar"), fill = element("div", "vackle-music-fill");
        bar.append(fill);
        const seekRow = element("div", "vackle-music-seek"); seekRow.append(elapsed, bar, total);
        player.append(top, seekRow);
        document.body.append(player);
        await resources.style(".bg-ui-rail .w-72 .simplebar-content::after{content:'';display:block;height:var(--vackle-player,0px)}" + css);

        let state: MediaState | null = null, at = 0, lastGood = 0, covers = "", haveKey = "", stopped = false, busy = false, timer = 0, playingIcon: boolean | undefined, holdUntil = 0, wanted = false;
        const shown = (): number => !state ? 0 : Math.min(state.duration, state.position + (state.playing ? (performance.now() - at) / 1000 : 0));
        const draw = (): void => {
            if (!state || performance.now() - lastGood > 120000) { player.hidden = true; return; }
            player.hidden = false;
            const now = shown();
            fill.style.width = state.duration ? `${now / state.duration * 100}%` : "0";
            elapsed.textContent = clock(now); total.textContent = state.duration ? clock(state.duration) : "";
        };
        const showPlaying = (playing: boolean): void => { if (playingIcon !== playing) { playingIcon = playing; toggle.replaceChildren(glyph(playing ? "pause" : "play")); } };
        const apply = (next: MediaState | null): void => {
            if (!next) { draw(); return; }
            if (performance.now() < holdUntil && next.key === haveKey) next = { ...next, playing: wanted, position: next.playing === wanted ? next.position : shown() };
            if (next.cover !== undefined) covers = next.cover ?? "";
            state = next; at = lastGood = performance.now(); haveKey = next.key;
            title.textContent = next.title; artist.textContent = next.artist; title.title = `${next.title}${next.album ? ` (${next.album})` : ""}`;
            if (covers && cover.getAttribute("src") !== covers) cover.src = covers;
            cover.style.visibility = covers ? "visible" : "hidden";
            showPlaying(next.playing);
            previous.disabled = !next.canPrevious; skip.disabled = !next.canNext;
            bar.toggleAttribute("data-locked", !next.canSeek);
            draw();
        };
        const soon = (ms: number): void => { clearTimeout(timer); timer = window.setTimeout(() => void poll(), ms); };
        const act = async (request: MediaRequest): Promise<void> => {
            if (state && (request.action === "toggle" || request.action === "play" || request.action === "pause")) {
                wanted = request.action === "toggle" ? !state.playing : request.action === "play";
                holdUntil = performance.now() + 1200;
                state = { ...state, position: shown(), playing: wanted }; at = performance.now();
                showPlaying(wanted); draw();
            }
            try { apply(await resources.media({ ...request, have: covers ? haveKey : "" })); }
            catch (error) { log("Music control failed", error); }
            soon(400);
        };
        const poll = async (): Promise<void> => {
            if (stopped) return;
            if (!document.hidden && !busy) {
                busy = true;
                try { apply(await resources.media({ action: "state", have: covers ? haveKey : "" })); }
                catch (error) { log("Music status failed", error); }
                busy = false;
            }
            timer = window.setTimeout(() => void poll(), state?.playing ? 1000 : 1500);
        };

        const seekTo = (event: PointerEvent): void => {
            if (!state?.canSeek || !state.duration) return;
            const box = bar.getBoundingClientRect(), position = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * state.duration;
            state = { ...state, position }; at = performance.now(); draw();
            if (event.type === "pointerup") void act({ action: "seek", position });
        };
        bar.addEventListener("pointerdown", event => { bar.setPointerCapture(event.pointerId); seekTo(event); });
        bar.addEventListener("pointermove", event => { if (bar.hasPointerCapture(event.pointerId)) seekTo(event); });
        bar.addEventListener("pointerup", seekTo);

        type Look = { radius: string; border: string; width: string };
        let box: HTMLElement | undefined, target: HTMLElement | undefined, look: Look | undefined, profile: Look | undefined;
        const square = (on: boolean): void => {
            for (const [name, value] of [["border-top-left-radius", "0"], ["border-top-right-radius", "0"], ["border-top-color", "transparent"], ["box-shadow", "none"]] as const) {
                if (on) target?.style.setProperty(name, value, "important"); else target?.style.removeProperty(name);
            }
        };
        const unjoin = (): void => { square(false); box = target = look = profile = undefined; };
        let frame = 0, watched: Element | null | undefined;
        const soonPlace = (): void => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; place(); }); };
        const sizes = new ResizeObserver(soonPlace), children = new MutationObserver(soonPlace);
        const root = document.documentElement;
        const reserve = (): void => {
            const list = document.querySelector(".bg-ui-rail .w-72 .simplebar-content-wrapper")?.getBoundingClientRect(), own = player.getBoundingClientRect();
            const covered = list && own.height && player.style.visibility !== "hidden" ? Math.max(0, list.bottom - own.top) : 0;
            root.style.setProperty("--vackle-player", `${covered}px`);
        };
        const place = (): void => {
            if (!box?.isConnected) {
                unjoin();
                const cog = [...document.querySelectorAll('button[aria-label="Settings"]')].find(entry => entry.parentElement?.parentElement?.querySelector('button:is([aria-label="Mute"],[aria-label="Unmute"])'));
                let found = cog as HTMLElement | null | undefined;
                for (let depth = 0; found && depth < 8 && !(found.offsetWidth >= 200 && parseFloat(getComputedStyle(found).borderTopLeftRadius) > 0); depth++) found = found.parentElement;
                if (!found || found.offsetWidth < 200 || !(parseFloat(getComputedStyle(found).borderTopLeftRadius) > 0)) { player.style.visibility = "hidden"; reserve(); return; }
                const style = getComputedStyle(found);
                box = target = found; look = profile = { radius: style.borderTopLeftRadius, border: style.borderTopColor, width: style.borderTopWidth };
            }
            const holder = box.parentElement?.parentElement;
            if (holder !== watched) { sizes.disconnect(); children.disconnect(); watched = holder; if (holder) { sizes.observe(holder); children.observe(holder, { childList: true }); } }
            let above = box.parentElement?.previousElementSibling;
            while (above instanceof HTMLElement && above.childElementCount === 1 && getComputedStyle(above).backgroundColor === "rgba(0, 0, 0, 0)") above = above.firstElementChild;
            const wanted = above instanceof HTMLElement && above.offsetWidth >= 200 && above.offsetHeight > 0 ? above : box;
            if (wanted !== target) {
                square(false);
                target = wanted;
                if (wanted === box) look = profile;
                else { const style = getComputedStyle(wanted); look = { radius: style.borderTopLeftRadius, border: style.borderTopColor, width: style.borderTopWidth }; }
            }
            const rect = target!.getBoundingClientRect();
            if (!(rect.width >= 200) || !look) { player.style.visibility = "hidden"; reserve(); return; }
            const host = target!.parentElement, inline = target === box && !!host && getComputedStyle(host).position !== "static";
            player.toggleAttribute("data-floating", !inline);
            player.toggleAttribute("data-voice", target !== box);
            if (inline) { if (player.parentElement !== host || player.nextElementSibling !== target) host!.insertBefore(player, target!); }
            else if (player.parentElement !== document.body) document.body.append(player);
            const fill = getComputedStyle(target!).backgroundColor, filled = fill !== "rgba(0, 0, 0, 0)" && fill !== "transparent";
            const page = getComputedStyle(document.body), behind = page.backgroundColor === "rgba(0, 0, 0, 0)" ? "#17171d" : page.backgroundColor;
            const tint = filled ? fill : "#17171d", gradient = page.backgroundImage.includes("gradient") ? `,${page.backgroundImage}` : "";
            Object.assign(player.style, {
                visibility: "visible", left: inline ? "" : `${rect.left}px`, width: inline ? "" : `${rect.width}px`, bottom: inline ? "" : `${window.innerHeight - rect.top - 1}px`,
                backgroundColor: behind, backgroundImage: `linear-gradient(${tint},${tint})${gradient}`, backgroundAttachment: "fixed", borderColor: look.border, borderWidth: `${look.width} ${look.width} 0`, borderRadius: `${look.radius} ${look.radius} 0 0`
            });
            square(!player.hidden);
            reserve();
        };
        const ticker = window.setInterval(() => { if (!document.hidden) { draw(); place(); } }, 500);
        resources.listen(window, "resize", place);
        resources.add(() => { stopped = true; clearTimeout(timer); clearInterval(ticker); sizes.disconnect(); children.disconnect(); cancelAnimationFrame(frame); player.remove(); unjoin(); root.style.removeProperty("--vackle-player"); });
        place();
        void poll();
    }
} satisfies Plugin;
