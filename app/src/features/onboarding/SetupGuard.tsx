import { ReactNode, useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Box, CircularProgress } from "@mui/material";
import type { OnboardingStateResponse } from "@avvado/shared";
import { fetchSetupState } from "./onboardingApi";

export function SetupGuard({ children }: { children: ReactNode }) {
  const [state, setState] = useState<OnboardingStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const location = useLocation();

  useEffect(() => {
    let active = true;
    fetchSetupState()
      .then((result) => {
        if (active) {
          setState(result);
        }
      })
      .catch(() => {
        if (active) {
          setState({ setupCompleted: false, version: 1, ingestionEnabled: false, sourcesCount: 0 });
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
  }, [location.pathname]);

  if (loading) {
    return (
      <Box sx={{ display: "grid", placeItems: "center", minHeight: "40vh" }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!state) {
    return <>{children}</>;
  }

  if (!state.setupCompleted && location.pathname !== "/setup") {
    return <Navigate to="/setup" replace />;
  }

  if (state.setupCompleted && location.pathname === "/setup") {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}
