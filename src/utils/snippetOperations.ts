import {
  CreateSnippet,
  CreateSnippetFromFile,
  PaginatedSnippets,
  Snippet,
  SnippetListFilters,
  UpdateSnippet,
  UpdateSnippetFromFile
} from './snippet'
import {PaginatedUsers} from "./users.ts";
import {TestCase} from "../types/TestCase.ts";
import {TestCaseResult} from "./queries.tsx";
import {FileType} from "../types/FileType.ts";
import {Rule, RuleType} from "../types/Rule.ts";
import {RunSnippetResponse} from "./adapters/dataAdapters.ts";
import {InteractiveApi} from "./interactive.ts";
import {TestRunApi} from "./testRun.ts";

export interface SnippetOperations extends InteractiveApi, TestRunApi {
  listSnippetDescriptors(page: number,pageSize: number,filters?: SnippetListFilters): Promise<PaginatedSnippets>

  createSnippet(createSnippet: CreateSnippet): Promise<Snippet>

  createSnippetFromFile(createSnippet: CreateSnippetFromFile): Promise<Snippet>

  getSnippetById(id: string): Promise<Snippet | undefined>

  updateSnippetById(id: string, updateSnippet: UpdateSnippet): Promise<Snippet>

  updateSnippetFromFile(id: string, updateSnippet: UpdateSnippetFromFile): Promise<Snippet>

  getUserFriends(name?: string,page?: number,pageSize?: number): Promise<PaginatedUsers>

  shareSnippet(snippetId: string,userId: string): Promise<Snippet>

  getFormatRules(): Promise<Rule[]>

  getLintingRules(): Promise<Rule[]>

  getTestCases(snippetId: string): Promise<TestCase[]>

  formatSnippet(snippet: string): Promise<string>

  postTestCase(testCase: Partial<TestCase>, snippetId : string): Promise<TestCase>
  updateTestCase(testCase: TestCase): Promise<TestCase>

  removeTestCase(id: string): Promise<string>

  deleteSnippet(id: string): Promise<string>

  testSnippet(testCase: Partial<TestCase>): Promise<TestCaseResult>

  getFileTypes(): Promise<FileType[]>

  modifyFormatRule(newRules: Rule[]): Promise<Rule[]>

  modifyLintingRule(newRules: Rule[]): Promise<Rule[]>

  createRule(type: RuleType, name: string, value: string): Promise<Rule>

  deleteRule(id: string): Promise<void>

  execSnippet(snippetId: string, inputs: string[], envs: Record<string, string>): Promise<RunSnippetResponse>
  initializeRules(): Promise<void>
}
