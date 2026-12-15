import {InteractiveEvent, InteractiveEvents} from '../interactive';
import {TestRunStart} from '../testRun';
import {SnippetOperations} from '../snippetOperations'
import {FakeSnippetStore} from './fakeSnippetStore'
import {
  CreateSnippet,
  CreateSnippetFromFile,
  PaginatedSnippets,
  Snippet,
  UpdateSnippet,
  UpdateSnippetFromFile
} from '../snippet'
import autoBind from 'auto-bind'
import {PaginatedUsers} from "../users.ts";
import {TestCase} from "../../types/TestCase.ts";
import {TestCaseResult} from "../queries.tsx";
import {FileType} from "../../types/FileType.ts";
import {Rule, RuleType} from "../../types/Rule.ts";

const DELAY: number = 1000

export class FakeSnippetOperations implements SnippetOperations {
  private readonly fakeStore = new FakeSnippetStore()

  constructor() {
    autoBind(this)
  }

  createSnippet(createSnippet: CreateSnippet): Promise<Snippet> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.createSnippet(createSnippet)), DELAY)
    })
  }

  // The mock has no backend to read the file, so it reads it here
  async createSnippetFromFile({file, ...rest}: CreateSnippetFromFile): Promise<Snippet> {
    const extension = file.name.split('.').pop() ?? 'pisp'
    return this.createSnippet({...rest, extension, content: await file.text()})
  }

  async updateSnippetFromFile(id: string, {file, ...rest}: UpdateSnippetFromFile): Promise<Snippet> {
    return this.updateSnippetById(id, {...rest, content: await file.text()})
  }

  getSnippetById(id: string): Promise<Snippet | undefined> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.getSnippetById(id)), DELAY)
    })
  }

  listSnippetDescriptors(page: number,pageSize: number): Promise<PaginatedSnippets> {
    const response: PaginatedSnippets = {
      page: page,
      page_size: pageSize,
      count: 20,
      snippets: page == 0 ? this.fakeStore.listSnippetDescriptors().splice(0,pageSize) : this.fakeStore.listSnippetDescriptors().splice(1,2)
    }

    return new Promise(resolve => {
      setTimeout(() => resolve(response), DELAY)
    })
  }

  updateSnippetById(id: string, updateSnippet: UpdateSnippet): Promise<Snippet> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.updateSnippet(id, updateSnippet)), DELAY)
    })
  }

  getUserFriends(name: string = "", page: number = 1, pageSize: number = 10): Promise<PaginatedUsers> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.getUserFriends(name,page,pageSize)), DELAY)
    })
  }

  shareSnippet(snippetId: string): Promise<Snippet> {
    return new Promise(resolve => {
      setTimeout(() => {
        const snippet = this.fakeStore.getSnippetById(snippetId)
        if (!snippet) {
          throw new Error("Snippet not found")
        }
        resolve(snippet)
      }, DELAY)
    })
  }

  getFormatRules(): Promise<Rule[]> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.getFormatRules()), DELAY)
    })
  }

  getLintingRules(): Promise<Rule[]> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.getLintingRules()), DELAY)
    })
  }

  formatSnippet(snippetContent: string): Promise<string> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.formatSnippet(snippetContent)), DELAY)
    })
  }

  getTestCases(): Promise<TestCase[]> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.getTestCases()), DELAY)
    })
  }

  postTestCase(testCase: TestCase): Promise<TestCase> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.postTestCase(testCase)), DELAY)
    })
  }

  removeTestCase(id: string): Promise<string> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.removeTestCase(id)), DELAY)
    })
  }

  testSnippet(): Promise<TestCaseResult> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.testSnippet()), DELAY)
    })
  }

  deleteSnippet(id: string): Promise<string> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.deleteSnippet(id)), DELAY)
    })
  }

  getFileTypes(): Promise<FileType[]> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.getFileTypes()), DELAY)
    })
  }

  modifyFormatRule(newRules: Rule[]): Promise<Rule[]> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.modifyFormattingRule(newRules)), DELAY)
    })
  }

  modifyLintingRule(newRules: Rule[]): Promise<Rule[]> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.modifyLintingRule(newRules)), DELAY)
    })
  }

  updateTestCase(testCase: TestCase): Promise<TestCase> {
    return new Promise(resolve => {
      setTimeout(() => resolve(testCase), DELAY)
    })
  }

  execSnippet(
      snippetId: string,
      _inputs: string[],
      _envs: Record<string, string>
  ): Promise<{ outputs: string[]; errors: string[] }> {
    return new Promise(resolve => {
      setTimeout(() => {
        resolve({
          outputs: [`mock output for ${snippetId}`],
          errors: []
        })
      }, DELAY)
    })
  }

  createRule(_type: RuleType, name: string, value: string): Promise<Rule> {
    return new Promise(resolve => {
      setTimeout(() => resolve({ id: crypto.randomUUID(), name, value, isActive: true, kind: 'TEXT', custom: true }), DELAY)
    })
  }

  deleteRule(): Promise<void> {
    return new Promise(resolve => {
      setTimeout(() => resolve(), DELAY)
    })
  }

  initializeRules(): Promise<void> {
    return new Promise(resolve => {
      setTimeout(() => resolve(), DELAY)
    })
  }

  // Mock of the interactive execution: one prompt, then echoes the input.
  private mockInputs: Record<string, string[]> = {}
  // Mock of a streamed test run: prints the expected outputs, one per poll.
  private mockTestRuns: Record<string, string[]> = {}

  startTestRun(testId: string): Promise<TestRunStart> {
    const expectedOutputs =
        this.fakeStore.getTestCases().find(t => t.testId === testId)?.expectedOutputs ?? []
    const sessionId = `mock-test-${testId}-${Date.now()}`
    this.mockTestRuns[sessionId] = expectedOutputs
    return Promise.resolve({sessionId, expectedOutputs})
  }

  private testRunEvents(sessionId: string, from: number): Promise<InteractiveEvents> {
    const outputs = this.mockTestRuns[sessionId]
    const events: InteractiveEvent[] = from < outputs.length
        ? [{seq: from, type: "OUTPUT", text: outputs[from], errors: []}]
        : [{seq: from, type: "FINISHED", text: null, errors: []}]
    return new Promise(resolve => setTimeout(() => resolve({
      events, next: from + 1, finished: from >= outputs.length
    }), DELAY / 2))
  }

  startInteractive(snippetId: string): Promise<{ sessionId: string }> {
    const sessionId = `mock-${snippetId}-${Date.now()}`
    this.mockInputs[sessionId] = []
    return Promise.resolve({sessionId})
  }

  getInteractiveEvents(sessionId: string, from: number): Promise<InteractiveEvents> {
    if (this.mockTestRuns[sessionId]) return this.testRunEvents(sessionId, from)
    const inputs = this.mockInputs[sessionId] ?? []
    const all: InteractiveEvent[] = [
      {seq: 0, type: "OUTPUT", text: "Name:", errors: []},
      {seq: 1, type: "INPUT_REQUEST", text: "Name:", errors: []},
    ]
    if (inputs.length > 0) {
      all.push({seq: 2, type: "OUTPUT", text: `Hi ${inputs[0]}`, errors: []})
      all.push({seq: 3, type: "FINISHED", text: null, errors: []})
    }
    const events = all.filter(e => e.seq >= from)
    return new Promise(resolve => setTimeout(() => resolve({
      events, next: from + events.length, finished: inputs.length > 0
    }), DELAY))
  }

  sendInteractiveInput(sessionId: string, value: string, index: number): Promise<void> {
    const inputs = this.mockInputs[sessionId] ?? []
    if (index === inputs.length) inputs.push(value)
    this.mockInputs[sessionId] = inputs
    return Promise.resolve()
  }
}
