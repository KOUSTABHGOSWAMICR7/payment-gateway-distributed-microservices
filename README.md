# Distributed Payment Gateway

A payment gateway built as Spring Boot microservices, modelled on how gateways such as Razorpay work. Merchants sign up, create API keys, and their servers create orders and take payments (card, UPI, netbanking) through a single API gateway. Payment events flow through Kafka to webhooks and a nightly settlement job.

It runs on a local Kubernetes cluster (kind) and was load tested with JMeter: **20,000 payments from 200 concurrent users with 0% errors**.

[![Watch the 2-minute demo](docs/screenshots/card-payment.jpg)](https://koustabhgoswamicr7.github.io/payment-gateway-loadtest/demo/)

**[Watch the 2-minute demo](https://koustabhgoswamicr7.github.io/payment-gateway-loadtest/demo/)** · **[View the load test report](https://koustabhgoswamicr7.github.io/payment-gateway-loadtest/load-test/)** · [Demo guide](DEMO_GUIDE.md) · [Postman collection](Razorpay-Distributed.postman_collection.json)

The demo page has three short videos: a tour of the web console, what happens when a service goes down, and how each part works. Every feature links to its moment in a video and to its code.

---

## Architecture

```mermaid
flowchart LR
    C[Client<br/>Postman / JMeter / merchant server] --> G[API Gateway<br/>auth, rate limit]
    G <--> R[(Redis<br/>key cache, limits,<br/>idempotency)]
    G --> M[Merchant service<br/>signup, API keys, webhooks]
    G --> P[Payment service<br/>orders, payments]
    G --> V[Vault service<br/>card tokens]
    P -- Feign --> M
    P -- Feign --> V
    P -- outbox --> K{{Kafka}}
    K --> O[Operations service<br/>webhooks, settlement]
    O -- Feign --> M
    O -- Feign --> P
```

- **Database per service:** merchant, payment, operations and vault each have their own PostgreSQL database and share no tables.
- **Config service** serves every service's configuration from a [Git repository](https://github.com/KOUSTABHGOSWAMICR7/distributed-razorpay-config-server).
- **Observability:** Prometheus and Grafana for metrics. Zipkin follows a payment from the gateway through the payment service to the vault.

| Service | Port | Responsibility |
|---|---|---|
| `api-gateway-service` | 8080 | Single entry point: JWT and API key authentication, rate limiting, routing |
| `merchant-service` | 9010 | Signup and login, API keys, webhook configuration, customers |
| `payment-service` | 9020 | Orders, payments, payment state machine, bank simulator |
| `operations-service` | 9030 | Webhook delivery, outbox publishing, settlement |
| `vault-service` | 9040 | Card tokenization with envelope encryption |
| `config-service` | 8888 | Centralized configuration (Spring Cloud Config, Git-backed) |
| `discovery-service` | 8761 | Eureka registry (not deployed in the Kubernetes setup) |
| `frontend` | 5173 | React console: sign up, API keys, webhooks, test checkout with live payment status |
| `common-lib` | – | Shared code: rate limiters, idempotency filter, merchant context, Kafka setup |

## Key features

**Security**
- **Two kinds of authentication at the gateway:** dashboard users send a JWT (`Bearer`); merchant servers send an API key (`Basic keyId:keySecret`). The gateway verifies once and passes a trusted `X-Merchant-Id` header downstream, so services never see secrets.
- **API keys** are shown once and stored only as BCrypt hashes. Rotation keeps the old secret valid for a 24-hour grace period. Verified keys are cached in Redis.
- **Envelope encryption** in the vault: each card number is encrypted with its own data key, which is encrypted with a master key. Payment service only ever sees a token.
- **Webhook secrets** are AES-encrypted at rest and used to HMAC-sign each delivery.

**Reliability**
- **Rate limiting** per API key in Redis, with four switchable algorithms: fixed window, sliding window, sliding window in Lua, and token bucket.
- **Saga with compensation:** a payment is recorded first, then the vault is charged; if the vault call fails, a compensating step marks the payment failed.
- **Explicit payment state machine** (`CREATED → AUTHORIZING → AUTHORIZED → CAPTURING → CAPTURED`, plus failure paths). Illegal moves, such as capturing twice, are rejected with 409, and every transition is logged.
- **Transactional outbox:** events are saved in the same database transaction as the payment and published to Kafka by a separate poller, so taking a payment never waits for Kafka. An event is marked failed after three attempts.
- **Webhooks** with retries and a dead-letter queue.
- **Nightly settlement:** adds up each merchant's captured payments, takes a 2% fee and 18% GST on the fee, records the payout, marks the payments settled and sends the merchant a `SETTLEMENT_PROCESSED` webhook.
- **Idempotency keys:** a retried request with the same `X-Idempotency-Key` returns the original response instead of creating a duplicate.
- **Resilience4j** circuit breakers, retries and a bulkhead around service-to-service calls.
- **ShedLock** ensures scheduled jobs (outbox poller, bank simulator, nightly settlement) run on only one replica.

**Design**
- Strategy and adapter patterns pick the CARD, UPI or NETBANKING adapter at runtime.

## Tech stack

| Area | Technology |
|---|---|
| Language and framework | Java 25, Spring Boot 4.2, Spring Cloud 2026.0 (Gateway, Config, OpenFeign, Eureka) |
| Data | PostgreSQL, Redis |
| Messaging | Apache Kafka |
| Resilience | Resilience4j, ShedLock |
| Security | JJWT, BCrypt, AES envelope encryption |
| Other libraries | MapStruct, Lombok |
| Containers and deployment | Jib, Docker Hub, Kubernetes (kind), Kustomize |
| Observability | Prometheus, Grafana, Zipkin |
| Testing | JMeter, Postman |

## API endpoints

All requests go through the gateway at `http://localhost:8080`.

| Endpoint | Auth | Purpose |
|---|---|---|
| `POST /v1/auth/signup` | none | Create a merchant account |
| `POST /v1/auth/login` | none | Log in and get a JWT |
| `POST`, `GET /v1/merchants/api-keys` | JWT | Create or list API keys |
| `POST /v1/merchants/api-keys/{keyId}/rotate` | JWT | Rotate a key's secret |
| `POST`, `GET`, `PUT`, `DELETE /v1/merchants/webhooks` | JWT | Manage webhook URLs |
| `POST /v1/vault/tokenize` | API key | Turn card details into a token |
| `POST /v1/orders` | API key | Create an order |
| `POST /v1/payments` | API key | Start a payment |
| `POST /v1/payments/{paymentId}/capture` | API key | Capture an authorized payment |

The [demo guide](DEMO_GUIDE.md) walks through every endpoint in order, with expected responses.

## Load test

JMeter plan in [`k8s/jmeter`](k8s/jmeter): each transaction creates an order and starts a UPI payment, using API keys spread across one merchant.

| Concurrent users | Payments | Errors | Throughput | 95th percentile |
|---|---|---|---|---|
| 200 | 20,000 | 0% | ~150 requests/s (~75 payments/s) | 2.37 s |

Run on a single laptop that hosted the whole cluster and JMeter. **[Full report with charts](https://koustabhgoswamicr7.github.io/payment-gateway-loadtest/load-test/)**

## Running locally

**Prerequisites:** Docker, [kind](https://kind.sigs.k8s.io/) and `kubectl`. The service images are already published on Docker Hub (`koustabhdocker/razorpay-*`), so you don't need to build them.

1. **Create the cluster.** It maps the gateway to `localhost:8080`.
   ```bash
   kind create cluster --config k8s/kind-config.yaml
   ```

2. **Create `k8s/k8s-secrets.env`** with your own values for these keys:
   ```
   JWT_SECRET=
   WEBHOOK_SECRET_ENCRYPTION_KEY=
   VAULT_MASTER_KEY=
   GIT_USERNAME=
   GIT_CONFIG_REPO=
   GIT_PASSWORD=
   POSTGRES_PASSWORD=
   MERCHANT_DB_PASSWORD=
   PAYMENT_DB_PASSWORD=
   OPERATIONS_DB_PASSWORD=
   VAULT_DB_PASSWORD=
   GRAFANA_ADMIN_PASSWORD=
   ```

3. **Deploy everything** and wait until every pod shows `1/1 Running` (2 to 3 minutes):
   ```bash
   kubectl apply -k k8s/
   kubectl get pods -n razorpay-core -w
   ```

4. **Try it:** import the [Postman collection](Razorpay-Distributed.postman_collection.json), set `baseUrl` to `http://localhost:8080`, and follow the [demo guide](DEMO_GUIDE.md).

5. **Open the web console** (needs Node.js 22.22 or newer), then go to <http://localhost:5173>. See [frontend/README.md](frontend/README.md).
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

6. **See idempotency and rate limiting** (Windows PowerShell). The script creates its own test shop:
   ```powershell
   powershell -ExecutionPolicy Bypass -File demo\reliability-demo.ps1
   ```

7. **Run the load test** (Windows PowerShell, from `k8s/jmeter`):
   ```powershell
   .\run-loadtest.ps1 -Threads 200 -Loops 100 -NumKeys 1000
   ```

**Building images yourself:** install `common-lib` first (`./mvnw install` in `common-lib`), then run `./mvnw compile jib:build` in each service, after changing the image name in its `pom.xml` to your own Docker Hub account.

## Screenshots

| | |
|---|---|
| ![A captured card payment in the console](docs/screenshots/card-payment.jpg) | ![The same payment sent twice](docs/screenshots/idempotency.jpg) |
| A card payment followed step by step | The same request sent twice returns the same payment |
| ![A 429 answer after 200 requests](docs/screenshots/rate-limit.jpg) | ![Load test report](docs/screenshots/load-test.jpg) |
| Each API key is limited to 200 requests a minute | 20,000 payments with 0 failures |

## Known limitations and next steps

- Concurrent first-time orders for the same customer can create duplicate customer records; this needs a unique constraint and conflict handling.
- The revoke API key endpoint has a path mapping bug.
- Settlement pays only `ACTIVE` merchants, and nothing approves a merchant yet, so new accounts stay in `PENDING_KYC`.
- An outbox event that fails three times is not sent again automatically.
- There is no `GET /v1/payments/{id}` endpoint yet; payment status is checked in the database or logs.
