import { Box, Divider, Tab, Tabs, Typography } from "@mui/material";
import { ModalWrapper } from "../common/ModalWrapper.tsx";
import {SyntheticEvent, useEffect, useState} from "react";
import { AddRounded, CheckCircleOutline, ErrorOutline, HourglassEmpty } from "@mui/icons-material";
import {
    useGetTestCases,
    usePostTestCase,
    useRemoveTestCase,
    useUpdateTestCase
} from "../../utils/queries.tsx";
import { TabPanel } from "./TabPanel.tsx";
import {TestCase, TestCaseStatus} from "../../types/TestCase.ts";

/** Result of the last automatic run of the test (US #16). */
const testStatusIcon = (status?: TestCaseStatus) => {
    switch (status) {
        case "PASSED":
            return <CheckCircleOutline fontSize="small" color="success" titleAccess="Last automatic run passed" />;
        case "FAILED":
            return <ErrorOutline fontSize="small" color="error" titleAccess="Last automatic run failed" />;
        case "PENDING":
            return <HourglassEmpty fontSize="small" color="disabled" titleAccess="Automatic run pending" />;
        default:
            return undefined;
    }
};

type Props = {
    open: boolean;
    onClose: () => void;
    snippetId: string;
};

export const TestSnippetModal = ({ open, onClose, snippetId }: Props) => {
    const [value, setValue] = useState(0);
    // US #9: one test at a time; the id of the one running, if any
    const [runningTest, setRunningTest] = useState<string | null>(null);
    const runningChange = (testId: string) => (running: boolean) =>
        setRunningTest(current => running ? testId : current === testId ? null : current);

    const { data: testCases = [] } = useGetTestCases(snippetId);
    const { mutateAsync: postTestCase } = usePostTestCase(snippetId);
    const { mutateAsync: deleteTestCase } = useRemoveTestCase(snippetId);
    const { mutateAsync: updateTest } = useUpdateTestCase(snippetId);

    const handleChange = (_: SyntheticEvent, v: number) => setValue(v);

    const handleCreateTest = async (test: Partial<TestCase>): Promise<void> => {
        await postTestCase({ ...test, snippetId });
    };

    useEffect(() => {
        if (testCases.length > 0) {
            setValue(testCases.length - 1);
        }
    }, [testCases.length]);

    return (
        <ModalWrapper open={open} onClose={onClose}>
            <Typography variant="h5">Test snippet</Typography>
            <Divider />

            <Box mt={2} display="flex">
                <Tabs
                    orientation="vertical"
                    value={value}
                    onChange={handleChange}
                    sx={{ borderRight: 1, borderColor: "divider" }}
                >
                    {testCases.map((t, i) => (
                        <Tab
                            key={t.testId}
                            value={i}
                            label={t.name}
                            icon={testStatusIcon(t.status)}
                            iconPosition="end"
                            sx={{ minHeight: 48 }}
                        />
                    ))}
                    <Tab icon={<AddRounded />} value={testCases.length} />
                </Tabs>

                {testCases.map((testCase, index) => (
                    <TabPanel
                        key={testCase.testId}
                        index={index}
                        value={value}
                        test={testCase}
                        saveTest={async (partial) => {
                            await updateTest({
                                ...testCase,
                                ...partial,
                                snippetId
                            });
                        }}
                        removeTest={() => deleteTestCase(testCase.testId)}
                        locked={runningTest !== null}
                        onRunningChange={runningChange(testCase.testId)}
                    />
                ))}

                <TabPanel
                    index={testCases.length}
                    value={value}
                    saveTest={handleCreateTest}
                />
            </Box>
        </ModalWrapper>
    );
};
