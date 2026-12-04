import { defaultCategories } from "../../config/categories.config";
import { DocumentCategory } from "@avvado/shared";
import categoryModel from "../../models/documentCategory.model";
import { toApiEntity } from "../../utils/toApiEntity";

export const categoryService = {
  async list() {
    const categories = await categoryModel.model.find().sort({ label: 1 }).lean();
    return {
      items: categories.map((item: DocumentCategory) =>
        toApiEntity(item) as DocumentCategory
      ),
      total: categories.length
    };
  },

  async seedDefaults() {
    const existing = await categoryModel.model.find().lean();
    if (existing.length > 0) {
      return existing.map((item: DocumentCategory) =>
        toApiEntity(item) as DocumentCategory
      );
    }

    const seeded = defaultCategories.map((category) => {
      const { id: _idIgnore, ...rest } = category as DocumentCategory;
      return {
        ...rest,
        enabled: true
      };
    });
    const created: DocumentCategory[] = [];
    for (const category of seeded) {
      const item = await categoryModel.model.create(category);
      created.push(toApiEntity(item as DocumentCategory) as DocumentCategory);
    }
    return created;
  }
};
