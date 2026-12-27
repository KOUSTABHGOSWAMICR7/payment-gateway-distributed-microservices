import { newReceipt } from '../lib/ids.js';
import { apiClient } from './apiClient.js';

const post = (order) =>
  apiClient('/v1/orders', { method: 'POST', body: { ...order, receipt: newReceipt() } });

export async function createOrder({ units, customer }) {
  const order = { amount: { amountUnits: units, currency: 'INR' }, ...(customer && { customer }) };
  try {
    return await post(order);
  } catch (error) {
    if (error.code !== 'ORDER_RECEIPT_DUPLICATE') throw error;
    return post(order); // once more, with a new receipt
  }
}
