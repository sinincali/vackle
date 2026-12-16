/*
 * Vackle, a modification for Flackle's desktop app
 * Copyright (c) 2026 Vackle contributors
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

import { uiIcon } from "./icons";
import { button, element, settingRow, syncToggle, toggle } from "./primitives";

const colorKeys = ["background", "backgroundEnd", "surface", "composer", "menu", "accent", "text", "muted", "link", "mention", "success", "danger"] as const;
const flagKeys = ["floatingPanels", "floatingHeader", "floatingComposer", "hideScrollbars"] as const;
const ranges = { radius: [0, 24, 12], menuOpacity: [50, 100, 100], menuBlur: [0, 40, 24] } as const;
type ColorKey = typeof colorKeys[number];
type FlagKey = typeof flagKeys[number];
type RangeKey = keyof typeof ranges;
export type StudioTheme = { name: string; extra: string } & Record<ColorKey, string> & Record<FlagKey, boolean> & Record<RangeKey, number>;

const blend = (color: string, amount: number, other: string): string => "#" + [1, 3, 5].map(at =>
    Math.round(parseInt(color.slice(at, at + 2), 16) * amount + parseInt(other.slice(at, at + 2), 16) * (1 - amount)).toString(16).padStart(2, "0")).join("");

function complete(data: Partial<StudioTheme>): StudioTheme {
    const { background = "#0f1020", surface = "#1a1b33", accent = "#7c83ff", text = "#eef0ff" } = data;
    return {
        name: "My theme", extra: "", background, surface, accent, text, backgroundEnd: background, composer: blend(surface, .9, text),
        menu: blend(surface, .92, text), muted: blend(text, .7, surface), link: accent, mention: text, success: "#30d158", danger: "#ff453a",
        floatingPanels: false, floatingHeader: false, floatingComposer: false, hideScrollbars: false,
        radius: ranges.radius[2], menuOpacity: ranges.menuOpacity[2], menuBlur: ranges.menuBlur[2], ...data
    };
}
const defaults: Partial<StudioTheme> = { background: "#0f0f14", backgroundEnd: "#131318", surface: "#17171d", composer: "#1f1f26", menu: "#17171d", accent: "#ef5252", text: "#f2f2f5", muted: "#a8a8b0", link: "#6ea8ff", mention: "#8fb8ff", radius: 12 };
const marker = /^\/\* vackle-studio (\{[^\n]*\}) \*\/\n/;

export function studioCss(theme: StudioTheme): string {
    const { background: bg, backgroundEnd, surface, accent, text, muted, radius } = theme;
    const mix = (color: string, amount: number, other: string): string => `color-mix(in srgb,${color} ${amount}%,${other})`;
    const variables: Record<string, string> = {
        "layer-rail": bg, "layer-frame": bg, "layer-shell": mix(surface, 60, bg), "layer-content": surface,
        "layer-raised": mix(surface, 92, text), "layer-nested": mix(surface, 88, text), "layer-bar": mix(surface, 90, text), "layer-chip": mix(surface, 84, text),
        "layer-bar-elevated": mix(surface, 80, text), "layer-modal-footer": mix(surface, 70, bg), "layer-modal-choice-hover": mix(surface, 88, text),
        "tooltip-border": mix(text, 8, "transparent"), "tooltip-border-strong": mix(text, 10, "transparent"), "chrome-border": mix(text, 10, "transparent"),
        "text-primary": text, "text-secondary": muted, "text-muted": mix(muted, 82, surface), "text-faint": mix(muted, 58, surface),
        "text-placeholder": mix(muted, 58, surface), "text-subtle": mix(muted, 75, surface), "text-accent": accent, "accent-hover": mix(accent, 82, text),
        "text-link": theme.link, "text-mention": theme.mention, success: theme.success, "text-success": theme.success, "text-danger": theme.danger
    };
    const families: [string, string[]][] = [
        [bg, ["layer-rail-raised"]],
        [mix(bg, 88, text), ["layer-rail-elevated", "rail-hover"]],
        [mix(surface, 60, bg), ["layer-sidebar", "status-ring", "skeleton"]],
        [surface, ["layer-sidebar-raised", "sidebar-selected", "layer-content-raised", "layer-settings", "layer-modal"]],
        [mix(surface, 92, text), ["layer-sidebar-elevated", "group-slot", "layer-content-elevated", "layer-control", "layer-settings-raised", "layer-modal-raised", "settings-nav-selected", "settings-nav-hover", "control-focus-content", "composer-strip", "composer-attachments", "stats", "voice-tile", "quick-message", "announcement", "save-bar", "profile-unset"]],
        [mix(surface, 87, text), ["layer-control-raised", "layer-settings-elevated", "layer-modal-elevated", "control-focus-raised", "embed-hover", "suggestion", "scrollbar"]],
        [mix(surface, 80, text), ["layer-control-elevated", "control-focus-nested", "control-focus", "switch-track", "scrollbar-hover"]],
        [theme.composer, ["layer-composer"]],
        [mix(theme.composer, 93, text), ["layer-composer-raised"]],
        [mix(theme.composer, 86, text), ["layer-composer-elevated"]],
        [theme.menu, ["layer-popover", "menu-submenu", "layer-tooltip", "layer-tooltip-raised", "layer-tooltip-elevated", "tooltip-panel"]],
        [mix(theme.menu, 93, text), ["layer-popover-raised", "tooltip-chip", "tooltip-floating"]],
        [mix(theme.menu, 86, text), ["layer-popover-elevated", "tooltip-high"]]
    ];
    for (const [value, names] of families) for (const name of names) variables[name] = value;
    const item = '[class*="SidebarItem_item__"]';
    const rules = [
        `:root{${Object.entries(variables).map(([name, value]) => `--ui-${name}:${value}!important`).join(";")};--vackle-menu:${theme.menu};--color-indigo-300:${mix(accent, 70, text)}!important;--color-indigo-400:${mix(accent, 85, text)}!important;--color-indigo-500:${accent}!important}`,
        `html,body{background:linear-gradient(180deg,${backgroundEnd},${bg}) fixed!important}`,
        `[data-theme-workspace],.relative.flex.shrink-0.h-full.bg-ui-rail,.bg-ui-rail.w-\\[78px\\],.fixed.top-0.z-9999.bg-ui-rail{background:transparent!important}`,
        `a[class*="V2Button_root__"],button[class*="V2Button_root__"]{--v2-button-brand-bg:${accent}!important;--v2-button-primary-bg:${accent}!important;--v2-button-radius:${radius}px!important}`,
        `[class*="V2Switch_root__"]{--v2-switch-track-on:${theme.success}!important}[class*="V2Slider_root__"]{--v2-slider-fill:${accent}!important}`,
        `.bg-ui-accent{background-color:${accent}!important}.rounded-lg,.rounded-xl,.rounded-2xl,.group.relative.min-w-0.rounded-r-lg{border-radius:${radius}px!important}`,
        `.group${item}[data-sidebar-active="true"],a${item}[data-sidebar-active="true"],button${item}[data-sidebar-active="true"]{background-color:${mix(accent, 24, "transparent")}!important}`,
        `.bg-\\[\\#EF5252\\],.\\!bg-\\[\\#EF5252\\]{background-color:${theme.danger}!important}::selection{background:${mix(accent, 40, "transparent")}}`,
        `[role="menu"],[role="listbox"],[class*="V2Popover_surface__"],.fixed[class*="rounded"][class*="bg-ui-"],.fixed>[class*="rounded"][class*="bg-ui-"]{background:${mix(theme.menu, theme.menuOpacity, "transparent")}!important;backdrop-filter:blur(${theme.menuBlur}px)}`,
        composerCss(theme.composer, mix(surface, 84, text))
    ];
    const chat = ".bg-ui-content.border-t>.flex.flex-col.h-full";
    if (theme.floatingPanels) rules.push(
        `.w-72.h-full .bg-ui-shell.border-l,.w-68>.bg-ui-content.border-l{border:0!important;border-radius:${radius}px!important;box-shadow:0 0 0 1px ${mix(text, 8, "transparent")},0 10px 30px #0004!important}`,
        `.w-72.h-full>.relative.h-full.bg-ui-content{background:transparent!important}.w-72.h-full .bg-ui-shell.border-l{width:calc(100% - 8px)!important;height:calc(100% - 8px)!important;overflow:hidden}`,
        `.w-68>.bg-ui-content.border-l{margin:56px 8px 8px 0;height:calc(100% - 64px)!important;overflow:hidden}.w-68>.bg-ui-content.border-l>.shrink-0.h-13.border-b:first-child{display:none}`);
    if (theme.floatingHeader || theme.floatingComposer) rules.push(`${chat}{position:relative}`);
    if (theme.floatingHeader) rules.push(
        `${chat}>.shrink-0.h-13:first-child{position:relative;z-index:10;background:transparent!important;border-bottom-color:transparent!important}`,
        `${chat}>.shrink-0.h-13:first-child::before{content:"";position:absolute;inset:0 8px 4px;z-index:-1;border-radius:${radius}px;background:${mix(surface, 75, "transparent")};backdrop-filter:blur(24px);box-shadow:0 10px 30px #0004;pointer-events:none}`,
        `${chat}>.relative.shrink-0.h-13{position:absolute;top:0;left:0;right:0}${chat}>.flex-1.min-h-0.relative .pt-4.pb-4.pr-4{padding-top:68px}`);
    if (theme.floatingComposer) rules.push(
        `${chat}>.shrink-0.px-2.pb-2,${chat}>.relative.flex.flex-col.flex-1>.shrink-0.px-2.pb-2{position:absolute;bottom:0;left:0;right:0;z-index:5}`,
        `${chat}>.flex-1.min-h-0.relative .pt-4.pb-4.pr-4{padding-bottom:104px}.relative.z-10.flex.min-h-16.rounded-2xl[style*="background-color"]{box-shadow:0 10px 30px #0006!important}`);
    if (theme.hideScrollbars) rules.push("*{scrollbar-width:none!important}::-webkit-scrollbar,.simplebar-track{display:none!important}");
    return `/* vackle-studio ${JSON.stringify(theme).replace(/\*\//g, "*\\/")} */\n${rules.join("\n")}\n${theme.extra}\n`;
}
function composerCss(box: string, chip: string): string {
    const composer = '.relative.z-10.flex.min-h-16.rounded-2xl[style*="background-color"]';
    const toolbar = '.relative.h-7>.absolute.rounded-t-2xl[style*="background-color"]';
    const fixed = (names: string[]): string => names.map(name => `.bg-\\[\\#${name}\\]`).join(",");
    return `${composer},${toolbar},.absolute.bottom-0.left-0.right-0.z-10 .rounded-2xl.bg-ui-raised{background:${box}!important}\n` +
        `${toolbar}::after{content:"";position:absolute;left:100%;top:12px;width:16px;height:16px;background:radial-gradient(circle at 100% 0,transparent 15.5px,${box} 16px)}\n` +
        `.pointer-events-none[style*="linear-gradient(to top, rgb("]{display:none}\n` +
        `${fixed(["04040B", "05050E", "080808", "090909", "14141B", "161624", "181828"])}{background-color:var(--ui-layer-content)!important}\n` +
        `${fixed(["1c1c26", "24242A", "2a2a32", "303044"])}{background-color:${chip}!important}\n`;
}
export function readStudio(css: string): StudioTheme | null {
    try {
        const data = JSON.parse(marker.exec(css)?.[1] ?? "null") as Partial<StudioTheme> | null;
        if (!data) return null;
        const theme = complete(data);
        const valid = colorKeys.every(key => /^#[0-9a-f]{6}$/i.test(theme[key])) && (Object.keys(ranges) as RangeKey[]).every(key => Number.isFinite(theme[key]));
        return valid && typeof theme.extra === "string" ? theme : null;
    } catch { return null; }
}
type Hsv = [number, number, number];
function toHsv(hex: string): Hsv {
    const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255) as Hsv;
    const max = Math.max(r, g, b), range = max - Math.min(r, g, b);
    const hue = !range ? 0 : max === r ? (g - b) / range : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
    return [(hue * 60 + 360) % 360, max ? range / max : 0, max];
}
function toHex([h, s, v]: Hsv): string {
    const channel = (n: number): string => {
        const k = (n + h / 60) % 6;
        return Math.round(255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)))).toString(16).padStart(2, "0");
    };
    return `#${channel(5)}${channel(3)}${channel(1)}`;
}
function colorField(label: string, read: () => string, write: (hex: string) => void, opened: (panel: HTMLElement) => void) {
    const root = element("div", "vackle-color-field");
    const trigger = button("", () => {
        if (!panel.hidden) { close(); return; }
        panel.hidden = false; opened(panel); trigger.setAttribute("aria-expanded", "true");
        document.addEventListener("pointerdown", dismiss, true); window.addEventListener("keydown", dismiss, true);
        panel.scrollIntoView?.({ block: "nearest" });
    });
    const close = (): void => {
        panel.hidden = true; trigger.setAttribute("aria-expanded", "false");
        document.removeEventListener("pointerdown", dismiss, true); window.removeEventListener("keydown", dismiss, true);
    };
    const dismiss = (event: Event): void => {
        if (!panel.hidden && root.isConnected) {
            if (event.type === "keydown") {
                if ((event as KeyboardEvent).key !== "Escape") return;
                event.preventDefault(); event.stopPropagation(); trigger.focus();
            } else if (trigger.contains(event.target as Node) || panel.contains(event.target as Node)) return;
        }
        close();
    }
    trigger.className = "vackle-color-trigger";
    delete trigger.dataset.vackleNative;
    const swatch = element("span", "vackle-color-swatch"), code = element("span");
    trigger.replaceChildren(swatch, code);
    const panel = element("div", "vackle-color-panel"); panel.hidden = true;
    const area = element("div", "vackle-color-area"), dot = element("span", "vackle-color-dot");
    area.append(dot); area.tabIndex = 0; area.setAttribute("aria-label", `${label} shade, use arrow keys`);
    const hue = element("input", "vackle-color-hue"); hue.type = "range"; hue.max = "359"; hue.setAttribute("aria-label", `${label} hue`);
    const hex = element("input", "vackle-input"); hex.maxLength = 7; hex.spellcheck = false; hex.setAttribute("aria-label", `${label} hex code`);
    panel.append(area, hue, hex);
    let hsv = toHsv(read());
    const paint = (): void => {
        const value = read();
        swatch.style.background = value; code.textContent = value.toUpperCase();
        trigger.setAttribute("aria-label", `${label} colour ${value}`);
        area.style.setProperty("--hue", String(hsv[0])); hue.value = String(Math.round(hsv[0]));
        dot.style.left = `${hsv[1] * 100}%`; dot.style.top = `${(1 - hsv[2]) * 100}%`; dot.style.background = value;
        if (document.activeElement !== hex) hex.value = value.toUpperCase();
    };
    const pick = (next: Hsv): void => { hsv = next; write(toHex(hsv)); paint(); };
    const clamp = (value: number): number => Math.max(0, Math.min(1, value));
    const point = (event: PointerEvent): void => {
        const box = area.getBoundingClientRect();
        pick([hsv[0], clamp((event.clientX - box.left) / box.width), 1 - clamp((event.clientY - box.top) / box.height)]);
    };
    area.addEventListener("pointerdown", event => { area.setPointerCapture(event.pointerId); point(event); });
    area.addEventListener("pointermove", event => { if (area.hasPointerCapture(event.pointerId)) point(event); });
    area.addEventListener("keydown", event => {
        const step = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, .02], ArrowDown: [0, -.02] }[event.key];
        if (!step) return;
        event.preventDefault();
        pick([hsv[0], clamp(hsv[1] + step[0]!), clamp(hsv[2] + step[1]!)]);
    });
    hue.addEventListener("input", () => pick([Number(hue.value), hsv[1], hsv[2]]));
    hex.addEventListener("input", () => {
        const value = `#${hex.value.replace("#", "")}`.toLowerCase();
        if (/^#[0-9a-f]{6}$/.test(value)) { hsv = toHsv(value); write(value); paint(); }
    });
    root.append(settingRow(label, "", trigger), panel);
    return { root, panel, sync: () => { hsv = toHsv(read()); paint(); } };
}
export function themeStudio(initial: StudioTheme | null, preview: (css: string) => void, save: (name: string, css: string) => void, cancel: () => void): HTMLElement {
    const theme: StudioTheme = initial ? { ...initial } : complete(defaults);
    const root = element("section", "vackle-studio");
    let frame = 0;
    const update = (): void => {
        frame ||= requestAnimationFrame(() => { frame = 0; if (root.isConnected) preview(studioCss(theme)); });
    };
    const syncs: (() => void)[] = [], panels: HTMLElement[] = [];
    const color = (label: string, key: ColorKey): HTMLElement => {
        const field = colorField(label, () => theme[key], value => { theme[key] = value; update(); }, open => { for (const panel of panels) if (panel !== open) panel.hidden = true; });
        panels.push(field.panel); syncs.push(field.sync);
        return field.root;
    };
    const slider = (label: string, key: RangeKey): HTMLElement => {
        const input = element("input", "vackle-theme-slider"); input.type = "range"; input.setAttribute("aria-label", label);
        const [min, max] = ranges[key], output = element("output", "vackle-theme-value");
        input.min = String(min); input.max = String(max);
        const paint = (): void => {
            input.style.setProperty("--fill", String((theme[key] - min) / (max - min)));
            output.textContent = `${theme[key]}${key === "menuOpacity" ? "%" : "px"}`;
        };
        input.addEventListener("input", () => { theme[key] = Number(input.value); paint(); update(); });
        syncs.push(() => { input.value = String(theme[key]); paint(); });
        const control = element("div", "vackle-theme-range");
        control.append(input, output);
        return settingRow(label, "", control);
    };
    const flag = (label: string, key: FlagKey): HTMLElement => {
        const control = toggle(label, theme[key], enabled => { theme[key] = enabled; update(); });
        syncs.push(() => { const input = control.querySelector("input")!; input.checked = theme[key]; syncToggle(input); });
        return settingRow(label, "", control);
    };
    const extra = element("textarea", "vackle-input"); extra.setAttribute("aria-label", "Extra CSS"); extra.placeholder = "Your own CSS rules";
    extra.style.cssText = "width:100%;height:180px;padding:10px;font-family:monospace;resize:vertical"; extra.spellcheck = false; extra.maxLength = 100000;
    extra.addEventListener("input", () => { theme.extra = extra.value; update(); });
    syncs.push(() => { extra.value = theme.extra; });

    const grid = (...rows: HTMLElement[]): HTMLElement => { const box = element("div", "vackle-studio-grid"); box.append(...rows); return box; };
    const pages: Record<string, HTMLElement[]> = {
        Colours: [grid(color("Background top", "backgroundEnd"), color("Background bottom", "background"), color("Panels", "surface"), color("Message box", "composer"),
            color("Menus and tooltips", "menu"), color("Accent", "accent"), color("Switches", "success"), color("Danger", "danger"))],
        Text: [grid(color("Main text", "text"), color("Secondary text", "muted"), color("Links", "link"), color("Mentions", "mention"))],
        Layout: [slider("Corner roundness", "radius"), flag("Floating side panels", "floatingPanels"), flag("Floating channel header", "floatingHeader"),
            flag("Floating message box", "floatingComposer"), slider("Menu opacity", "menuOpacity"), slider("Menu blur", "menuBlur"), flag("Hide scrollbars", "hideScrollbars")],
        CSS: [extra]
    };
    const tabs = element("div", "vackle-studio-tabs"), body = element("div", "vackle-studio-body");
    const show = (page: string): void => {
        body.replaceChildren(...pages[page]!);
        for (const tab of tabs.children) tab.setAttribute("aria-pressed", String(tab.textContent === page));
    };
    const flat = (label: string, action: () => void, className = "vackle-studio-button"): HTMLButtonElement => {
        const node = element("button", className, label);
        node.type = "button";
        node.addEventListener("click", action);
        return node;
    };
    tabs.append(...Object.keys(pages).map(page => flat(page, () => show(page), "vackle-studio-tab")));

    const name = element("input", "vackle-studio-name"); name.maxLength = 100; name.placeholder = "Theme name"; name.setAttribute("aria-label", "Theme name");
    name.addEventListener("input", () => { theme.name = name.value; update(); });
    syncs.push(() => { name.value = theme.name; });
    const sync = (): void => { for (const run of syncs) run(); };
    const header = element("header", "vackle-studio-bar"), title = element("h3");
    title.append(uiIcon("css", 18), name);
    header.append(title, flat("Cancel", () => { cancelAnimationFrame(frame); cancel(); }), flat("Save theme", () => save(theme.name.trim() || "My theme", studioCss(theme)), "vackle-studio-button vackle-studio-save"));
    const status = element("footer", "vackle-studio-status");
    status.append(element("span", "", "Not saved until you press Save theme"));
    root.append(header, tabs, body, status);
    show("Colours"); sync(); update();
    return root;
}
