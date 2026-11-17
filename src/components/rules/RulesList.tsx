import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  Checkbox,
  Divider,
  FormControlLabel,
  FormGroup,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Switch,
  TextField,
  Tooltip,
  Typography
} from "@mui/material";
import { Delete } from "@mui/icons-material";
import { UseMutationResult, UseQueryResult } from "react-query";
import { useCreateRule, useDeleteRule } from "../../utils/queries.tsx";
import { queryClient } from "../../App.tsx";
import { Rule, RuleType } from "../../types/Rule.ts";
import { HttpError } from "../../utils/httpClient.ts";

type RulesListProps = {
  title: string,
  type: RuleType,
  /** react-query key of the list, invalidated after any change. */
  queryKey: string,
  query: UseQueryResult<Rule[], Error>,
  useSave: (opts: { onSuccess: () => void }) => UseMutationResult<Rule[], Error, Rule[]>,
};

const errorText = (e: unknown) => {
  const err = e as HttpError | undefined;
  if (!err) return '';
  return typeof err.data === 'string' && err.data ? err.data : err.message;
};

/**
 * US #11 and #14: every PrintScript rule is listed (loaded by default), each can
 * be turned on or off and given a value, and rules not in the list can be added.
 * Only active rules are applied when formatting or linting.
 */
const RulesList = ({ title, type, queryKey, query, useSave }: RulesListProps) => {
  const [rules, setRules] = useState<Rule[]>([]);
  const [newName, setNewName] = useState('');
  const [newValue, setNewValue] = useState('');
  const [saved, setSaved] = useState(false);

  const refresh = () => queryClient.invalidateQueries(queryKey);
  const { data, isLoading } = query;
  const save = useSave({ onSuccess: () => { setSaved(true); refresh(); } });
  const create = useCreateRule({ onSuccess: () => { setNewName(''); setNewValue(''); refresh(); } });
  const remove = useDeleteRule({ onSuccess: refresh });

  useEffect(() => {
    if (data) setRules(data);
  }, [data]);

  const dirty = useMemo(() => JSON.stringify(rules) !== JSON.stringify(data ?? []), [rules, data]);

  const update = (id: string, patch: Partial<Rule>) => {
    setSaved(false);
    setRules(prev => prev.map(r => (r.id === id ? { ...r, ...patch } : r)));
  };

  const activeCount = rules.filter(r => r.isActive).length;

  /** One checkbox per allowed value; checking one unchecks the others. */
  const choiceControl = (rule: Rule, choices: string[]) => (
      <FormGroup row>
        {choices.map(choice => (
            <FormControlLabel
                key={choice}
                label={choice}
                disabled={!rule.isActive}
                control={
                  <Checkbox
                      size="small"
                      checked={String(rule.value ?? '') === choice}
                      inputProps={{ 'aria-label': `${rule.name} = ${choice}` }}
                      onChange={() => update(rule.id, { value: choice })}
                  />
                }
            />
        ))}
      </FormGroup>
  );

  const valueControl = (rule: Rule) => {
    const options = rule.options ?? [];
    if (rule.kind === 'BOOLEAN') return choiceControl(rule, ['true', 'false']);
    if (rule.kind === 'OPTION' || (rule.kind === 'NUMBER' && options.length > 0)) {
      return choiceControl(rule, options);
    }
    const common = { size: 'small' as const, disabled: !rule.isActive, sx: { width: 120 } };
    return rule.kind === 'NUMBER'
        ? <TextField {...common} type="number" value={String(rule.value ?? '')} inputProps={{ min: 0, max: 99 }}
                     onChange={e => update(rule.id, { value: e.target.value })} />
        : <TextField {...common} value={String(rule.value ?? '')}
                     onChange={e => update(rule.id, { value: e.target.value })} />;
  };

  return (
      <Card sx={{ padding: 2, margin: 2 }} data-testid={`rules-${type}`}>
        <Box display="flex" alignItems="baseline" gap={1}>
          <Typography variant="h6">{title}</Typography>
          <Typography variant="body2" color="text.secondary">
            {activeCount} de {rules.length} activas
          </Typography>
        </Box>

        {isLoading ? (
            <Typography sx={{ height: 80 }}>Cargando…</Typography>
        ) : (
            <List dense sx={{ width: '100%' }}>
              {rules.map(rule => (
                  <ListItem key={rule.id} disableGutters data-testid={`rule-${rule.name}`}
                            secondaryAction={rule.custom && (
                                <Tooltip title="Borrar regla">
                                  <IconButton edge="end" aria-label={`Borrar ${rule.name}`}
                                              onClick={() => remove.mutate(rule.id)}>
                                    <Delete fontSize="small" />
                                  </IconButton>
                                </Tooltip>
                            )}>
                    <Switch checked={rule.isActive} inputProps={{ 'aria-label': `Activar ${rule.name}` }}
                            onChange={e => update(rule.id, { isActive: e.target.checked })} />
                    <ListItemText
                        sx={{ mr: 2 }}
                        primary={<Typography component="span" fontFamily="monospace" fontSize={14}>{rule.name}</Typography>}
                        secondary={rule.custom ? 'Regla agregada por vos' : rule.description} />
                    <Box sx={{ mr: rule.custom ? 5 : 0 }}>{valueControl(rule)}</Box>
                  </ListItem>
              ))}
            </List>
        )}

        {save.isError && <Alert severity="error" sx={{ mb: 1 }}>No se pudo guardar: algún valor no es válido.</Alert>}
        <Box display="flex" alignItems="center" gap={2}>
          <Button variant="contained" disabled={!dirty || save.isLoading} onClick={() => save.mutate(rules)}>
            {save.isLoading ? 'Guardando…' : 'Guardar'}
          </Button>
          {saved && !dirty && (
              <Typography variant="body2" color="text.secondary">
                Guardado. Tus snippets se vuelven a procesar en segundo plano.
              </Typography>
          )}
        </Box>

        <Divider sx={{ my: 2 }} />
        <Typography variant="subtitle2" gutterBottom>Agregar una regla</Typography>
        <Typography variant="body2" color="text.secondary" gutterBottom>
          Cualquier clave de configuración de PrintScript. Se agrega activa.
        </Typography>
        <Box display="flex" gap={1} flexWrap="wrap"
             component="form"
             onSubmit={e => { e.preventDefault(); create.mutate({ type, name: newName.trim(), value: newValue.trim() }); }}>
          <TextField size="small" label="Nombre" placeholder="indent-size" value={newName}
                     onChange={e => setNewName(e.target.value)} sx={{ flex: '2 1 200px' }} />
          <TextField size="small" label="Valor" placeholder="4" value={newValue}
                     onChange={e => setNewValue(e.target.value)} sx={{ flex: '1 1 100px' }} />
          <Button type="submit" variant="outlined"
                  disabled={!newName.trim() || !newValue.trim() || create.isLoading}>
            Agregar
          </Button>
        </Box>
        {create.isError && <Alert severity="error" sx={{ mt: 1 }}>{errorText(create.error)}</Alert>}
        {remove.isError && <Alert severity="error" sx={{ mt: 1 }}>{errorText(remove.error)}</Alert>}
      </Card>
  );
};

export default RulesList;
