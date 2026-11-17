import RulesList from "../rules/RulesList.tsx";
import { useGetLintingRules, useModifyLintingRules } from "../../utils/queries.tsx";
import { RuleType } from "../../types/Rule.ts";

const LintingRulesList = () => (
    <RulesList title="Linting rules" type={RuleType.LINT} queryKey="lintingRules"
               query={useGetLintingRules()} useSave={useModifyLintingRules} />
);

export default LintingRulesList;
