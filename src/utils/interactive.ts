/**
 * US #10 – interactive execution, terminal-like: outputs show up as the snippet
 * prints them and every readInput waits for the user to type.
 *
 * Resilience:
 *  - Events are read with a cursor (seq). If the connection or the engine goes
 *    down, polling retries with backoff and continues from the cursor: nothing
 *    is lost or shown twice.
 *  - Typed inputs go to a queue (persisted in sessionStorage) and are sent in
 *    order with their index until the server confirms them. The engine ignores
 *    an index it already has, so retries never duplicate an input.
 *  - Reloading the page resumes the same session from the stored queue.
 */

export type InteractiveEventType = "OUTPUT" | "INPUT_REQUEST" | "FINISHED";

export type InteractiveEvent = {
    seq: number;
    type: InteractiveEventType;
    text: string | null;
    errors: string[];
};

export type InteractiveEvents = {
    events: InteractiveEvent[];
    next: number;
    finished: boolean;
};

export interface InteractiveApi {
    startInteractive(snippetId: string, envs: Record<string, string>): Promise<{ sessionId: string }>;
    getInteractiveEvents(sessionId: string, from: number): Promise<InteractiveEvents>;
    sendInteractiveInput(sessionId: string, value: string, index: number): Promise<void>;
}

export type ConnectionState = "connecting" | "online" | "reconnecting";

export type InteractiveState = {
    lines: string[];
    /** The snippet is blocked on a readInput nobody answered yet. */
    waitingInput: boolean;
    finished: boolean;
    errors: string[];
    connection: ConnectionState;
    /** Typed inputs not confirmed by the server yet. */
    pendingInputs: number;
};

export const initialInteractiveState: InteractiveState = {
    lines: [],
    waitingInput: false,
    finished: false,
    errors: [],
    connection: "connecting",
    pendingInputs: 0,
};

type Persisted = { sessionId: string; inputs: string[]; acked: number };

type KeyValueStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const MIN_BACKOFF_MS = 500;
const MAX_BACKOFF_MS = 10_000;

const storageKey = (snippetId: string) => `interactive-run:${snippetId}`;

const statusOf = (err: unknown): number | undefined =>
    typeof err === "object" && err !== null && "status" in err ? Number((err as { status: unknown }).status) : undefined;

const defaultStorage = (): KeyValueStorage | undefined =>
    typeof sessionStorage === "undefined" ? undefined : sessionStorage;

export const hasStoredSession = (snippetId: string, storage = defaultStorage()): boolean =>
    !!storage?.getItem(storageKey(snippetId));

export class InteractiveRun {
    private state: InteractiveState = {...initialInteractiveState};
    private persisted?: Persisted;
    private cursor = 0;
    private inputRequests = 0;
    private stopped = false;
    private flushing = false;

    constructor(
        private readonly api: InteractiveApi,
        private readonly snippetId: string,
        private readonly envs: Record<string, string>,
        private readonly onChange: (state: InteractiveState) => void,
        private readonly storage: KeyValueStorage | undefined = defaultStorage(),
        private readonly sleep: (ms: number) => Promise<void> = ms => new Promise(r => setTimeout(r, ms)),
    ) {
    }

    /** resume: continue the session stored for this snippet (e.g. after reloading the page). */
    async start(resume = false): Promise<void> {
        this.persisted = resume ? this.load() : undefined;
        if (!this.persisted) {
            const sessionId = await this.retry(() => this.api.startInteractive(this.snippetId, this.envs));
            if (!sessionId) return;
            this.persisted = {sessionId: sessionId.sessionId, inputs: [], acked: 0};
            this.save();
        }
        this.update({pendingInputs: this.persisted.inputs.length - this.persisted.acked});
        void this.flushInputs();
        await this.pollEvents();
    }

    /** Stops for good: forgets the session. */
    stop(): void {
        this.stopped = true;
        this.storage?.removeItem(storageKey(this.snippetId));
    }

    /** Stops polling but keeps the session to resume it (e.g. the component unmounts). */
    detach(): void {
        this.stopped = true;
    }

    sendInput(value: string): void {
        if (!this.persisted || this.state.finished) return;
        this.persisted.inputs.push(value);
        this.save();
        this.update({
            waitingInput: this.inputRequests > this.persisted.inputs.length,
            pendingInputs: this.persisted.inputs.length - this.persisted.acked,
        });
        void this.flushInputs();
    }

    private async pollEvents(): Promise<void> {
        let backoff = MIN_BACKOFF_MS;
        while (!this.stopped && !this.state.finished && this.persisted) {
            try {
                const res = await this.api.getInteractiveEvents(this.persisted.sessionId, this.cursor);
                backoff = MIN_BACKOFF_MS;
                this.apply(res);
            } catch (err) {
                if (statusOf(err) === 404 || statusOf(err) === 403) {
                    this.finish(["The execution no longer exists"]);
                    return;
                }
                this.update({connection: "reconnecting"});
                await this.sleep(backoff);
                backoff = Math.min(backoff * 2, MAX_BACKOFF_MS);
            }
        }
    }

    private apply(res: InteractiveEvents): void {
        const lines = [...this.state.lines];
        let finished = false;
        let errors = this.state.errors;
        for (const event of res.events) {
            if (event.seq < this.cursor) continue;
            if (event.type === "OUTPUT") lines.push(event.text ?? "");
            if (event.type === "INPUT_REQUEST") this.inputRequests++;
            if (event.type === "FINISHED") {
                finished = true;
                errors = event.errors ?? [];
            }
        }
        this.cursor = Math.max(this.cursor, res.next);
        const typed = this.persisted?.inputs.length ?? 0;
        this.update({
            lines,
            connection: "online",
            waitingInput: !finished && this.inputRequests > typed,
        });
        if (finished || res.finished) this.finish(errors);
    }

    private async flushInputs(): Promise<void> {
        if (this.flushing) return;
        this.flushing = true;
        let backoff = MIN_BACKOFF_MS;
        try {
            while (!this.stopped && this.persisted && this.persisted.acked < this.persisted.inputs.length) {
                const index = this.persisted.acked;
                try {
                    await this.api.sendInteractiveInput(this.persisted.sessionId, this.persisted.inputs[index], index);
                    this.persisted.acked++;
                    this.save();
                    backoff = MIN_BACKOFF_MS;
                    this.update({pendingInputs: this.persisted.inputs.length - this.persisted.acked});
                } catch (err) {
                    if (statusOf(err) === 409 || statusOf(err) === 404 || statusOf(err) === 403) {
                        // Finished execution or invalid order: retrying makes no sense.
                        return;
                    }
                    this.update({connection: "reconnecting"});
                    await this.sleep(backoff);
                    backoff = Math.min(backoff * 2, MAX_BACKOFF_MS);
                }
            }
        } finally {
            this.flushing = false;
        }
    }

    private async retry<T>(operation: () => Promise<T>): Promise<T | undefined> {
        let backoff = MIN_BACKOFF_MS;
        while (!this.stopped) {
            try {
                return await operation();
            } catch (err) {
                const status = statusOf(err);
                if (status !== undefined && status >= 400 && status < 500) {
                    this.finish([status === 403 ? "You don't have access to this snippet" : "Could not start"]);
                    return undefined;
                }
                this.update({connection: "reconnecting"});
                await this.sleep(backoff);
                backoff = Math.min(backoff * 2, MAX_BACKOFF_MS);
            }
        }
        return undefined;
    }

    private finish(errors: string[]): void {
        this.storage?.removeItem(storageKey(this.snippetId));
        this.update({finished: true, waitingInput: false, errors});
    }

    private load(): Persisted | undefined {
        const raw = this.storage?.getItem(storageKey(this.snippetId));
        if (!raw) return undefined;
        try {
            return JSON.parse(raw) as Persisted;
        } catch {
            return undefined;
        }
    }

    private save(): void {
        if (this.persisted) this.storage?.setItem(storageKey(this.snippetId), JSON.stringify(this.persisted));
    }

    private update(patch: Partial<InteractiveState>): void {
        this.state = {...this.state, ...patch};
        this.onChange(this.state);
    }
}
