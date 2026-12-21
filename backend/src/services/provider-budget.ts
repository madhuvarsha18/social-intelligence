import { AsyncLocalStorage } from "node:async_hooks";
import { AppError } from "../utils/app-error";

const deadline = new AsyncLocalStorage<number>();
export const withProviderBudget = <T>(work: () => Promise<T>) => deadline.run(Date.now() + 50_000, work);
export function providerDeadline(maxMs: number) {
  const end = Math.min(Date.now() + maxMs, deadline.getStore() ?? Infinity);
  if (end <= Date.now()) throw new AppError(504, "Provider time budget exceeded");
  return end;
}
export function providerSignal(maxMs: number) {
  return AbortSignal.timeout(Math.max(1, providerDeadline(maxMs) - Date.now()));
}

