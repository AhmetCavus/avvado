import appSettingModel from "../models/appSetting.model";
import documentSourceModel from "../models/documentSource.model";
import { logger } from "../utils/logger";
import { hasSecretKey, isSealed, seal } from "./secrets";

type Sealable = { model: { find(filter: object): { lean(): PromiseLike<unknown[]> }; updateOne(filter: object, update: object): PromiseLike<unknown> } };

/**
 * Seals SMB passwords still stored in plain text, from before avvado sealed them. Runs on every start and
 * changes nothing the second time. Without `AVVADO_SECRET_KEY` it leaves them as they are and warns.
 */
export async function sealStoredSmbPasswords(): Promise<{ sealed: number; skipped: boolean }> {
  const collections = [documentSourceModel, appSettingModel] as unknown as Sealable[];
  const plain = await Promise.all(
    collections.map(async (collection) => {
      const records = (await collection.model.find({ smbPassword: { $exists: true } }).lean()) as {
        _id: unknown;
        smbPassword?: string;
      }[];
      return { collection, records: records.filter((record) => record.smbPassword && !isSealed(record.smbPassword)) };
    })
  );
  const count = plain.reduce((sum, { records }) => sum + records.length, 0);
  if (count === 0) {
    return { sealed: 0, skipped: false };
  }
  if (!hasSecretKey()) {
    logger.warn(`${count} SMB password(s) are stored in plain text. Set AVVADO_SECRET_KEY so avvado can seal them.`);
    return { sealed: 0, skipped: true };
  }
  for (const { collection, records } of plain) {
    for (const record of records) {
      await collection.model.updateOne({ _id: record._id }, { $set: { smbPassword: seal(record.smbPassword!) } });
    }
  }
  logger.info(`Sealed ${count} SMB password(s) that were stored in plain text.`);
  return { sealed: count, skipped: false };
}
