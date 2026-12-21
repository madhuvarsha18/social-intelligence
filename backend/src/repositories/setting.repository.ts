import { SettingModel } from "../models/Setting";

export function findAllSettings() {
  return SettingModel.find().select("key value").lean();
}

export function upsertSetting(key: string, value: string) {
  return SettingModel.updateOne({ key }, { $set: { value } }, { upsert: true });
}

export function deleteSetting(key: string) {
  return SettingModel.deleteOne({ key });
}
