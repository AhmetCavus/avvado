import { Box, Step, StepLabel, Stepper } from "@mui/material";
import { ReactNode } from "react";

interface OnboardingStepperProps {
  steps: string[];
  activeStep: number;
  children: ReactNode;
}

export function OnboardingStepper({ steps, activeStep, children }: OnboardingStepperProps) {
  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <Stepper activeStep={activeStep} alternativeLabel>
        {steps.map((step) => (
          <Step key={step}>
            <StepLabel>{step}</StepLabel>
          </Step>
        ))}
      </Stepper>
      <Box>{children}</Box>
    </Box>
  );
}

