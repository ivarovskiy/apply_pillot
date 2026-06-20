/** Backend API base URL, from Vite env with a dev fallback. */
export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1';
