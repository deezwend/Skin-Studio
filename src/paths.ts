import { homedir } from "node:os";
import { resolve, join } from "node:path";

export const root = resolve(import.meta.dirname, "..");
export const local = join(homedir(), "AppData", "Local");
export const shared = join(local, "Skin Studio", "studio-data");
export const home = resolve(process.env.SKIN_STUDIO_DATA || shared);
export const custom = home !== shared;
