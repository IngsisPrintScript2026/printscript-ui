import {Alert, Chip, OutlinedInput, Stack} from "@mui/material";
import {highlight, languages} from "prismjs";
import Editor from "react-simple-code-editor";
import {Bòx} from "../components/snippet-table/SnippetBox.tsx";
import {useEffect, useMemo, useRef, useState} from "react";
import {Snippet} from "../utils/snippet.ts";
import {hasStoredSession} from "../utils/interactive.ts";
import {useInteractiveRun} from "../utils/useInteractiveRun.ts";

type RunSnippetProps = {
    snippet: Snippet;
    setRunSnippet: (isRunning: boolean) => void;
    runSnippet: boolean;
    envs?: string[];
};

function normalizeEnvs(envList: string[]): Record<string, string> {
    const map: Record<string, string> = {};
    for (const env of envList) {
        const [key, value] = env.split("=");
        if (key && value !== undefined) map[key] = value;
    }
    return map;
}

export const SnippetExecution = ({snippet, setRunSnippet, runSnippet, envs = []}: RunSnippetProps) => {
    const envMap = useMemo(() => normalizeEnvs(envs), [envs]);
    const {state, start, stop, sendInput} = useInteractiveRun(snippet.id, envMap);
    const [input, setInput] = useState("");
    const active = useRef(false);

    useEffect(() => {
        if (hasStoredSession(snippet.id)) {
            active.current = true;
            start(true);
            setRunSnippet(true);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [snippet.id]);

    useEffect(() => {
        if (runSnippet && !active.current) {
            active.current = true;
            start(false);
        } else if (!runSnippet && active.current) {
            active.current = false;
            stop();
        }
    }, [runSnippet, start, stop]);

    useEffect(() => {
        if (state.finished && active.current) {
            active.current = false;
            setRunSnippet(false);
        }
    }, [state.finished, setRunSnippet]);

    const handleEnter = (event: { key: string }) => {
        if (event.key !== "Enter" || !state.waitingInput) return;
        sendInput(input);
        setInput("");
    };

    const output = state.lines.join("\n");

    return (
        <>
            {(runSnippet || state.finished) && (
                <Stack direction="row" spacing={1} mb={1}>
                    {runSnippet && state.connection === "reconnecting" && (
                        <Chip color="warning" size="small" label="Reconnecting… your inputs are queued"/>
                    )}
                    {state.pendingInputs > 0 && (
                        <Chip size="small" label={`${state.pendingInputs} input(s) pending`}/>
                    )}
                    {runSnippet && state.waitingInput && <Chip color="info" size="small" label="Waiting for input"/>}
                </Stack>
            )}
            <Bòx flex={1} overflow="none" minHeight={200} bgcolor="black" color="white" code={output}>
                <Editor
                    value={output}
                    padding={10}
                    onValueChange={() => {}}
                    highlight={(code) => highlight(code, languages.js, "javascript")}
                    style={{fontFamily: "monospace", fontSize: 17}}
                />
            </Bòx>
            {state.finished && state.errors.length > 0 && (
                <Alert severity="error" sx={{whiteSpace: "pre-wrap"}} data-testid="snippet-execution-error">
                    {state.errors.join("\n")}
                </Alert>
            )}
            <OutlinedInput
                data-testid="snippet-execution-input"
                onKeyDown={handleEnter}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={!runSnippet || !state.waitingInput}
                placeholder={state.waitingInput ? "Type your input and press Enter" : "Run the snippet to interact"}
                fullWidth
            />
        </>
    );
};
