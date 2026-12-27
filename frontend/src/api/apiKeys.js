import { apiClient } from './apiClient.js';

export const listApiKeys = ({ signal } = {}) => apiClient('/v1/merchants/api-keys', { signal });

export const createApiKey = (environment) =>
  apiClient('/v1/merchants/api-keys', { method: 'POST', body: { environment } });

export const rotateApiKey = (id) => apiClient(`/v1/merchants/api-keys/${id}/rotate`, { method: 'POST' });
