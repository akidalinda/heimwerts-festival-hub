import type { Access } from "./access.functions";

export const isTeam = (a: Access) => a.roles.includes("member") || a.roles.includes("admin");
export const isAdmin = (a: Access) => a.roles.includes("admin");
export const isArtist = (a: Access) => a.roles.includes("artist");
