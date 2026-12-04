import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Box, Button, Card, Snackbar } from "@mui/material";
import type { OnboardingSubmitRequest, TestPathEntry } from "@avvado/shared";
import { OnboardingStepper } from "./OnboardingStepper";
import { WelcomeStep } from "./steps/WelcomeStep";
import { DocumentSourcesStep } from "./steps/DocumentSourcesStep";
import { PipelineStep } from "./steps/PipelineStep";
import { OcrAiSettingsStep } from "./steps/OcrAiSettingsStep";
import { ReviewFinishStep } from "./steps/ReviewFinishStep";
import { OnboardingDraftState } from "./onboardingTypes";
import { completeSetup, fetchSetupDefaults, fetchSetupState, testSourcePaths } from "./onboardingApi";
import { prepareSourcePayload } from "./services/sourceDraft.service";

const isSmbLikePath = (value: string) => /^(\/\/|\\\\|smb:\/\/)/i.test(value.trim());

const hasGlobalSmbCredentials = (draft: OnboardingDraftState) => {
  return Boolean(draft.ocrAi.smbHost?.trim() && draft.ocrAi.smbUsername?.trim() && draft.ocrAi.smbPassword?.trim());
};

const steps = [
  "Welcome",
  "Document sources",
  "Processing pipeline",
  "OCR/AI settings",
  "Review & finish"
];

const emptyDraft: OnboardingDraftState = {
  sources: [],
  pipeline: {
    label: "Default Processing Pipeline",
    enabled: true,
    steps: {
      waitForStableFile: true,
      ocrScan: true,
      aiAnalysis: true,
      generateFilename: true,
      createTodos: true,
      saveOcrContent: true,
      exportFile: true
    },
    settings: {
      confidenceThreshold: 0.75,
      saveFullOcrText: false,
      overwriteExistingFiles: false
    }
  },
  ocrAi: {
    ocrBridgeUrl: "http://ocr-bridge:8090",
    ocrLanguages: "deu, eng, tur",
    aiProvider: "agent",
    smbHost: "",
    smbUsername: "",
    smbPassword: ""
  },
  enableIngestionAfterSetup: false
};

export function OnboardingPage() {
  const [activeStep, setActiveStep] = useState(0);
  const [draft, setDraft] = useState<OnboardingDraftState>(emptyDraft);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [testStatuses, setTestStatuses] = useState<TestPathEntry[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    Promise.all([fetchSetupDefaults(), fetchSetupState()])
      .then(([defaults, state]) => {
        if (!active) {
          return;
        }
        if (state.setupCompleted) {
          navigate("/dashboard");
          return;
        }

        setDraft({
          ...emptyDraft,
          pipeline: {
            label: defaults.pipeline.label ?? emptyDraft.pipeline.label,
            enabled: defaults.pipeline.enabled,
            steps: { ...defaults.pipeline.steps },
            settings: { ...defaults.pipeline.settings }
          }
        });
      })
      .catch(() => {
        if (active) {
          setNotice("Using built-in onboarding defaults.");
          setDraft(emptyDraft);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  const completed = useMemo(() => {
    if (activeStep === 0) {
      return true;
    }
    if (activeStep === 1) {
      return (
        draft.sources.length > 0 &&
        draft.sources.every((source) => {
          if (!source.inputPath.trim() || !source.exportPath.trim()) {
            return false;
          }
          const expectsSmbMode = source.pathMode === "smb" || isSmbLikePath(source.inputPath) || isSmbLikePath(source.exportPath);
          return expectsSmbMode ? hasGlobalSmbCredentials(draft) : source.pathMode !== "smb";
        })
      );
    }
    if (activeStep === 2) {
      return draft.pipeline.steps !== null;
    }
    if (activeStep === 3) {
      return Boolean(draft.ocrAi.ocrBridgeUrl.trim());
    }
    return true;
  }, [draft, activeStep]);

  const testPaths = async (sourceIndex?: number) => {
    try {
      const sourcesToTest =
        sourceIndex === undefined
          ? draft.sources.map((source, index) => prepareSourcePayload(source, index))
          : [prepareSourcePayload(draft.sources[sourceIndex], sourceIndex)];
      const maybePayloadWithSmb = {
        sources: sourcesToTest,
        smbHost: draft.ocrAi.smbHost,
        smbUsername: draft.ocrAi.smbUsername,
        smbPassword: draft.ocrAi.smbPassword
      };
      const result = await testSourcePaths(maybePayloadWithSmb);
      setTestStatuses(result);
      const failed = result.some((entry) => entry.result === "failed");
      const warning = result.some((entry) => entry.result === "warning");
      const notImplemented = result.some((entry) => entry.result === "not_implemented");

      if (failed) {
        setNotice("Path check failed. Review status messages on each source.");
      } else if (warning) {
        setNotice("Path check passed with warnings. Review status messages on each source.");
      } else if (notImplemented) {
        setNotice("Path check returned unsupported items.");
      } else {
        setNotice("Path check passed for all configured paths.");
      }
    } catch (pathError) {
      setError(pathError instanceof Error ? pathError.message : "Could not test paths.");
    }
  };

  const submit = async () => {
    setSubmitting(true);
    setError("");

    try {
      const payload: OnboardingSubmitRequest = {
        sources: draft.sources.map((source, index) => prepareSourcePayload(source, index)),
        pipeline: draft.pipeline,
        settings: {
          ocrBridgeUrl: draft.ocrAi.ocrBridgeUrl,
          smbHost: draft.ocrAi.smbHost,
          smbUsername: draft.ocrAi.smbUsername,
          smbPassword: draft.ocrAi.smbPassword,
          ocrLanguages: draft.ocrAi.ocrLanguages
            .split(",")
            .map((lang) => lang.trim())
            .filter(Boolean),
          aiProvider: draft.ocrAi.aiProvider
        },
        enableIngestionAfterSetup: draft.enableIngestionAfterSetup
      };
      await completeSetup(payload);
      navigate("/dashboard", { replace: true });
    } catch (setupError) {
      setError(setupError instanceof Error ? setupError.message : "Unable to complete setup.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return null;
  }

  return (
    <Box sx={{ maxWidth: 1100, margin: "0 auto", p: 3 }}>
      <Card sx={{ p: 3 }}>
        <OnboardingStepper steps={steps} activeStep={activeStep}>
          {activeStep === 0 && <WelcomeStep draft={draft} onDraftChange={setDraft} />}
          {activeStep === 1 && (
            <DocumentSourcesStep
              draft={draft}
              onDraftChange={setDraft}
              testStatuses={testStatuses}
              onTestPaths={testPaths}
            />
          )}
          {activeStep === 2 && <PipelineStep draft={draft} onDraftChange={setDraft} />}
          {activeStep === 3 && <OcrAiSettingsStep draft={draft} onDraftChange={setDraft} />}
          {activeStep === 4 && (
            <ReviewFinishStep draft={draft} onDraftChange={setDraft} testStatuses={testStatuses} />
          )}

          <Box sx={{ display: "flex", gap: 2, pt: 3 }}>
            <Button disabled={activeStep === 0} onClick={() => setActiveStep((step) => step - 1)}>
              Back
            </Button>
            {activeStep < steps.length - 1 && (
              <Button variant="contained" disabled={!completed} onClick={() => setActiveStep((step) => step + 1)}>
                Next
              </Button>
            )}
            {activeStep === steps.length - 1 && (
              <Button variant="contained" disabled={submitting} onClick={submit}>
                Finish setup
              </Button>
            )}
          </Box>
        </OnboardingStepper>
      </Card>
      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={3000}
        onClose={() => setNotice("")}
        message={notice}
      />
      {error && (
        <Alert severity="error" onClose={() => setError("")} sx={{ mt: 2 }}>
          {error}
        </Alert>
      )}
    </Box>
  );
}
