import type { Types } from "mongoose";
import { BrandModel, type NewBrand } from "../models/Brand";

export function insertBrand(brand: NewBrand) {
  return BrandModel.create(brand);
}

/** Tracked brands only; competitors are listed under the brand they belong to. */
export function findAllBrands() {
  return BrandModel.find({ competitorOf: { $exists: false } }).sort({ isClient: -1, name: 1 }).lean();
}

export function findBrandById(brandId: string) {
  return BrandModel.findById(brandId).lean();
}

export function findBrandByName(name: string) {
  return BrandModel.findOne({ name }).lean();
}

export function findCompetitors(brandId: Types.ObjectId) {
  return BrandModel.find({ competitorOf: brandId }).sort({ name: 1 }).lean();
}

export function findCompetitor(brandId: string, competitorId: string) {
  return BrandModel.findOne({ _id: competitorId, competitorOf: brandId }).lean();
}

export async function markCompetitorsSuggested(brandId: Types.ObjectId) {
  await BrandModel.updateOne({ _id: brandId }, { $set: { competitorsSuggested: true } });
}

export async function deleteBrandRecord(brandId: Types.ObjectId) {
  await BrandModel.deleteOne({ _id: brandId });
}
