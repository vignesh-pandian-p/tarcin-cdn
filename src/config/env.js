const trimTrailingSlash = (value) => (value ? value.replace(/\/+$/, '') : '');


const rawApiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3000/api';

export const API_BASE_URL = trimTrailingSlash(rawApiBaseUrl);


export const SOCKET_URL = trimTrailingSlash(
  process.env.NEXT_PUBLIC_SOCKET_URL || API_BASE_URL.replace(/\/api$/, '')
);