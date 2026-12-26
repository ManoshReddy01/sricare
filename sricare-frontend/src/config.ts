// Backend address used by every page. Uses VITE_API_BASE when set (e.g. "" for Nginx proxy).
export const API_BASE = import.meta.env.VITE_API_BASE ?? 'http://localhost:1027'
