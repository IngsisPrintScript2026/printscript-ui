export type BackendSnippetStatus = 'TO_DO' | 'PENDING' | 'PASSED' | 'FAILED';

export type BackendSnippet = {
    id: string;
    name: string;
    language: string;
    version: string;
};

export interface BackendSnippetListItem {
    id: string;
    name: string;
    // Only in GET /snippet/{id} (US #6)
    description?: string;
    language: string;
    version: string;
    author: string;
    status?: "PASSED" | "FAILED" | "PENDING" | "TO_DO";
    content: string;
    // Only in GET /snippet/{id} (US #6)
    lintStatus?: "PASSED" | "FAILED" | "PENDING" | "TO_DO";
    lintViolations?: string[];
    owner?: string;
}

export interface BackendPaginatedSnippets {
    page: number;
    page_size: number;
    count: number;
    snippets: BackendSnippetListItem[];
}
