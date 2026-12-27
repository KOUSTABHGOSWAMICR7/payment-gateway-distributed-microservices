import { apiClient } from './apiClient.js';

/** The only call that ever carries a card number or CVV. */
export const tokenizeCard = (card) => apiClient('/v1/vault/tokenize', { method: 'POST', body: card });
