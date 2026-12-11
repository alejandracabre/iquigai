"use client";

import { createContext, useContext, type ReactNode } from "react";
import { crmBrand, type PublicCrmConfig } from "@/lib/config";
import type { Pipeline } from "@/lib/constants";
import { CLASSIC_STAGE_NAMES, reasonLabel, stageLabel, stageLabelAny, type StageNames } from "@/lib/stage-names";

const PipelineContext = createContext<PublicCrmConfig | null>(null);

export function PipelineProvider({ value, children }: { value: PublicCrmConfig; children: ReactNode }) {
  return <PipelineContext.Provider value={value}>{children}</PipelineContext.Provider>;
}

export function usePipelineView(): PublicCrmConfig {
  return useContext(PipelineContext) ?? crmBrand();
}

export function usePipelineLabels(): Record<Pipeline, string> {
  const view = usePipelineView();
  return { job: view.jobLabel, fractional: view.fractionalLabel };
}

export function useShowCompanyFit(): boolean {
  return usePipelineView().showCompanyFit ?? false;
}

export function useSecondPipeline(): boolean {
  return usePipelineView().secondPipeline;
}

export type StageNamer = {
  names: StageNames;
  stage: (pipeline: string, stage: string) => string;
  reason: (pipeline: string, reason: string) => string;
  anyStage: (stage: string) => string;
};

export function stageNamer(names: StageNames | null | undefined): StageNamer {
  const value = names ?? CLASSIC_STAGE_NAMES;
  return {
    names: value,
    stage: (pipeline, stage) => stageLabel(value, pipeline, stage),
    reason: (pipeline, reason) => reasonLabel(value, pipeline, reason),
    anyStage: (stage) => stageLabelAny(value, stage),
  };
}

// Custom column and closing reason names. Display only.
export function useStageNames(): StageNamer {
  return stageNamer(usePipelineView().stageNames);
}
