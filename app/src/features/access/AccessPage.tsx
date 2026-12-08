import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  LinearProgress,
  Stack,
  TextField,
  Typography
} from "@mui/material";
import type { GrantableCapability } from "@avvado/shared";
import { GRANTABLE_CAPABILITIES, REQUEST_NOTE_MAX } from "@/lib/accessConstants";
import { useSession } from "@/auth/SessionContext";
import { AvvadoPage } from "@/design-system/components/AvvadoPage";
import { fill } from "@/lib/fill";
import { usePreferences } from "@/lib/preferences";
import { useLoaded } from "@/lib/useLoaded";
import { fetchMyRequests, requestCapability } from "./accessApi";

/** What the signed-in person may use, today's AI usage, and asking an operator for more. */
export function AccessPage() {
  const { account, refreshAccount } = useSession();
  const { copy, locale } = usePreferences();
  const text = copy.workspace.access;
  const { data: requests, error, reload } = useLoaded(fetchMyRequests);
  const [asking, setAsking] = useState<GrantableCapability | null>(null);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  // The usage changes during the day; show the current numbers when the page opens.
  useEffect(() => {
    void refreshAccount().catch(() => undefined);
  }, [refreshAccount]);

  if (!account) {
    return <CircularProgress />;
  }

  const usage = account.aiUsage;
  const formatDate = (iso: string) => new Date(iso).toLocaleDateString(locale);
  const formatTime = (iso: string) =>
    new Date(iso).toLocaleString(locale, { weekday: "short", hour: "2-digit", minute: "2-digit" });

  const send = async (capability: GrantableCapability) => {
    setSending(true);
    setActionError("");
    try {
      await requestCapability(capability, note.trim());
      setAsking(null);
      setNote("");
      setNotice(text.sent);
      await reload();
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setSending(false);
    }
  };

  return (
    <AvvadoPage title={text.title} subtitle={text.subtitle}>
      <Stack spacing={2}>
        {error || actionError ? <Alert severity="error">{error || actionError}</Alert> : null}
        {notice ? (
          <Alert severity="success" onClose={() => setNotice("")}>
            {notice}
          </Alert>
        ) : null}

        <Card variant="outlined">
          <CardContent>
            <Stack spacing={1}>
              <Typography variant="h6">{text.usageTitle}</Typography>
              {usage.limit === null ? (
                <Typography color="text.secondary">{text.usageUnlimited}</Typography>
              ) : (
                <>
                  <Typography>{fill(text.usage, { used: usage.used, limit: usage.limit })}</Typography>
                  <LinearProgress
                    variant="determinate"
                    value={usage.limit === 0 ? 100 : Math.min(100, (usage.used / usage.limit) * 100)}
                    aria-label={text.usageTitle}
                  />
                  {usage.waiting > 0 ? (
                    <Typography color="text.secondary">{fill(text.waiting, { count: usage.waiting })}</Typography>
                  ) : null}
                  <Typography variant="caption" color="text.secondary">
                    {fill(text.resets, { time: formatTime(usage.resetsAt) })}
                  </Typography>
                </>
              )}
            </Stack>
          </CardContent>
        </Card>

        {GRANTABLE_CAPABILITIES.map((capability) => {
          const about = copy.workspace.capabilities[capability];
          const held = account.capabilities.includes(capability);
          const mine = (requests ?? []).filter((request) => request.capability === capability);
          const open = mine.find((request) => request.status === "open");
          const lastDeclined = mine.find((request) => request.status === "declined");
          return (
            <Card key={capability} variant="outlined">
              <CardContent>
                <Stack spacing={1}>
                  <Stack direction="row" spacing={1} alignItems="center" useFlexGap flexWrap="wrap">
                    <Typography variant="h6">{about.title}</Typography>
                    {held ? <Chip size="small" color="success" label={text.held} /> : null}
                    {!held && open ? <Chip size="small" color="info" label={text.requested} /> : null}
                  </Stack>
                  <Typography color="text.secondary">{about.body}</Typography>
                  {!held && !open && lastDeclined?.resolvedAt ? (
                    <Typography variant="body2" color="text.secondary">
                      {fill(text.declined, { date: formatDate(lastDeclined.resolvedAt) })}
                    </Typography>
                  ) : null}
                  {!held && !open && !account.isOperator && requests !== null ? (
                    asking === capability ? (
                      <Stack spacing={1}>
                        <TextField
                          multiline
                          minRows={2}
                          label={text.notePlaceholder}
                          value={note}
                          onChange={(event) => setNote(event.target.value.slice(0, REQUEST_NOTE_MAX))}
                          helperText={`${note.length}/${REQUEST_NOTE_MAX}`}
                        />
                        <Stack direction="row" spacing={1}>
                          <Button variant="contained" disabled={sending} onClick={() => void send(capability)}>
                            {text.send}
                          </Button>
                          <Button disabled={sending} onClick={() => setAsking(null)}>
                            {text.cancel}
                          </Button>
                        </Stack>
                      </Stack>
                    ) : (
                      <div>
                        <Button variant="outlined" onClick={() => setAsking(capability)}>
                          {text.request}
                        </Button>
                      </div>
                    )
                  ) : null}
                </Stack>
              </CardContent>
            </Card>
          );
        })}
      </Stack>
    </AvvadoPage>
  );
}
