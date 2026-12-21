import { model, Schema } from "mongoose";

/** One row per setting. Secret values are stored encrypted (see utils/secret-box.ts). */
export interface SettingRecord {
  key: string;
  value: string;
}

const settingSchema = new Schema<SettingRecord>({
  key: { type: String, required: true, unique: true },
  value: { type: String, required: true },
}, { timestamps: true });

export const SettingModel = model("Setting", settingSchema);
