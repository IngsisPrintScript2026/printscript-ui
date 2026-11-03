import {useCallback, useEffect, useRef, useState} from "react";
import {useSnippetsOperations} from "./queries.tsx";
import {initialInteractiveState, InteractiveRun, InteractiveState} from "./interactive.ts";

/** React binding of {@link InteractiveRun} (US #10). */
export const useInteractiveRun = (snippetId: string, envs: Record<string, string>) => {
    const operations = useSnippetsOperations();
    const [state, setState] = useState<InteractiveState>(initialInteractiveState);
    const runRef = useRef<InteractiveRun | null>(null);

    const start = useCallback((resume = false) => {
        runRef.current?.stop();
        setState(initialInteractiveState);
        const run = new InteractiveRun(operations, snippetId, envs, setState);
        runRef.current = run;
        void run.start(resume);
    }, [operations, snippetId, envs]);

    const stop = useCallback(() => {
        runRef.current?.stop();
        runRef.current = null;
    }, []);

    const sendInput = useCallback((value: string) => runRef.current?.sendInput(value), []);

    // Unmounting (closing the detail) keeps the session so it can be resumed.
    useEffect(() => () => runRef.current?.detach(), []);

    return {state, start, stop, sendInput};
};
