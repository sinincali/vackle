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

const arrow = '<div style="position:absolute;pointer-events:none;width:16px;height:6px;top:-6px;z-index:1"><svg width="16" height="7" viewBox="0 0 16 7" aria-hidden="true" style="position:absolute;top:0;left:0"><path d="M 1.771 5.75 L 6.304 1.565 Q 8 0 9.696 1.565 L 14.229 5.75 L 14.229 7 L 1.771 7 Z" fill="var(--ui-layer-tooltip-raised,#26262f)"/></svg></div>';
const dockArrow = '<div style="position:absolute;pointer-events:none;width:16px;height:6px;bottom:-6px;z-index:1"><svg width="16" height="7" viewBox="0 0 16 7" aria-hidden="true" style="position:absolute;bottom:0;left:0"><g transform="translate(16 7) rotate(180)"><path d="M 1.771 5.75 L 6.304 1.565 Q 8 0 9.696 1.565 L 14.229 5.75 L 14.229 7 L 1.771 7 Z" fill="var(--ui-layer-tooltip-raised,#26262f)"/><path d="M 1.771 5.75 L 6.304 1.565 Q 8 0 9.696 1.565 L 14.229 5.75" fill="none" stroke="var(--ui-tooltip-border-strong,#2d2d39)" stroke-width="0.5" stroke-linecap="butt" stroke-linejoin="round"/></g></svg></div>';

export function tooltip(target: HTMLElement, label: string | (() => string), below: boolean | (() => "below" | "above" | "dock") = false, enabled: () => boolean = () => true, wrap = false): () => void {
    let tip: HTMLElement | undefined;
    const hide = (): void => { tip?.remove(); tip = undefined; };
    target.addEventListener("mouseenter", () => {
        hide();
        if (!enabled()) return;
        const text = typeof label === "function" ? label() : label;
        const side = typeof below === "function" ? below() : below ? "below" : "plain";
        tip = document.createElement("div");
        tip.setAttribute("role", "tooltip"); tip.dataset.vackleRoot = "";
        if (side !== "plain") {
            const box = Object.assign(document.createElement("div"), { textContent: text });
            box.style.cssText = (side === "dock" ? "position:relative;padding:6px 10px;border-radius:8px;background:var(--ui-layer-tooltip-raised,#26262f);border:.5px solid var(--ui-tooltip-border-strong,#2d2d39);color:var(--ui-text-primary,#fff);font-size:14px;line-height:20px;" : "position:relative;padding:8px 12px;border-radius:12px;background:var(--ui-layer-tooltip-raised,#26262f);color:var(--ui-text-primary,#fff);font-size:14px;line-height:20px;") + (wrap ? "width:max-content;max-width:280px;white-space:pre-line" : "white-space:nowrap");
            box.insertAdjacentHTML("afterbegin", side === "below" ? arrow : side === "dock" ? dockArrow : arrow.replace("top:-6px", "bottom:-6px;transform:rotate(180deg)"));
            tip.style.cssText = "position:fixed;z-index:300;pointer-events:none;user-select:none" + (side === "dock" ? ";box-shadow:0 0 4px rgba(0,0,0,.15)" : "");
            tip.append(box);
        } else {
            tip.textContent = text;
            tip.style.cssText = "position:fixed;z-index:300;pointer-events:none;padding:6px 10px;border-radius:8px;background:var(--ui-layer-tooltip-raised,#26262f);color:var(--ui-text-primary,#fff);font-size:13px;font-weight:500;white-space:nowrap;box-shadow:0 4px 12px rgb(0 0 0 / .35)";
        }
        document.body.append(tip);
        const anchor = target.getBoundingClientRect(), size = tip.getBoundingClientRect();
        const left = Math.max(4, anchor.left + anchor.width / 2 - size.width / 2);
        tip.style.left = `${left}px`;
        tip.style.top = side === "below" ? `${anchor.bottom + 12}px` : side === "above" ? `${Math.max(4, anchor.top - size.height - 12)}px` : side === "dock" ? `${Math.max(4, anchor.top - size.height - 8)}px` : `${Math.max(4, anchor.top - size.height - 6)}px`;
        if (side !== "plain") (tip.firstElementChild?.firstElementChild as HTMLElement).style.left = `${anchor.left + anchor.width / 2 - left - 8}px`;
    });
    target.addEventListener("mouseleave", hide);
    return hide;
}
