import RulesList from "../rules/RulesList.tsx";
import { useGetFormatRules, useModifyFormatRules } from "../../utils/queries.tsx";
import { RuleType } from "../../types/Rule.ts";

const FormattingRulesList = () => (
    <RulesList title="Formatting rules" type={RuleType.FORMATTING} queryKey="formatRules"
               query={useGetFormatRules()} useSave={useModifyFormatRules} />
);

export default FormattingRulesList;
