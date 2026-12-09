import { model, Schema, type InferSchemaType } from "mongoose";

const brandSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    searchQuery: { type: String, required: true, trim: true },
    isClient: { type: Boolean, required: true, default: false },
    competitorOf: { type: Schema.Types.ObjectId, ref: "Brand" },
    competitorsSuggested: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export type NewBrand = Pick<InferSchemaType<typeof brandSchema>, "name" | "searchQuery" | "isClient" | "competitorOf">;

export const BrandModel = model("Brand", brandSchema);
