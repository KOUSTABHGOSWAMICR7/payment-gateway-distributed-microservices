const TEXT = {
  GATEWAY_UNREACHABLE: 'Can’t reach the payment gateway. Check that it is running, then try again.',
  INTERNAL_ERROR: 'Something went wrong on our side',
  IDEMPOTENCY_CONFLICT: 'This payment is already being processed',
  DUPLICATE_MERCHANT_EMAIL: 'This email already has an account. Log in instead.',
  INVALID_CREDENTIALS: 'Email or password is incorrect',
  USER_NOT_FOUND: 'Email or password is incorrect',
  ORDER_NOT_PAYABLE: 'This order has already been paid',
  RATE_LIMIT_EXCEEDED: 'Too many requests',
  VALIDATION_FAILED: 'Check the details and try again',
};

export const errorText = (error) => TEXT[error.code] ?? error.message ?? TEXT.INTERNAL_ERROR;

/** { password: "Password should be…" } from the backend's list of field errors */
export const fieldErrorsOf = (error) =>
  Object.fromEntries((error?.fieldErrors ?? []).map(({ field, message }) => [field, message]));

/** Moves the keyboard to the first field that needs fixing, once the errors are on the page. */
export function focusFirstError(form) {
  requestAnimationFrame(() => form?.querySelector('[aria-invalid="true"]')?.focus());
}
