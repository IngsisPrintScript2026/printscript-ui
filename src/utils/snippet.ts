import {Pagination} from "./pagination.ts";
import {FileType} from "../types/FileType.ts";

export type CompilationEnum =
    'PENDING'   |
    'COMPILE'    |
    'NOT COMPILE'    |
    'NOT CHECKED'

export type SnippetProperty = 'OWNER' | 'SHARED' | 'BOTH'

export type CreateSnippet = {
  name: string;
  description?: string;
  content: string;
  version: string;
  language: string;
  extension: string;
}

export type CreateSnippetWithLang = CreateSnippet & { language: string }

export type UpdateSnippet = {
  name: string
  description?: string
  version: string
  language: string
  content: string
}

/** US #1: the snippet goes as a file and the backend reads its content. */
export type CreateSnippetFromFile = Omit<CreateSnippet, 'content' | 'extension'> & { file: File }

/** US #2: same as an update, with the content read by the backend from the file. */
export type UpdateSnippetFromFile = Omit<UpdateSnippet, 'content'> & { file: File }

export type Snippet = CreateSnippet & {
  id: string
} & SnippetStatus

type SnippetStatus = {
  compliance: CompilationEnum;
  author: string;
  // Lint rules broken in the last lint (only loaded in the snippet detail)
  lintViolations?: string[];
}
export type PaginatedSnippets = Pagination & {
  snippets: Snippet[]
}

export const getFileLanguage = (fileTypes: FileType[], fileExt?: string) => {
  return fileExt && fileTypes?.find(x => x.extension == fileExt)
}

/** US #5: what the list can be filtered and sorted by. */
export type SnippetSortBy = 'NAME' | 'LANGUAGE' | 'COMPLIANCE'
export type SnippetOrder = 'ASC' | 'DESC'
export type SnippetComplianceFilter = 'PASSED' | 'FAILED' | 'PENDING'

export type SnippetListFilters = {
    name?: string
    language?: string
    compliance?: SnippetComplianceFilter
    property: SnippetProperty
    sortBy: SnippetSortBy
    order: SnippetOrder
}

export const DEFAULT_SNIPPET_FILTERS: SnippetListFilters = {
    property: 'BOTH',
    sortBy: 'NAME',
    order: 'ASC'
}
