import { Snippet, CompilationEnum } from '../snippet';
import { FileType } from '../../types/FileType';
import { Rule, RuleKind} from '../../types/Rule';
import { TestCase, TestCaseStatus } from '../../types/TestCase';


export interface BackendSnippet {
  id: string;
  name: string;
  description: string;
  language: string;
  version?: string;
  content: string;
  contentUrl?: string;
  snippetOwnerId?: string;
  lintStatus?: 'NOT_LINTED' | 'LINTING' | 'VALID' | 'INVALID';
  formatStatus?: 'NOT_LINTED' | 'FORMATTING' | 'VALID' | 'INVALID';
  author?: string;
}

export interface BackendFileType {
  language: string;
  extension: string;
}
export interface RunSnippetResponse {
    outputs: string[];
    errors: string[];
}
export type ExecSnippetInput = {
  snippetId: string;
  inputs: string[];
  envs: Record<string, string>;
};
export interface BackendRule {
  id: string;
  name: string;
  active?: boolean;
  /** Older backends called it enabled. */
  enabled?: boolean;
  value?: string | number;
  kind?: RuleKind;
  options?: string[];
  description?: string | null;
  custom?: boolean;
}

export interface BackendTestCase {
  testId: string;
  snippetId: string;
  name: string;
  inputs: string[];
  outputs: string[];
  envs: Record<string, string>;
  status?: TestCaseStatus | null;
}

function mapComplianceEnum(
  lintStatus?: string,
  formatStatus?: string
): CompilationEnum {
  if (lintStatus === 'PASSED' && formatStatus === 'PASSED') {
    return 'COMPILE';
  }
  if (lintStatus === 'FAILED' || formatStatus === 'FAILED') {
    return 'NOT COMPILE';
  }
  if (lintStatus === 'PENDING' || formatStatus === 'PENDING') {
    return 'PENDING';
  }
  return 'NOT CHECKED';
}

export type TestRunResultDTO = {
  status: 'PASSED' | 'FAILED';
  message?: string;
  outputs: string[];
  inputs: string[];
};

export type SnippetTestsStatusDTO = {
  snippetId: string;
  snippetName: string;
  testStatuses: TestValidateDTO[];
};

export type TestValidateDTO = {
  testId: string;
  status: 'PASSED' | 'FAILED';
};


export function adaptBackendSnippetToUI(backendSnippet: BackendSnippet): Snippet {
  // TODO: Extraer author de snippetOwnerId si es necesario
  const author = backendSnippet.author || backendSnippet.snippetOwnerId || 'Unknown';

  // TODO: Extraer extension del language
  const extension = getExtensionFromLanguage(backendSnippet.language);

  return {
    id: backendSnippet.id,
    name: backendSnippet.name,
    version: backendSnippet.version || '1.0',
    content: backendSnippet.content,
    language: backendSnippet.language,
    extension: extension,
    compliance: mapComplianceEnum(backendSnippet.lintStatus, backendSnippet.formatStatus),
    author: author,
  };
}


export function adaptBackendFileTypeToUI(backendFileType: BackendFileType): FileType {
  return {
    language: backendFileType.language,
    extension: backendFileType.extension,
  };
}


export function adaptBackendRuleToUI(backendRule: BackendRule): Rule {
  return {
    id: backendRule.id,
    name: backendRule.name,
    isActive: backendRule.active ?? backendRule.enabled ?? false,
    value: backendRule.value === undefined ? undefined : String(backendRule.value),
    kind: backendRule.kind,
    options: backendRule.options ?? [],
    description: backendRule.description,
    custom: backendRule.custom ?? false,
  };
}


export function adaptBackendTestCaseToUI(b: BackendTestCase): TestCase {
  return {
    testId: b.testId,
    snippetId: b.snippetId,
    name: b.name,
    inputs: b.inputs ?? [],
    expectedOutputs: b.outputs ?? [],
    envs: b.envs ?? {},
    status: b.status ?? undefined
  };
}


function getExtensionFromLanguage(language: string): string {
  const extensions: Record<string, string> = {
    printscript: 'prs',
    javascript: 'js',
    typescript: 'ts',
    python: 'py',
    java: 'java',
  };
  return extensions[language.toLowerCase()] || 'txt';
}


