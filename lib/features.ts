/**
 * Feature flags, read server-side on every call. The campaign progress and review-quality charts on /reports
 * (Avance de la campaña, Calidad de la revisión, Revisión por encuestador) stay hidden unless
 * ENABLE_PROGRESS_REPORTS=true.
 */
export function isProgressReportsEnabled() {
  return process.env.ENABLE_PROGRESS_REPORTS === "true";
}
