#!/usr/bin/env node
// Generated from the Excaliarch app (npm run skill -w server). Checks, shows and links .excaliarch files.

// scripts/excaliarch.ts
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

// ../shared/src/types.ts
var METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
var CARDS = ["1:1", "1:N", "N:M"];

// ../shared/src/catalogue.ts
var S = {
  client: ["Users", "edge", "client", "Browsers and phones. Every design starts here."],
  dns: ["Route 53", "edge", "dns", "DNS. Turns a name into an address, and can route by latency or health."],
  cloudfront: [
    "CloudFront",
    "edge",
    "cdn",
    "CDN. Serves cached copies near the user, which takes read load off your origin."
  ],
  waf: ["WAF", "edge", "waf", "Filters hostile traffic and applies rate rules before requests reach you."],
  alb: [
    "Load Balancer",
    "edge",
    "edge",
    "Spreads HTTP traffic over healthy servers. Suits steady, high-volume services."
  ],
  apigw: [
    "API Gateway",
    "edge",
    "edge",
    "Managed front door for APIs, with auth, throttling and usage plans built in."
  ],
  ws: [
    "WebSocket Gateway",
    "edge",
    "edge ws",
    "Holds long-lived connections so the server can push to clients."
  ],
  lambda: [
    "Lambda",
    "compute",
    "compute fn",
    "Runs a function per event. Scales by itself; suits spiky or glue work."
  ],
  ecs: [
    "ECS Service",
    "compute",
    "compute",
    "Runs containers you scale by task count. Suits long-running services."
  ],
  eks: ["EKS Service", "compute", "compute", "Managed Kubernetes. Worth it when you already run Kubernetes."],
  ec2: ["EC2 Group", "compute", "compute", "Virtual machines. The most control and the most upkeep."],
  mediaconvert: [
    "MediaConvert",
    "compute",
    "transcode",
    "Turns one uploaded video into many sizes and bitrates."
  ],
  rds: [
    "RDS / Aurora",
    "data",
    "rdb db",
    "Relational database with transactions and joins. Writes go through one primary."
  ],
  dynamo: [
    "DynamoDB",
    "data",
    "kv db",
    "Key-value store that scales by partition key. You design around known lookups."
  ],
  redis: [
    "ElastiCache Redis",
    "data",
    "cache",
    "In-memory store: caches, counters, sorted sets, short locks. Treat it as losable."
  ],
  s3: [
    "S3",
    "store",
    "object",
    "Object storage for files, media and raw data. Cheap, durable, not a database."
  ],
  opensearch: [
    "OpenSearch",
    "store",
    "search",
    "Full-text search and filtering. Feed it from your source of truth."
  ],
  redshift: ["Redshift", "store", "warehouse", "Analytics warehouse for large scans and dashboards."],
  athena: ["Athena", "store", "warehouse", "SQL straight over files in S3, paid per amount scanned."],
  sqs: [
    "SQS",
    "msg",
    "queue async",
    "Work queue. Each message goes to one consumer, then it is deleted. Use it to hand off jobs."
  ],
  sns: ["SNS", "msg", "pubsub async", "Sends one message to many subscribers at once. It keeps no history."],
  eventbridge: [
    "EventBridge",
    "msg",
    "pubsub async",
    "Event bus that routes events by content between services."
  ],
  kinesis: [
    "Kinesis",
    "msg",
    "stream async",
    "Ordered, replayable stream. Several consumers read the same records. Use it for event data."
  ],
  msk: [
    "MSK (Kafka)",
    "msg",
    "stream async",
    "Managed Kafka. Like Kinesis with longer retention and more to run."
  ],
  firehose: [
    "Firehose",
    "msg",
    "deliver",
    "Batches a stream and writes it into S3 or Redshift without code."
  ],
  stepfn: [
    "Step Functions",
    "msg",
    "workflow compute fn",
    "Coordinates multi-step work with retries and compensation."
  ],
  cognito: ["Cognito", "ops", "auth", "Sign-up, sign-in and tokens."],
  secrets: ["Secrets Manager", "ops", "secrets", "Holds keys and passwords and rotates them."],
  cloudwatch: ["CloudWatch", "ops", "obs", "Metrics, logs and alarms."],
  psp: ["Payment provider", "ext", "psp", "An outside card processor, such as a payment gateway."],
  push: ["Push service", "ext", "push", "Delivers notifications to phones."],
  thirdparty: ["Third-party API", "ext", "third", "Anything you call but do not run."]
};
var SVC = Object.fromEntries(
  Object.entries(S).map(([id, [name, cat, roles2, about]]) => [
    id,
    { id, name, cat, roles: roles2.split(" "), about }
  ])
);
var SERVICES = Object.values(SVC);
var TRADE_OFFS = /* @__PURE__ */ new Set([
  "sticky",
  "retry",
  "pub",
  "cors",
  "rcache",
  "wb",
  "strong",
  "prov",
  "long"
]);
function optsFor(id) {
  const r = SVC[id].roles;
  const o = [];
  const a = (k2, t) => o.push([k2, t]);
  if (r.includes("compute") && !r.includes("fn")) {
    a("auto", "Scales out automatically");
    a("az", "Runs in 2+ zones");
  }
  if (r.includes("compute")) {
    a("idem", "Idempotent handlers");
  }
  if (r.includes("fn") && !r.includes("workflow")) a("pool", "Pools database connections");
  if (r.includes("rdb")) {
    a("az", "Standby in another zone");
    a("rep", "Read replicas");
  }
  if (r.includes("kv")) {
    a("part", "High-cardinality partition key");
    a("ttl", "Old items expire (TTL)");
  }
  if (r.includes("cache")) {
    a("az", "Replica in another zone");
    a("ttl", "Entries expire (TTL)");
  }
  if (r.includes("queue")) {
    a("dlq", "Dead-letter queue");
    a("fifo", "FIFO ordering");
  }
  if (r.includes("stream")) {
    a("part", "High-cardinality partition key");
    a("dlq", "Failed records kept aside");
  }
  if (r.includes("object")) {
    a("priv", "Block public access");
    a("life", "Lifecycle to cheaper storage");
  }
  if (r.includes("edge")) {
    a("auth", "Checks auth tokens");
    a("rate", "Rate limits callers");
  }
  if (r.includes("compute") && !r.includes("fn")) a("sticky", "Sticky sessions");
  if (r.includes("compute")) {
    a("retry", "Retry failed calls immediately");
    a("long", "Long timeout (15 min)");
  }
  if (r.includes("kv")) {
    a("strong", "Strongly consistent reads");
    a("prov", "Provisioned capacity (fixed throughput)");
  }
  if (r.includes("object")) a("pub", "Public read access");
  if (r.includes("edge")) {
    a("cors", "Allow any origin (CORS *)");
    a("rcache", "Cache responses");
  }
  if (r.includes("cache")) a("wb", "Write-behind (save to the database later)");
  return o;
}
var NAMES = {
  dns: ["DNS", "Cloud DNS", "Azure DNS"],
  cloudfront: ["CDN", "Cloud CDN", "Front Door"],
  waf: ["Firewall (WAF)", "Cloud Armor", "Azure WAF"],
  alb: ["Load Balancer", "Cloud Load Balancing", "Application Gateway"],
  apigw: ["API Gateway", "API Gateway", "API Management"],
  ws: ["WebSocket Gateway", "Cloud Run (WebSockets)", "Web PubSub"],
  lambda: ["Function", "Cloud Functions", "Azure Functions"],
  ecs: ["API service", "Cloud Run", "Container Apps"],
  eks: ["Worker (jobs)", "GKE", "AKS"],
  ec2: ["Servers (VMs)", "Compute Engine", "Virtual Machines"],
  mediaconvert: ["Transcoder", "Transcoder API", "Video transcoder"],
  rds: ["SQL database", "Cloud SQL", "Azure SQL"],
  dynamo: ["Key-value store", "Bigtable", "Cosmos DB"],
  redis: ["Cache", "Memorystore Redis", "Azure Cache for Redis"],
  s3: ["Object storage", "Cloud Storage", "Blob Storage"],
  opensearch: ["Search index", "Elasticsearch", "AI Search"],
  redshift: ["Data warehouse", "BigQuery", "Synapse"],
  athena: ["Query engine", "BigLake", "Serverless SQL"],
  sqs: ["Queue", "Cloud Tasks", "Service Bus Queue"],
  sns: ["Pub/sub", "Pub/Sub", "Service Bus Topic"],
  eventbridge: ["Event bus", "Eventarc", "Event Grid"],
  kinesis: ["Event stream", "Pub/Sub (ordered)", "Event Hubs"],
  msk: ["Kafka", "Managed Kafka", "Event Hubs (Kafka)"],
  firehose: ["Stream loader", "Dataflow", "Stream Analytics"],
  stepfn: ["Workflow", "Workflows", "Logic Apps"],
  cognito: ["Auth", "Identity Platform", "Entra ID"],
  secrets: ["Secrets vault", "Secret Manager", "Key Vault"],
  cloudwatch: ["Monitoring", "Cloud Monitoring", "Azure Monitor"]
};
var COL = { generic: 0, gcp: 1, azure: 2 };
var nameOf = (id, p) => p !== "aws" && NAMES[id]?.[COL[p]] || SVC[id].name;
var MENTIONS = [
  ...SERVICES.filter((s) => NAMES[s.id]).map((s) => [s.name, s.id]),
  ["RDS", "rds"],
  ["Aurora", "rds"],
  ["Redis", "redis"],
  ["MSK", "msk"]
].sort((a, b) => b[0].length - a[0].length);
var MENTION_RE = new RegExp(
  `(?<!\\w)(${MENTIONS.map(([n]) => n.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")).join("|")})(?!\\w)`,
  "g"
);
var MENTION_ID = Object.fromEntries(MENTIONS);

// ../shared/src/graph.ts
function buildGraph(els) {
  const nodes = els.filter((e) => e.t === "svc" && e.svc in SVC).map((e) => ({ id: e.id, svc: e.svc, o: e.o ?? {}, text: e.text }));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges = [];
  for (const e of els.filter((e2) => e2.t === "arrow")) {
    if (!e.a || !e.b || e.a === e.b || !byId.has(e.a) || !byId.has(e.b)) continue;
    const rest = { text: e.text ?? "", dash: !!e.dash };
    edges.push({ f: e.a, t: e.b, ...rest });
    if (e.both) edges.push({ f: e.b, t: e.a, ...rest });
  }
  const out2 = new Map(nodes.map((n) => [n.id, []]));
  for (const e of edges) out2.get(e.f).push(e.t);
  const get = (id) => byId.get(id);
  const role = (n, r) => r.split("|").some((x) => SVC[n.svc].roles.includes(x));
  const all = (r) => nodes.filter((n) => role(n, r));
  const has = (r) => nodes.some((n) => role(n, r));
  const count = (r) => all(r).length;
  const opt = (r, key) => all(r).some((n) => n.o[key]);
  function path(first, ...rest) {
    let from = typeof first === "string" ? all(first) : first;
    for (const r of rest) {
      const seen = /* @__PURE__ */ new Set();
      const queue = from.flatMap((n) => out2.get(n.id));
      while (queue.length) {
        const id = queue.pop();
        if (seen.has(id)) continue;
        seen.add(id);
        queue.push(...out2.get(id));
      }
      from = [...seen].map(get).filter((n) => role(n, r));
      if (!from.length) return false;
    }
    return from.length > 0;
  }
  const path1 = (a, b) => edges.some((e) => role(get(e.f), a) && role(get(e.t), b));
  const into = (id) => edges.some((e) => e.t === id);
  const outof = (id) => edges.some((e) => e.f === id);
  return { nodes, edges, get, role, all, has, count, opt, path, path1, into, outof };
}

// ../shared/src/simulate.ts
var SIDE = "cache|auth|obs|secrets";
var NONE = { down: [], zone: false, spike: false };
function failurePoints(els) {
  const empty = /* @__PURE__ */ new Set();
  const g = buildGraph(els);
  return new Set(
    g.nodes.filter((n) => !n.o.az && singleZone(g.role, n)).filter(
      (n) => simulate(els, { ...NONE, down: [n.id] }, empty).journeys.some((j) => j.result === "broken")
    ).map((n) => n.id)
  );
}
var singleZone = (is, n) => is(n, "compute") && !is(n, "fn") || is(n, "rdb") || is(n, "cache");
function simulate(els, failures, weak = failurePoints(els)) {
  const g = buildGraph(els);
  const is = g.role;
  const name = (n) => n.text || SVC[n.svc].name;
  const outMap = new Map(g.nodes.map((n) => [n.id, []]));
  for (const e of g.edges) outMap.get(e.f).push(g.get(e.t));
  const outs = (n) => outMap.get(n.id);
  function walk(from, through = () => true) {
    const seen = new Set(from.map((n) => n.id));
    const order = [];
    const queue = [...from];
    while (queue.length) {
      const n = queue.shift();
      if (!through(n)) continue;
      for (const m of outs(n))
        if (!seen.has(m.id)) {
          seen.add(m.id);
          order.push(m);
          queue.push(m);
        }
    }
    return order;
  }
  const inMap = new Map(g.nodes.map((n) => [n.id, []]));
  for (const e of g.edges) inMap.get(e.t).push(g.get(e.f));
  const upstream = /* @__PURE__ */ new Map();
  function reaches(a, b) {
    if (!upstream.has(b.id)) {
      const seen = /* @__PURE__ */ new Set([b.id]);
      const queue = [b];
      while (queue.length)
        for (const m of inMap.get(queue.shift().id))
          if (!seen.has(m.id)) {
            seen.add(m.id);
            queue.push(m);
          }
      upstream.set(b.id, seen);
    }
    return upstream.get(b.id).has(a.id);
  }
  const fwd = new Map(g.nodes.map((n) => [n.id, []]));
  for (const e of els)
    if (e.t === "arrow" && e.a && e.b && e.a !== e.b && fwd.has(e.a) && fwd.has(e.b)) fwd.get(e.a).push(e.b);
  function fwdReaches(a, b) {
    const seen = /* @__PURE__ */ new Set([a]);
    const queue = [a];
    while (queue.length)
      for (const m of fwd.get(queue.shift())) {
        if (m === b) return true;
        if (!seen.has(m)) {
          seen.add(m);
          queue.push(m);
        }
      }
    return false;
  }
  const ends = (n) => fwd.get(n.id).every((m) => is(g.get(m), SIDE) && !fwd.get(m).length || fwdReaches(m, n.id));
  const clients = g.all("client");
  const journeys0 = clients.flatMap(
    (c) => walk([c]).filter((n) => ends(n) && !is(n, SIDE) && !is(n, "client")).sort((a, b) => g.nodes.indexOf(a) - g.nodes.indexOf(b)).map((d) => [c, d])
  );
  if (!journeys0.length)
    return {
      message: `Traffic starts at Users, ${clients.length ? "but no arrow leads from Users to a service yet. Draw arrows from Users" : "and there are none yet. Add Users (under Clients and edge) and draw arrows from it"} into your design, e.g. Users \u2192 API Gateway \u2192 API service \u2192 database.`,
      nodes: Object.fromEntries(g.nodes.map((n) => [n.id, { state: "idle", weak: false }])),
      arrows: {},
      journeys: [],
      summary: []
    };
  const down = (n) => failures.down.includes(n.id) || failures.zone && singleZone(is, n) && !n.o.az;
  const downAuth = (n) => outs(n).find((m) => is(m, "auth") && down(m));
  const downCache = (n) => outs(n).find((m) => is(m, "cache") && down(m));
  const lostCache = (n) => {
    const c = downCache(n);
    return c && ![...outs(n), ...outs(c)].some((m) => is(m, "db")) ? c : void 0;
  };
  const front = new Set([...clients, ...walk(clients, (n) => !is(n, "async"))].map((n) => n.id));
  const cached = (n) => g.edges.some(
    (e) => e.t === n.id && (is(g.get(e.f), "cache") && !down(g.get(e.f)) || outs(g.get(e.f)).some((m) => is(m, "cache") && !down(m)))
  );
  const strained = (n) => failures.spike && !down(n) && front.has(n.id) && (is(n, "compute") && !is(n, "fn") && !n.o.auto || is(n, "rdb") && !n.o.rep && !cached(n) || is(n, "kv") && !n.o.part);
  const received = new Set(clients.map((c) => c.id));
  const passed = /* @__PURE__ */ new Set();
  function judgeJourney(c, d) {
    let cause = null;
    const blocked = (n) => {
      const hit = down(n) && !is(n, "cache") ? n : downAuth(n) ?? lostCache(n);
      if (hit && !cause && reaches(n, d)) cause = hit;
      return !!hit;
    };
    const pass = (n) => {
      passed.add(n.id);
      return true;
    };
    const sync = walk([c], (n) => !blocked(n) && (n === c || !is(n, "async")) && pass(n));
    const handoffs = sync.filter((n) => is(n, "async") && !down(n) && reaches(n, d));
    const later = walk(handoffs, (n) => !blocked(n) && pass(n));
    for (const n of [...sync, ...later]) if (!down(n) || is(n, "cache")) received.add(n.id);
    const got = (list) => list.some((n) => n.id === d.id && !down(n) && !blocked(n));
    const arrived = got(sync) || got(later);
    if (!arrived && handoffs.length) return { from: c.id, to: d.id, result: "delayed", cause: handoffs[0].id };
    if (!arrived) return { from: c.id, to: d.id, result: "broken", cause: cause?.id ?? null };
    const slow = sync.find(
      (n) => reaches(n, d) && (is(n, "cache") && down(n) || !down(n) && (strained(n) || downCache(n)))
    );
    if (slow)
      return {
        from: c.id,
        to: d.id,
        result: "slow",
        cause: (down(slow) ? slow : downCache(slow) ?? slow).id
      };
    return { from: c.id, to: d.id, result: "ok", cause: null };
  }
  const journeys = journeys0.map(([c, d]) => {
    const j = judgeJourney(c, d);
    const y = j.cause ? g.get(j.cause) : null;
    const head = `${name(c)} \u2192 ${name(d)}: ${j.result}.`;
    const why = !y || j.result === "ok" ? "" : j.result === "broken" ? ` ${name(y)} is down.` : j.result === "delayed" ? ` ${name(y)} is holding messages; ${y.o.dlq ? "failed ones are kept aside." : "without a dead-letter queue, failed ones are lost."}` : is(y, "cache") ? ` ${name(y)} is down, so requests fall through to the database.` : ` ${name(y)} is overloaded.`;
    return { ...j, line: head + why };
  });
  const route = /* @__PURE__ */ new Set();
  for (const [c, d] of journeys0)
    for (const n of [c, ...walk([c])])
      if (reaches(n, d)) {
        route.add(n.id);
        for (const m of outs(n)) if (is(m, SIDE)) route.add(m.id);
      }
  const backlog = (n) => is(n, "async") && (failures.spike || journeys.some((j) => j.result === "delayed" && j.cause === n.id));
  const nodes = {};
  for (const n of g.nodes) {
    const state = down(n) ? "down" : !route.has(n.id) ? "idle" : backlog(n) ? "backlog" : strained(n) ? "strained" : "ok";
    nodes[n.id] = { state, weak: route.has(n.id) && weak.has(n.id) };
  }
  const arrows = {};
  for (const e of els.filter((e2) => e2.t === "arrow")) {
    if (!e.a || !e.b || !(e.a in nodes) || !(e.b in nodes)) continue;
    const b = nodes[e.b].state;
    arrows[e.id] = !received.has(e.a) ? "none" : b === "down" ? "stopped" : !passed.has(e.a) || b === "idle" ? "none" : b === "strained" ? "slow" : "ok";
  }
  const working = journeys.filter((j) => j.result !== "broken").length;
  const calm = journeys.every((j) => j.result === "ok") ? [
    failures.zone && "Nothing broke in the zone outage: every service here runs in 2+ zones or is managed.",
    failures.spike && "Nothing was overloaded by the spike: services scale out, are cached, or sit behind a queue.",
    failures.down.length > 0 && "Nothing broke: no journey depends on what you took down."
  ].filter((x) => !!x) : [];
  return {
    message: null,
    nodes,
    arrows,
    journeys,
    summary: [
      `${working} of ${journeys.length} journeys still work.`,
      ...journeys.filter((j) => j.result !== "ok").map((j) => j.line),
      ...calm
    ]
  };
}

// ../shared/src/library.ts
var I = {
  wave: "M3 7c5-4 7 4 12 0s4 0 6 0M3 12c5-4 7 4 12 0s4 0 6 0M3 17c5-4 7 4 12 0s4 0 6 0",
  sync: "M4 12a8 8 0 0114-5M20 12a8 8 0 01-14 5M18 3v4h-4M6 21v-4h4",
  download: "M12 3v11M7 10l5 5 5-5M4 17v4h16v-4",
  dag: "M4 4h6v5H4zM14 15h6v5h-6zM7 9v8h7M10 6h7v9",
  find: "M10 4a6 6 0 100 12 6 6 0 000-12M15 15l6 6",
  send: "M3 12l18-8-8 18-2-8z",
  play: "M8 5l11 7-11 7z",
  gear: "M12 9a3 3 0 100 6 3 3 0 000-6M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1",
  db: "M4 6c0-4 16-4 16 0v12c0 4-16 4-16 0zM4 6c0 4 16 4 16 0M4 12c0 4 16 4 16 0",
  doc: "M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7",
  box: "M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10",
  shield: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z",
  globe: "M12 3a9 9 0 100 18 9 9 0 000-18M3 12h18M12 3c-6 5-6 13 0 18M12 3c6 5 6 13 0 18",
  split: "M3 12h6M9 12l8-7M9 12h9M9 12l8 7",
  router: "M4 14h16v6H4zM8 17h1M12 17h1M8 14V9M16 14V9M5 9c4-6 10-6 14 0",
  lock: "M6 11h12v10H6zM8 11V7a4 4 0 018 0v4",
  key: "M8 9a4 4 0 100 8 4 4 0 000-8M11 11l9-7M16 7l3 3",
  nat: "M4 7h12l-3-3M20 17H8l3 3",
  bolt: "M13 2L5 14h6l-1 8 9-13h-7z",
  pod: "M12 3l7 4v10l-7 4-7-4V7z",
  helm: "M12 4a8 8 0 100 16 8 8 0 000-16M12 4v16M4 12h16M6.3 6.3l11.4 11.4M17.7 6.3L6.3 17.7",
  ingress: "M3 12h11M10 8l4 4-4 4M18 4v16",
  pipe: "M3 12h4l3-5h4l3 5h4",
  check: "M5 12l5 5 9-10",
  rocket: "M12 3c4 2 6 6 6 11l-3 3H9l-3-3c0-5 2-9 6-11M10 20h4M12 9a2 2 0 100 4 2 2 0 000-4",
  layers: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5",
  grid: "M4 4h16v16H4zM4 9.3h16M4 14.6h16M9.3 4v16M14.6 4v16",
  eye: "M2 12c4-7 16-7 20 0-4 7-16 7-20 0M12 9a3 3 0 100 6 3 3 0 000-6",
  sum: "M18 5H6l6 7-6 7h12",
  dots: "M6 12h.01M12 12h.01M18 12h.01M6 7h.01M12 7h.01M18 7h.01M6 17h.01M12 17h.01M18 17h.01",
  chart: "M4 20V10M9 20V4M14 20v-7M19 20V7M2 20h20",
  brain: "M9 4a3 3 0 00-3 3 3 3 0 00-2 5 3 3 0 002 5 3 3 0 006 1V5a3 3 0 00-3-1M15 4a3 3 0 013 3 3 3 0 012 5 3 3 0 01-2 5 3 3 0 01-6 1",
  window: "M3 4h18v16H3zM3 8h18M6 6h.01M9 6h.01",
  puzzle: "M10 3h4v3a2 2 0 104 0V3h3v7h-3a2 2 0 100 4h3v7h-7v-3a2 2 0 10-4 0v3H3v-7h3a2 2 0 100-4H3V3z",
  store: "M4 9l2-5h12l2 5M4 9h16v11H4zM9 20v-6h6v6",
  plug: "M9 3v5M15 3v5M6 8h12v3a6 6 0 01-12 0zM12 17v4",
  route: "M6 19a2 2 0 100-4 2 2 0 000 4M18 9a2 2 0 100-4 2 2 0 000 4M6 15V9a4 4 0 014-4h6M18 9v6a4 4 0 01-4 4H8",
  package: "M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M8 5l8 4",
  hack: "M4 12h4l2-6 4 12 2-6h4"
};
var k = (id, name, about, shape, w, h, color, extra = {}) => ({ id, name, about, shape, w, h, color, ...extra });
var LIBRARIES = [
  {
    id: "flow",
    name: "Flowchart",
    about: "Steps, decisions and where they lead",
    icon: "M4 3h8v5H4zM8 8v3M8 11l4 4-4 4-4-4zM12 15h5v5h-5z",
    color: "#1971c2",
    hint: "Start, then steps and decisions; link them with arrows and label each way out of a decision (yes, no).",
    kinds: [
      k("flow.start", "Start / end", "Where the flow begins or ends", "pill", 140, 56, "#2f9e44", {
        icon: I.play
      }),
      k("flow.step", "Step", "Something that happens", "rect", 150, 70, "#1971c2"),
      k("flow.decision", "Decision", "A question with more than one way out", "diamond", 150, 100, "#f08c00"),
      k("flow.io", "Input / output", "Data coming in or going out", "parallelogram", 160, 70, "#7048e8"),
      k("flow.doc", "Document", "A report, file or message", "document", 150, 80, "#495057", { icon: I.doc }),
      k("flow.data", "Data store", "Where data is kept", "cylinder", 130, 90, "#0c8599"),
      k("flow.sub", "Subprocess", "A step drawn in detail elsewhere", "round", 150, 70, "#1864ab", {
        sub: "see detail"
      })
    ]
  },
  {
    id: "state",
    name: "State machine",
    about: "States and the events that move between them",
    icon: "M6 12a3 3 0 100 .01M18 6a3 3 0 100 .01M18 18a3 3 0 100 .01M8.5 10.5l7-3M8.5 13.5l7 3",
    color: "#0c8599",
    hint: "Draw states, then an arrow for each event; put the event (and any guard) on the arrow\u2019s label.",
    kinds: [
      k("state.initial", "Initial state", "Where it starts", "dot", 36, 36, "#1e1e1e"),
      k("state.state", "State", "A situation it waits in", "round", 150, 64, "#0c8599"),
      k("state.choice", "Choice", "Goes one way or another on a condition", "diamond", 60, 60, "#f08c00"),
      k("state.final", "Final state", "Where it ends", "ring", 40, 40, "#1e1e1e"),
      k("state.composite", "Composite state", "A state with states inside it", "frame", 320, 220, "#0c8599")
    ]
  },
  {
    id: "c4",
    name: "C4 model",
    about: "Context, containers and components",
    icon: "M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z",
    color: "#1864ab",
    hint: "People and systems for context; containers (apps, databases) inside a system boundary; components inside a container. Put the technology in the subtitle.",
    kinds: [
      k("c4.person", "Person", "Someone who uses the system", "person", 140, 120, "#08427b", {
        sub: "[Person]"
      }),
      k("c4.system", "Software system", "The system, or one it talks to", "round", 180, 100, "#1168bd", {
        sub: "[Software System]"
      }),
      k(
        "c4.container",
        "Container",
        "An app, service or database inside a system",
        "round",
        180,
        100,
        "#438dd5",
        {
          sub: "[Container: tech]"
        }
      ),
      k("c4.db", "Container: database", "A database inside a system", "cylinder", 160, 110, "#438dd5", {
        sub: "[Container: database]"
      }),
      k("c4.component", "Component", "A part inside a container", "round", 170, 90, "#85bbf0", {
        sub: "[Component: tech]"
      }),
      k("c4.external", "External system", "A system outside yours", "round", 180, 100, "#868e96", {
        sub: "[External System]"
      }),
      k("c4.boundary", "Boundary", "A system or container boundary", "frame", 420, 280, "#1168bd")
    ]
  },
  {
    id: "uml",
    name: "UML class",
    about: "Classes, their fields, methods and relations",
    icon: "M4 3h16v18H4zM4 8h16M4 14h16",
    color: "#5f3dc4",
    hint: "Write fields and methods in the body (one per line, a line with --- between them). Label arrows: extends, implements, has many.",
    kinds: [
      k("uml.class", "Class", "A class with fields and methods", "rect", 200, 150, "#5f3dc4", {
        body: "+ id: string\n+ name: string\n---\n+ save(): void"
      }),
      k("uml.interface", "Interface", "Methods a class promises", "rect", 200, 120, "#7048e8", {
        sub: "\xABinterface\xBB",
        body: "+ run(): void"
      }),
      k("uml.enum", "Enum", "A fixed set of values", "rect", 170, 120, "#9c36b5", {
        sub: "\xABenumeration\xBB",
        body: "ACTIVE\nPAUSED\nDONE"
      }),
      k("uml.note", "Note", "A comment on the diagram", "document", 170, 90, "#868e96"),
      k("uml.package", "Package", "Classes grouped together", "frame", 380, 260, "#5f3dc4")
    ]
  },
  {
    id: "net",
    name: "Network",
    about: "VPCs, subnets, gateways and traffic",
    icon: I.router,
    color: "#2b8a3e",
    hint: "Draw a VPC, put subnets inside it (say public or private in the subtitle), then put things in the subnets. Dragging a VPC or subnet carries its contents.",
    kinds: [
      k("net.internet", "Internet", "The outside world", "cloud", 160, 100, "#495057", { icon: I.globe }),
      k("net.vpc", "VPC / network", "A private network", "frame", 560, 360, "#2b8a3e", {
        sub: "10.0.0.0/16"
      }),
      k("net.subnet", "Subnet", "A slice of the network", "frame", 240, 200, "#37b24d", {
        sub: "public \xB7 10.0.1.0/24"
      }),
      k("net.lb", "Load balancer", "Spreads traffic across servers", "round", 150, 70, "#2b8a3e", {
        icon: I.split
      }),
      k("net.firewall", "Firewall", "Allows or blocks traffic", "round", 150, 70, "#c92a2a", {
        icon: I.shield
      }),
      k("net.nat", "NAT gateway", "Lets private servers reach out", "round", 150, 70, "#2b8a3e", {
        icon: I.nat
      }),
      k("net.router", "Router", "Moves traffic between networks", "round", 140, 70, "#2b8a3e", {
        icon: I.router
      }),
      k("net.vpn", "VPN gateway", "An encrypted link to another network", "round", 150, 70, "#1864ab", {
        icon: I.lock
      }),
      k("net.dns", "DNS", "Turns names into addresses", "round", 130, 70, "#1971c2", { icon: I.globe }),
      k("net.server", "Server", "A machine on the network", "rect", 130, 70, "#495057", { icon: I.box })
    ]
  },
  {
    id: "k8s",
    name: "Kubernetes & deploy",
    about: "Clusters, pods, services and pipelines",
    icon: I.helm,
    color: "#326ce5",
    hint: "A cluster holds namespaces, which hold deployments and pods. Pipeline stages go left to right: build, test, deploy.",
    kinds: [
      k("k8s.cluster", "Cluster", "A Kubernetes cluster", "frame", 600, 380, "#326ce5", { icon: I.helm }),
      k("k8s.namespace", "Namespace", "A group inside a cluster", "frame", 300, 220, "#4c6ef5"),
      k("k8s.node", "Node", "A machine pods run on", "frame", 260, 180, "#748ffc"),
      k("k8s.deployment", "Deployment", "Keeps copies of a pod running", "round", 160, 70, "#326ce5", {
        icon: I.layers,
        sub: "replicas: 3"
      }),
      k("k8s.pod", "Pod", "One or more containers running together", "hexagon", 120, 80, "#326ce5", {
        icon: I.pod
      }),
      k("k8s.service", "Service", "A stable address for pods", "round", 150, 64, "#1c7ed6", {
        icon: I.split
      }),
      k("k8s.ingress", "Ingress", "Routes outside traffic in", "round", 150, 64, "#1c7ed6", {
        icon: I.ingress
      }),
      k("k8s.config", "Config / secret", "Settings and secrets for pods", "document", 150, 70, "#868e96", {
        icon: I.key
      }),
      k("ci.stage", "Pipeline stage", "A step in CI/CD", "parallelogram", 150, 60, "#495057", {
        icon: I.pipe
      }),
      k("ci.test", "Test stage", "Checks before release", "parallelogram", 150, 60, "#2f9e44", {
        icon: I.check
      }),
      k("ci.deploy", "Deploy stage", "Ships to an environment", "parallelogram", 150, 60, "#1971c2", {
        icon: I.rocket
      }),
      k("ci.artifact", "Artifact", "A built image or package", "rect", 140, 64, "#7048e8", {
        icon: I.package
      })
    ]
  },
  {
    id: "data",
    name: "Data pipeline",
    about: "Ingest, store, transform and serve data",
    icon: "M3 5h5v4H3zM16 15h5v4h-5zM8 7h4a2 2 0 012 2v6a2 2 0 002 2",
    color: "#d9480f",
    hint: "Sources on the left, then ingestion, the lake\u2019s bronze, silver and gold zones (containers), the warehouse, and what reads it on the right. Put the orchestrator above the jobs it runs, with dashed arrows to them, and the tool in each subtitle (Spark, dbt, Airflow).",
    kinds: [
      k("data.source", "Source system", "An app database, SaaS tool or log", "cylinder", 140, 90, "#495057", {
        icon: I.db
      }),
      k(
        "data.cdc",
        "Change data capture",
        "Streams row changes out of a database",
        "round",
        170,
        70,
        "#d9480f",
        {
          icon: I.sync,
          sub: "Debezium"
        }
      ),
      k("data.ingest", "Batch ingest", "Loads data on a schedule", "round", 160, 70, "#d9480f", {
        icon: I.download,
        sub: "nightly"
      }),
      k(
        "data.stream",
        "Event stream",
        "An ordered log of events many can read",
        "cylinder",
        160,
        90,
        "#c2255c",
        {
          icon: I.wave,
          sub: "Kafka"
        }
      ),
      k("data.lake", "Data lake", "Files in object storage, in zones", "frame", 620, 320, "#0c8599", {
        sub: "object storage"
      }),
      k("data.bronze", "Bronze zone", "Raw data, as it landed", "frame", 190, 240, "#c06c2b", { sub: "raw" }),
      k("data.silver", "Silver zone", "Cleaned and joined", "frame", 190, 240, "#868e96", { sub: "cleaned" }),
      k("data.gold", "Gold zone", "Ready for analytics and ML", "frame", 190, 240, "#d4a017", {
        sub: "curated"
      }),
      k("data.table", "Dataset", "A table of data in the lake or warehouse", "rect", 150, 60, "#0c8599", {
        icon: I.grid
      }),
      k("data.batch", "Batch job", "Processes data in bulk", "round", 160, 70, "#e8590c", {
        icon: I.gear,
        sub: "Spark"
      }),
      k(
        "data.streamjob",
        "Stream processor",
        "Processes events as they arrive",
        "round",
        170,
        70,
        "#e8590c",
        {
          icon: I.bolt,
          sub: "Flink"
        }
      ),
      k("data.transform", "Transform", "SQL models that build tables", "round", 160, 70, "#e8590c", {
        icon: I.layers,
        sub: "dbt"
      }),
      k("data.dag", "Orchestrator", "Runs jobs in order, on a schedule", "round", 160, 70, "#7048e8", {
        icon: I.dag,
        sub: "Airflow"
      }),
      k("data.warehouse", "Warehouse", "Tables for analytics queries", "cylinder", 160, 100, "#1971c2", {
        icon: I.chart
      }),
      k("data.quality", "Quality check", "Tests data before anyone uses it", "hexagon", 150, 70, "#2f9e44", {
        icon: I.check
      }),
      k(
        "data.catalog",
        "Catalog & lineage",
        "What data exists and where it came from",
        "document",
        160,
        80,
        "#495057",
        {
          icon: I.find
        }
      ),
      k("data.bi", "BI dashboard", "Charts and reports for people", "round", 160, 70, "#1971c2", {
        icon: I.chart
      }),
      k(
        "data.features",
        "Feature store",
        "Features for ML training and serving",
        "cylinder",
        150,
        90,
        "#c2255c",
        {
          icon: I.grid
        }
      ),
      k("data.reverse", "Reverse ETL", "Sends warehouse data back to tools", "round", 160, 70, "#d9480f", {
        icon: I.send
      })
    ]
  },
  {
    id: "ml",
    name: "ML architecture",
    about: "Layers, data and training and serving",
    icon: I.brain,
    color: "#c2255c",
    hint: "Stack layers top to bottom with the tensor shape in each subtitle, like [B, 512, 768]. Data pipelines, training and serving can sit around the model.",
    kinds: [
      k("ml.input", "Input", "What goes into the model", "pill", 160, 56, "#495057", { sub: "[B, T]" }),
      k("ml.embedding", "Embedding", "Turns tokens or ids into vectors", "rect", 180, 64, "#c2255c", {
        icon: I.grid,
        sub: "[B, T, 768]"
      }),
      k("ml.conv", "Convolution", "Learns local patterns", "rect", 180, 64, "#e64980", {
        icon: I.grid,
        sub: "3\xD73, 64"
      }),
      k("ml.attention", "Attention", "Lets every position look at others", "rect", 180, 64, "#a61e4d", {
        icon: I.eye,
        sub: "12 heads"
      }),
      k("ml.dense", "Dense / linear", "A fully connected layer", "rect", 180, 64, "#c2255c", {
        icon: I.dots,
        sub: "768 \u2192 3072"
      }),
      k("ml.norm", "Normalization", "Keeps values in range", "rect", 180, 50, "#d6336c", {
        sub: "LayerNorm"
      }),
      k("ml.activation", "Activation", "A nonlinearity", "pill", 150, 46, "#f06595", { sub: "GELU" }),
      k("ml.pool", "Pooling", "Shrinks by summarising", "rect", 170, 50, "#e64980", {
        icon: I.sum,
        sub: "max 2\xD72"
      }),
      k("ml.output", "Output", "What comes out", "pill", 160, 56, "#495057", { sub: "softmax [B, C]" }),
      k("ml.block", "Block", "A repeated group of layers", "frame", 260, 300, "#c2255c", { sub: "\xD7 12" }),
      k("ml.dataset", "Dataset", "Training data", "cylinder", 140, 90, "#0c8599", { icon: I.db }),
      k("ml.train", "Training job", "Fits the model", "round", 160, 70, "#f08c00", { icon: I.chart }),
      k("ml.registry", "Model registry", "Versions of trained models", "cylinder", 150, 90, "#7048e8", {
        icon: I.package
      }),
      k("ml.serve", "Inference service", "Serves predictions", "round", 170, 70, "#2f9e44", { icon: I.bolt })
    ]
  },
  {
    id: "fe",
    name: "Frontend",
    about: "Pages, components, state and data fetching",
    icon: I.window,
    color: "#f08c00",
    hint: "Routes hold pages, pages hold components. Show where state lives, how data is fetched and cached, and how it\u2019s rendered (client, server or static) in subtitles.",
    kinds: [
      k("fe.browser", "Browser", "Where it runs", "frame", 520, 360, "#495057", { icon: I.window }),
      k("fe.route", "Route / page", "A page at a URL", "round", 160, 70, "#f08c00", {
        icon: I.route,
        sub: "/links"
      }),
      k("fe.component", "Component", "A piece of the UI", "round", 160, 64, "#fd7e14", { icon: I.puzzle }),
      k("fe.store", "State store", "Where shared state lives", "cylinder", 140, 90, "#7048e8", {
        icon: I.store
      }),
      k("fe.fetch", "Data fetching", "Calls APIs and caches results", "round", 170, 64, "#1971c2", {
        icon: I.plug
      }),
      k("fe.cache", "Client cache", "Remembered responses", "rect", 150, 64, "#0c8599", { icon: I.bolt }),
      k("fe.render", "Rendering", "Client, server or static", "pill", 170, 56, "#2f9e44", { sub: "SSR" }),
      k("fe.bundle", "Bundle", "Code shipped to the browser", "rect", 150, 64, "#495057", {
        icon: I.package
      }),
      k("fe.cdn", "CDN", "Serves files near the user", "cloud", 150, 90, "#1971c2", { icon: I.globe }),
      k("fe.micro", "Micro-frontend", "A separately built part", "frame", 280, 200, "#f08c00")
    ]
  },
  {
    id: "threat",
    name: "Threat model",
    about: "Trust boundaries, attackers and controls",
    icon: I.shield,
    color: "#e03131",
    hint: "Draw trust boundaries around what you control, then data flows across them. Put attackers outside, and controls where flows cross a boundary.",
    kinds: [
      k("th.boundary", "Trust boundary", "What you control and trust", "frame", 440, 300, "#e03131"),
      k("th.actor", "External actor", "A person or system outside", "person", 130, 110, "#495057"),
      k("th.process", "Process", "Code that handles data", "circle", 110, 110, "#1971c2", { icon: I.gear }),
      k("th.store", "Data store", "Data at rest", "cylinder", 130, 90, "#0c8599", { icon: I.db }),
      k("th.attacker", "Attacker", "Who might attack, and how", "person", 130, 110, "#e03131", {
        sub: "threat"
      }),
      k("th.control", "Control", "What stops or spots an attack", "round", 150, 64, "#2f9e44", {
        icon: I.shield
      }),
      k("th.threat", "Threat", "Something that could go wrong (STRIDE)", "hexagon", 160, 80, "#c92a2a", {
        icon: I.hack,
        sub: "Spoofing"
      })
    ]
  }
];
var ISO = [
  "net.lb",
  "net.firewall",
  "net.nat",
  "net.router",
  "net.vpn",
  "net.dns",
  "net.server",
  "k8s.deployment",
  "k8s.pod",
  "k8s.service",
  "k8s.ingress",
  "k8s.config",
  "ci.artifact",
  "ml.dataset",
  "ml.train",
  "ml.registry",
  "ml.serve",
  "fe.store",
  "fe.cache",
  "fe.bundle",
  "data.source",
  "data.cdc",
  "data.ingest",
  "data.stream",
  "data.table",
  "data.batch",
  "data.streamjob",
  "data.transform",
  "data.dag",
  "data.warehouse",
  "data.quality",
  "data.catalog",
  "data.bi",
  "data.features",
  "data.reverse"
];
for (const kd of LIBRARIES.flatMap((l) => l.kinds)) if (ISO.includes(kd.id)) kd.iso = true;
var KINDS = new Map(LIBRARIES.flatMap((l) => l.kinds.map((kd) => [kd.id, kd])));
var kindOf = (id) => KINDS.get(id);
var NODE_KINDS = [...KINDS.keys()];
function contents(frame, els) {
  return els.filter(
    (e) => e.t !== "arrow" && "w" in e && "h" in e && e.x >= frame.x && e.y >= frame.y && e.x + e.w <= frame.x + frame.w && e.y + e.h <= frame.y + frame.h
  );
}

// ../shared/src/prices.ts
var PRICES_DATE = "2026-12";
var EGRESS = { aws: 0.09, gcp: 0.12, azure: 0.087 };
var sized = (s, m, l, perGB) => ({
  kind: "sized",
  tiers: [s, m, l].map(([name, month]) => ({ name, month })),
  ...perGB ? { perGB } : {}
});
var use = (r) => ({ kind: "usage", ...r });
var FREE = {
  client: { kind: "free", why: "your users" },
  psp: { kind: "free", why: "charged per payment by the provider" },
  push: { kind: "free", why: "phone push services are free to send" },
  thirdparty: { kind: "free", why: "priced by whoever runs it" }
};
var PRICES = {
  aws: {
    ...FREE,
    dns: use({ base: 0.5, perMReq: 0.4 }),
    cloudfront: use({ perGBOut: 0.085, perMReq: 1 }),
    waf: use({ base: 8, perMReq: 0.6 }),
    alb: use({ base: 22, perGBOut: 8e-3 }),
    apigw: use({ perMReq: 3.5 }),
    ws: use({ perMReq: 1.25 }),
    lambda: use({ perMReq: 1.87 }),
    ecs: sized(["Fargate 0.5 vCPU, 1 GB", 18], ["Fargate 1 vCPU, 2 GB", 36], ["Fargate 4 vCPU, 8 GB", 144]),
    eks: sized(
      ["control plane + 2\xD7 t3.medium", 134],
      ["control plane + 2\xD7 m6i.large", 213],
      ["control plane + 2\xD7 m6i.2xlarge", 634]
    ),
    ec2: sized(["t3.medium", 30.37], ["m6i.large", 70.08], ["m6i.2xlarge", 280.32]),
    mediaconvert: use({ perGB: 0.5 }),
    rds: sized(["db.t4g.small", 23.36], ["db.m7g.large", 122.64], ["db.m7g.2xlarge", 490.56], 0.115),
    dynamo: use({ perMReq: 0.45, perGB: 0.25 }),
    redis: sized(["cache.t4g.small", 23.36], ["cache.m7g.large", 115.34], ["cache.m7g.2xlarge", 461.36]),
    s3: use({ perGB: 0.023, perMReq: 0.5 }),
    opensearch: sized(
      ["t3.small.search", 26.28],
      ["m6g.large.search", 93.44],
      ["r6g.xlarge.search", 244.55],
      0.122
    ),
    redshift: sized(["dc2.large", 182.5], ["ra3.xlplus", 792.78], ["ra3.4xlarge", 2379.8], 0.024),
    athena: use({ perGB: 0.05 }),
    sqs: use({ perMReq: 1.2 }),
    sns: use({ perMReq: 0.5 }),
    eventbridge: use({ perMReq: 1 }),
    kinesis: use({ base: 10.95, perMReq: 0.03 }),
    msk: sized(
      ["2\xD7 kafka.t3.small", 66.58],
      ["3\xD7 kafka.m7g.large", 446.76],
      ["3\xD7 kafka.m7g.2xlarge", 1787.04],
      0.1
    ),
    firehose: use({ perMReq: 0.15 }),
    stepfn: use({ perMReq: 1 }),
    cognito: use({ perKUser: 5.5 }),
    secrets: use({ base: 2 }),
    cloudwatch: use({ base: 10, perMReq: 0.5 })
  },
  gcp: {
    ...FREE,
    dns: use({ base: 0.2, perMReq: 0.4 }),
    cloudfront: use({ perGBOut: 0.08, perMReq: 0.75 }),
    waf: use({ base: 6, perMReq: 0.75 }),
    alb: use({ base: 18.25, perGBOut: 8e-3 }),
    apigw: use({ perMReq: 3 }),
    ws: use({ perMReq: 1 }),
    lambda: use({ perMReq: 2.05 }),
    ecs: sized(
      ["Cloud Run 0.5 vCPU, 1 GB", 28.9],
      ["Cloud Run 1 vCPU, 2 GB", 57.8],
      ["Cloud Run 4 vCPU, 8 GB", 231.3]
    ),
    eks: sized(
      ["cluster fee + 2\xD7 e2-medium", 121.9],
      ["cluster fee + 2\xD7 n2-standard-2", 214.8],
      ["cluster fee + 2\xD7 n2-standard-8", 640.2]
    ),
    ec2: sized(["e2-medium", 24.46], ["n2-standard-2", 70.9], ["n2-standard-8", 283.6]),
    mediaconvert: use({ perGB: 0.5 }),
    rds: sized(["db-g1-small", 25.55], ["2 vCPU, 7.5 GB", 98.6], ["8 vCPU, 30 GB", 394.5], 0.17),
    dynamo: use({ perMReq: 0.84, perGB: 0.18 }),
    redis: sized(["Basic 1 GB", 35.77], ["Basic 5 GB", 98.55], ["Standard 13 GB", 394.2]),
    s3: use({ perGB: 0.02, perMReq: 0.4 }),
    opensearch: sized(
      ["Elastic 1 node small", 30],
      ["Elastic 2 nodes", 100],
      ["Elastic 3 nodes large", 260],
      0.12
    ),
    redshift: use({ perGB: 0.0825 }),
    athena: use({ perGB: 0.0625 }),
    sqs: use({ perMReq: 0.08 }),
    sns: use({ perMReq: 0.08 }),
    eventbridge: use({ perMReq: 0.4 }),
    kinesis: use({ perMReq: 0.08 }),
    msk: sized(["3 vCPU", 220], ["6 vCPU", 450], ["24 vCPU", 1700], 0.1),
    firehose: use({ perMReq: 0.15 }),
    stepfn: use({ perMReq: 50 }),
    cognito: use({ perKUser: 5.5 }),
    secrets: use({ base: 0.3 }),
    cloudwatch: use({ base: 5, perMReq: 0.5 })
  },
  azure: {
    ...FREE,
    dns: use({ base: 0.5, perMReq: 0.4 }),
    cloudfront: use({ base: 35, perGBOut: 0.083, perMReq: 0.9 }),
    waf: use({ base: 10, perMReq: 0.6 }),
    alb: use({ base: 185, perGBOut: 8e-3 }),
    apigw: use({ perMReq: 4.2 }),
    ws: use({ base: 49, perMReq: 1 }),
    lambda: use({ perMReq: 1.8 }),
    ecs: sized(
      ["Container Apps 0.5 vCPU, 1 GB", 39.4],
      ["Container Apps 1 vCPU, 2 GB", 78.8],
      ["Container Apps 4 vCPU, 8 GB", 315.4]
    ),
    eks: sized(
      ["Standard tier + 2\xD7 B2s", 133.7],
      ["Standard tier + 2\xD7 D2s v5", 213.2],
      ["Standard tier + 2\xD7 D8s v5", 633.6]
    ),
    ec2: sized(["B2s", 30.37], ["D2s v5", 70.08], ["D8s v5", 280.32]),
    mediaconvert: use({ perGB: 0.5 }),
    rds: sized(["B1ms", 12.41], ["D2ds v5", 129.94], ["D8ds v5", 519.76], 0.115),
    dynamo: use({ perMReq: 0.45, perGB: 0.25 }),
    redis: sized(["C0 Basic", 16.06], ["C1 Standard", 101], ["C3 Standard", 402]),
    s3: use({ perGB: 0.018, perMReq: 0.4 }),
    opensearch: sized(["AI Search Basic", 73.73], ["AI Search S1", 245.28], ["AI Search S2", 981.12]),
    redshift: sized(["DW100c", 876], ["DW300c", 2628], ["DW1000c", 8760], 0.023),
    athena: use({ perGB: 0.05 }),
    sqs: use({ base: 9.81, perMReq: 0.8 }),
    sns: use({ perMReq: 0.6 }),
    eventbridge: use({ perMReq: 0.6 }),
    kinesis: use({ base: 21.9, perMReq: 0.028 }),
    msk: sized(["Event Hubs 1 TU", 21.9], ["Event Hubs 10 TU", 219], ["Event Hubs Premium 1 PU", 900], 0.1),
    firehose: use({ base: 73, perMReq: 0.15 }),
    stepfn: use({ perMReq: 125 }),
    cognito: use({ perKUser: 3.25 }),
    secrets: use({ base: 0.5 }),
    cloudwatch: use({ base: 5, perMReq: 2.3 })
  }
};
var isSized = (svc) => PRICES.aws[svc]?.kind === "sized";

// ../shared/src/file.ts
function toDrawingFile(els) {
  return JSON.stringify({ type: "excaliarch", version: 1, elements: els }, null, 2);
}
var MAX_ELEMENTS = 5e3;
var MAX_FILE_BYTES = 8 * 1024 * 1024;
var tooBig = `too big: the most is ${MAX_FILE_BYTES / 1024 / 1024} MB`;
var num = (v) => typeof v === "number" && Number.isFinite(v);
var str = (v) => typeof v === "string";
var COMMON = ["id", "t", "x", "y", "color", "g"];
var FIELDS = {
  svc: [...COMMON, "svc", "w", "h", "text", "o", "size", "tables", "api"],
  rect: [...COMMON, "w", "h", "text"],
  ellipse: [...COMMON, "w", "h", "text"],
  diamond: [...COMMON, "w", "h", "text"],
  table: [...COMMON, "w", "h", "text", "fields"],
  api: [...COMMON, "w", "h", "text", "api"],
  seq: [...COMMON, "w", "h", "text", "actors", "steps"],
  life: [...COMMON, "w", "h", "text"],
  node: [...COMMON, "node", "w", "h", "text", "sub", "body"],
  text: [...COMMON, "text"],
  draw: [...COMMON, "pts", "text"],
  arrow: [
    "id",
    "t",
    "a",
    "b",
    "text",
    "x1",
    "y1",
    "x2",
    "y2",
    "dash",
    "both",
    "card",
    "ly",
    "kind",
    "color",
    "g"
  ]
};
var NEEDS = {
  svc: ["x", "y", "w", "h", "svc", "text", "o"],
  rect: ["x", "y", "w", "h", "text"],
  ellipse: ["x", "y", "w", "h", "text"],
  diamond: ["x", "y", "w", "h", "text"],
  table: ["x", "y", "w", "h", "text", "fields"],
  api: ["x", "y", "w", "h", "text", "api"],
  seq: ["x", "y", "w", "h", "text", "actors", "steps"],
  life: ["x", "y", "w", "h", "text"],
  node: ["node", "x", "y", "w", "h", "text"],
  text: ["x", "y", "text"],
  draw: ["x", "y", "pts"],
  arrow: ["a", "b", "text"]
};
var NUMS = /* @__PURE__ */ new Set(["x", "y", "w", "h", "x1", "y1", "x2", "y2", "ly"]);
function problems(e, ids) {
  const out2 = [];
  const fields = FIELDS[e.t];
  if (!fields) return [`t is ${JSON.stringify(e.t)}; use one of ${Object.keys(FIELDS).join(", ")}`];
  for (const k2 of Object.keys(e)) if (!fields.includes(k2)) out2.push(`${k2} isn\u2019t a field of a ${e.t} element`);
  for (const k2 of NEEDS[e.t]) if (!(k2 in e)) out2.push(`${k2} is missing`);
  for (const k2 of Object.keys(e)) {
    const v = e[k2];
    if (NUMS.has(k2) && !num(v)) out2.push(`${k2} must be a number`);
    if ((k2 === "text" || k2 === "g") && !str(v)) out2.push(`${k2} must be a string`);
    if (k2 === "text" && str(v) && v.length > 400) out2.push("text is over 400 characters");
    if (k2 === "g" && str(v) && v.length > 40) out2.push("g is over 40 characters");
    if (k2 === "color" && !(str(v) && /^#[0-9a-f]{6}$/.test(v))) out2.push("color must look like #1971c2");
    if ((k2 === "dash" || k2 === "both") && typeof v !== "boolean") out2.push(`${k2} must be true or false`);
    if (k2 === "kind" && e.t === "arrow" && v !== "async" && v !== "reply")
      out2.push("kind must be async or reply");
    if (k2 === "card" && !CARDS.includes(v))
      out2.push(`card must be one of ${CARDS.join(", ")}`);
  }
  if (e.t === "table" && !(Array.isArray(e.fields) && e.fields.every((f) => str(f?.name) && str(f?.type))))
    out2.push("fields must be a list of {name, type}, with optional key (pk, fk, sk), ref and idx");
  if (e.t === "svc") {
    const svc = SVC[e.svc];
    if (!svc) out2.push(`svc ${JSON.stringify(e.svc)} isn\u2019t a known service`);
    if ("size" in e) {
      if (e.size !== "m" && e.size !== "l") out2.push('size must be "m" or "l" (leave it out for small)');
      else if (svc && !isSized(svc.id)) out2.push(`size isn\u2019t a setting of ${svc.name}: it\u2019s priced per use`);
    }
    const o = e.o;
    if (typeof o !== "object" || o === null || Array.isArray(o)) {
      if ("o" in e) out2.push('o must be an object of settings, like {"az": true}');
    } else if (svc) {
      const keys = optsFor(svc.id).map(([k2]) => k2);
      for (const [k2, v] of Object.entries(o)) {
        if (typeof v !== "boolean") out2.push(`o.${k2} must be true or false`);
        if (!keys.includes(k2))
          out2.push(`o.${k2} isn\u2019t a setting of ${svc.name}; it has ${keys.join(", ") || "none"}`);
      }
    }
    for (const k2 of ["tables", "api"])
      if (k2 in e && !Array.isArray(e[k2])) out2.push(`${k2} must be a list`);
    if (Array.isArray(e.tables))
      e.tables.forEach((t, i) => {
        if (!str(t?.name) || !Array.isArray(t?.fields) || !t.fields.every((f) => str(f?.name) && str(f?.type)))
          out2.push(`tables[${i}] needs a name and fields of {name, type}`);
      });
  }
  if (e.t === "api" && !Array.isArray(e.api)) out2.push("api must be a list");
  if (e.t === "node") {
    if (!kindOf(e.node))
      out2.push(`node ${JSON.stringify(e.node)} isn\u2019t a known shape, like flow.step`);
    if ("sub" in e && !(str(e.sub) && e.sub.length <= 200))
      out2.push("sub must be text, at most 200 characters");
    if ("body" in e && !(str(e.body) && e.body.length <= 2e3))
      out2.push("body must be text, at most 2000 characters");
  }
  if (e.t === "seq") {
    const actors = e.actors;
    if (!Array.isArray(actors) || !actors.every(str)) out2.push("actors must be a list of names");
    else if (!Array.isArray(e.steps)) out2.push("steps must be a list");
    else
      e.steps.forEach((s, i) => {
        const at = (n) => Number.isInteger(n) && n >= 0 && n < actors.length;
        if (!at(s?.from) || !at(s?.to) || !str(s?.text) || s?.kind !== void 0 && !["async", "reply"].includes(s.kind))
          out2.push(
            `steps[${i}] needs from and to (participant numbers from 0), text, and kind async or reply if any`
          );
      });
  }
  if ((e.t === "svc" || e.t === "api") && Array.isArray(e.api))
    e.api.forEach((a, i) => {
      if (!METHODS.includes(a?.method) || !["path", "req", "res", "note"].every((k2) => str(a?.[k2])) || a?.status !== void 0 && !str(a.status))
        out2.push(
          `api[${i}] needs method (${METHODS.join(", ")}), path, req, res and note (and status as text)`
        );
    });
  if (e.t === "draw" && !(Array.isArray(e.pts) && e.pts.every((p) => Array.isArray(p) && p.length === 2 && num(p[0]) && num(p[1]))))
    out2.push("pts must be a list of [x, y] points");
  if (e.t === "arrow")
    for (const [end, x, y] of [
      ["a", "x1", "y1"],
      ["b", "x2", "y2"]
    ]) {
      const v = e[end];
      if (v === null) {
        if (!num(e[x]) || !num(e[y])) out2.push(`${end} is null, so ${x} and ${y} are needed`);
      } else if (!str(v) || !ids.has(v)) out2.push(`${end} is ${JSON.stringify(v)}, which isn\u2019t an element id`);
    }
  return out2;
}
function checkDrawingFile(text) {
  if (text.length > MAX_FILE_BYTES) return { errors: [tooBig] };
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    return { errors: [`not JSON: ${err.message}`] };
  }
  const els = Array.isArray(data) ? data : data?.elements;
  if (!Array.isArray(els))
    return { errors: ['expected {"type": "excaliarch", "version": 1, "elements": [...]}'] };
  if (els.length > MAX_ELEMENTS) return { errors: [`${els.length} elements; the most is ${MAX_ELEMENTS}`] };
  const errors = [];
  const ids = /* @__PURE__ */ new Set();
  els.forEach((e, i) => {
    if (typeof e !== "object" || e === null || Array.isArray(e))
      return errors.push(`elements[${i}] isn\u2019t an object`);
    if (!str(e.id) || !e.id || e.id.length > 40)
      errors.push(`elements[${i}]: id must be a string of 1 to 40 characters`);
    else if (ids.has(e.id)) errors.push(`elements[${i}]: id ${JSON.stringify(e.id)} is used twice`);
    else ids.add(e.id);
  });
  els.forEach((e, i) => {
    if (typeof e !== "object" || e === null || Array.isArray(e)) return;
    const name = str(e.id) ? `elements[${i}] (${e.id})` : `elements[${i}]`;
    for (const p of problems(e, ids)) errors.push(`${name}: ${p}`);
  });
  return errors.length ? { errors } : { els };
}
var LINK = "#file=";
var b64 = (bytes) => {
  let bin = "";
  for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
var unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
var pack = (els) => new Response(
  new Blob([JSON.stringify(els)]).stream().pipeThrough(new CompressionStream("deflate-raw"))
).arrayBuffer();
async function unpack(bytes) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const parts = [];
  let size = 0;
  for (let r = await reader.read(); !r.done; r = await reader.read()) {
    size += r.value.length;
    if (size > MAX_FILE_BYTES) {
      await reader.cancel();
      return { errors: [`the drawing in this link is ${tooBig}`] };
    }
    parts.push(r.value);
  }
  return checkDrawingFile(await new Blob(parts).text());
}
async function toDrawingLink(els, origin = "https://www.excaliarch.com") {
  return `${origin}/${LINK}${b64(await pack(els))}`;
}
async function fromDrawingLink(hash) {
  if (!hash.startsWith(LINK)) return null;
  try {
    return await unpack(unb64(hash.slice(LINK.length)));
  } catch {
    return { errors: ["the link is damaged: copy the whole link"] };
  }
}
async function sealDrawing(els) {
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 128 }, true, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, await pack(els));
  return { box: { v: 1, iv: b64(iv), data: b64(data) }, key: b64(await crypto.subtle.exportKey("raw", key)) };
}
async function openSealed(box, key) {
  if (!key)
    return { errors: ["this link is missing its key: copy the whole link, including the part after #"] };
  try {
    const k2 = await crypto.subtle.importKey("raw", unb64(key), "AES-GCM", false, ["decrypt"]);
    const iv = unb64(box.iv);
    return await unpack(
      await crypto.subtle.decrypt({ name: "AES-GCM", iv }, k2, unb64(box.data))
    );
  } catch {
    return { errors: ["the link is damaged: copy the whole link"] };
  }
}
var keyFromHash = (hash) => hash.match(/^#k=([\w-]+)$/)?.[1] ?? "";
function outlineDrawing(els) {
  const label = (e) => {
    if (!e) return "?";
    if (e.t === "svc") return e.text || SVC[e.svc]?.name || e.svc;
    if (e.t === "arrow") return e.text || "arrow";
    return e.text ? JSON.stringify(e.text.split("\n")[0]) : e.t;
  };
  const byId = new Map(els.map((e) => [e.id, e]));
  const lines = [];
  const nodes = els.filter((e) => e.t === "node");
  const frames = nodes.filter((e) => kindOf(e.node)?.shape === "frame");
  const within = (e) => frames.filter((f) => f !== e && f.w * f.h > e.w * e.h && contents(f, [e]).length).sort((a, b) => a.w * a.h - b.w * b.h)[0];
  const svcs = els.filter((e) => e.t === "svc");
  if (svcs.length) lines.push("Services");
  for (const e of svcs) {
    const on = optsFor(e.svc).filter(([k2]) => e.o[k2]).map(([, t]) => t);
    const kind = e.text && e.text !== SVC[e.svc].name ? ` (${SVC[e.svc].name})` : "";
    const inside = within(e);
    lines.push(
      `  ${label(e)}${kind} [${e.id}]${inside ? ` in ${label(inside)}` : ""}${on.length ? `: ${on.join("; ")}` : ""}`
    );
    for (const t of e.tables ?? [])
      lines.push(
        `    table ${t.name}(${t.fields.map((f) => f.name + (f.key ? " " + f.key : "")).join(", ")})`
      );
    for (const a of e.api ?? []) lines.push(`    ${a.method} ${a.path}`);
  }
  if (nodes.length) lines.push("Shapes");
  for (const e of nodes) {
    const kind = kindOf(e.node)?.name ?? e.node;
    const inside = within(e);
    lines.push(
      `  ${kind}${e.text ? ` ${JSON.stringify(e.text)}` : ""} [${e.id}]${e.sub ? ` (${e.sub})` : ""}${inside ? ` in ${label(inside)}` : ""}`
    );
    for (const m of (e.body ?? "").split("\n").filter((l) => l.trim())) lines.push(`    ${m.trim()}`);
  }
  const arrows = els.filter((e) => e.t === "arrow");
  if (arrows.length) lines.push("Arrows");
  for (const e of arrows) {
    const end = (id) => id ? label(byId.get(id)) : "(loose end)";
    const how = [e.dash && "async", e.both && "both ways"].filter(Boolean).join(", ");
    lines.push(
      `  ${end(e.a)} ${e.both ? "\u2194" : "\u2192"} ${end(e.b)}${e.text ? `: ${e.text}` : ""}${how ? ` (${how})` : ""}`
    );
  }
  const rest = els.filter((e) => e.t !== "svc" && e.t !== "arrow" && e.t !== "draw" && e.t !== "node");
  if (rest.length) lines.push("Notes and shapes");
  for (const e of rest) lines.push(`  ${e.t} ${label(e)}`);
  const pens = els.filter((e) => e.t === "draw").length;
  if (pens) lines.push(`${pens} pen stroke${pens > 1 ? "s" : ""}`);
  return lines.join("\n") || "An empty drawing.";
}

// ../shared/src/review.ts
var NONE2 = { down: [], zone: false, spike: false };
function reviewDrawing(els) {
  const svcs = els.filter((e) => e.t === "svc");
  const name = (id) => {
    const e = svcs.find((s) => s.id === id);
    return e ? e.text || SVC[e.svc].name : id;
  };
  const base = simulate(els, NONE2);
  if (base.message) return base.message;
  const trip = (j) => `${name(j.from)} \u2192 ${name(j.to)}`;
  const out2 = ["Journeys (users to where their requests end up)"];
  for (const j of base.journeys) out2.push(`  ${trip(j)}`);
  const weak = failurePoints(els);
  out2.push("", "Single points of failure (one zone, and losing it breaks a journey)");
  out2.push(...weak.size ? [...weak].map((id) => `  ${name(id)}`) : ["  none"]);
  out2.push("", "If one service goes down");
  for (const s of svcs) {
    if (SVC[s.svc].roles.includes("client")) continue;
    const hit = simulate(els, { ...NONE2, down: [s.id] }, weak).journeys.filter((j) => j.result !== "ok");
    const by = (r) => hit.filter((j) => j.result === r).map(trip);
    const parts = ["broken", "slow", "delayed"].map((r) => [r, by(r)]).filter(([, list]) => list.length).map(([r, list]) => `${r}: ${list.join(", ")}`);
    out2.push(`  ${name(s.id)}: ${parts.join("; ") || "no journey affected"}`);
  }
  for (const [title, f] of [
    ["A zone outage", { ...NONE2, zone: true }],
    ["A traffic spike", { ...NONE2, spike: true }]
  ]) {
    const r = simulate(els, f, weak);
    out2.push("", title, ...r.summary.map((l) => `  ${l}`));
    const strained = Object.entries(r.nodes).filter(([, n]) => n.state === "strained");
    if (strained.length) out2.push(`  Overloaded: ${strained.map(([id]) => name(id)).join(", ")}`);
  }
  const idle = Object.entries(base.nodes).filter(([, n]) => n.state === "idle");
  if (idle.length) out2.push("", `Not on any user journey: ${idle.map(([id]) => name(id)).join(", ")}`);
  const trades = svcs.flatMap(
    (s) => optsFor(s.svc).filter(([k2]) => TRADE_OFFS.has(k2) && s.o[k2]).map(([, t]) => `${name(s.id)}: ${t}`)
  );
  if (trades.length)
    out2.push(
      "",
      "Trade-off settings switched on (right only for some problems)",
      ...trades.map((t) => `  ${t}`)
    );
  return out2.join("\n");
}

// ../shared/src/sequence.ts
var safe = (s) => s.replace(/\s*\n\s*/g, " ").replace(/[#;]/g, (c) => c === "#" ? "#35;" : "#59;").trim();
var ARROWS = { call: "->>", async: "-)", reply: "-->>" };
function freeForm(els) {
  const actors = els.flatMap((e) => e.t === "life" ? [e] : []).sort((a, b) => a.x - b.x);
  const at = new Map(actors.map((a, i) => [a.id, i]));
  const steps = els.flatMap(
    (e) => e.t === "arrow" && e.ly !== void 0 && at.has(e.a ?? "") && at.has(e.b ?? "") ? [{ e, y: actors[at.get(e.a)].y + e.ly }] : []
  ).sort((p, q2) => p.y - q2.y).map(({ e }) => ({ from: at.get(e.a), to: at.get(e.b), text: e.text, kind: e.kind }));
  return actors.length ? [{ text: "", actors: actors.map((a) => a.text), steps }] : [];
}
function toMermaid(els) {
  return [...els.flatMap((e) => e.t === "seq" ? [e] : []), ...freeForm(els)].map(
    (e) => [
      ...e.text.trim() ? [`%% ${safe(e.text)}`] : [],
      "sequenceDiagram",
      "  autonumber",
      ...e.actors.map((a, i) => `  participant P${i + 1} as ${safe(a) || `Participant ${i + 1}`}`),
      ...e.steps.map((s) => `  P${s.from + 1}${ARROWS[s.kind ?? "call"]}P${s.to + 1}: ${safe(s.text)}`),
      ""
    ].join("\n")
  ).join("\n");
}

// ../shared/src/mermaid.ts
function nodesToMermaid(els) {
  const nodes = els.filter((e) => e.t === "node" && !!kindOf(e.node));
  const family = (e) => e.node.split(".")[0];
  const blocks = [
    flowchart(
      nodes.filter((e) => !["state", "uml", "c4"].includes(family(e))),
      els
    ),
    states(
      nodes.filter((e) => family(e) === "state"),
      els
    ),
    classes(
      nodes.filter((e) => family(e) === "uml"),
      els
    ),
    c4(
      nodes.filter((e) => family(e) === "c4"),
      els
    )
  ];
  return blocks.filter(Boolean).join("\n");
}
var q = (s) => `"${s.replace(/#/g, "#35;").replace(/"/g, "#quot;").replace(/\s*\n\s*/g, "<br/>").trim()}"`;
var isFrame = (e) => e.t === "node" && kindOf(e.node)?.shape === "frame";
var area = (e) => e.w * e.h;
function parents(items, frames) {
  const parent = /* @__PURE__ */ new Map();
  for (const e of items) {
    const around = frames.filter((f) => f !== e && area(f) > area(e) && contents(f, [e]).length).sort((a, b) => area(a) - area(b))[0];
    if (around) parent.set(e.id, around.id);
  }
  return parent;
}
var linksIn = (els, ids) => els.filter((e) => e.t === "arrow" && !!e.a && !!e.b && ids.has(e.a) && ids.has(e.b));
var idsFor = (items) => new Map(items.map((e, i) => [e.id, `n${i + 1}`]));
function nest(items, parent, write) {
  const kids = (id) => items.filter((e) => parent.get(e.id) === id);
  const walk = (id) => kids(id).flatMap(
    (e) => write(
      e,
      walk(e.id).map((l) => "  " + l)
    )
  );
  return walk(void 0).map((l) => "  " + l);
}
var FLOW = {
  rect: ["[", "]"],
  round: ["(", ")"],
  pill: ["([", "])"],
  diamond: ["{", "}"],
  ellipse: ["((", "))"],
  circle: ["((", "))"],
  cylinder: ["[(", ")]"],
  parallelogram: ["[/", "/]"],
  hexagon: ["{{", "}}"],
  document: ["[", "]"],
  person: ["[", "]"],
  cloud: ["(", ")"],
  frame: ["[", "]"],
  dot: ["((", "))"],
  ring: ["(((", ")))"]
};
function flowchart(nodes, els) {
  if (!nodes.length) return "";
  const svcs = els.filter((e) => e.t === "svc");
  const items = [...nodes, ...svcs];
  const ids = idsFor(items);
  const parent = parents(items, nodes.filter(isFrame));
  const title = (e) => e.t === "svc" ? e.text || SVC[e.svc]?.name || e.svc : [e.text || (kindOf(e.node).shape === "dot" || kindOf(e.node).shape === "ring" ? " " : ""), e.sub].filter(Boolean).join("\n");
  const body = nest(items, parent, (e, inner) => {
    const id = ids.get(e.id);
    if (isFrame(e) || inner.length) return [`subgraph ${id} [${q(title(e))}]`, ...inner, "end"];
    const [open, close] = e.t === "svc" ? ["[", "]"] : FLOW[kindOf(e.node).shape];
    return [`${id}${open}${q(title(e) || " ")}${close}`];
  });
  const links = linksIn(els, ids).map((a) => {
    const line2 = (a.both ? "<" : "") + (a.dash ? "-.->" : "-->");
    return `  ${ids.get(a.a)} ${line2}${a.text.trim() ? `|${q(a.text)}|` : ""} ${ids.get(a.b)}`;
  });
  const xs = nodes.flatMap((e) => [e.x, e.x + e.w]), ys = nodes.flatMap((e) => [e.y, e.y + e.h]);
  const tall = Math.max(...ys) - Math.min(...ys) > Math.max(...xs) - Math.min(...xs);
  return [`flowchart ${tall ? "TD" : "LR"}`, ...body, ...links, ""].join("\n");
}
function states(nodes, els) {
  if (!nodes.length) return "";
  const ids = idsFor(nodes);
  const ref = (id) => {
    const shape = kindOf(nodes.find((e) => e.id === id).node).shape;
    return shape === "dot" || shape === "ring" ? "[*]" : ids.get(id);
  };
  const parent = parents(nodes, nodes.filter(isFrame));
  const body = nest(nodes, parent, (e, inner) => {
    const id = ids.get(e.id), shape = kindOf(e.node).shape;
    if (shape === "dot" || shape === "ring") return [];
    if (isFrame(e)) return [`state ${q(e.text || "Composite")} as ${id} {`, ...inner, "}"];
    if (shape === "diamond") return [`state ${id} <<choice>>`];
    return [`state ${q(e.text || "State")} as ${id}`, ...e.sub ? [`${id} : ${line(e.sub)}`] : []];
  });
  const links = linksIn(els, ids).map(
    (a) => `  ${ref(a.a)} --> ${ref(a.b)}${a.text.trim() ? ` : ${line(a.text)}` : ""}`
  );
  return ["stateDiagram-v2", ...body, ...links, ""].join("\n");
}
var line = (s) => s.replace(/\s*\n\s*/g, " ").replace(/[#;]/g, (c) => c === "#" ? "#35;" : "#59;").trim();
function classes(nodes, els) {
  if (!nodes.length) return "";
  const ids = idsFor(nodes);
  const out2 = ["classDiagram"];
  for (const e of nodes) {
    const id = ids.get(e.id);
    if (e.node === "uml.package") out2.push(`  %% package ${line(e.text)}`);
    else if (e.node === "uml.note") out2.push(`  note ${q(e.text)}`);
    else {
      const members = (e.body ?? "").split("\n").filter((l) => l.trim() && l.trim() !== "---");
      out2.push(`  class ${id}[${q(e.text || "Class")}]${members.length ? " {" : ""}`);
      if (members.length) out2.push(...members.map((m) => `    ${m.trim()}`), "  }");
      if (e.node === "uml.interface") out2.push(`  <<interface>> ${id}`);
      if (e.node === "uml.enum") out2.push(`  <<enumeration>> ${id}`);
    }
  }
  const real = new Map([...ids].filter(([id]) => !["uml.package", "uml.note"].includes(nodeOf(nodes, id))));
  for (const a of linksIn(els, real)) {
    const [from, to] = [real.get(a.a), real.get(a.b)];
    if (/extends|inherits/i.test(a.text)) out2.push(`  ${to} <|-- ${from}`);
    else if (/implements|realizes/i.test(a.text)) out2.push(`  ${to} <|.. ${from}`);
    else out2.push(`  ${from} ${a.dash ? "..>" : "-->"} ${to}${a.text.trim() ? ` : ${line(a.text)}` : ""}`);
  }
  return [...out2, ""].join("\n");
}
var nodeOf = (nodes, id) => nodes.find((e) => e.id === id).node;
function c4(nodes, els) {
  if (!nodes.length) return "";
  const ids = idsFor(nodes);
  const s = (t) => `"${t.replace(/"/g, "'").replace(/\s*\n\s*/g, " ").trim()}"`;
  const tech = (e) => (e.sub ?? "").replace(/^\[(?:[^:\]]*:\s*)?([^\]]*)\]$/, "$1").trim();
  const parent = parents(nodes, nodes.filter(isFrame));
  const MACRO = {
    "c4.person": "Person",
    "c4.system": "System",
    "c4.external": "System_Ext",
    "c4.container": "Container",
    "c4.db": "ContainerDb",
    "c4.component": "Component"
  };
  const body = nest(nodes, parent, (e, inner) => {
    const id = ids.get(e.id);
    if (isFrame(e)) return [`Boundary(${id}, ${s(e.text || "Boundary")}) {`, ...inner, "}"];
    const m = MACRO[e.node] ?? "System";
    const sub = tech(e);
    const known = /^\[?(Person|Software System|External System)\]?$/i.test(sub);
    return [
      m.startsWith("Container") || m === "Component" ? `${m}(${id}, ${s(e.text)}, ${s(sub === "database" ? "" : sub)})` : `${m}(${id}, ${s(e.text)}${sub && !known ? `, ${s(sub)}` : ""})`
    ];
  });
  const links = linksIn(els, ids).map((a) => `  Rel(${ids.get(a.a)}, ${ids.get(a.b)}, ${s(a.text)})`);
  const level = nodes.some((e) => e.node === "c4.component") ? "C4Component" : nodes.some((e) => e.node === "c4.container" || e.node === "c4.db") ? "C4Container" : "C4Context";
  return [level, ...body, ...links, ""].join("\n");
}

// ../shared/src/cost.ts
var DAYS = 30;
var COST_CATS = {
  edge: "Network and edge",
  compute: "Compute",
  data: "Databases",
  store: "Storage and analytics",
  msg: "Messaging",
  ops: "Operations",
  ext: "Outside services",
  other: "Other"
};
var COST_PROVIDERS = {
  aws: "AWS",
  gcp: "Google Cloud",
  azure: "Azure"
};
var money = (n) => n >= 10 || n === 0 ? `$${Math.round(n).toLocaleString("en-US")}` : `$${n.toFixed(2)}`;
var bigNum = (n) => n >= 1e9 ? `${+(n / 1e9).toPrecision(3)}B` : n >= 1e6 ? `${+(n / 1e6).toPrecision(3)}M` : n >= 1e3 ? `${+(n / 1e3).toPrecision(3)}k` : `${+n.toPrecision(2)}`;
var dataSize = (gb) => gb >= 1e3 ? `${+(gb / 1e3).toPrecision(3)} TB` : `${+gb.toPrecision(3)} GB`;
var TIER = { m: 1, l: 2 };
var cents = (n) => Math.round(n * 100) / 100;
var num2 = (n) => n >= 100 ? Math.round(n).toLocaleString("en-US") : String(+n.toPrecision(2));
var roles = (svc) => SVC[svc]?.roles ?? [];
function costOf(els, input) {
  const users = Math.max(0, input.users || 0) * (input.x10 ? 10 : 1);
  const gb = Math.max(0, input.storageGb || 0);
  const reqMonth = users * Math.max(0, input.reqPerUserDay ?? 10) * DAYS;
  const reqM = reqMonth / 1e6;
  const gbOut = users * Math.max(0, input.gbOutPerUser ?? 0.015);
  const table = PRICES[input.provider];
  const svcs = els.filter((e) => e.t === "svc");
  const lines = svcs.map((e) => {
    const row = table[e.svc];
    const known = !!SVC[e.svc];
    const name = e.text || (known ? nameOf(e.svc, input.provider) : e.svc);
    const at = (month, detail) => ({
      id: e.id,
      svc: e.svc,
      name,
      cat: SVC[e.svc]?.cat ?? "other",
      month: cents(month),
      detail
    });
    if (!row) return at(0, "no price yet");
    if (row.kind === "free") return at(0, row.why);
    if (row.kind === "sized") {
      const tier = row.tiers[TIER[e.size] ?? 0];
      const n = (e.o.auto ? input.x10 ? 3 : 2 : 1) * (e.o.az ? 2 : 1) + (e.o.rep ? 1 : 0);
      const why = [e.o.auto && "autoscaling", e.o.az && "2 zones", e.o.rep && "replica"].filter(Boolean);
      const store = (row.perGB ?? 0) * gb;
      return at(
        tier.month * n + store,
        `${tier.name}${n > 1 ? ` \xD7 ${n}` : ""}${why.length ? ` (${why.join(", ")})` : ""}${store ? `, ${num2(gb)} GB` : ""}`
      );
    }
    const parts = [
      [row.base ?? 0, "base"],
      [(row.perMReq ?? 0) * reqM, `${num2(reqM)}M requests`],
      [(row.perGB ?? 0) * gb, `${num2(gb)} GB stored`],
      [(row.perGBOut ?? 0) * gbOut, `${num2(gbOut)} GB out`],
      [(row.perKUser ?? 0) * users / 1e3, `${num2(users)} users`]
    ];
    const used = parts.filter(([m]) => m > 0);
    return at(
      used.reduce((s, [m]) => s + m, 0),
      used.map(([, d]) => d).join(", ") || "no traffic"
    );
  });
  if (svcs.length && gbOut > 0 && !svcs.some((e) => roles(e.svc).includes("cdn")))
    lines.push({
      id: "egress",
      svc: "",
      name: "Data out to the internet",
      cat: "edge",
      month: cents(gbOut * EGRESS[input.provider]),
      detail: `${num2(gbOut)} GB at $${EGRESS[input.provider]}/GB`
    });
  lines.sort((a, b) => b.month - a.month);
  const byCat = /* @__PURE__ */ new Map();
  for (const l of lines) byCat.set(l.cat, cents((byCat.get(l.cat) ?? 0) + l.month));
  return {
    total: cents(lines.reduce((s, l) => s + l.month, 0)),
    lines,
    byCat: [...byCat].filter(([, m]) => m > 0).sort((a, b) => b[1] - a[1]),
    traffic: { reqMonth, perSecond: reqMonth / (DAYS * 86400), gbOut },
    top: lines.filter((l) => l.month > 0).slice(0, 3).map((l) => ({
      id: l.id,
      tip: tipFor(
        l,
        svcs.find((e) => e.id === l.id),
        svcs
      )
    }))
  };
}
function tipFor(l, e, all) {
  if (l.id === "egress")
    return "Put a CDN in front: data out costs less per GB and fewer requests reach your servers.";
  const r = roles(l.svc);
  const has = (role) => all.some((x) => roles(x.svc).includes(role));
  if (r.includes("rdb"))
    return e?.o.rep || has("cache") ? "Reserved instances cut a steady database bill by about 40%." : "Add a cache or read replicas before moving the database up a size.";
  if (r.includes("auth"))
    return "Sign-in is priced per monthly user: compare providers, or check how many users really sign in.";
  if (r.includes("cache")) return "Keep only hot keys with a TTL; a smaller node is often enough.";
  if (r.includes("fn") || l.svc === "apigw")
    return "At steady high traffic, containers can cost less than paying per request.";
  if (r.includes("compute"))
    return e?.o.auto ? "A savings plan or reserved capacity cuts always-on compute by about 30\u201340%." : "Turn on autoscaling and run a smaller size, so you pay for busy hours only.";
  if (r.includes("warehouse") || r.includes("search"))
    return "Start on a smaller size and scale up when queries need it.";
  if (r.includes("stream")) return "For low traffic, an on-demand stream costs less than running brokers.";
  if (r.includes("cdn")) return "Cache longer and compress responses to send fewer GB.";
  return "Check this needs to be this big, or whether a cheaper service does the job.";
}
var perUser = (gb) => gb >= 1 ? `${+gb.toPrecision(3)} GB` : `${+(gb * 1e3).toPrecision(3)} MB`;
function describeCost(els, input) {
  const r = costOf(els, input);
  const t = r.traffic;
  const users = Math.max(0, input.users || 0) * (input.x10 ? 10 : 1);
  const out2 = [
    `Estimated cost on ${COST_PROVIDERS[input.provider]}: about ${money(r.total)} a month`,
    `Traffic: ${users.toLocaleString("en-US")} users a month, ${input.reqPerUserDay ?? 10} requests a day each, ${perUser(input.gbOutPerUser ?? 0.015)} out each \u2192 ${bigNum(t.reqMonth)} requests a month (${bigNum(t.perSecond)} a second), ${dataSize(t.gbOut)} sent`,
    `Data stored: ${input.storageGb} GB in each storage service`
  ];
  if (!r.lines.length) return [...out2, "", "No services on the board yet."].join("\n");
  out2.push("", "By category", ...r.byCat.map(([c, m]) => `  ${(COST_CATS[c] ?? c).padEnd(22)} ${money(m)}`));
  out2.push(
    "",
    "By service",
    ...r.lines.map(
      (l) => `  ${money(l.month).padStart(8)}  ${l.name}${l.svc ? ` (${l.svc})` : ""}: ${l.detail}`
    )
  );
  if (r.top.length)
    out2.push(
      "",
      "Biggest costs and what would cut them",
      ...r.top.map((x) => `  - ${r.lines.find((l) => l.id === x.id).name}: ${x.tip}`)
    );
  out2.push(
    "",
    `Estimate only: list prices from ${PRICES_DATE}, one region, on demand, no free tiers, discounts or tax. Sized services use their "size" (small if absent); "az" doubles one, "rep" adds an instance, "auto" counts two.`
  );
  return out2.join("\n");
}

// scripts/excaliarch.ts
var SITE = (process.env.EXCALIARCH_URL ?? "https://www.excaliarch.com").replace(/\/$/, "");
var MADE = join(process.env.EXCALIARCH_HOME ?? join(homedir(), ".excaliarch"), "links.json");
var args = process.argv.slice(2);
var local = args.includes("--local");
var opts = /* @__PURE__ */ new Map();
var pos = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--local") continue;
  if (args[i].startsWith("--")) opts.set(args[i].slice(2), args[++i] ?? "");
  else pos.push(args[i]);
}
var [cmd, file, out] = pos;
if (!["check", "show", "review", "mermaid", "cost", "link", "pull"].includes(cmd) || !file) {
  console.error(
    "usage: excaliarch.mjs check|show|review|mermaid|link [--local] <file.excaliarch>\n       excaliarch.mjs cost <file.excaliarch> [--provider aws|gcp|azure] [--users N] [--requests N] [--out-mb N] [--storage GB]\n       excaliarch.mjs pull <link or file> [out.excaliarch]"
  );
  process.exit(2);
}
function numOpt(name, fallback) {
  if (!opts.has(name)) return fallback;
  const n = Number(opts.get(name));
  if (!Number.isFinite(n) || n < 0) {
    console.error(`--${name} must be a number of 0 or more`);
    process.exit(2);
  }
  return n;
}
var result = cmd === "pull" ? await pull(file) : checkDrawingFile(readFileSync(file, "utf8"));
if (result.errors) {
  const n = result.errors.length;
  console.error(cmd === "pull" ? `Couldn\u2019t pull ${file}:` : `${file} has ${n} mistake${n > 1 ? "s" : ""}:`);
  for (const e of result.errors) console.error(`- ${e}`);
  process.exit(1);
}
if (cmd === "check") console.log(`OK: ${result.els.length} elements`);
if (cmd === "show") console.log(outlineDrawing(result.els));
if (cmd === "review") console.log(reviewDrawing(result.els));
if (cmd === "cost") {
  const provider = opts.get("provider") ?? "aws";
  if (provider !== "aws" && provider !== "gcp" && provider !== "azure") {
    console.error("--provider must be aws, gcp or azure");
    process.exit(2);
  }
  console.log(
    describeCost(result.els, {
      provider,
      users: numOpt("users", 1e5),
      reqPerUserDay: numOpt("requests", 10),
      gbOutPerUser: numOpt("out-mb", 15) / 1e3,
      storageGb: numOpt("storage", 50)
    })
  );
}
if (cmd === "mermaid")
  console.log(
    [toMermaid(result.els), nodesToMermaid(result.els)].filter(Boolean).join("\n") || 'Nothing to write as Mermaid: it covers sequence diagrams and diagram library shapes (t: "node").'
  );
if (cmd === "pull") {
  const to = out ?? "design.excaliarch";
  writeFileSync(to, toDrawingFile(result.els));
  console.log(`Saved ${result.els.length} elements to ${to}

${outlineDrawing(result.els)}`);
}
if (cmd === "link")
  console.log(local ? await toDrawingLink(result.els, SITE) : await shortLink(result.els, file));
function readMade() {
  try {
    return JSON.parse(readFileSync(MADE, "utf8"));
  } catch {
    return {};
  }
}
async function replaceLink(from, id, token) {
  const made = readMade();
  const key = resolve(from);
  const old = made[key];
  if (old && old.site === SITE && old.id !== id) {
    const res = await fetch(`${SITE}/api/shares/${old.id}`, {
      method: "DELETE",
      headers: { "x-share-token": old.token }
    }).catch(() => null);
    if (res && (res.ok || res.status === 404))
      console.error(
        `The previous link for this file no longer works (${SITE}/o/${old.id}); share this one instead.`
      );
  }
  if (!token) return;
  made[key] = { site: SITE, id, token };
  mkdirSync(join(MADE, ".."), { recursive: true });
  writeFileSync(MADE, JSON.stringify(made, null, 2), { mode: 384 });
}
async function shortLink(els, from) {
  const sealed = await sealDrawing(els);
  try {
    const res = await fetch(`${SITE}/api/shares`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      // Encrypted here: the site stores only ciphertext, and the key stays in the link's hash.
      body: JSON.stringify({ box: sealed.box })
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok && body.id) {
      await replaceLink(from, body.id, body.token);
      return `${SITE}/o/${body.id}#k=${sealed.key}`;
    }
    console.error(`Couldn\u2019t make a short link (${body.message ?? res.status}); here is a long one instead.`);
  } catch (err) {
    console.error(`Couldn\u2019t reach ${SITE} (${err.message}); here is a long link instead.`);
  }
  return toDrawingLink(els, SITE);
}
async function pull(from) {
  if (existsSync(from)) return checkDrawingFile(readFileSync(from, "utf8"));
  let url;
  try {
    url = new URL(from);
  } catch {
    return { errors: [`${from} isn\u2019t a file or an Excaliarch link`] };
  }
  const packed = await fromDrawingLink(url.hash);
  if (packed) return packed;
  const host = (h) => h.replace(/^www\./, "");
  const site = new URL(SITE);
  if (host(url.hostname) !== host(site.hostname) || url.protocol !== site.protocol)
    return { errors: [`${from}: pull only reads links from ${site.origin}`] };
  const id = url.pathname.match(/^\/(?:o|s|embed)\/([\w-]{12})$/)?.[1];
  if (!id) return { errors: [`${from} isn\u2019t an Excaliarch link: expected /o/\u2026, /s/\u2026, /embed/\u2026 or #file=\u2026`] };
  try {
    const res = await fetch(`${SITE}/api/shares/${id}`);
    if (res.status === 404) return { errors: ["no drawing has that link: check it was copied whole"] };
    if (res.status === 410) return { errors: ["this link has expired: ask for a new one"] };
    if (!res.ok) return { errors: [`${url.origin} answered ${res.status}`] };
    const got = await res.json();
    return got.box ? openSealed(got.box, keyFromHash(url.hash)) : checkDrawingFile(JSON.stringify(got.els));
  } catch (err) {
    return { errors: [`couldn\u2019t reach ${url.origin}: ${err.message}`] };
  }
}
