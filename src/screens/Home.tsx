import {withNavbar} from "../components/navbar/withNavbar.tsx";
import {SnippetTable} from "../components/snippet-table/SnippetTable.tsx";
import {useParams} from "react-router-dom";
import {useEffect, useState} from "react";
import {SnippetDetail} from "./SnippetDetail.tsx";
import {Button, Drawer} from "@mui/material";
import {useGetSnippets} from "../utils/queries.tsx";
import {usePaginationContext} from "../contexts/paginationContext.tsx";
import useDebounce from "../hooks/useDebounce.ts";
import { useAuth0 } from "@auth0/auth0-react";
import {DEFAULT_SNIPPET_FILTERS, SnippetListFilters} from "../utils/snippet.ts";

const HomeScreen = () => {
  const {id: paramsId} = useParams<{ id: string }>();
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState<SnippetListFilters>(DEFAULT_SNIPPET_FILTERS);
  const [snippetId, setSnippetId] = useState<string | null>(null)
  const {page, page_size, count, handleChangeCount, handleGoToPage} = usePaginationContext()
  const {data, isLoading} = useGetSnippets(page, page_size, filters)
  const { logout } = useAuth0();

    useEffect(() => {
    // Also when the filters leave no snippets (count 0).
    if (data && data.count != count) {
      handleChangeCount(data.count)
    }
  }, [count, data, handleChangeCount]);


  useEffect(() => {
    if (paramsId) {
      setSnippetId(paramsId);
    }
  }, [paramsId]);

  const handleCloseModal = () => setSnippetId(null)

  // A different filter or order is a different list: back to the first page.
  const handleChangeFilters = (changes: Partial<SnippetListFilters>) => {
    setFilters(current => ({...current, ...changes}));
    handleGoToPage(0);
  };

  // DeBounce Function
  useDebounce(() => {
    const currentName = filters.name ?? '';
    if (searchTerm !== currentName) {
      handleChangeFilters({name: searchTerm || undefined});
    }
  }, [searchTerm], 800
  );

  const handleSearchSnippet = (snippetName: string) => {
    setSearchTerm(snippetName);
  };

    const handleLogout = () => {
        logout({ logoutParams: { returnTo: window.location.origin } });
    };

  return (
      <>
          <div style={{ display: "flex", justifyContent: "flex-end", padding: "1rem" }}>
              <Button
                  variant="outlined"
                  color="error"
                  onClick={handleLogout}
              >
                  Cerrar sesión
              </Button>
          </div>
        <SnippetTable loading={isLoading} handleClickSnippet={setSnippetId} snippets={data?.snippets}
                      handleSearchSnippet={handleSearchSnippet}
                      filters={filters} handleChangeFilters={handleChangeFilters}/>
          <Drawer
              open={!!snippetId}
              anchor="right"
              onClose={handleCloseModal}
              ModalProps={{
                  keepMounted: true,
                  disableEnforceFocus: true,
              }}
          >
              {snippetId && (
                  <SnippetDetail handleCloseModal={handleCloseModal} id={snippetId} />
              )}
          </Drawer>
      </>
  )
}

export default withNavbar(HomeScreen);

