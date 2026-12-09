# Razorpay Distributed: End-to-End Demo Guide

A step-by-step script for running every endpoint in the Postman collection
(`Razorpay-Distributed.postman_collection.json`) in the right order, with what to
expect and what to say at each step.

---

## 1. Architecture in one picture

```
                         ┌──────────────────────────────┐
  Postman  ───────────►  │  api-gateway-service  :8080  │  Spring Cloud Gateway (WebMVC)
                         │  GatewayAuthFilter           │
                         │   • public routes → pass     │
                         │   • Bearer → JWT verify      │
                         │   • Basic  → API key verify  │──► Redis (key cache, rate limit)
                         │  adds X-Merchant-Id header   │──► merchant-service /internal/api-keys (on cache miss)
                         └──────────────┬───────────────┘
            ┌───────────────────────────┼──────────────────────────────┐
            ▼                           ▼                              ▼
  merchant-service :9010      payment-service :9020           vault-service :9040
  • signup / login (JWT)      • orders                        • card tokenization
  • API keys (BCrypt)         • payments + state machine      • envelope encryption (DEK + master key)
  • webhook configs           • bank callback simulator       • /internal/vault/charge
  • customers (internal)      • transactional outbox ──┐
                                                       ▼
                                                    Kafka  (payments.events, orders.events …)
                                                       │
                                                       ▼
                                          operations-service :9030
                                          • webhook consumer → signed delivery + retries + DLQ
                                          • nightly settlement engine (ShedLock)
                                          • outbox poller

  config-service :8888 → serves every service's config from a Git repo
  Postgres (one DB per service) · Redis · Kafka · Zipkin · Prometheus · Grafana
```

**Two kinds of authentication, matching how real Razorpay works:**

| Caller | Header | Used for |
|---|---|---|
| Merchant dashboard user | `Authorization: Bearer <JWT>` | signup/login, API keys, webhook config |
| Merchant's backend server | `Authorization: Basic base64(keyId:keySecret)` | orders, payments, card vault |

The gateway is the **only** place that checks credentials. It then puts a trusted
`X-Merchant-Id` header on the request, and every downstream service reads it through
`MerchantContextFilter` (common-lib). Downstream services never see passwords or secrets.

---

## 2. Before the demo (one-time setup)

### 2.1 Start the cluster

```powershell
kind create cluster --config k8s/kind-config.yaml
kubectl apply -k k8s/
kubectl apply -f k8s/stateful/kafka-ui.yaml     # not in kustomization.yaml, apply it separately
kubectl get pods -n razorpay-core -w            # wait until every pod shows 1/1 Running
```

Services have a 60-second readiness delay, so allow 2–3 minutes.

### 2.2 Expose the gateway

The collection's `baseUrl` is `http://127.0.0.1:8081`, so port-forward:

```powershell
kubectl port-forward -n razorpay-core svc/api-gateway 8081:80
```

(The kind config also maps the NodePort to `localhost:8080`; if you use that instead, change `baseUrl`.)

Optional windows to keep open for the "what happens behind the scenes" part:

```powershell
kubectl port-forward -n razorpay-core svc/kafka-ui 8090:8090      # http://localhost:8090
kubectl port-forward -n razorpay-core svc/zipkin   9411:9411      # http://localhost:9411
kubectl port-forward -n razorpay-core svc/grafana  3000:3000      # http://localhost:3000
kubectl logs -n razorpay-core deploy/payment-service -f
kubectl logs -n razorpay-core deploy/operations-service -f
```

### 2.3 Prepare Postman

1. Import `Razorpay-Distributed.postman_collection.json`.
2. Click the collection → **Variables** and set:
   - `merchantEmail` → something new each demo run (e.g. `demo1@example.com`), because signup rejects a repeat email.
   - `cardPan` → `4111111111111111` (test Visa, passes the Luhn check)
   - `cardCvv` → `123`
3. In **create-order**, change `"receipt": "postman-demo-order"` to `"receipt": "receipt-{{$timestamp}}"`.
   Receipts must be unique per merchant, so the fixed value fails with 409 on the second run.
4. In **create-webhook-config**, set `targetUrl` to the dummy receiver inside the cluster:
   `http://operations-service.razorpay-core.svc.cluster.local/webhook/success`
   (The `example.com` URL would make every delivery fail and end in the DLQ.)

The collection's test scripts save tokens, IDs and secrets into variables
automatically, so you never copy and paste between requests.

---

## 3. The demo flow

Run the requests **in this order**. Revoking the key and deleting the webhook are
deliberately last, because the payment steps need both.

### Phase A: Merchant onboarding (JWT)

**Step 1: `merchant/auth/signup`** → `POST /v1/auth/signup` (no auth)

- Expect **201** with `id`, `merchantStatus: "PENDING_KYC"`.
- Saves `merchantId`.
- Say: *"A public route, so the gateway lets it through without credentials. The password is BCrypt-hashed and an OWNER user is created in the same transaction as the merchant."*
- Negative case: send it again → **409** `DUPLICATE_MERCHANT_EMAIL`.

**Step 2: `merchant/auth/login`** → `POST /v1/auth/login`

- Expect **200** `{ "accessToken": "eyJ..." }`; it's saved as `accessToken` and the collection uses it as the Bearer token by default.
- Say: *"The JWT carries `merchant_id` and `role` claims and lasts 100 minutes. merchant-service signs it; the gateway verifies it with the same shared secret, without calling merchant-service."*
- Negative case: wrong password → **400** `INVALID_CREDENTIALS`.
- Optional: paste the token into jwt.io to show the claims.

### Phase B: API keys (dashboard side, Bearer JWT)

**Step 3: `merchant/api-key/create-api-key`** → `POST /v1/merchants/api-keys`

- Expect **201** with `id`, `keyId` (`rzp_test_...`), `keySecret`.
- Saves `apiKeyRecordId`, `apiKeyId`, `apiKeySecret`.
- Say: *"The secret appears once. Only its BCrypt hash is stored, just like Razorpay."*

**Step 4: `merchant/api-key/list-api-keys`** → `GET /v1/merchants/api-keys`

- Expect **200** list; note there is **no secret** in the list response.

**Step 5: `merchant/api-key/rotate-api-key`** → `POST /v1/merchants/api-keys/{id}/rotate`

- Expect **200** with the same `keyId` and a **new** `keySecret` (saved automatically).
- Say: *"Rotation keeps the old hash with a 24-hour grace period, so a merchant's servers don't break while they deploy the new secret. The gateway's Redis cache entry is evicted right away."*

### Phase C: Webhook configuration (Bearer JWT)

**Step 6: `create-webhook-config`** → `POST /v1/merchants/webhooks`

- Expect **200** (this endpoint returns 200, not 201) with `id` and `webhookSecret` (shown once).
- Say: *"The webhook secret is AES-encrypted at rest, not hashed, because we need it back to HMAC-sign each delivery."*

**Step 7: `list-webhook-configs`** → **200**, no secret in the response.
**Step 8: `get-webhook-config`** → **200**.
**Step 9: `update-webhook-config`** → **200**. Keep the same in-cluster `targetUrl`.

### Phase D: Taking a payment (server side, Basic auth with API key)

From here on, requests use **Basic auth = `apiKeyId` : `apiKeySecret`** (already set on each request).

**Step 10: `vault/tokenize-card`** → `POST /v1/vault/tokenize`

- Expect **201** `{ "token": "tok_...", "lastFour": "1111", "brand": "VISA", ... }`; saves `vaultToken`.
- Show the response headers: `X-RateLimit-Limit` / `X-RateLimit-Remaining` (per-key rate limiting in Redis, default 60/min).
- Say: *"The card number never reaches payment-service. The vault encrypts the PAN with a fresh per-card key (DEK), encrypts that DEK with a master key, and returns an opaque token. This is envelope encryption, the PCI-style approach."*
- Negative case: change `cardPan` to `4111111111111112` → **400** `VALIDATION_FAILED` (Luhn check).

**Step 11: `payment/order/create-order`** → `POST /v1/orders`

- Expect **201** with `id`, `status: "CREATED"`, `customerId`; saves `orderId`.
- Say: *"payment-service calls merchant-service through Feign to find or create the customer, with a Resilience4j circuit breaker and retry around it."*
- Negative case: send again with a fixed receipt → **409** `ORDER_RECEIPT_DUPLICATE`.

**Step 12: `payment/payment/initiate-card-payment`** → `POST /v1/payments`

- Expect **201** with `status: "AUTHORIZING"`; saves `paymentId`.
- Say: *"This is a saga. The payment is recorded first (CREATED → AUTHORIZING), then payment-service calls the vault to charge the token. The vault answers 'pending', the way a real bank does. If the vault were unreachable, a compensating step would mark the payment FAILED."*

**Step 13: wait about 10 seconds** while the bank simulator runs.

`BankCallbackSimulator` polls every few seconds, waits a 1–5 s "bank delay", and then
approves about 80% of payments (the outcome is fixed per payment ID). When it approves,
the payment goes **AUTHORIZED → CAPTURING → CAPTURED** (auto-capture) and the order becomes **PAID**.
Watch it happen in the payment-service logs.

**Step 14: `payment/payment/capture-payment`** → `POST /v1/payments/{id}/capture`

- Because of auto-capture, this usually returns **409** `INVALID_STATE_TRANSITION` (`CAPTURED` + `CAPTURE_REQUEST`).
- **That is the point to make:** *"The payment state machine is an explicit transition table, so an illegal move such as capturing twice is rejected with a 409 instead of corrupting data."*
- If the simulator declined the payment, you also get 409 (it's `FAILED`). Run steps 11–12 again for a new attempt.

> There's no `GET /v1/payments/{id}` endpoint yet, so check the final status in the database (Phase F) or in the logs.

### Phase E: Reliability features (short demos)

**Idempotency** (common-lib `IdempotencyFilter` + Redis):
1. In `create-order` (or `initiate-card-payment`), replace the `X-Idempotency-Key` value `{{$guid}}` with a fixed value such as `demo-key-1`.
2. Send it twice. The second response is **identical** (same `id`) and no duplicate is created.
3. Say: *"A network retry from the merchant can never charge a customer twice."*

**Declined card:** set `cardPan` = `4000000000000002`, then tokenize → create order → initiate.
The response comes straight back as **FAILED** with `CARD_DECLINED`. (`4000000000000069` gives `CARD_EXPIRED`.)

**Missing credentials:** turn off auth on any request → **401** `UNAUTHORIZED` from the gateway; the request never reaches a service.

**Dashboard token on a server API:** a Bearer JWT is also accepted at the gateway, so this works too. Basic auth is the intended path for server-to-server calls.

### Phase F: Show what happened behind the scenes

**Kafka (the outbox pattern):** open Kafka UI (`localhost:8090`) → topic `payments.events`.
You'll see `PAYMENT_CREATED` and `PAYMENT_STATUS_CHANGED` messages, keyed by merchant ID.
Say: *"Events are written to an outbox table in the same DB transaction as the payment, and a poller publishes them to Kafka. No event is lost even if Kafka is down."*

**Webhook delivery:** operations-service consumes those events, looks up the merchant's webhook
config, HMAC-signs the payload, stores a `webhook_event`, and delivers it with retries (failures go to a DLQ).

```powershell
kubectl exec -n razorpay-core postgres-0 -- psql -U postgres -d razorpay-operations-db -c "select event_type, status, target_url from webhook_event order by created_at desc limit 5;"
```

**Payment status and its audit trail:**

```powershell
kubectl exec -n razorpay-core postgres-0 -- psql -U postgres -d razorpay-payment-db -c "select id, status, error_code from payment order by created_at desc limit 5;"
kubectl exec -n razorpay-core postgres-0 -- psql -U postgres -d razorpay-payment-db -c "select from_status, event, to_status, occurred_at from payment_transition_log order by occurred_at desc limit 10;"
```

**Distributed tracing:** in Zipkin (`localhost:9411`), search by service `api-gateway-service`
to see one request travel gateway → payment-service → vault-service / merchant-service.

**Metrics:** Grafana (`localhost:3000`) dashboards, fed by Prometheus scraping each service's actuator endpoint.

**Settlement:** `SettlementEngine` runs nightly at 23:00 (ShedLock makes sure only one pod runs it),
collects captured payments per active merchant, and records a bank transfer. Mention it; don't wait for it.

### Phase G: Cleanup (run last)

**Step 15: `webhook-config/delete-webhook-config`** → **204**.

**Step 16: `api-key/revoke-api-key`** → `DELETE /v1/merchants/api-keys/{id}`
- ⚠️ **This currently fails** because of a bug in `ApiKeyController`: the mapping is `@DeleteMapping("/keyId")` instead of `@DeleteMapping("/{keyId}")`. Fix it, rebuild, and redeploy merchant-service before the demo, or skip this step.
- Once fixed: expect **204**, then send any Basic-auth request again → **401**, because the key is disabled and its cache entry evicted.

**Step 17 (optional): `webhook/simulate-success`** → `POST /webhook/success`
- This is the dummy merchant receiver inside operations-service and returns **204**.
- Whether the gateway routes `/webhook/**` depends on the routes in the config-server Git repo. If you get 401 or 404, call it directly:
  `kubectl port-forward -n razorpay-core svc/operations-service 9030:80` and use `http://127.0.0.1:9030/webhook/success`.

---

## 4. Quick reference: all endpoints

| # | Request | Method + path | Auth | Service | Expect |
|---|---|---|---|---|---|
| 1 | signup | POST /v1/auth/signup | none | merchant | 201 |
| 2 | login | POST /v1/auth/login | none | merchant | 200 |
| 3 | create-api-key | POST /v1/merchants/api-keys | JWT | merchant | 201 |
| 4 | list-api-keys | GET /v1/merchants/api-keys | JWT | merchant | 200 |
| 5 | rotate-api-key | POST /v1/merchants/api-keys/{id}/rotate | JWT | merchant | 200 |
| 6 | create-webhook-config | POST /v1/merchants/webhooks | JWT | merchant | 200 |
| 7 | list-webhook-configs | GET /v1/merchants/webhooks | JWT | merchant | 200 |
| 8 | get-webhook-config | GET /v1/merchants/webhooks/{id} | JWT | merchant | 200 |
| 9 | update-webhook-config | PUT /v1/merchants/webhooks/{id} | JWT | merchant | 200 |
| 10 | tokenize-card | POST /v1/vault/tokenize | API key | vault | 201 |
| 11 | create-order | POST /v1/orders | API key | payment | 201 |
| 12 | initiate-card-payment | POST /v1/payments | API key | payment | 201 (AUTHORIZING) |
| 14 | capture-payment | POST /v1/payments/{id}/capture | API key | payment | 409 after auto-capture |
| 15 | delete-webhook-config | DELETE /v1/merchants/webhooks/{id} | JWT | merchant | 204 |
| 16 | revoke-api-key | DELETE /v1/merchants/api-keys/{id} | JWT | merchant | needs bug fix → 204 |
| 17 | simulate-success | POST /webhook/success | none | operations | 204 |

## 5. Design talking points for the recruiter

- **Database per service**: four Postgres databases; services share no tables and talk only through REST (Feign) or Kafka.
- **Gateway offload**: authentication, API-key verification (Redis-cached, including a 30 s cache of successful BCrypt checks) and rate limiting happen once, at the edge.
- **Saga with compensation** for payment authorization across payment-service and vault-service.
- **Transactional outbox** → Kafka → webhooks, with retry queue and DLQ.
- **Explicit payment state machine** with an audit log of every transition.
- **Idempotency keys** at the filter level, plus a DB-level idempotency check on payments.
- **Resilience4j**: circuit breakers, retries, a bulkhead in the vault.
- **Strategy and adapter patterns**: CARD / UPI / NETBANKING adapters chosen at runtime.
- **ShedLock** so scheduled jobs (simulator, outbox poller, settlement) run on only one replica.
- **Centralized config** (Spring Cloud Config backed by Git), **Kubernetes** (kind + Kustomize), **observability** (Zipkin, Prometheus, Grafana), and a **JMeter** load-test plan in `k8s/`.
