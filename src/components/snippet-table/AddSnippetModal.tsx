import {
    Alert,
    Box,
    Button,
    capitalize,
    CircularProgress,
    Input,
    InputLabel,
    MenuItem,
    Select,
    SelectChangeEvent,
    TextField,
    Typography
} from "@mui/material";
import { highlight, languages } from "prismjs";
import { useEffect, useState } from "react";
import Editor from "react-simple-code-editor";
import { Save } from "@mui/icons-material";

import "prismjs/components/prism-javascript";
import "prismjs/themes/prism-okaidia.css";

import { CreateSnippet, CreateSnippetWithLang } from "../../utils/snippet";
import { ModalWrapper } from "../common/ModalWrapper";
import { useCreateSnippet, useCreateSnippetFromFile, useGetFileTypes } from "../../utils/queries";
import { queryClient } from "../../App";
import { errorMessage } from "../../utils/httpClient";
import { DEFAULT_PRINTSCRIPT_VERSION, versionsOf } from "../../utils/versions";

type AddSnippetModalProps = {
    open: boolean;
    onClose: () => void;
    defaultSnippet?: CreateSnippetWithLang;
    /** US #1: a snippet loaded from a file; its content is read by the backend when saving. */
    file?: File;
};

export const AddSnippetModal = ({
                                    open,
                                    onClose,
                                    defaultSnippet,
                                    file
                                }: AddSnippetModalProps) => {
    const [language, setLanguage] = useState(defaultSnippet?.language ?? "printscript");
    const [code, setCode] = useState(defaultSnippet?.content ?? "");
    const [snippetName, setSnippetName] = useState(defaultSnippet?.name ?? "");
    const [snippetVersion, setSnippetVersion] = useState(defaultSnippet?.version || DEFAULT_PRINTSCRIPT_VERSION);
    const [description, setDescription] = useState(defaultSnippet?.description ?? "");
    const [error, setError] = useState<string | null>(null);

    const { mutateAsync: createSnippet, isLoading: creatingFromText } = useCreateSnippet({
        onSuccess: () => queryClient.invalidateQueries(["listSnippets"]),
    });
    const { mutateAsync: createSnippetFromFile, isLoading: creatingFromFile } = useCreateSnippetFromFile({
        onSuccess: () => queryClient.invalidateQueries(["listSnippets"]),
    });
    const isLoading = creatingFromText || creatingFromFile;

    const { data: fileTypes } = useGetFileTypes();
    // The versions of the chosen language, as the engine reports them
    const { versions, defaultVersion } = versionsOf(fileTypes, language);

    useEffect(() => {
        // Changing language: keep the version only if the new language has it
        if (!versions.includes(snippetVersion)) setSnippetVersion(defaultVersion);
    }, [language, fileTypes]);

    const handleCreateSnippet = async () => {
        const newSnippet: CreateSnippet = {
            name: snippetName,
            description: description.trim(),
            content: code,
            version: snippetVersion || defaultVersion,
            language,
            extension:
                fileTypes?.find(f => f.language === language)?.extension ?? "pisp",
        };

        setError(null);
        try {
            if (file) {
                const { name, description, version, language } = newSnippet;
                await createSnippetFromFile({ name, description, version, language, file });
            } else {
                await createSnippet(newSnippet);
            }
            onClose();
        } catch (err) {
            // Invalid snippet (422): keep the modal open and show the rule, line and column
            setError(errorMessage(err, "Could not create the snippet"));
        }
    };

    useEffect(() => {
        if (defaultSnippet) {
            setLanguage(defaultSnippet.language);
            setCode(defaultSnippet.content);
            setSnippetName(defaultSnippet.name);
            setSnippetVersion(defaultSnippet.version || DEFAULT_PRINTSCRIPT_VERSION);
            setDescription(defaultSnippet.description ?? "");
        }
    }, [defaultSnippet]);

    return (
        <ModalWrapper open={open} onClose={onClose}>
            {/* HEADER */}
            <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                <Typography variant="h5">Add Snippet</Typography>

                <Button
                    data-testid="save-snippet-button"
                    disabled={!snippetName || (!file && !code) || !language || isLoading}
                    variant="contained"
                    onClick={handleCreateSnippet}
                >
                    <Box pr={1}>
                        {isLoading ? <CircularProgress size={22} /> : <Save />}
                    </Box>
                    Save Snippet
                </Button>
            </Box>

            {error && (
                <Alert severity="error" sx={{ mt: 2, whiteSpace: "pre-wrap" }} data-testid="snippet-create-error">
                    {error}
                </Alert>
            )}

            {/* FORM */}
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 2 }}>
                {/* NAME */}
                <InputLabel>Name</InputLabel>
                <Input
                    data-testid="snippet-name-input"
                    value={snippetName}
                    onChange={e => setSnippetName(e.target.value)}
                    sx={{ width: "50%" }}
                />

                {/* DESCRIPTION (US #1 and #3) */}
                <TextField
                    label="Description"
                    multiline
                    minRows={2}
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    inputProps={{ "data-testid": "snippet-description-input" }}
                />

                {/* LANGUAGE */}
                <InputLabel>Language</InputLabel>
                <Select
                    data-testid="snippet-language-select"
                    value={language}
                    sx={{ width: "50%" }}
                    onChange={(e: SelectChangeEvent<string>) =>
                        setLanguage(e.target.value)
                    }
                >
                    {fileTypes?.map(ft => (
                        <MenuItem
                            key={ft.language}
                            value={ft.language}
                            data-testid={`menu-option-${ft.language}`}
                        >
                            {ft.name ?? capitalize(ft.language)}
                        </MenuItem>
                    ))}
                </Select>

                {/* VERSION (US #1 and #3): the parser the snippet is validated with */}
                <InputLabel>Version</InputLabel>
                <Select
                    data-testid="snippet-version-select"
                    value={snippetVersion}
                    sx={{ width: "50%" }}
                    onChange={(e: SelectChangeEvent<string>) => setSnippetVersion(e.target.value)}
                >
                    {versions.map(v => (
                        <MenuItem key={v} value={v} data-testid={`version-option-${v}`}>
                            {v}
                        </MenuItem>
                    ))}
                </Select>

                {/* CODE: typed here, or read by the backend from the uploaded file */}
                <InputLabel>Code Snippet</InputLabel>
                {file ? (
                    <Alert severity="info" data-testid="snippet-file-name">
                        The code is read from <strong>{file.name}</strong> when you save
                    </Alert>
                ) : (
                <Box sx={{ background: "black", borderRadius: 2 }}>
                    {/* SOLO PARA TESTS */}
                    <textarea
                        data-testid="add-snippet-code-textarea"
                        value={code}
                        onChange={e => setCode(e.target.value)}
                        style={{ display: "none" }}
                    />
                    <Editor
                        data-testid="add-snippet-code-editor"
                        value={code}
                        onValueChange={setCode}
                        padding={10}
                        highlight={c => highlight(c, languages.plaintext, "plaintext")}
                        style={{
                            minHeight: 300,
                            maxHeight: 600,
                            overflow: "auto",
                            fontFamily: "monospace",
                            fontSize: 17,
                            color: "#f8f8f2",
                            backgroundColor: "black",
                        }}
                    />
                </Box>
                )}
            </Box>
        </ModalWrapper>
    );
};