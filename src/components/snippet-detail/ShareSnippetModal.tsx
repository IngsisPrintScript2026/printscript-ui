import {Alert, Autocomplete, Box, Button, CircularProgress, Divider, TextField, Typography} from "@mui/material";
import {ModalWrapper} from "../common/ModalWrapper.tsx";
import {useSearchUsers} from "../../utils/queries.tsx";
import {UIEvent, useEffect, useMemo, useState} from "react";
import {User} from "../../utils/users.ts";

type ShareSnippetModalProps = {
  open: boolean;
  onClose: () => void;
  onShare: (userId: string) => void;
  loading: boolean;
  error?: string | null;
};

const LOAD_MORE_THRESHOLD = 40;

export const ShareSnippetModal = ({open, onClose, onShare, loading, error}: ShareSnippetModalProps) => {
  const [name, setName] = useState("");
  const [debouncedName, setDebouncedName] = useState("");
  const [selectedUser, setSelectedUser] = useState<User | undefined>();

  const {data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage} =
      useSearchUsers(debouncedName, open);

  const users = useMemo(() => data?.pages.flatMap(p => p.users) ?? [], [data]);
  const total = data?.pages[0]?.count ?? 0;

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedName(name);
    }, 400);

    return () => clearTimeout(timer);
  }, [name]);

  const handleInputChange = (_: unknown, newValue: string | null, reason: string) => {
    if (reason === "reset") return;
    setName(newValue || "");
    setSelectedUser(undefined);
  };

  const handleSelectUser = (_: unknown, newValue: User | null) => {
    setSelectedUser(newValue || undefined);
  };

  const handleListScroll = (event: UIEvent<HTMLUListElement>) => {
    const list = event.currentTarget;
    const nearEnd = list.scrollTop + list.clientHeight >= list.scrollHeight - LOAD_MORE_THRESHOLD;
    if (nearEnd && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  };

  return (
      <ModalWrapper open={open} onClose={onClose}>
        <Typography variant="h5">Share your snippet</Typography>
        <Divider/>
        {error && (
            <Alert severity="warning" sx={{mt: 2}} data-testid="share-snippet-error">{error}</Alert>
        )}
        <Box mt={2}>
          <Autocomplete
              renderInput={(params) => (
                  <TextField
                      {...params}
                      label="Type the user's name"
                      helperText={total > 0 ? `${users.length} of ${total} users` : " "}
                      InputProps={{
                        ...params.InputProps,
                        endAdornment: (
                            <>
                              {(isLoading || isFetchingNextPage) && <CircularProgress size={18}/>}
                              {params.InputProps.endAdornment}
                            </>
                        ),
                      }}
                  />
              )}
              options={users}
              filterOptions={(options) => options}
              loading={isLoading}
              noOptionsText="No similar users"
              value={selectedUser ?? null}
              onInputChange={handleInputChange}
              onChange={handleSelectUser}
              getOptionLabel={(option) => option.name}
              isOptionEqualToValue={(option, value) => option.userId === value.userId}
              renderOption={(props, option) => (
                  <li {...props} key={option.userId}>{option.name}</li>
              )}
              ListboxProps={{
                onScroll: handleListScroll,
                style: {maxHeight: 240},
                // @ts-expect-error data attributes are valid on the listbox
                "data-testid": "share-users-listbox",
              }}
          />

          <Box mt={4} display="flex" justifyContent="flex-end">
            <Button onClick={onClose} variant="outlined">Cancel</Button>

            <Button
                disabled={!selectedUser || loading}
                onClick={() => selectedUser && onShare(selectedUser.userId)}
                sx={{ml: 2}}
                variant="contained"
            >
              Share
            </Button>
          </Box>
        </Box>
      </ModalWrapper>
  );
};
