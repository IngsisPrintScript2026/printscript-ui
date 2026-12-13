/**
 * US #9 – a test run streamed like an interactive execution (US #10): the engine runs the snippet
 * with the test's inputs (readInput is answered without waiting) and the UI reads its outputs from
 * the session's events as they come out, marking each one against the expected output.
 *
 * The final result follows the same rule as POST /test/run: no errors, and the outputs (trimmed,
 * with \r\n as \n) equal the expected ones, in order and count.
 */
import {ConnectionState, InteractiveEvents} from "./interactive.ts";

export type TestRunStart = { sessionId: string; expectedOutputs: string[] };

export interface TestRunApi {
    startTestRun(testId: string, snippetId: string): Promise<TestRunStart>;
    getInteractiveEvents(sessionId: string, from: number): Promise<InteractiveEvents>;
}

export type TestRunStatus = "IDLE" | "RUNNING" | "PASSED" | "FAILED";

export type TestLine = {
    text: string;
    /** The output expected at this position; undefined if the snippet printed more than expected. */
    expected?: string;
    ok: boolean;
};

export type TestRunState = {
    status: TestRunStatus;
    lines: TestLine[];
    /** Expected outputs that never came out (known once the run finished). */
    missing: string[];
    errors: string[];
    connection: ConnectionState;
};

export const idleTestRun: TestRunState = {
    status: "IDLE",
    lines: [],
    missing: [],
    errors: [],
    connection: "online",
};

const MIN_BACKOFF_MS = 500;
const MAX_BACKOFF_MS = 10_000;

const normalize = (text: string | null) => (text ?? "null").replace(/\r\n/g, "\n").trim();

const statusOf = (err: unknown): number | undefined =>
    typeof err === "object" && err !== null && "status" in err ? Number((err as { status: unknown }).status) : undefined;

export class TestRun {
    private state: TestRunState = {...idleTestRun};
    private expected: string[] = [];
    private cursor = 0;
    private stopped = false;

    constructor(
        private readonly api: TestRunApi,
        private readonly onChange: (state: TestRunState) => void,
        private readonly sleep: (ms: number) => Promise<void> = ms => new Promise(r => setTimeout(r, ms)),
    ) {
    }

    async start(testId: string, snippetId: string): Promise<void> {
        this.update({...idleTestRun, status: "RUNNING", connection: "connecting"});
        let started: TestRunStart;
        try {
            started = await this.api.startTestRun(testId, snippetId);
        } catch (err) {
            const status = statusOf(err);
            this.finish([status === 403 ? "You don't have access to this snippet" : "Could not start the test"]);
            return;
        }
        this.expected = started.expectedOutputs ?? [];
        await this.poll(started.sessionId);
    }

    /** Stops reading events (e.g. the modal closes); the engine finishes the run by itself. */
    stop(): void {
        this.stopped = true;
    }

    private async poll(sessionId: string): Promise<void> {
        let backoff = MIN_BACKOFF_MS;
        while (!this.stopped && this.state.status === "RUNNING") {
            try {
                this.apply(await this.api.getInteractiveEvents(sessionId, this.cursor));
                backoff = MIN_BACKOFF_MS;
            } catch (err) {
                if (statusOf(err) === 404 || statusOf(err) === 403) {
                    this.finish(["The test run no longer exists"]);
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
        let finishedWith: string[] | undefined;
        for (const event of res.events) {
            if (event.seq < this.cursor) continue;
            if (event.type === "OUTPUT") lines.push(this.line(event.text, lines.length));
            if (event.type === "FINISHED") finishedWith = event.errors ?? [];
        }
        this.cursor = Math.max(this.cursor, res.next);
        this.update({lines, connection: "online"});
        if (finishedWith !== undefined || res.finished) this.finish(finishedWith ?? []);
    }

    private line(text: string | null, index: number): TestLine {
        const expected = this.expected[index];
        return {
            text: text ?? "",
            expected,
            ok: expected !== undefined && normalize(text) === normalize(expected),
        };
    }

    private finish(engineErrors: string[]): void {
        const {lines} = this.state;
        const missing = this.expected.slice(lines.length);
        const matches = missing.length === 0 && lines.every(l => l.ok);
        const errors = engineErrors.length || matches ? engineErrors : ["Output mismatch"];
        this.update({
            status: errors.length === 0 ? "PASSED" : "FAILED",
            missing,
            errors,
            connection: "online",
        });
    }

    private update(patch: Partial<TestRunState>): void {
        this.state = {...this.state, ...patch};
        this.onChange(this.state);
    }
}
