import { env } from "../config/env";
import { MonidClient } from "./monid.client";

export const monidClient = new MonidClient({ apiKey: env.MONID_API_KEY });
