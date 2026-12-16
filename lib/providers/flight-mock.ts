import { api } from '../wayline';

type Options = {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: object;
  idempotencyKey?: string;
};

/** Development-only adapter for the separate TripVerse flight checkout contract. */
export const flightMockApi = <T,>(path: string, options: Options = {}) =>
  api<T>(path, { ...options, adapter: 'flight-mock' });
