import type { Types } from "mongoose";
import { BrandModel, type NewBrand } from "../models/Brand";

export function insertBrand(brand: NewBrand) {
  return BrandModel.create(brand);
}

/** Tracked brands only; competitors are listed under the brand they belong to. */
export function findAllBrands() {
  return BrandModel.find({ competitorOf: { $exists: false } }).select("name searchQuery isClient location").sort({ isClient: -1, name: 1 }).lean();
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
