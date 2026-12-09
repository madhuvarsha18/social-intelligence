import type { NewBrand } from "../models/Brand";
import { findAllBrands, findBrandById, findBrandByName, insertBrand } from "../repositories/brand.repository";
import { AppError } from "../utils/app-error";

export async function createBrand(brand: NewBrand) {
  if (await findBrandByName(brand.name)) {
    throw new AppError(409, `Brand "${brand.name}" already exists`);
  }
  return insertBrand(brand);
}

export function listBrands() {
  return findAllBrands();
}

export async function getBrand(brandId: string) {
  const brand = await findBrandById(brandId);
  if (!brand) {
    throw new AppError(404, "Brand not found");
  }
  return brand;
}
