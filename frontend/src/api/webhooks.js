import { apiClient } from './apiClient.js';

export const listWebhooks = ({ signal } = {}) => apiClient('/v1/merchants/webhooks', { signal });

export const createWebhook = (webhook) =>
  apiClient('/v1/merchants/webhooks', { method: 'POST', body: webhook });

export const updateWebhook = ({ id, ...webhook }) =>
  apiClient(`/v1/merchants/webhooks/${id}`, { method: 'PUT', body: webhook });

export const deleteWebhook = (id) => apiClient(`/v1/merchants/webhooks/${id}`, { method: 'DELETE' });
