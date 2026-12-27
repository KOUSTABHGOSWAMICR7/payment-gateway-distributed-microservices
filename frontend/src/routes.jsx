import { Route, Routes } from 'react-router';
import { ButtonLink } from './components/Button.jsx';
import { ConsoleLayout } from './components/ConsoleLayout.jsx';
import { EmptyState } from './components/Page.jsx';
import { ApiKeysPage } from './features/apiKeys/ApiKeysPage.jsx';
import { LoginPage, SignupPage } from './features/auth/AuthPage.jsx';
import { CheckoutPage } from './features/checkout/CheckoutPage.jsx';
import { HomePage } from './features/home/HomePage.jsx';
import { OverviewPage } from './features/overview/OverviewPage.jsx';
import { PaymentDetailPage } from './features/payments/PaymentDetailPage.jsx';
import { PaymentsPage } from './features/payments/PaymentsPage.jsx';
import { WebhooksPage } from './features/webhooks/WebhooksPage.jsx';

const NotFound = () => (
  <main className="mx-auto max-w-xl px-4 py-16">
    <EmptyState title="There is no page here" action={<ButtonLink look="primary" to="/">Go home</ButtonLink>}>
      The address may be mistyped.
    </EmptyState>
  </main>
);

export const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<HomePage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/signup" element={<SignupPage />} />
    <Route element={<ConsoleLayout />}>
      <Route path="/overview" element={<OverviewPage />} />
      <Route path="/api-keys" element={<ApiKeysPage />} />
      <Route path="/webhooks" element={<WebhooksPage />} />
      <Route path="/checkout" element={<CheckoutPage />} />
      <Route path="/payments" element={<PaymentsPage />} />
      <Route path="/payments/:paymentId" element={<PaymentDetailPage />} />
    </Route>
    <Route path="*" element={<NotFound />} />
  </Routes>
);
