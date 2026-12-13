import { useEffect, useState } from "react";
import { TestCase } from "../../types/TestCase.ts";
import {
    Autocomplete,
    Box,
    Button,
    Chip,
    CircularProgress,
    TextField,
} from "@mui/material";
import { BugReport, Delete, Save } from "@mui/icons-material";
import { useTestRun } from "../../utils/useTestRun.ts";
import { TestRunOutput } from "./TestRunOutput.tsx";

type TabPanelProps = {
    index: number;
    value: number;
    test?: TestCase;
    saveTest: (test: Partial<TestCase>) => Promise<void>;
    removeTest?: () => void;
    /** Some test of the snippet is running: only one at a time (US #9). */
    locked?: boolean;
    onRunningChange?: (running: boolean) => void;
};

export const TabPanel = ({
                             value,
                             index,
                             test,
                             saveTest,
                             removeTest,
                             locked = false,
                             onRunningChange
                         }: TabPanelProps) => {

    const [testData, setTestData] = useState<Partial<TestCase>>({
        name: "",
        inputs: [],
        expectedOutputs: [],
        envs: {}
    });

    // Raw text of the env field. It must not be rebuilt from the parsed envs:
    // a half-typed pair ("NOM") has no "=" yet and would be wiped on each key.
    const [envText, setEnvText] = useState("");

    // US #9: outputs show up as the snippet prints them, marked against the expected ones
    const { state: run, run: runTest } = useTestRun();
    const running = run.status === "RUNNING";

    useEffect(() => {
        onRunningChange?.(running);
    }, [running]);

    useEffect(() => {
        if (!test) return;

        setTestData({
            name: test.name,
            inputs: test.inputs,
            expectedOutputs: test.expectedOutputs,
            envs: test.envs ?? {}
        });
        setEnvText(Object.entries(test.envs ?? {})
            .map(([k, v]) => `${k}=${v}`)
            .join(";"));
    }, [test?.testId]);

    const handleEnvChange = (text: string) => {
        setEnvText(text);

        const envs: Record<string, string> = {};
        text
            .split(";")
            .map(pair => pair.trim())
            .filter(Boolean)
            .forEach(pair => {
                const eq = pair.indexOf("=");
                if (eq <= 0) return;
                const key = pair.slice(0, eq).trim();
                const val = pair.slice(eq + 1).trim();
                if (key && val) envs[key] = val;
            });

        setTestData(prev => ({ ...prev, envs }));
    };

    const renderStatus = () => {
        switch (run.status) {
            case "RUNNING":
                return <Chip label="Running" color="info" size="small" data-testid="test-run-status"
                             icon={<CircularProgress size={12} color="inherit" />} />;
            case "PASSED":
                return <Chip label="Pass" color="success" size="small" data-testid="test-run-status" />;
            case "FAILED":
                return <Chip label="Fail" color="error" size="small" data-testid="test-run-status" />;
            default:
                return <Chip label="Not run" size="small" data-testid="test-run-status" />;
        }
    };

    return (
        <div hidden={value !== index} style={{ width: "100%" }}>
            {value === index && (
                <Box sx={{ px: 3 }} display="flex" flexDirection="column" gap={2}>

                    <TextField
                        label="Name"
                        size="small"
                        value={testData.name ?? ""}
                        onChange={e => setTestData({ ...testData, name: e.target.value })}
                    />

                    <Autocomplete
                        multiple
                        freeSolo
                        size="small"
                        value={testData.inputs ?? []}
                        onChange={(_, v) => setTestData({ ...testData, inputs: v })}
                        renderInput={p => <TextField {...p} label="Inputs" />}
                        options={[]}
                    />

                    <Autocomplete
                        multiple
                        freeSolo
                        size="small"
                        value={testData.expectedOutputs ?? []}
                        onChange={(_, v) => setTestData({ ...testData, expectedOutputs: v })}
                        renderInput={p => <TextField {...p} label="Expected Outputs" />}
                        options={[]}
                    />

                    <TextField
                        label="Environment Variables"
                        size="small"
                        placeholder="VAR=123;FOO=bar"
                        value={envText}
                        onChange={e => handleEnvChange(e.target.value)}
                    />

                    <Box display="flex" gap={1} alignItems="center">
                        {removeTest && test?.testId && (
                            <Button color="error" startIcon={<Delete />} onClick={removeTest}>
                                Remove
                            </Button>
                        )}

                        <Button
                            startIcon={<Save />}
                            disabled={!testData.name}
                            onClick={async () => {
                                await saveTest(testData);
                                // The "new test" panel starts empty again for the next one
                                if (!test) {
                                    setTestData({ name: "", inputs: [], expectedOutputs: [], envs: {} });
                                    setEnvText("");
                                }
                            }}
                        >
                            Save
                        </Button>

                        <Button
                            variant="contained"
                            startIcon={<BugReport />}
                            disabled={!test?.testId || locked || running}
                            data-testid="run-test-button"
                            title={locked && !running ? "Another test is running" : undefined}
                            onClick={() => runTest(test!.testId, test!.snippetId)}
                        >
                            {running ? "Running…" : "Test"}
                        </Button>

                        <Box flexGrow={1} />
                        {renderStatus()}
                    </Box>

                    <TestRunOutput run={run} />
                </Box>
            )}
        </div>
    );
};
