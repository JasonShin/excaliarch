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
  Object.entries(S).map(([id, [name, cat, roles, about]]) => [
    id,
    { id, name, cat, roles: roles.split(" "), about }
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
  const a = (k, t) => o.push([k, t]);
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
  const ends = (n) => fwd.get(n.id).every((m) => fwdReaches(m, n.id));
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
      const hit = down(n) && !is(n, "cache") ? n : downAuth(n);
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
    const got = (list) => list.some((n) => n.id === d.id && !down(n));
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
  svc: [...COMMON, "svc", "w", "h", "text", "o", "tables", "api"],
  rect: [...COMMON, "w", "h", "text"],
  ellipse: [...COMMON, "w", "h", "text"],
  diamond: [...COMMON, "w", "h", "text"],
  table: [...COMMON, "w", "h", "text", "fields"],
  api: [...COMMON, "w", "h", "text", "api"],
  seq: [...COMMON, "w", "h", "text", "actors", "steps"],
  life: [...COMMON, "w", "h", "text"],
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
  text: ["x", "y", "text"],
  draw: ["x", "y", "pts"],
  arrow: ["a", "b", "text"]
};
var NUMS = /* @__PURE__ */ new Set(["x", "y", "w", "h", "x1", "y1", "x2", "y2", "ly"]);
function problems(e, ids) {
  const out2 = [];
  const fields = FIELDS[e.t];
  if (!fields) return [`t is ${JSON.stringify(e.t)}; use one of ${Object.keys(FIELDS).join(", ")}`];
  for (const k of Object.keys(e)) if (!fields.includes(k)) out2.push(`${k} isn\u2019t a field of a ${e.t} element`);
  for (const k of NEEDS[e.t]) if (!(k in e)) out2.push(`${k} is missing`);
  for (const k of Object.keys(e)) {
    const v = e[k];
    if (NUMS.has(k) && !num(v)) out2.push(`${k} must be a number`);
    if ((k === "text" || k === "g") && !str(v)) out2.push(`${k} must be a string`);
    if (k === "text" && str(v) && v.length > 400) out2.push("text is over 400 characters");
    if (k === "g" && str(v) && v.length > 40) out2.push("g is over 40 characters");
    if (k === "color" && !(str(v) && /^#[0-9a-f]{6}$/.test(v))) out2.push("color must look like #1971c2");
    if ((k === "dash" || k === "both") && typeof v !== "boolean") out2.push(`${k} must be true or false`);
    if (k === "kind" && e.t === "arrow" && v !== "async" && v !== "reply")
      out2.push("kind must be async or reply");
    if (k === "card" && !CARDS.includes(v))
      out2.push(`card must be one of ${CARDS.join(", ")}`);
  }
  if (e.t === "table" && !(Array.isArray(e.fields) && e.fields.every((f) => str(f?.name) && str(f?.type))))
    out2.push("fields must be a list of {name, type}, with optional key (pk, fk, sk), ref and idx");
  if (e.t === "svc") {
    const svc = SVC[e.svc];
    if (!svc) out2.push(`svc ${JSON.stringify(e.svc)} isn\u2019t a known service`);
    const o = e.o;
    if (typeof o !== "object" || o === null || Array.isArray(o)) {
      if ("o" in e) out2.push('o must be an object of settings, like {"az": true}');
    } else if (svc) {
      const keys = optsFor(svc.id).map(([k]) => k);
      for (const [k, v] of Object.entries(o)) {
        if (typeof v !== "boolean") out2.push(`o.${k} must be true or false`);
        if (!keys.includes(k))
          out2.push(`o.${k} isn\u2019t a setting of ${svc.name}; it has ${keys.join(", ") || "none"}`);
      }
    }
    for (const k of ["tables", "api"])
      if (k in e && !Array.isArray(e[k])) out2.push(`${k} must be a list`);
    if (Array.isArray(e.tables))
      e.tables.forEach((t, i) => {
        if (!str(t?.name) || !Array.isArray(t?.fields) || !t.fields.every((f) => str(f?.name) && str(f?.type)))
          out2.push(`tables[${i}] needs a name and fields of {name, type}`);
      });
  }
  if (e.t === "api" && !Array.isArray(e.api)) out2.push("api must be a list");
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
      if (!METHODS.includes(a?.method) || !["path", "req", "res", "note"].every((k) => str(a?.[k])) || a?.status !== void 0 && !str(a.status))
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
    const k = await crypto.subtle.importKey("raw", unb64(key), "AES-GCM", false, ["decrypt"]);
    const iv = unb64(box.iv);
    return await unpack(
      await crypto.subtle.decrypt({ name: "AES-GCM", iv }, k, unb64(box.data))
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
  const svcs = els.filter((e) => e.t === "svc");
  if (svcs.length) lines.push("Services");
  for (const e of svcs) {
    const on = optsFor(e.svc).filter(([k]) => e.o[k]).map(([, t]) => t);
    const kind = e.text && e.text !== SVC[e.svc].name ? ` (${SVC[e.svc].name})` : "";
    lines.push(`  ${label(e)}${kind} [${e.id}]${on.length ? `: ${on.join("; ")}` : ""}`);
    for (const t of e.tables ?? [])
      lines.push(
        `    table ${t.name}(${t.fields.map((f) => f.name + (f.key ? " " + f.key : "")).join(", ")})`
      );
    for (const a of e.api ?? []) lines.push(`    ${a.method} ${a.path}`);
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
  const rest = els.filter((e) => e.t !== "svc" && e.t !== "arrow" && e.t !== "draw");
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
    (s) => optsFor(s.svc).filter(([k]) => TRADE_OFFS.has(k) && s.o[k]).map(([, t]) => `${name(s.id)}: ${t}`)
  );
  if (trades.length)
    out2.push(
      "",
      "Trade-off settings switched on (right only for some problems)",
      ...trades.map((t) => `  ${t}`)
    );
  return out2.join("\n");
}

// scripts/excaliarch.ts
var SITE = (process.env.EXCALIARCH_URL ?? "https://www.excaliarch.com").replace(/\/$/, "");
var MADE = join(process.env.EXCALIARCH_HOME ?? join(homedir(), ".excaliarch"), "links.json");
var args = process.argv.slice(2);
var local = args.includes("--local");
var [cmd, file, out] = args.filter((a) => a !== "--local");
if (!["check", "show", "review", "link", "pull"].includes(cmd) || !file) {
  console.error(
    "usage: excaliarch.mjs check|show|review|link [--local] <file.excaliarch>\n       excaliarch.mjs pull <link or file> [out.excaliarch]"
  );
  process.exit(2);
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
