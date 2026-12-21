import { env } from "../config/env";
import { MonidClient } from "./monid.client";

/** Stable instance; settings.service swaps its key when it is changed in Settings. */
export const monidClient = new MonidClient({ apiKey: env.MONID_API_KEY ?? "" });
