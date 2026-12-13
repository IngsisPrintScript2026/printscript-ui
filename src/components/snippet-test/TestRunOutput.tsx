import { Alert, Box, Typography } from "@mui/material";
import { CheckCircleOutline, ErrorOutline, HighlightOff } from "@mui/icons-material";
import { TestRunState } from "../../utils/testRun.ts";

/**
 * US #9: the outputs of the run as they come out, each one green if it is the expected output at
 * that position or red otherwise (with the expected one), then the missing outputs and errors.
 */
export const TestRunOutput = ({ run }: { run: TestRunState }) => {
    if (run.status === "IDLE") return null;

    return (
        <Box data-testid="test-run-output">
            <Box
                sx={{
                    bgcolor: "grey.900",
                    color: "grey.100",
                    fontFamily: "monospace",
                    fontSize: 13,
                    borderRadius: 1,
                    p: 1.5,
                    maxHeight: 240,
                    overflowY: "auto",
                }}
            >
                {run.lines.length === 0 && run.status === "RUNNING" && (
                    <Typography variant="caption" color="grey.500">Waiting for output…</Typography>
                )}
                {run.lines.map((line, i) => (
                    <Box
                        key={i}
                        display="flex"
                        gap={1}
                        alignItems="flex-start"
                        data-testid={line.ok ? "test-line-ok" : "test-line-wrong"}
                        sx={{ color: line.ok ? "success.light" : "error.light" }}
                    >
                        {line.ok
                            ? <CheckCircleOutline sx={{ fontSize: 16, mt: "2px" }} />
                            : <ErrorOutline sx={{ fontSize: 16, mt: "2px" }} />}
                        <Box sx={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                            {line.text}
                            {!line.ok && (
                                <Typography component="span" variant="caption" color="grey.400" ml={1}>
                                    {line.expected === undefined
                                        ? "(not expected)"
                                        : `(expected: ${line.expected})`}
                                </Typography>
                            )}
                        </Box>
                    </Box>
                ))}
                {run.missing.map((expected, i) => (
                    <Box key={`missing-${i}`} display="flex" gap={1} sx={{ color: "warning.light" }}
                         data-testid="test-line-missing">
                        <HighlightOff sx={{ fontSize: 16, mt: "2px" }} />
                        <span>(missing: {expected})</span>
                    </Box>
                ))}
            </Box>

            {run.connection === "reconnecting" && (
                <Alert severity="warning" sx={{ mt: 1 }}>Connection lost, retrying…</Alert>
            )}
            {run.status === "PASSED" && (
                <Alert severity="success" sx={{ mt: 1 }} data-testid="test-run-result">
                    Test passed: {run.lines.length} output(s) as expected
                </Alert>
            )}
            {run.status === "FAILED" && (
                <Alert severity="error" sx={{ mt: 1, whiteSpace: "pre-wrap" }} data-testid="test-run-result">
                    Test failed: {run.errors.join("\n")}
                </Alert>
            )}
        </Box>
    );
};
