import { apiClient } from './apiClient.js';

export const signUp = (details) =>
  apiClient('/v1/auth/signup', { method: 'POST', body: details, auth: false });

export const logIn = ({ email, password }) =>
  apiClient('/v1/auth/login', { method: 'POST', body: { email, password }, auth: false });
