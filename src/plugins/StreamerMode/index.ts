import type { Plugin } from "../../api/types";
import { fiberProps } from "../../components/reactFiber";
import { flackleMe, flackleStore, type FlackleUser } from "../../components/flackleStores";

const on = "html[data-streamer]";

const masked = ["[data-secret]"];

const css = `
${masked.map(s => `${on} ${s}`).join(",")} { font-size: 0 !important; }
${masked.map(s => `${on} ${s}::after`).join(",")} { content: "*****"; font-size: 14px; }
${on} [data-initial]::after { content: attr(data-initial) "*****"; }
${on} input:not([type=checkbox], [type=radio], [type=range]) { -webkit-text-security: disc !important; }
`;

function knownUsers(): (FlackleUser | null | undefined)[] {
    const members = flackleStore<{ byServer: Record<string, { membersById?: Record<string, { user?: FlackleUser }> } | undefined> }>("fetchMentionedMembers")?.getState().byServer ?? {};
    const chats = flackleStore<{ conversations: { members?: { user?: FlackleUser }[] }[] }>("setActiveConversation")?.getState().conversations ?? [];
    const social = flackleStore<{ friends: FlackleUser[]; blockedUsers: FlackleUser[] }>("removeFriendBySnowflake")?.getState();
    const users = [
        flackleMe(),
        ...Object.values(members).flatMap(server => Object.values(server?.membersById ?? {}).map(member => member.user)),
        ...chats.flatMap(chat => (chat.members ?? []).map(member => member.user)),
        ...social?.friends ?? [],
        ...social?.blockedUsers ?? []
    ];
    return users;
}

const senders = (): FlackleUser[] => [...document.querySelectorAll("[data-message-id]")].flatMap(row => {
    for (const props of fiberProps(row, 3)) {
        const sender = (props.message as { sender?: FlackleUser } | undefined)?.sender;
        if (sender) return [sender];
    }
    return [];
});

const skip = "button[aria-pressed], [data-vackle-root]";

const email = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const phone = /^\+?[\d\s().-]{9,}$/;

const owner = (target: object, key: string): object | undefined => {
    let current: object | null = target;
    while (current && !Object.hasOwn(current, key)) current = Object.getPrototypeOf(current) as object | null;
    return current ?? undefined;
};

export default {
    id: "streamer-mode", name: "Streamer Mode",
    description: "Hides names and account details and silences notifications while you screenshare. Ctrl+Shift+S toggles it.",
    version: "1.0.0", author: "moon", tags: ["Privacy"], enabledByDefault: false,
    settings: {
        always: { label: "Hide even when not screensharing", default: false },
        ignore: { label: "Words to never hide (comma separated)", default: "vackle, privacy, safety, everyone, here" }
    },

    async start({ settings, resources, api }) {
        const always = settings.always === true;
        const ignored = String(settings.ignore).toLowerCase().split(",").map(word => word.trim());
        let displayNames = new Set<string>();
        const loadNames = (): void => {
            const users = [...knownUsers(), ...senders()];
            const clean = (list: (string | null | undefined)[]): Set<string> => new Set(list
                .filter((name): name is string => Boolean(name))
                .map(name => name.trim().toLowerCase())
                .filter(name => !ignored.includes(name)));
            names = clean(users.map(user => user?.username));
            displayNames = clean(users.map(user => user?.display_name));
            const mine = flackleMe()?.username;
            if (mine) names.add(mine.toLowerCase());
        };
        let active = false;
        let names = new Set<string>();
        let streams: MediaStream[] = [];

        const check = (element: Element): void => {
            if (element.childElementCount > 0) return;
            const text = element.textContent?.trim() ?? "";
            const name = text.replace(/^@/, "");
            const lower = name.toLowerCase();
            const visible = name.replace(/[\s\p{Cf}\u115F\u1160\u3164\uFFA0]/gu, "") !== "";
            const allowed = visible && !element.closest(skip);
            const full = allowed && (names.has(lower) || email.test(text) || phone.test(text));
            const partial = allowed && !full && displayNames.has(lower);
            element.toggleAttribute("data-secret", full || partial);
            if (partial) element.setAttribute("data-initial", Array.from(name)[0] ?? "");
            else element.removeAttribute("data-initial");
        };
        const scan = (root: Element): void => { check(root); root.querySelectorAll("*").forEach(check); };

        const observer = new MutationObserver(changes => {
            if (!active) return;
            for (const change of changes) {
                const target = change.target instanceof Element ? change.target : change.target.parentElement;
                if (target) check(target);
                change.addedNodes.forEach(node => { if (node instanceof Element) scan(node); });
            }
        });
        observer.observe(document.body, { subtree: true, childList: true, characterData: true });
        resources.add(() => observer.disconnect());

        const setActive = (value: boolean): void => {
            active = value;
            document.documentElement.toggleAttribute("data-streamer", value);
            if (value) { loadNames(); scan(document.body); }
        };
        resources.add(() => setActive(false));

        const timer = setInterval(() => {
            if (streams.length) {
                streams = streams.filter(stream => stream.getVideoTracks().some(track => track.readyState === "live"));
                if (!streams.length && !always) setActive(false);
            }
            if (active) { loadNames(); scan(document.body); }
        }, 1000);
        resources.add(() => clearInterval(timer));

        const media = navigator.mediaDevices && owner(navigator.mediaDevices, "getDisplayMedia");
        if (media) api.patch(media, "getDisplayMedia", original => async function (this: MediaDevices, ...args: unknown[]) {
            const wasActive = active;
            setActive(true);
            try {
                const stream = await original.apply(this, args) as MediaStream;
                streams.push(stream);
                return stream;
            } catch (error) {
                setActive(wasActive);
                throw error;
            }
        });

        const voice = flackleStore<{ localState: { screenSharing: boolean } }>("applyForceMove");
        if (voice) {
            let sharing = voice.getState().localState.screenSharing;
            if (sharing) setActive(true);
            resources.add(voice.subscribe(state => {
                const next = state.localState.screenSharing;
                if (next === sharing) return;
                sharing = next;
                if (next) setActive(true); else if (!always && !streams.length) setActive(false);
            }));
        }

        resources.listen(window, "keydown", event => {
            const key = event as KeyboardEvent;
            if (key.ctrlKey && key.shiftKey && key.code === "KeyS") { key.preventDefault(); setActive(!active); }
        });
        api.command({ id: "toggle-streamer-mode", label: "Toggle Streamer Mode", description: "Hide or show private details.", run: () => setActive(!active) });

        api.patch(HTMLMediaElement.prototype, "play", play => function (this: HTMLMediaElement) {
            const sound = `${this.dataset.vackleSound ?? ""} ${this.src}`;
            return active && sound.includes("notification") ? Promise.resolve() : play.call(this);
        });
        api.patch(globalThis, "fetch", original => (...args: unknown[]) => {
            const url = String(args[0] instanceof Request ? args[0].url : args[0]);
            return active && url.includes("send_desktop_notification")
                ? Promise.resolve(new Response("null", { headers: { "Content-Type": "application/json", "Tauri-Response": "ok" } }))
                : original(...args);
        });
        const webview = (window as { chrome?: { webview?: object } }).chrome?.webview;
        const tauri = Reflect.get(window, "__TAURI_INTERNALS__") as { runCallback?(id: number, data: unknown): void } | undefined;
        const sender = webview && owner(webview, "postMessage");
        if (sender) api.patch(sender, "postMessage", post => (...args: unknown[]) => {
            if (active && typeof args[0] === "string" && args[0].includes('"send_desktop_notification"')) {
                try {
                    const message = JSON.parse(args[0]) as { cmd?: unknown; callback?: unknown };
                    if (message.cmd === "send_desktop_notification" && typeof message.callback === "number") { tauri?.runCallback?.(message.callback, null); return undefined; }
                } catch {}
            }
            return post.apply(webview, args);
        });

        await resources.style(css);
        if (always) setActive(true);
    }
} satisfies Plugin;
