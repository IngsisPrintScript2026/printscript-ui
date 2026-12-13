/** A language snippets can be written in, as the backend reports it (GET /snippet/languages). */
export type FileType = {
    language: string;
    extension: string;
    /** Display name, e.g. "PrintScript". */
    name?: string;
    /** Versions of the language a snippet can be written in. */
    versions?: string[];
    defaultVersion?: string;
}
