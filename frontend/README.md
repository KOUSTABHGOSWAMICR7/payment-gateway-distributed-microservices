# Payzen console

A web console for the payment gateway in this repository. Sign up as a merchant, take a test payment by card, UPI or
net banking, and watch its status change, without Postman.

It is one more client of the API gateway. It adds nothing to the backend: every call goes to the gateway's existing
`/v1` endpoints on port 8080, and all of its code is in this folder.

## Run it

You need Node.js 22.22 or newer.

1. Start the backend by following "Running locally" in the [main README](../README.md). Wait until every pod shows
   `1/1 Running`.
2. In a new terminal, from the repository's top folder:

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

3. Open <http://localhost:5173>.

If your gateway is not on port 8080, start with its address:

- macOS or Linux: `GATEWAY_URL=http://localhost:8081 npm run dev`
- Windows PowerShell: `$env:GATEWAY_URL="http://localhost:8081"; npm run dev`

## Test it by hand

| | Do this | You should see |
|---|---|---|
| 1 | Press **Try a test payment** and create an account. Any made-up email works. | You land on Test checkout. |
| 2 | Press **Create order**. | The order gets an ID and the payment methods appear. |
| 3 | Choose **UPI**, press **Goes to the bank**, then **Pay**. | "Waiting for the bank", then **Captured**, usually within 10 seconds. |
| 4 | Make another payment. Choose **UPI**, press **Declined at once**, then **Pay**. | **Failed**, with the code `UPI_REJECTED`. **Try again** reuses the order. |
| 5 | Do steps 3 and 4 with **Net banking**. | The same, with the code `BANK_REJECTED`. |
| 6 | Do steps 3 and 4 with **Card**, and also try **Card expired**. | The same, with `CARD_DECLINED` and `CARD_EXPIRED`. See the note below. |
| 7 | Open **Payments**. | Every payment you made, with its status. |
| 8 | Open **API keys** and create one. Reload the page. | The secret shows once, and is gone after the reload. |
| 9 | Open **Webhooks**, add one, and use the demo receiver. | The webhook is listed. Its secret also shows once. |

The simulated bank declines about 1 payment in 5, so a **Failed** in step 3 can be normal. Press **Try again**.

**Card payments.** If every card payment fails with `PAYMENT_GATEWAY_ROUTER_UNREACHABLE`, the cause is in the backend,
not this console. The vault answers, but the payment service can't read the answer, because
`PaymentProcessorResponse` in `common-lib` doesn't tell JSON which kind of response it is.

### Check the safety rules

Open the browser's developer tools (F12).

- **One payment per click:** in **Network**, double-click **Pay**. There is one `payments` request.
- **The card number goes to one place:** in **Network**, search for `4111111111111111`. Only `tokenize` has it.
- **Nothing secret is saved:** in **Application**, look at Local storage and Session storage. There is no card number,
  CVV or API key secret. Session storage holds the login token, which is removed when you log out.
- **An expired login:** delete `payzen.token` from Session storage and reload. You are back at the login page.

## Run the automated tests

```bash
npm test
```

They cover money formatting, the status check, the double-click guard, error messages, the login session, and where the
card number goes. They don't need the backend.

## How it finds a payment's status

The backend has no endpoint that reads a payment. Payments are captured automatically, so the console asks to capture
one and reads the refusal, which names the current status. This lives in `getPaymentStatus` in `src/api/payments.js`.
If a status endpoint is added later, only that function changes.

For the same reason, **Payments** lists only the payments made in this browser.
