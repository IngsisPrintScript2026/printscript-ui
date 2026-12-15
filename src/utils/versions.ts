import { FileType } from "../types/FileType";

export const PRINTSCRIPT_VERSIONS = ["1.0", "1.1"] as const;
export const DEFAULT_PRINTSCRIPT_VERSION = "1.1";

export const FALLBACK_FILE_TYPES: FileType[] = [
    {
        language: "printscript",
        extension: "pisp",
        name: "PrintScript",
        versions: [...PRINTSCRIPT_VERSIONS],
        defaultVersion: DEFAULT_PRINTSCRIPT_VERSION,
    },
];

export const versionsOf = (fileTypes: FileType[] | undefined, language: string | undefined) => {
    const fileType = (fileTypes?.length ? fileTypes : FALLBACK_FILE_TYPES)
        .find(f => f.language === language?.toLowerCase());
    const versions = fileType?.versions?.length ? fileType.versions : [...PRINTSCRIPT_VERSIONS];
    const defaultVersion = fileType?.defaultVersion ?? versions[versions.length - 1];
    return { versions, defaultVersion };
};

export const withCurrent = (versions: string[], current: string | undefined) =>
    current && !versions.includes(current) ? [...versions, current] : versions;
