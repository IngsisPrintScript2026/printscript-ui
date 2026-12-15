import {
  Box,
  Button,
  IconButton,
  InputBase,
  Menu,
  MenuItem,
  styled,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  TextField
} from "@mui/material";

import {AddSnippetModal} from "./AddSnippetModal";
import {useRef, useState} from "react";
import {Add, Search} from "@mui/icons-material";
import {LoadingSnippetRow, SnippetRow} from "./SnippetRow";
import {
  CreateSnippetWithLang,
  getFileLanguage,
  Snippet,
  SnippetComplianceFilter,
  SnippetListFilters,
  SnippetProperty,
  SnippetSortBy
} from "../../utils/snippet";
import {usePaginationContext} from "../../contexts/paginationContext";
import {useSnackbarContext} from "../../contexts/snackbarContext";
import {versionsOf} from "../../utils/versions";
import {useGetFileTypes} from "../../utils/queries";

type SnippetTableProps = {
  handleClickSnippet: (id: string) => void;
  snippets?: Snippet[];
  loading: boolean;
  handleSearchSnippet: (text: string) => void;
  filters: SnippetListFilters;
  handleChangeFilters: (changes: Partial<SnippetListFilters>) => void;
};

const ALL = "ALL";

const SORTABLE_COLUMNS: { label: string; sortBy?: SnippetSortBy }[] = [
  { label: "Name", sortBy: "NAME" },
  { label: "Language", sortBy: "LANGUAGE" },
  { label: "Author" },
  { label: "Conformance", sortBy: "COMPLIANCE" }
];

export const SnippetTable = ({
                               snippets,
                               handleClickSnippet,
                               loading,
                               handleSearchSnippet,
                               filters,
                               handleChangeFilters
                             }: SnippetTableProps) => {

  const [addModalOpened, setAddModalOpened] = useState(false);
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [defaultSnippet, setDefaultSnippet] = useState<CreateSnippetWithLang>();
  // US #1: the picked file goes as is; the backend reads it when saving
  const [snippetFile, setSnippetFile] = useState<File>();

  const popoverRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { page, page_size, count, handleChangePageSize, handleGoToPage } =
      usePaginationContext();
  const { createSnackbar } = useSnackbarContext();
  const { data: fileTypes, refetch: refetchFileTypes } = useGetFileTypes();

  const loadFileSnippet = async (target: EventTarget & HTMLInputElement) => {
    const file = target.files?.[0];
    if (!file) return;

    const ext = file.name.split(".").pop();
    // The languages may still be on their way when the file is picked right after the page loads
    const types = fileTypes ?? (await refetchFileTypes()).data ?? [];
    const fileType = getFileLanguage(types, ext);

    if (!fileType) {
      createSnackbar("error", `File type ${ext} not supported`);
      return;
    }

    setSnippetFile(file);
    setDefaultSnippet({
      name: file.name.replace(/\.[^/.]+$/, ""),
      content: "",
      version: versionsOf(types, fileType.language).defaultVersion,
      language: fileType.language,
      extension: fileType.extension
    });

    setAddModalOpened(true);
    target.value = "";
  };

  // Clicking the active column flips the order; another column starts ascending.
  const handleSort = (sortBy: SnippetSortBy) => {
    const flip = filters.sortBy === sortBy && filters.order === "ASC";
    handleChangeFilters({ sortBy, order: flip ? "DESC" : "ASC" });
  };

  return (
      <>
        {/* HEADER */}
        <Box display="flex" justifyContent="space-between" mb={2}>
          {/* SEARCH */}
          <Box sx={{ background: "white", width: "30%", display: "flex" }}>
            <InputBase
                data-testid="snippet-search-input"
                sx={{ ml: 1, flex: 1 }}
                placeholder="Search"
                onChange={e => handleSearchSnippet(e.target.value)}
            />
            <IconButton data-testid="snippet-search-button">
              <Search />
            </IconButton>
          </Box>

          {/* FILTERS (US #5) */}
          <Box display="flex" gap={1} alignItems="center">
            <TextField
                select
                size="small"
                label="Relation"
                sx={{ minWidth: 150, background: "white" }}
                value={filters.property}
                onChange={e => handleChangeFilters({ property: e.target.value as SnippetProperty })}
                inputProps={{ "data-testid": "snippet-filter-property" }}
            >
              <MenuItem value="BOTH">All</MenuItem>
              <MenuItem value="OWNER">Created by me</MenuItem>
              <MenuItem value="SHARED">Shared with me</MenuItem>
            </TextField>

            <TextField
                select
                size="small"
                label="Language"
                sx={{ minWidth: 150, background: "white" }}
                value={filters.language ?? ALL}
                onChange={e => handleChangeFilters({
                  language: e.target.value === ALL ? undefined : e.target.value
                })}
                inputProps={{ "data-testid": "snippet-filter-language" }}
            >
              <MenuItem value={ALL}>All</MenuItem>
              {(fileTypes ?? []).map(ft => (
                  <MenuItem key={ft.language} value={ft.language}>{ft.language}</MenuItem>
              ))}
            </TextField>

            <TextField
                select
                size="small"
                label="Conformance"
                sx={{ minWidth: 150, background: "white" }}
                value={filters.compliance ?? ALL}
                onChange={e => handleChangeFilters({
                  compliance: e.target.value === ALL ? undefined : e.target.value as SnippetComplianceFilter
                })}
                inputProps={{ "data-testid": "snippet-filter-compliance" }}
            >
              <MenuItem value={ALL}>All</MenuItem>
              <MenuItem value="PASSED">Valid</MenuItem>
              <MenuItem value="FAILED">Invalid</MenuItem>
              <MenuItem value="PENDING">Pending</MenuItem>
            </TextField>
          </Box>

          {/* ADD BUTTON */}
          <Button
              ref={popoverRef}
              variant="contained"
              data-testid="open-add-snippet-modal"
              onClick={() => setPopoverOpened(true)}
          >
            <Add /> Add Snippet
          </Button>
        </Box>

        {/* TABLE */}
        <Table sx={{ borderSpacing: "0 10px", borderCollapse: "separate" }}>
          <TableHead>
            <TableRow>
              {SORTABLE_COLUMNS.map(({ label, sortBy }) => (
                  <StyledCell
                      key={label}
                      sortDirection={sortBy && filters.sortBy === sortBy
                          ? (filters.order === "ASC" ? "asc" : "desc")
                          : false}
                  >
                    {sortBy ? (
                        <TableSortLabel
                            active={filters.sortBy === sortBy}
                            direction={filters.sortBy === sortBy && filters.order === "DESC" ? "desc" : "asc"}
                            onClick={() => handleSort(sortBy)}
                            data-testid={`snippet-sort-${sortBy.toLowerCase()}`}
                        >
                          {label}
                        </TableSortLabel>
                    ) : label}
                  </StyledCell>
              ))}
            </TableRow>
          </TableHead>

          <TableBody>
            {loading
                ? Array.from({ length: 10 }).map((_, i) => (
                    <LoadingSnippetRow key={i} />
                ))
                : snippets?.map(sn => (
                    <SnippetRow
                        key={sn.id}
                        data-testid={`snippet-row-${sn.id}`}
                        snippet={sn}
                        onClick={() => handleClickSnippet(sn.id)}
                    />
                ))}
          </TableBody>

          <TableFooter>
            <TableRow>
              <TablePagination
                  colSpan={4}
                  count={count}
                  page={page}
                  rowsPerPage={page_size}
                  onPageChange={(_, p) => handleGoToPage(p)}
                  onRowsPerPageChange={e =>
                      handleChangePageSize(+e.target.value)
                  }
              />
            </TableRow>
          </TableFooter>
        </Table>

        {/* ADD MODAL */}
        <AddSnippetModal
            open={addModalOpened}
            onClose={() => setAddModalOpened(false)}
            defaultSnippet={defaultSnippet}
            file={snippetFile}
        />

        {/* POPOVER MENU */}
        <Menu
            anchorEl={popoverRef.current}
            open={popoverOpened}
            onClose={() => setPopoverOpened(false)}
        >
          <MenuItem
              data-testid="menu-create-snippet"
              onClick={() => {
                setPopoverOpened(false);
                setSnippetFile(undefined);
                setAddModalOpened(true);
              }}
          >
            Create snippet
          </MenuItem>

          <MenuItem
              data-testid="menu-upload-snippet"
              onClick={() => inputRef.current?.click()}
          >
            Load snippet from file
          </MenuItem>
        </Menu>

        {/* FILE INPUT */}
        <input
            hidden
            type="file"
            ref={inputRef}
            data-testid="upload-file-input"
            onChange={e => loadFileSnippet(e.target)}
        />
      </>
  );
};

export const StyledCell = styled(TableCell)`
  border: 0;
  font-weight: bold;
`;
