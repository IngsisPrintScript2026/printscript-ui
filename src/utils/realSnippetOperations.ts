import { SnippetOperations } from './snippetOperations';
import { httpClient, httpUserClient } from './httpClient';
import { getConfig } from '../config/runtimeConfig';

import {
    CompilationEnum,
    CreateSnippet,
    CreateSnippetFromFile,
    PaginatedSnippets,
    Snippet,
    SnippetListFilters,
    UpdateSnippet,
    UpdateSnippetFromFile
} from './snippet';

import { PaginatedUsers } from './users';
import { TestCase } from '../types/TestCase';
import { TestCaseResult } from './queries';
import { FileType } from '../types/FileType';
import { Rule, RuleType } from '../types/Rule';

import {
    adaptBackendRuleToUI,
    BackendRule,
    adaptBackendTestCaseToUI,
    BackendTestCase,
    RunSnippetResponse
} from './adapters/dataAdapters';

import {
    BackendPaginatedSnippets,
    BackendSnippetListItem
} from './backend';
import {InteractiveEvents} from './interactive';
import {TestRunStart} from './testRun';
import { DEFAULT_PRINTSCRIPT_VERSION, FALLBACK_FILE_TYPES } from './versions';

type BackendLanguage = {
    language: string;
    name: string;
    extension: string;
    versions: string[];
    defaultVersion: string | null;
};

const adaptBackendLanguage = (l: BackendLanguage): FileType => ({
    language: l.language.toLowerCase(),
    extension: l.extension,
    name: l.name,
    versions: l.versions,
    defaultVersion: l.defaultVersion ?? l.versions[l.versions.length - 1],
});

const apiPrefix = (): string => getConfig().apiPrefix;

const snippetForm = (file: File, fields: Record<string, string | undefined>): FormData => {
    const form = new FormData();
    form.append("file", file);
    Object.entries(fields).forEach(([key, value]) => {
        if (value) form.append(key, value);
    });
    return form;
};

export class RealSnippetOperations implements SnippetOperations {

    private currentSnippetId: string | null = null;

    setCurrentSnippetId(id: string | null): void {
        this.currentSnippetId = id;
    }

    async listSnippetDescriptors(
        page: number,
        pageSize: number,
        filters?: SnippetListFilters
    ): Promise<PaginatedSnippets> {

        const body = {
            name: filters?.name || undefined,
            language: filters?.language || undefined,
            compliance: filters?.compliance || undefined,
            property: filters?.property,
            sortBy: filters?.sortBy,
            order: filters?.order
        };

        const response = await httpClient.post<BackendPaginatedSnippets>(
            `${apiPrefix()}/snippet/filter?page=${page}&page_size=${pageSize}`,
            body
        );

        return {
            page: response.page,
            page_size: response.page_size,
            count: response.count,
            snippets: response.snippets.map(s => this.adaptBackendSnippet(s))
        };
    }

    async createSnippet(createSnippet: CreateSnippet): Promise<Snippet> {
        const dto = {
            name: createSnippet.name,
            description: createSnippet.description ?? "",
            language: createSnippet.language,
            version: createSnippet.version || DEFAULT_PRINTSCRIPT_VERSION,
            content: createSnippet.content
        };

        const response = await httpClient.post<any>(
            `${apiPrefix()}/snippet/create/text`,
            dto
        );

        return this.adaptBackendSnippet(response);
    }

    async createSnippetFromFile(createSnippet: CreateSnippetFromFile): Promise<Snippet> {
        const form = snippetForm(createSnippet.file, {
            name: createSnippet.name,
            description: createSnippet.description ?? "",
            language: createSnippet.language,
            version: createSnippet.version || DEFAULT_PRINTSCRIPT_VERSION
        });
        const response = await httpClient.postForm<BackendSnippetListItem>(`${apiPrefix()}/snippet/create/file`, form);
        return this.adaptBackendSnippet(response);
    }

    async getSnippetById(id: string): Promise<Snippet | undefined> {
        try {
            const response = await httpClient.get<any>(
                `${apiPrefix()}/snippet/${id}`
            );
            return this.adaptBackendSnippet(response);
        } catch (err: any) {
            if (err.status === 403 || err.status === 404) return undefined;
            throw err;
        }
    }

    async updateSnippetById(
        id: string,
        updateSnippet: UpdateSnippet
    ): Promise<Snippet> {

        const dto = {
            name: updateSnippet.name,
            description: updateSnippet.description ?? "",
            language: updateSnippet.language,
            version: updateSnippet.version,
            content: updateSnippet.content
        };

        const response = await httpClient.put<any>(
            `${apiPrefix()}/snippet/${id}/update/text`,
            dto
        );

        return this.adaptBackendSnippet(response);
    }

    async updateSnippetFromFile(id: string, updateSnippet: UpdateSnippetFromFile): Promise<Snippet> {
        const form = snippetForm(updateSnippet.file, {
            name: updateSnippet.name,
            description: updateSnippet.description ?? "",
            language: updateSnippet.language,
            version: updateSnippet.version
        });
        const response = await httpClient.putForm<BackendSnippetListItem>(`${apiPrefix()}/snippet/${id}/update/file`, form);
        return this.adaptBackendSnippet(response);
    }

    async deleteSnippet(id: string): Promise<string> {
        await httpClient.delete(`${apiPrefix()}/snippet/${id}`);
        return id;
    }

    async shareSnippet(snippetId?: string, userId?: string): Promise<Snippet> {
        if (!snippetId) throw new Error("snippetId requerido");
        if (!userId) throw new Error("userId requerido");

        const response = await httpClient.put<any>(
            `${apiPrefix()}/snippet/${snippetId}/share`,
            { userId, action: "READ" }
        );

        return this.adaptBackendSnippet(response);
    }

    private adaptBackendSnippet(
        backend: BackendSnippetListItem
    ): Snippet {

        const status = backend.status ?? backend.lintStatus;
        const compliance: CompilationEnum =
            status === "PASSED" ? "COMPILE" :
                status === "FAILED" ? "NOT COMPILE" :
                    status === "PENDING" ? "PENDING" :
                        "NOT CHECKED";

        return {
            id: backend.id,
            name: backend.name,
            description: backend.description ?? "",
            content: backend.content,
            version: backend.version ?? "1.0",
            language: backend.language,
            extension: backend.language === "printscript" ? "pisp" : "txt",
            compliance,
            author: backend.author ?? backend.owner ?? "",
            lintViolations: backend.lintViolations ?? []
        };
    }

    async getUserFriends(
        name?: string,
        page?: number,
        pageSize?: number
    ): Promise<PaginatedUsers> {

        const params: any = {};
        if (name) params.name = name;
        if (page !== undefined) params.page = page;
        if (pageSize !== undefined) params.page_size = pageSize;

        return httpUserClient.get<PaginatedUsers>(`/users`, params);
    }

    async getTestCases(snippetId?: string): Promise<TestCase[]> {
        const id = snippetId ?? this.currentSnippetId;

        const data = await httpClient.get<BackendTestCase[]>(
            `${apiPrefix()}/test`,
            { snippetId: id }
        );

        return data.map(adaptBackendTestCaseToUI);
    }

    async postTestCase(
        testCase: Partial<TestCase>,
        snippetId: string
    ): Promise<TestCase> {

        const dto = {
            snippetId: snippetId || this.currentSnippetId,
            name: testCase.name ?? "New Test",
            inputs: testCase.inputs ?? [],
            expectedOutputs: testCase.expectedOutputs ?? [],
            envs: testCase.envs ?? {}
        };

        const r = await httpClient.post<BackendTestCase>(
            `${apiPrefix()}/test/create`,
            dto
        );

        return adaptBackendTestCaseToUI(r);
    }

    async removeTestCase(id: string): Promise<string> {
        await httpClient.delete(
            `${apiPrefix()}/test`,
            { testId: id }
        );
        return id;
    }

    async testSnippet(testCase: Partial<TestCase>): Promise<TestCaseResult> {
        return httpClient.post<TestCaseResult>(
            `${apiPrefix()}/test/run`,
            {
                testCaseId: testCase.testId,
                snippetId: testCase.snippetId
            }
        );
    }

    async startTestRun(testId: string, snippetId: string): Promise<TestRunStart> {
        return httpClient.post<TestRunStart>(
            `${apiPrefix()}/test/run/stream`,
            { testCaseId: testId, snippetId }
        );
    }

    async updateTestCase(testCase: TestCase): Promise<TestCase> {
        const dto = {
            testId: testCase.testId,
            snippetId: testCase.snippetId,
            name: testCase.name,
            inputs: testCase.inputs,
            outputs: testCase.expectedOutputs,
            envs: testCase.envs || {}
        };

        const r = await httpClient.put<BackendTestCase>(
            `${apiPrefix()}/test/update`,
            dto
        );

        return adaptBackendTestCaseToUI(r);
    }

    async getFormatRules(): Promise<Rule[]> {
        const data = await httpClient.get<any>(
            `${apiPrefix()}/rules`,
            { type: 'FORMATTING' }
        );

        if (!Array.isArray(data)) return [];
        return data.map(adaptBackendRuleToUI);
    }

    async getLintingRules(): Promise<Rule[]> {
        const data = await httpClient.get<any>(
            `${apiPrefix()}/rules`,
            { type: 'LINT' }
        );

        if (!Array.isArray(data)) return [];
        return data.map(adaptBackendRuleToUI);
    }

    async modifyFormatRule(rules: Rule[]): Promise<Rule[]> {
        const payload = rules.map(rule => ({
            ruleId: rule.id,
            value: String(rule.value ?? ''),
            active: rule.isActive
        }));

        return httpClient.put<Rule[]>(
            `${apiPrefix()}/rules/update`,
            payload
        );
    }

    async modifyLintingRule(rules: Rule[]): Promise<Rule[]> {
        const payload = rules.map(rule => ({
            ruleId: rule.id,
            value: String(rule.value ?? ''),
            active: rule.isActive
        }));

        return httpClient.put<Rule[]>(
            `${apiPrefix()}/rules/update`,
            payload
        );
    }

    async createRule(type: RuleType, name: string, value: string): Promise<Rule> {
        const query = new URLSearchParams({ name, value, type }).toString();
        const created = await httpClient.post<BackendRule>(`${apiPrefix()}/rules?${query}`, {});
        return adaptBackendRuleToUI(created);
    }

    async deleteRule(id: string): Promise<void> {
        await httpClient.delete(`${apiPrefix()}/rules/${id}`);
    }

    async initializeRules(): Promise<void> {
        await httpClient.post(
            `${apiPrefix()}/rules/initialize`,
            {}
        );
    }

    async formatSnippet(snippetId: string): Promise<string> {
        const status = await httpClient.get<string>(
            `${apiPrefix()}/rules/format`,
            { snippetId }
        );

        if (status === 'PASSED') {
            const formatted = await this.downloadSnippet(snippetId, 'formatted');
            return formatted.text();
        }
        return '';
    }

    async getFileTypes(): Promise<FileType[]> {
        try {
            const languages = await httpClient.get<BackendLanguage[]>(`${apiPrefix()}/snippet/languages`);
            return languages.length ? languages.map(adaptBackendLanguage) : FALLBACK_FILE_TYPES;
        } catch {
            return FALLBACK_FILE_TYPES;
        }
    }

    async execSnippet(
        snippetId: string,
        inputs: string[],
        envs: Record<string, string>
    ): Promise<RunSnippetResponse> {
        return httpClient.post(
            `${apiPrefix()}/snippet/${snippetId}/execute`,
            { inputs, envs }
        );
    }
    async downloadSnippet(
        snippetId: string,
        version: "original" | "formatted"
    ): Promise<Blob> {
        return httpClient.getBlob(
            `${apiPrefix()}/snippet/${snippetId}/download`,
            { version }
        );
    }

    async startInteractive(snippetId: string, envs: Record<string, string>): Promise<{ sessionId: string }> {
        return httpClient.post<{ sessionId: string }>(`${apiPrefix()}/snippet/${snippetId}/interactive`, {envs});
    }

    async getInteractiveEvents(sessionId: string, from: number): Promise<InteractiveEvents> {
        return httpClient.get<InteractiveEvents>(`${apiPrefix()}/snippet/interactive/${sessionId}/events`, {from});
    }

    async sendInteractiveInput(sessionId: string, value: string, index: number): Promise<void> {
        await httpClient.post(`${apiPrefix()}/snippet/interactive/${sessionId}/input`, {value, index});
    }
}
