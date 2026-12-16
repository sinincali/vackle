import { flackleModule } from "./flackleStores";
import { utilities } from "./utilityTable";

const modules = { V2Button: "variantDestructive:\"_", V2Switch: "thumbOnLg:\"_", V2Slider: "detentFilled:\"_", SidebarItem: "rightPanelRow:\"_" };
const anchors: [string, string][] = [
    ["settings-sidebar-nav", '[role="tablist"][aria-label="Settings navigation"]'],
    ["settings-scroll", '[role="dialog"][aria-label="Settings"] .w-56 ~ [data-simplebar]'],
    ["rich-composer-input", "[data-compose-surface] textarea"],
    ["w-72", ".bg-ui-rail div:has(> .relative.h-full.bg-ui-content)"],
    ["w-68", ':has(> [aria-label="Resize member list"])'],
    ["border-b", '[aria-label="Resize member list"] ~ div > .shrink-0.h-13:first-child'],
    ["bg-ui-shell", ".w-72 .border-l.border-t.flex-col"],
    ["nav-rail-scroll", '[class~="w-[78px]"] > * > :has([data-rail-icon])'],
    ["server-sidebar-content", ".w-72 .simplebar-content"],
    ["server-member-list-content", '[aria-label="Resize member list"] ~ div .simplebar-content'],
    ["group", "[data-key] > div"],
    ["group", '.server-sidebar-content [class*="SidebarItem_item__"]'],
    ["V2Popover_surface__f", '[data-context-submenu="true"]'],
    ["V2Popover_surface__f", '.rounded-2xl:has([role="tablist"][aria-label="Picker"])'],
    ["group", ".server-sidebar-content div:has(> img.object-cover)"]
];
const names = new Map<string, Set<string>>();
const hashes = new Map<string, Set<string>>();
const native = new Map<string, string>();

export const normalize = (declarations: string): string => declarations.replace(/\s+/g, "").replace(/(?<![\d.])0\./g, ".").replace(/calc\(infinity\*1px\)|3\.40282e\+?38px|3\.35544e\+?0?7px/g, "FULL").split(";").filter(Boolean).sort().join(";");
export const nativeClass = (name: string): string => native.get(name) ?? "";

function alias(map: Map<string, Set<string>>, from: string, to: string): void {
    map.set(from, (map.get(from) ?? new Set()).add(to));
}

function readStylesheets(): void {
    const found = new Map<string, Set<string>>();
    const composite = new Set<string>();
    const walk = (rules: CSSRuleList, context: string, parent: string): void => {
        for (const rule of rules) {
            const { selectorText, style, cssRules, media } = rule as CSSStyleRule & CSSMediaRule;
            const selector = selectorText?.startsWith("&") ? parent + selectorText.slice(1) : selectorText ?? parent;
            if (style?.length) for (const part of selector.split(/,\s*/)) {
                const match = part.match(/^\.(_[\w-]{9})(:[\w-]+)?$/);
                if (!match) {
                    const subject = part.match(/^\.(_[\w-]{9})/)?.[1];
                    if (subject) composite.add(subject);
                    continue;
                }
                const scope = `${context.includes("hover") ? "" : context}|${match[2] ?? ""}|`;
                const id = match[1] + " " + scope;
                found.set(id, (found.get(id) ?? new Set()).add(normalize(style.cssText)));
            }
            if (cssRules?.length) walk(cssRules, media ? `${context}@${media.mediaText}` : context, selector);
        }
    };
    for (const sheet of document.styleSheets) {
        try { walk(sheet.cssRules, "", ""); } catch { continue; }
    }
    const wanted = new Map(Object.entries(utilities).flatMap(([name, keys]) => keys.map(key => [key, name] as const)));
    for (const [id, declarations] of found) {
        const [hash, scope] = [id.slice(0, id.indexOf(" ")), id.slice(id.indexOf(" ") + 1)];
        const name = declarations.size === 1 ? wanted.get(scope + [...declarations][0]) : undefined;
        if (!name) continue;
        alias(names, hash, name);
        if (!composite.has(hash)) alias(hashes, name, hash);
    }
}

function readModules(): void {
    for (const [component, needle] of Object.entries(modules)) {
        if ([...native.keys()].some(key => key.startsWith(`${component}_`))) continue;
        for (const [key, value] of Object.entries(flackleModule(needle) ?? {})) {
            if (typeof value !== "string") continue;
            native.set(`${component}_${key}`, value);
            for (const token of value.split(" ")) if (!names.has(token)) alias(names, token, `${component}_${key}__f`);
        }
    }
}

export function tag(element: Element): void {
    const tokens = [...element.classList];
    const own = !tokens.some(token => /^_[\w-]{9}$/.test(token)) || element.closest("[data-vackle-root],#vackle-toolbox-menu") !== null;
    for (const token of tokens) for (const other of [...names.get(token) ?? [], ...own ? hashes.get(token) ?? [] : []]) if (!element.classList.contains(other)) element.classList.add(other);
}

function tagTree(root: Element): void {
    tag(root);
    for (const element of root.querySelectorAll("[class]")) tag(element);
}

function tagAnchors(): void {
    for (const [name, selector] of anchors) for (const element of document.querySelectorAll(selector)) if (!element.classList.contains(name)) element.classList.add(name);
}

export function restoreClassNames(): () => void {
    const refresh = (): void => { readStylesheets(); readModules(); tagTree(document.documentElement); tagAnchors(); };
    const observer = new MutationObserver(records => {
        let added = false;
        for (const record of records) {
            if (record.type === "attributes") tag(record.target as Element);
            for (const node of record.addedNodes) if (node instanceof Element) { tagTree(node); added = true; }
        }
        if (added) tagAnchors();
    });
    const loaded = (event: Event): void => { if (event.target instanceof HTMLLinkElement) refresh(); };
    observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
    document.addEventListener("load", loaded, true);
    refresh();
    return () => { observer.disconnect(); document.removeEventListener("load", loaded, true); names.clear(); hashes.clear(); native.clear(); };
}
