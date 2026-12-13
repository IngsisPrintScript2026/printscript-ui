import {useCallback, useEffect, useRef, useState} from "react";
import {useSnippetsOperations} from "./queries.tsx";
import {idleTestRun, TestRun, TestRunState} from "./testRun.ts";

/** React binding of {@link TestRun} (US #9). */
export const useTestRun = () => {
    const operations = useSnippetsOperations();
    const [state, setState] = useState<TestRunState>(idleTestRun);
    const runRef = useRef<TestRun | null>(null);

    const run = useCallback((testId: string, snippetId: string) => {
        runRef.current?.stop();
        const testRun = new TestRun(operations, setState);
        runRef.current = testRun;
        void testRun.start(testId, snippetId);
    }, [operations]);

    useEffect(() => () => runRef.current?.stop(), []);

    return {state, run};
};
