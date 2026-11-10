export interface TestCase {
    testId: string;
    snippetId: string;
    name: string;
    inputs: string[];
    expectedOutputs: string[];
    envs: Record<string, string>;
    /** Result of the last automatic run (US #16); absent if it never ran. */
    status?: TestCaseStatus;
}

export type TestCaseStatus = "PASSED" | "FAILED" | "PENDING" | "TO_DO";