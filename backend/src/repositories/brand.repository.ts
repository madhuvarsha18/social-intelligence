import { BrandModel, type NewBrand } from "../models/Brand";

export function insertBrand(brand: NewBrand) {
  return BrandModel.create(brand);
}

export function findAllBrands() {
  return BrandModel.find().sort({ isClient: -1, name: 1 }).lean();
}

export function findBrandById(brandId: string) {
  return BrandModel.findById(brandId).lean();
}

export function findBrandByName(name: string) {
  return BrandModel.findOne({ name }).lean();
}
