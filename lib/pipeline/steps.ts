/**
 * Shared pipeline constants and API response types for the AI research job
 * (app/search → POST /api/search → GET /api/search/[runId] polling).
 *
 * Step indices match the 5 titles in lib/sample-data.ts `inProgressSteps`,
 * which the client SearchProgressCard renders. current_step 0..4 is the
 * active step; 5 means "all steps done" (completed or failed).
 */
import type { Product } from "@/lib/types";

export const STEP_FIND = 0; // Finding comparable listings
export const STEP_DEMAND = 1; // Checking demand trends
export const STEP_COST = 2; // Estimating supplier cost
export const STEP_SCORE = 3; // Scoring opportunity
export const STEP_PLAYBOOK = 4; // Writing playbook
export const STEP_DONE = 5; // all steps finished

export type JobStatus = "in-progress" | "completed" | "failed";

/** Shape of GET /api/search/[runId] — polled by the search page every ~2s. */
export interface PollState {
  status: JobStatus;
  /** Active step index 0..4, or STEP_DONE (5) once finished. */
  currentStep: number;
  /** Short line shown under the active step in the stepper. */
  stepDetail: string | null;
  query: string;
  resultsCount: number | null;
  topProduct: string | null;
  /** Populated only when status === "completed". */
  products: Product[];
}
