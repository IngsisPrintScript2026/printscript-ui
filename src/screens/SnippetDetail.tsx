import { useEffect, useRef, useState } from "react";
import Editor from "react-simple-code-editor";
import { highlight, languages } from "prismjs";
import "prismjs/components/prism-clike";
import "prismjs/components/prism-javascript";
import "prismjs/themes/prism-okaidia.css";
import { DownloadModal } from "../components/snippet-detail/DownloadModal.tsx";
import { downloadBlob } from "../utils/download";

import {
    Alert,
    Box,
    CircularProgress,
    IconButton,
    MenuItem,
    TextField,
    Tooltip,
    Typography
} from "@mui/material";

import CloseIcon from "@mui/icons-material/Close";
import {
    BugReport,
    Delete,
    Download,
    PlayArrow,
    Save,
    Share,
    StopRounded,
    UploadFile
} from "@mui/icons-material";

import ReadMoreIcon from "@mui/icons-material/ReadMore";

import {
    useDownloadSnippet,
    useFormatSnippet,
    useGetFileTypes,
    useGetSnippetById,
    useShareSnippet,
    useUpdateSnippetById
} from "../utils/queries.tsx";

import { Bòx } from "../components/snippet-table/SnippetBox.tsx";
import { ShareSnippetModal } from "../components/snippet-detail/ShareSnippetModal.tsx";
import { TestSnippetModal } from "../components/snippet-test/TestSnippetModal.tsx";
import { DeleteConfirmationModal } from "../components/snippet-detail/DeleteConfirmationModal.tsx";
import { SnippetExecution } from "./SnippetExecution.tsx";
import { queryClient } from "../App.tsx";
import { errorMessage } from "../utils/httpClient";
import { useSnackbarContext } from "../contexts/snackbarContext";
import { DEFAULT_PRINTSCRIPT_VERSION, versionsOf, withCurrent } from "../utils/versions";

type SnippetDetailProps = {
    id: string;
    handleCloseModal: () => void;
};

// const DownloadButton = ({ snippet }: { snippet?: Snippet }) => {
//     if (!snippet) return null;
//
//     const file = new Blob([snippet.content], { type: "text/plain" });
//
//     return (
//         <Tooltip title="Download">
//             <IconButton data-testid="snippet-download-button">
//                 <a
//                     download={`${snippet.name}.${snippet.extension}`}
//                     href={URL.createObjectURL(file)}
//                     target="_blank"
//                     rel="noreferrer"
//                     style={{ display: "flex", color: "inherit" }}
//                 >
//                     <Download />
//                 </a>
//             </IconButton>
//         </Tooltip>
//     );
// };

export const SnippetDetail = ({ id, handleCloseModal }: SnippetDetailProps) => {
    const [code, setCode] = useState("");
    const [description, setDescription] = useState("");
    const [version, setVersion] = useState(DEFAULT_PRINTSCRIPT_VERSION);
    const [openShare, setOpenShare] = useState(false);
    const [openTest, setOpenTest] = useState(false);
    const [openDelete, setOpenDelete] = useState(false);
    const [runSnippet, setRunSnippet] = useState(false);
    const [openDownload, setOpenDownload] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    const [shareError, setShareError] = useState<string | null>(null);
    const { createSnackbar } = useSnackbarContext();
    const fileInput = useRef<HTMLInputElement>(null);

    const { data: snippet, isLoading } = useGetSnippetById(id);
    const { data: fileTypes } = useGetFileTypes();
    // The versions of the snippet's language (from the engine), plus the one it has now
    const { versions } = versionsOf(fileTypes, snippet?.language);
    const { mutate: shareSnippet, isLoading: loadingShare } = useShareSnippet();

    const {
        mutateAsync: downloadSnippet,
        isLoading: downloadingFormatted,
    } = useDownloadSnippet();

    const { mutate: formatSnippet, isLoading: isFormatLoading, data: formatted } =
        useFormatSnippet();

    const { mutate: updateSnippet, isLoading: saving } =
        useUpdateSnippetById({
            onSuccess: () => queryClient.invalidateQueries(["snippet", id])
        });

    useEffect(() => {
        if (!snippet) return;
        setCode(snippet.content);
        setDescription(snippet.description ?? "");
        setVersion(snippet.version || DEFAULT_PRINTSCRIPT_VERSION);
    }, [snippet]);

    // US #4: name stays, but the code, the description and the version can change
    const unchanged =
        snippet?.content === code &&
        (snippet?.description ?? "") === description &&
        snippet?.version === version;

    useEffect(() => {
        if (formatted) setCode(formatted);
    }, [formatted]);

    // US #7: the modal stays open with the reason if the share fails (e.g. already shared: 409)
    const handleShare = (userId: string) => {
        setShareError(null);
        shareSnippet({ snippetId: id, userId }, {
            onSuccess: () => {
                setOpenShare(false);
                createSnackbar("success", "Snippet shared");
            },
            onError: (err) => setShareError(errorMessage(err, "Could not share the snippet"))
        });
    };

    const closeShare = () => {
        setOpenShare(false);
        setShareError(null);
    };


    return (
        <Box p={4} minWidth="60vw">
            <Box display="flex" justifyContent="flex-end">
                <CloseIcon
                    onClick={handleCloseModal}
                    style={{ cursor: "pointer" }}
                />
            </Box>

            {isLoading ? (
                <>
                    <Typography variant="h4">Loading...</Typography>
                    <CircularProgress />
                </>
            ) : (
                <>
                    <Typography variant="h4" fontWeight="bold">
                        {snippet?.name ?? "Snippet"}
                    </Typography>

                    {/* ACTION BAR */}
                    <Box display="flex" gap={1} p={1}>
                        <Tooltip title="Share">
                            <IconButton
                                data-testid="snippet-share-button"
                                onClick={() => setOpenShare(true)}
                            >
                                <Share />
                            </IconButton>
                        </Tooltip>

                        <Tooltip title="Test">
                            <IconButton
                                data-testid="snippet-test-button"
                                onClick={() => setOpenTest(true)}
                            >
                                <BugReport />
                            </IconButton>
                        </Tooltip>

                        {/*<DownloadButton snippet={snippet} />*/}
                        <Tooltip title="Download">
                            <IconButton
                                data-testid="snippet-download-button"
                                onClick={() => setOpenDownload(true)}
                            >
                                <Download />
                            </IconButton>
                        </Tooltip>

                        <Tooltip title={runSnippet ? "Stop" : "Run"}>
                            <IconButton
                                data-testid="snippet-run-button"
                                onClick={() => setRunSnippet(!runSnippet)}
                            >
                                {runSnippet ? <StopRounded /> : <PlayArrow />}
                            </IconButton>
                        </Tooltip>

                        <Tooltip title="Format snippet">
                            <IconButton
                                data-testid="snippet-format-button"
                                onClick={() => formatSnippet(id)}
                                disabled={isFormatLoading}
                            >
                                <ReadMoreIcon />
                            </IconButton>
                        </Tooltip>

                        <Tooltip title="Save changes">
                            <IconButton
                                data-testid="snippet-save-button"
                                color="primary"
                                disabled={saving || unchanged}
                                onClick={() => {
                                    setSaveError(null);
                                    updateSnippet({
                                        id,
                                        updateSnippet: {
                                            name: snippet?.name ?? "",
                                            description: description.trim(),
                                            language: snippet?.language ?? "",
                                            version,
                                            content: code
                                        }
                                    }, {
                                        // Invalid update (422): the snippet is not changed
                                        onError: (err) => setSaveError(errorMessage(err, "Could not save the snippet"))
                                    });
                                }}
                            >
                                <Save />
                            </IconButton>
                        </Tooltip>

                        {/* US #2: update the snippet from a file (same validation as saving) */}
                        <Tooltip title="Update from file">
                            <IconButton
                                data-testid="snippet-upload-button"
                                disabled={saving}
                                onClick={() => fileInput.current?.click()}
                            >
                                <UploadFile />
                            </IconButton>
                        </Tooltip>
                        <input
                            ref={fileInput}
                            type="file"
                            hidden
                            data-testid="snippet-upload-input"
                            onChange={async e => {
                                const file = e.target.files?.[0];
                                e.target.value = "";
                                if (!file || !snippet) return;
                                const content = await file.text();
                                setSaveError(null);
                                updateSnippet({
                                    id,
                                    updateSnippet: {
                                        name: snippet.name,
                                        description: description.trim(),
                                        language: snippet.language,
                                        version,
                                        content
                                    }
                                }, {
                                    onSuccess: () => setCode(content),
                                    onError: (err) => setSaveError(errorMessage(err, "Could not update the snippet from the file"))
                                });
                            }}
                        />

                        <Tooltip title="Delete snippet">
                            <IconButton
                                data-testid="snippet-delete-button"
                                onClick={() => setOpenDelete(true)}
                            >
                                <Delete color="error" />
                            </IconButton>
                        </Tooltip>
                    </Box>

                    {/* DESCRIPTION AND VERSION (US #1, #3, #4 and #6) */}
                    <Box display="flex" gap={2} mb={2} alignItems="flex-start">
                        <TextField
                            select
                            size="small"
                            label="Version"
                            value={version}
                            onChange={e => setVersion(e.target.value)}
                            sx={{ minWidth: 110 }}
                            SelectProps={{ SelectDisplayProps: { "data-testid": "snippet-detail-version" } as never }}
                        >
                            {withCurrent(versions, snippet?.version).map(v => (
                                <MenuItem key={v} value={v}>{v}</MenuItem>
                            ))}
                        </TextField>
                        <TextField
                            fullWidth
                            multiline
                            size="small"
                            label="Description"
                            placeholder="What does this snippet do?"
                            value={description}
                            onChange={e => setDescription(e.target.value)}
                            inputProps={{ "data-testid": "snippet-detail-description" }}
                        />
                    </Box>

                    {saveError && (
                        <Alert severity="error" sx={{ mb: 1, whiteSpace: "pre-wrap" }} data-testid="snippet-save-error">
                            {saveError}
                        </Alert>
                    )}

                    {/* CODE EDITOR */}
                    <Bòx
                        code={code}
                        flex={1}
                        minHeight="500px"
                        bgcolor="black"
                        color="white"
                        p={2}
                        borderRadius={2}
                    >
                        <Editor
                            data-testid="snippet-code-editor"
                            value={code}
                            padding={12}
                            onValueChange={setCode}
                            highlight={(c) => highlight(c, languages.js, "javascript")}
                            style={{
                                fontFamily: "monospace",
                                minHeight: "500px",
                                fontSize: 16
                            }}
                        />
                    </Bòx>

                    {/* LINT RESULT (US #6) */}
                    <Box mt={2} data-testid="snippet-lint-result">
                        {snippet?.compliance === "COMPILE" && (
                            <Alert severity="success">Passes all lint rules</Alert>
                        )}
                        {snippet?.compliance === "PENDING" && (
                            <Alert severity="info">Lint in progress...</Alert>
                        )}
                        {snippet?.compliance === "NOT COMPILE" && (
                            <Alert severity="warning">
                                Broken lint rules:
                                <ul style={{ margin: 0, paddingLeft: 20 }}>
                                    {(snippet.lintViolations ?? []).map((violation, i) => (
                                        <li key={i}>{violation}</li>
                                    ))}
                                </ul>
                            </Alert>
                        )}
                    </Box>

                    {/* OUTPUT */}
                    <Box mt={2}>
                        <Alert severity="info">Output</Alert>
                        <Box data-testid="snippet-output">
                            {snippet && (
                                <SnippetExecution
                                    snippet={snippet}
                                    runSnippet={runSnippet}
                                    setRunSnippet={setRunSnippet}
                                />
                            )}
                        </Box>
                    </Box>
                </>
            )}

            {/* MODALS */}
            <ShareSnippetModal
                loading={loadingShare}
                open={openShare}
                onClose={closeShare}
                onShare={handleShare}
                error={shareError}
            />

            <TestSnippetModal
                open={openTest}
                snippetId={id}
                onClose={() => setOpenTest(false)}
            />

            <DeleteConfirmationModal
                open={openDelete}
                onClose={() => setOpenDelete(false)}
                id={snippet?.id ?? ""}
                setCloseDetails={handleCloseModal}
            />
            {snippet && (
                <DownloadModal
                    open={openDownload}
                    onClose={() => setOpenDownload(false)}
                    isLoadingFormatted={downloadingFormatted}
                    onDownloadOriginal={async () => {
                        const blob = await downloadSnippet({
                            snippetId: id,
                            version: "original",
                        });
                        downloadBlob(blob, `${snippet.name}.${snippet.extension}`);
                        setOpenDownload(false);
                    }}
                    onDownloadFormatted={async () => {
                        const blob = await downloadSnippet({
                            snippetId: id,
                            version: "formatted",
                        });
                        downloadBlob(
                            blob,
                            `${snippet.name}-formatted.${snippet.extension}`
                        );
                        setOpenDownload(false);
                    }}
                />
            )}
        </Box>
    );
};