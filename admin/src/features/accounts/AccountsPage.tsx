import { useState } from "react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  FormControlLabel,
  Stack,
  Switch,
  Typography
} from "@mui/material";
import type { GrantableCapability, KnownAccountInfo } from "@avvado/shared";
import { GRANTABLE_CAPABILITIES } from "@/lib/accessConstants";
import { AvvadoPage } from "@/design-system/components/AvvadoPage";
import { EmptyState } from "@/design-system/components/EmptyState";
import { fill } from "@/lib/fill";
import { usePreferences } from "@/lib/preferences";
import { useLoaded } from "@/lib/useLoaded";
import { fetchAccounts, grantCapability, resolveRequest, revokeCapability } from "./accountsApi";

/** For operators: everyone who signed in, their grants, and open requests to approve or decline. */
export function AccountsPage() {
  const { copy, locale } = usePreferences();
  const text = copy.workspace.accounts;
  const { data, error, reload } = useLoaded(fetchAccounts);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const formatDate = (iso: string) => new Date(iso).toLocaleDateString(locale);
  const titleOf = (capability: GrantableCapability) => copy.workspace.capabilities[capability].title;

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setActionError("");
    try {
      await action();
      await reload();
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setBusy(false);
    }
  };

  const toggle = (account: KnownAccountInfo, capability: GrantableCapability, on: boolean) =>
    run(() => (on ? grantCapability(account.id, capability) : revokeCapability(account.id, capability)));

  return (
    <AvvadoPage title={text.title} subtitle={text.subtitle}>
      <Stack spacing={2}>
        {error || actionError ? <Alert severity="error">{error || actionError}</Alert> : null}
        {!data ? (
          error ? null : <CircularProgress />
        ) : data.items.length === 0 ? (
          <EmptyState title={text.empty} description="" />
        ) : (
          data.items.map((account) => (
            <Card key={account.id} variant="outlined">
              <CardContent>
                <Stack spacing={1.5}>
                  <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                    <Typography variant="h6">{account.name || account.email || account.id}</Typography>
                    {account.isOperator ? <Chip size="small" label={text.operator} /> : null}
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    {[account.email, fill(text.lastSeen, { date: formatDate(account.lastSeenAt) })]
                      .filter(Boolean)
                      .join(" • ")}
                  </Typography>

                  {account.openRequests.map((request) => (
                    <Alert
                      key={request.id}
                      severity="info"
                      action={
                        <Stack direction="row" spacing={1}>
                          <Button
                            size="small"
                            disabled={busy}
                            onClick={() => void run(() => resolveRequest(request.id, "approve"))}
                          >
                            {text.approve}
                          </Button>
                          <Button
                            size="small"
                            color="inherit"
                            disabled={busy}
                            onClick={() => void run(() => resolveRequest(request.id, "decline"))}
                          >
                            {text.decline}
                          </Button>
                        </Stack>
                      }
                    >
                      <Typography variant="body2" fontWeight={600}>
                        {fill(text.openRequest, { capability: titleOf(request.capability) })}
                      </Typography>
                      <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                        {request.note || text.noNote}
                      </Typography>
                    </Alert>
                  ))}

                  {account.isOperator ? (
                    <Typography variant="body2" color="text.secondary">
                      {text.operatorHint}
                    </Typography>
                  ) : (
                    <Stack spacing={0.5}>
                      {GRANTABLE_CAPABILITIES.map((capability) => {
                        const grant = account.grants.find((entry) => entry.capability === capability);
                        return (
                          <Stack key={capability} direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                            <FormControlLabel
                              control={
                                <Switch
                                  checked={Boolean(grant)}
                                  disabled={busy}
                                  onChange={(event) => void toggle(account, capability, event.target.checked)}
                                />
                              }
                              label={titleOf(capability)}
                            />
                            {grant ? (
                              <Typography variant="caption" color="text.secondary">
                                {fill(text.grantedBy, {
                                  name: grant.grantedByName || grant.grantedBy,
                                  date: formatDate(grant.grantedAt)
                                })}
                              </Typography>
                            ) : null}
                          </Stack>
                        );
                      })}
                    </Stack>
                  )}
                </Stack>
              </CardContent>
            </Card>
          ))
        )}
      </Stack>
    </AvvadoPage>
  );
}
