"""Build a one-page load test summary from a JMeter results.jtl.

Usage:  python make-summary.py [run-folder]      (default: newest folder in runs/)
Output: <project>/docs/load-test/index.html  plus a copy of JMeter's own dashboard.
"""
import csv, json, math, shutil, sys
from datetime import datetime
from pathlib import Path

here = Path(__file__).resolve().parent
run = Path(sys.argv[1]) if len(sys.argv) > 1 else sorted((here / "runs").iterdir())[-1]
out = here.parent.parent / "docs" / "load-test"

with open(run / "results.jtl", newline="", encoding="utf-8") as f:
    rows = [r for r in csv.DictReader(f) if r["label"].endswith("HTTP Request")]
if not rows:
    sys.exit("No load test requests found in " + str(run))
for r in rows:
    r["t"], r["ms"] = int(r["timeStamp"]), int(r["elapsed"])

start = min(r["t"] for r in rows)
seconds = (max(r["t"] + r["ms"] for r in rows) - start) / 1000

def pct(values, p):
    v = sorted(values)
    return v[max(0, math.ceil(len(v) * p / 100) - 1)]

def stats(sub):
    ms = [r["ms"] for r in sub]
    return {"n": len(sub), "fail": sum(r["success"] != "true" for r in sub),
            "avg": round(sum(ms) / len(ms)), "p50": pct(ms, 50),
            "p95": pct(ms, 95), "p99": pct(ms, 99), "max": max(ms)}

total = stats(rows)
payments = [r for r in rows if r["label"].startswith("Init Payment")]
accepted = sum(r["success"] == "true" for r in payments)
users = max(int(r["grpThreads"]) for r in rows)

# time series in 5-second buckets (the last, partial bucket is dropped)
STEP = 5
series = []
for i in range(int(seconds // STEP)):
    sub = [r for r in rows if i * STEP <= (r["t"] + r["ms"] - start) / 1000 < (i + 1) * STEP]
    if sub:
        s = stats(sub)
        series.append({"s": (i + 1) * STEP, "rps": round(len(sub) / STEP, 1), "avg": s["avg"], "p95": s["p95"]})

endpoints = ""
for label, name in (("Create Order HTTP Request", "POST /v1/orders"),
                    ("Init Payment HTTP Request", "POST /v1/payments")):
    s = stats([r for r in rows if r["label"] == label])
    endpoints += (f"<tr><td>{name}</td><td>{s['n']:,}</td><td>{s['fail']:,}</td><td>{s['avg']}</td>"
                  f"<td>{s['p50']}</td><td>{s['p95']}</td><td>{s['p99']}</td><td>{s['max']}</td></tr>")

tiles = [
    ("Payments accepted", f"{accepted:,}", f"of {len(payments):,} sent"),
    ("Error rate", f"{100 * total['fail'] / total['n']:.2f}%", f"{total['fail']:,} of {total['n']:,} requests"),
    ("Throughput", f"{total['n'] / seconds:.0f}/s", f"requests, about {accepted / seconds:.0f} payments/s"),
    ("95th percentile", f"{total['p95']} ms", f"average {total['avg']} ms"),
]
tiles_html = "".join(f'<div class="card tile"><span>{a}</span><strong>{b}</strong><span>{c}</span></div>'
                     for a, b, c in tiles)
table_rows = "".join(f"<tr><td>{p['s']}</td><td>{p['rps']}</td><td>{p['avg']}</td><td>{p['p95']}</td></tr>"
                     for p in series)
when = datetime.fromtimestamp(start / 1000).strftime("%d %B %Y, %H:%M")

page = """<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Load test: distributed payment gateway</title>
<style>
:root{color-scheme:light dark;--page:#f9f9f9;--card:#fff;--ink:#191919;--ink2:#666;--grid:#e7e7e7;--s1:#257de0;--s2:#f47230}
@media (prefers-color-scheme:dark){:root{--page:#0b0b0b;--card:#191919;--ink:#efefef;--ink2:#9c9c9c;--grid:#303030;--s1:#338ced;--s2:#e76624}}
body{margin:0;background:var(--page);color:var(--ink);font:15px/1.55 system-ui,sans-serif}
main{max-width:920px;margin:auto;padding:32px 16px}
h1{margin:0 0 4px;font-size:28px}h2{font-size:17px;margin:32px 0 10px}
p,.sub,.tile span{color:var(--ink2);margin:4px 0}
.card{background:var(--card);border:1px solid var(--grid);border-radius:10px;padding:16px}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin-top:20px}
.tile{display:flex;flex-direction:column}.tile strong{font-size:32px}
.tile span{font-size:13px}
.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}
th,td{padding:7px 10px;text-align:right;border-bottom:1px solid var(--grid)}th:first-child,td:first-child{text-align:left}
svg{width:100%;height:auto;display:block}svg text{fill:var(--ink2);font-size:11px}
.legend span{margin-right:16px;font-size:13px}.legend i{display:inline-block;width:12px;height:3px;margin-right:6px;vertical-align:middle}
.top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.btn{border:1px solid var(--s1);border-radius:8px;padding:7px 14px;text-decoration:none;font-size:14px;white-space:nowrap}.btn:hover{background:var(--s1);color:#fff}svg text.bt{fill:var(--ink);font-size:13px;font-weight:600}.ep td,.ep th{text-align:left}code{font-size:13px}a{color:var(--s1)}li{margin:4px 0}summary{cursor:pointer;color:var(--ink2);margin-top:8px}
</style></head><body><main>
<div class="top"><h1>Load test: distributed payment gateway</h1><a class="btn" href="jmeter-dashboard/index.html">Open the full JMeter dashboard (raw evidence)</a></div>
<p>Personal learning project modelled on a payment gateway.</p>
<p>__WHEN__ &middot; Apache JMeter 5.6.3 &middot; __USERS__ concurrent users &middot; __SECONDS__ seconds</p>
<div class="tiles">__TILES__</div>

<h2>Throughput over time (requests per second)</h2>
<div class="card" id="c1"></div>
<h2>Response time over time (ms)</h2>
<div class="card"><div class="legend"><span><i style="background:var(--s1)"></i>Average</span><span><i style="background:var(--s2)"></i>95th percentile</span></div><div id="c2"></div></div>
<details><summary>Show chart data as a table</summary><div class="card scroll"><table><tr><th>Second</th><th>Requests/s</th><th>Average ms</th><th>95th ms</th></tr>__SERIES_ROWS__</table></div></details>

<h2>By endpoint (times in ms)</h2>
<div class="card scroll"><table><tr><th>Endpoint</th><th>Requests</th><th>Failed</th><th>Average</th><th>Median</th><th>95th</th><th>99th</th><th>Max</th></tr>__ENDPOINTS__</table></div>

<h2>Goal of the test</h2>
<div class="card"><p>To see how the payment flow behaves when many requests arrive at once: whether every request still succeeds under 200 concurrent users, how many requests per second the system handles, and how long responses take.</p></div>

<h2>What was tested</h2>
<div class="card"><ul>
<li>Each transaction: create an order, then start a UPI payment for it, through the API gateway.</li>
<li>The gateway checks the API key and a per-key rate limit; load was spread over many keys of one merchant.</li>
<li>Spring Boot microservices with PostgreSQL, Redis and Kafka on a single-node Kubernetes (kind) cluster, on one laptop that also ran JMeter.</li>
<li>"Accepted" means the payment API returned 201. Bank approval is simulated and happens afterwards.</li>
</ul></div>

<h2>Architecture</h2>
<div class="card scroll"><svg viewBox="0 0 880 330" role="img" aria-label="Architecture: client to API gateway, which uses Redis and routes to merchant, payment and vault services; payment publishes events to Kafka, consumed by the operations service"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="var(--ink2)"/></marker></defs><rect x="10" y="128" width="130" height="54" rx="8" fill="var(--card)" stroke="var(--ink2)"/><text x="75.0" y="150" text-anchor="middle" class="bt">Client</text><text x="75.0" y="168" text-anchor="middle">Postman / JMeter</text><rect x="185" y="128" width="160" height="54" rx="8" fill="var(--card)" stroke="var(--ink2)"/><text x="265.0" y="150" text-anchor="middle" class="bt">API Gateway</text><text x="265.0" y="168" text-anchor="middle">auth, rate limit</text><rect x="205" y="248" width="120" height="54" rx="8" fill="var(--card)" stroke="var(--ink2)"/><text x="265.0" y="270" text-anchor="middle" class="bt">Redis</text><text x="265.0" y="288" text-anchor="middle">key cache, limits</text><rect x="400" y="28" width="165" height="54" rx="8" fill="var(--card)" stroke="var(--ink2)"/><text x="482.5" y="50" text-anchor="middle" class="bt">Merchant service</text><text x="482.5" y="68" text-anchor="middle">signup, API keys</text><rect x="400" y="128" width="165" height="54" rx="8" fill="var(--card)" stroke="var(--ink2)"/><text x="482.5" y="150" text-anchor="middle" class="bt">Payment service</text><text x="482.5" y="168" text-anchor="middle">orders, payments</text><rect x="400" y="228" width="165" height="54" rx="8" fill="var(--card)" stroke="var(--ink2)"/><text x="482.5" y="250" text-anchor="middle" class="bt">Vault service</text><text x="482.5" y="268" text-anchor="middle">card tokens</text><rect x="610" y="128" width="100" height="54" rx="8" fill="var(--card)" stroke="var(--ink2)"/><text x="660.0" y="150" text-anchor="middle" class="bt">Kafka</text><text x="660.0" y="168" text-anchor="middle">events</text><rect x="745" y="128" width="125" height="54" rx="8" fill="var(--card)" stroke="var(--ink2)"/><text x="807.5" y="150" text-anchor="middle" class="bt">Operations</text><text x="807.5" y="168" text-anchor="middle">webhooks, settlement</text><line x1="140" y1="155" x2="183" y2="155" stroke="var(--ink2)" stroke-width="1.5" marker-end="url(#ah)"/><line x1="265" y1="182" x2="265" y2="246" stroke="var(--ink2)" stroke-width="1.5" marker-end="url(#ah)"/><line x1="345" y1="145" x2="398" y2="60" stroke="var(--ink2)" stroke-width="1.5" marker-end="url(#ah)"/><line x1="345" y1="155" x2="398" y2="155" stroke="var(--ink2)" stroke-width="1.5" marker-end="url(#ah)"/><line x1="345" y1="165" x2="398" y2="250" stroke="var(--ink2)" stroke-width="1.5" marker-end="url(#ah)"/><line x1="482" y1="182" x2="482" y2="226" stroke="var(--ink2)" stroke-width="1.5" marker-end="url(#ah)"/><line x1="565" y1="155" x2="608" y2="155" stroke="var(--ink2)" stroke-width="1.5" marker-end="url(#ah)"/><line x1="710" y1="155" x2="743" y2="155" stroke="var(--ink2)" stroke-width="1.5" marker-end="url(#ah)"/><text x="440" y="322" text-anchor="middle">Each service has its own PostgreSQL database. Config from a Config service; metrics and traces in Prometheus, Grafana and Zipkin.</text></svg></div>

<h2>Main API endpoints</h2>
<div class="card scroll"><table class="ep"><tr><th>Service</th><th>Endpoint</th><th>Purpose</th><th></th></tr><tr><td>Merchant</td><td><code>POST /v1/auth/signup</code></td><td>Create a merchant account</td><td></td></tr><tr><td>Merchant</td><td><code>POST /v1/auth/login</code></td><td>Log in, get a JWT</td><td></td></tr><tr><td>Merchant</td><td><code>POST, GET /v1/merchants/api-keys</code></td><td>Create or list API keys</td><td></td></tr><tr><td>Merchant</td><td><code>POST /v1/merchants/api-keys/{keyId}/rotate</code></td><td>Rotate a key's secret</td><td></td></tr><tr><td>Merchant</td><td><code>/v1/merchants/webhooks</code></td><td>Manage webhook URLs</td><td></td></tr><tr><td>Payment</td><td><code>POST /v1/orders</code></td><td>Create an order</td><td>Load tested</td></tr><tr><td>Payment</td><td><code>POST /v1/payments</code></td><td>Start a payment (UPI, card, netbanking)</td><td>Load tested</td></tr><tr><td>Payment</td><td><code>POST /v1/payments/{paymentId}/capture</code></td><td>Capture an authorised payment</td><td></td></tr><tr><td>Vault</td><td><code>POST /v1/vault/tokenize</code></td><td>Turn card details into a token</td><td></td></tr></table><p>All calls go through the API gateway. Account endpoints use the login token (JWT); orders and payments use an API key.</p></div>

</main>
<script>
const data=__DATA__;
function chart(id,keys){
  const W=880,H=220,L=44,B=24,T=10,R=10;
  const max=Math.max(...data.flatMap(d=>keys.map(k=>d[k.key])))*1.1;
  const x=i=>L+i*(W-L-R)/Math.max(1,data.length-1), y=v=>T+(H-T-B)*(1-v/max);
  let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${keys.map(k=>k.name).join(', ')} over time">`;
  for(let g=0;g<=4;g++){const v=max*g/4;s+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/><text x="${L-6}" y="${y(v)+4}" text-anchor="end">${Math.round(v)}</text>`;}
  data.forEach((d,i)=>{if(i%Math.ceil(data.length/10)===0)s+=`<text x="${x(i)}" y="${H-6}" text-anchor="middle">${d.s}s</text>`;});
  keys.forEach(k=>{s+=`<polyline fill="none" stroke="var(${k.color})" stroke-width="2" points="${data.map((d,i)=>x(i)+','+y(d[k.key])).join(' ')}"/>`;});
  data.forEach((d,i)=>keys.forEach(k=>{s+=`<circle cx="${x(i)}" cy="${y(d[k.key])}" r="4" fill="var(${k.color})"><title>${d.s}s: ${k.name} ${d[k.key]}</title></circle>`;}));
  document.getElementById(id).innerHTML=s+'</svg>';
}
chart('c1',[{key:'rps',name:'Requests/s',color:'--s1'}]);
chart('c2',[{key:'avg',name:'Average ms',color:'--s1'},{key:'p95',name:'95th percentile ms',color:'--s2'}]);
</script></body></html>
"""
for key, value in {"__WHEN__": when, "__USERS__": str(users), "__SECONDS__": f"{seconds:.0f}",
                   "__TILES__": tiles_html, "__SERIES_ROWS__": table_rows,
                   "__ENDPOINTS__": endpoints, "__DATA__": json.dumps(series)}.items():
    page = page.replace(key, value)

out.mkdir(parents=True, exist_ok=True)
(out / "index.html").write_text(page, encoding="utf-8")
shutil.copytree(run / "report", out / "jmeter-dashboard", dirs_exist_ok=True)
print("Run:", run.name)
for a, b, c in tiles:
    print(f"  {a}: {b} ({c})")
print("Summary:", out / "index.html")
