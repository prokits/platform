/** The code lab: write Python, run it against a simulated rover, arm or motor, and see what happens. */
export { CodeLab, tidyCode } from "./code-lab";
export type { CodeLabProps, Measure } from "./code-lab";
export type { Lane } from "./recorder";
export { BatchRunner } from "./batch-runner";
export type { BatchRunnerProps } from "./batch-runner";
export { OrderAndRun } from "./order-and-run";
export type { OrderAndRunProps } from "./order-and-run";
export { findLab, registerLab, useLabCode, useLabRun, useSharedLab } from "./registry";
export type { SharedLab, SharedRun } from "./registry";
export { LessonLab } from "./lesson-lab";
export type { LessonLabProps } from "./lesson-lab";
export { API_DOCS } from "./api-docs";
export type { ApiDoc } from "./api-docs";
export type { CheckResult, CheckSpec, LabError, LabKind, LabResult, LabVariant, RobotAdapter, RunStatus, RunTarget, SceneInput, SceneName, VariantResult } from "@/lib/python";
export { SCENES, SCENE_NAMES, SCENE_SUMMARIES, createMockRobot, sceneNamesFor } from "@/lib/python";
export { EXAMPLES, exampleById } from "./examples";
export type { Example } from "./examples";
