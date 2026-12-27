const EMAIL = /^[^\s@]+@[^\s@]+$/;

export function checkLogin({ email, password }) {
  return {
    ...(!EMAIL.test(email) && { email: 'Enter your email, such as asha@example.com' }),
    ...(!password && { password: 'Enter your password' }),
  };
}

export function checkSignup({ name, email, password, businessName }) {
  return {
    ...(!name && { name: 'Enter your name' }),
    ...(name.length > 50 && { name: 'Use 50 characters or fewer' }),
    ...(!EMAIL.test(email) && { email: 'Enter your email, such as asha@example.com' }),
    ...(password.length < 8 && { password: 'Use at least 8 characters' }),
    ...(businessName.length > 50 && { businessName: 'Use 50 characters or fewer' }),
  };
}
