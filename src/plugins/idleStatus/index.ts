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

interface Socket { setIdle(idle: boolean): void; }
interface Presence { setSelfIsIdle(idle: boolean): void; currentUserPreferredStatus: string | null; }

export default {
    id: "idle-status", name: "Idle Status", description: "Adds Idle to your status menu so you can go idle by hand. You stay idle until you pick another status.",
    version: "1.0.0", author: "Xrm0s and contributors", tags: ["Utility", "Privacy"], enabledByDefault: false,
    settings: { idle: { label: "Stay idle", default: false } },
    async start({ settings, setSetting, resources, api }) {
        const socket = flackleStore<Socket>("setIdle");
        const presence = flackleStore<Presence>("setSelfIsIdle");
        if (!socket || !presence) throw new Error("Flackle's presence stores were not found");
        const idle = settings.idle === true;
        let choosing = false;
        const fail = (error: unknown): void => api.notify(error instanceof Error ? error.message : String(error), "error");
        if (idle) {
            const setIdle = socket.getState().setIdle; const setSelfIsIdle = presence.getState().setSelfIsIdle;
            const stay: Socket = { setIdle: () => setIdle(true) }; const stayHere = { setSelfIsIdle: () => setSelfIsIdle(true) };
            socket.setState(stay); presence.setState(stayHere);
            setIdle(true); setSelfIsIdle(true);
            resources.add(() => {
                if (socket.getState().setIdle === stay.setIdle) socket.setState({ setIdle });
                if (presence.getState().setSelfIsIdle === stayHere.setSelfIsIdle) presence.setState({ setSelfIsIdle });
                setIdle(false); setSelfIsIdle(false);
            });
        }
        api.command({ id: "idle", label: "Toggle Idle", description: "Switch between idle and your normal status.", icon: "clock", run: () => setSetting("idle", !idle).catch(fail) });
        const status = (name: string): string => `[data-context-submenu] button:has(path[fill="var(--ui-status-${name})"])`;
        api.observe(["online", "dnd", "offline"].map(status).join(), option => {
            const online = option.matches(status("online"));
            const leave = (): void => { if (idle && !choosing) void setSetting("idle", false).catch(fail); };
            option.addEventListener("click", leave);
            const menu = option.parentElement!;
            if (menu.querySelector("[data-vackle-root]")) return () => option.removeEventListener("click", leave);
            const choice = option.cloneNode(true) as HTMLButtonElement; choice.dataset.vackleRoot = "";
            const dot = choice.querySelector("path")!;
            dot.setAttribute("fill", "var(--ui-status-idle)");
            dot.setAttribute("d", "M8 0a8 8 0 1 1 0 16a8 8 0 1 1 0-16ZM8 4a4 4 0 1 1 0 8a4 4 0 1 1 0-8Z");
            choice.lastElementChild!.textContent = "Idle";
            choice.addEventListener("click", () => {
                if (online) { choosing = true; option.click(); choosing = false; }
                else document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
                if (!idle) void setSetting("idle", true).catch(fail);
            });
            if (online) option.after(choice); else option.before(choice);
            requestAnimationFrame(() => {
                const over = menu.offsetTop + menu.offsetHeight + 8 - innerHeight;
                if (over > 0) menu.style.marginTop = `-${over}px`;
            });
            return () => { option.removeEventListener("click", leave); choice.remove(); };
        });
    }
} satisfies Plugin;
