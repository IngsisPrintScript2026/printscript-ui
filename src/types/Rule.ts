export type RuleKind = 'BOOLEAN' | 'NUMBER' | 'OPTION' | 'TEXT'

export type Rule = {
    id: string,
    name: string,
    isActive: boolean,
    value?: string | number,
    kind?: RuleKind,
    options?: string[],
    description?: string | null,
    /** Added by the user (not one of PrintScript's built-in rules): can be deleted. */
    custom?: boolean,
}

export enum RuleType {
    FORMATTING = 'FORMATTING',
    LINT = 'LINT'
}
