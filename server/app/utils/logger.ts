export const logger = {
  info(message: string, ...details: unknown[]) {
    console.log(`[avvado] ${new Date().toISOString()}`, message, ...details);
  },
  warn(message: string, ...details: unknown[]) {
    console.warn(`[avvado] ${new Date().toISOString()}`, message, ...details);
  },
  error(message: string, ...details: unknown[]) {
    console.error(`[avvado] ${new Date().toISOString()}`, message, ...details);
  }
};
