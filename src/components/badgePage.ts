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

import { profileBadge } from "./customBadge";
import { flackleMe, flackleStore } from "./flackleStores";
import { openExternal } from "./openExternal";
import { showPerk } from "./perkModal";
import { uiIcon } from "./icons";
import { element, heading, onDispose } from "./primitives";
import { tooltip } from "./tooltip";
import { submitMessage, type BadgeCatalog, type BadgeLook, type Perk } from "../shared/badgeDesign";

const SERVER = "368164686014713856";
const INVITE = "https://flackle.com/invite/vackle";
const SIZE = 128;
const MAX_FILE = 10 * 1024 * 1024;
const MAX_OUTPUT = 50 * 1024;
interface Account { membership?: string; badges?: { name: string; description?: string; icon_url?: string | null }[]; }
interface Accounts { fetchProfile(username: string, userId: string): Promise<Account | null>; }

async function shrink(file: File): Promise<{ base64: string; url: string }> {
    if (file.size > MAX_FILE) throw new Error("That image is bigger than 10 MB.");
    const bitmap = await createImageBitmap(file).catch(() => { throw new Error("That file isn't an image."); });
    const side = Math.min(bitmap.width, bitmap.height);
    if (side < SIZE) throw new Error(`The image must be at least ${SIZE} × ${SIZE}.`);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Couldn't prepare the image.");
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
    bitmap.close();
    for (const quality of [0.9, 0.8, 0.7, 0.6, 0.5]) {
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", quality));
        if (!blob || blob.type !== "image/webp" || blob.size > MAX_OUTPUT) continue;
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let text = "";
        for (let index = 0; index < bytes.length; index += 0x8000) text += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
        const base64 = btoa(text);
        return { base64, url: `data:image/webp;base64,${base64}` };
    }
    throw new Error("The image is still too big after shrinking. Try a simpler one.");
}

export function badgePage(submit: ((request: { user: string; image: string }) => Promise<unknown>) | undefined, notify: (message: string) => void, current?: () => Promise<BadgeCatalog>): HTMLElement {
    const root = element("div", "vackle-page");
    root.append(heading("Custom Badge", ""));
    const section = element("section", "vackle-section vackle-sync-section");
    const status = element("span", "vackle-hint", "");
    const head = element("div", "vackle-sync-head"); head.append(element("h3", "vackle-section-title", "Your badge"), status);
    const stage = element("div", "vackle-badge-stage");
    const hint = element("p", "vackle-hint", "Lifters only. Your image is cropped to a square and shrunk to 128 × 128. An admin approves it first, then it shows within a minute for everyone using Vackle.");

    let own: BadgeLook | undefined, chosen: { base64: string; url: string } | undefined, access: "checking" | "join" | "ok" = "checking", invite = INVITE;
    let perk: Perk | undefined, account: Account | null | undefined, drops: (() => void)[] = [];
    const clear = (): void => { for (const drop of drops) drop(); drops = []; };
    const picture = (url: string | null | undefined): HTMLImageElement[] => {
        if (!url) return [];
        const image = Object.assign(element("img"), { src: url, alt: "", draggable: false });
        image.addEventListener("error", () => image.remove());
        return [image];
    };
    const native = (name: string, url: string | null | undefined, text = name): HTMLElement => {
        const node = element("span", "vackle-profile-badge"); node.setAttribute("role", "img"); node.setAttribute("aria-label", name);
        node.append(...url ? picture(url) : [uiIcon("badge", 16)]);
        drops.push(tooltip(node, text, true));
        return node;
    };
    const preview = (look: BadgeLook | undefined): HTMLElement => {
        const me = flackleMe(), card = element("div", "vackle-profile"), banner = element("div", "vackle-profile-banner");
        const body = element("div", "vackle-profile-body"), avatar = element("div", "vackle-profile-avatar"), line = element("div", "vackle-profile-line");
        banner.append(...picture(me?.banner_url)); avatar.append(...picture(me?.avatar_url));
        line.append(element("p", "vackle-profile-handle", `@${me?.username ?? "you"}`));
        const row = element("div", "vackle-profile-badges");
        if (look) {
            const shown = perk, badge = profileBadge(look, shown?.title ?? "Your badge", shown && (() => showPerk(look, shown, notify)));
            drops.push(badge.dispose); row.append(badge.element);
        }
        if (account?.membership === "beyond") row.append(native("Flackle Beyond", "/badges/beyond-96.png"));
        for (const badge of account?.badges ?? []) row.append(native(badge.name, badge.icon_url, badge.description ? `${badge.name}: ${badge.description}` : badge.name));
        line.append(row);
        body.append(avatar, element("p", "vackle-profile-name", me?.display_name || me?.username || "You"), line);
        card.append(banner, body);
        return card;
    };
    onDispose(root, clear);
    const segment = (label: string, action: () => void): HTMLButtonElement => {
        const node = element("button", "", label); node.type = "button"; node.addEventListener("click", action); return node;
    };
    const input = element("input"); input.type = "file"; input.accept = "image/*"; input.hidden = true;
    const choose = segment("Choose image", () => input.click());
    const join = segment("Join the server", () => openExternal(invite, notify));
    let sending = false;
    const send = segment("Send for approval", () => {
        const user = flackleMe()?.id;
        if (!chosen || access !== "ok") return;
        if (!user) { notify("Couldn't find your Flackle account."); return; }
        if (!submit) { notify("Sending a badge isn't available here. Run Vackle.exe and choose Repair."); return; }
        sending = true; show();
        submit({ user, image: chosen.base64 }).then(result => notify(submitMessage(result)), () => notify("Couldn't reach Vackle right now. Try again later.")).finally(() => { sending = false; show(); });
    });
    const actions = element("div", "vackle-sync-actions");
    input.addEventListener("change", () => {
        const file = input.files?.[0];
        input.value = "";
        if (!file) return;
        shrink(file).then(result => { chosen = result; show(); }, (error: unknown) => notify(error instanceof Error ? error.message : "Couldn't use that image."));
    });

    function show(): void {
        clear();
        const blocked = access === "join";
        if (blocked) stage.replaceChildren(element("span", "vackle-hint", "Join the Vackle server to get your own badge. Badges are for people who lift the server."));
        else {
            const caption = chosen ? "Preview of your new badge. It only shows to others once approved." : own ? "This is your badge on your profile." : "You don't have a badge yet. Choose an image to preview it here.";
            stage.replaceChildren(preview(chosen ? { image: chosen.url } : own), element("span", "vackle-hint", caption));
        }
        status.textContent = access === "join" ? "Not in the server" : access === "checking" ? "Checking…" : own ? "Active" : "None yet";
        choose.disabled = blocked;
        send.disabled = blocked || sending || !chosen;
        actions.replaceChildren(...access === "join" ? [join] : [choose, send, input]);
    }

    const me = flackleMe(), user = me?.id;
    if (me?.username) flackleStore<Accounts>("fetchProfile")?.getState().fetchProfile(me.username, me.id).then(result => { account = result; show(); }, () => undefined);
    const servers = flackleStore<{ servers?: { id: string }[] }>("setServerNotificationLevel")?.getState().servers;
    const inServer = !servers?.length || servers.some(server => server.id === SERVER);
    if (!inServer) access = "join";
    else if (current && user) {
        current().then(catalog => {
            own = catalog.badges.find(badge => badge.user === user);
            perk = catalog.perk;
            invite = perk.link?.url ?? INVITE;
            access = "ok";
            show();
        }, () => { access = "ok"; status.textContent = "Couldn't check"; show(); });
    } else access = "ok";
    section.append(head, stage, actions, hint);
    root.append(section);
    show();
    return root;
}
