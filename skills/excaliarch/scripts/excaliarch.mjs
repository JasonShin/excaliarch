#!/usr/bin/env node
// Generated from the Excaliarch app (npm run skill -w server). Checks, shows and links .excaliarch files.

// scripts/excaliarch.ts
import { readFileSync } from "node:fs";

// ../shared/src/types.ts
var METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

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

// ../shared/src/file.ts
var MAX_ELEMENTS = 5e3;
var num = (v) => typeof v === "number" && Number.isFinite(v);
var str = (v) => typeof v === "string";
var COMMON = ["id", "t", "x", "y", "color", "g"];
var FIELDS = {
  svc: [...COMMON, "svc", "w", "h", "text", "o", "tables", "api"],
  rect: [...COMMON, "w", "h", "text"],
  ellipse: [...COMMON, "w", "h", "text"],
  diamond: [...COMMON, "w", "h", "text"],
  text: [...COMMON, "text"],
  draw: [...COMMON, "pts", "text"],
  arrow: ["id", "t", "a", "b", "text", "x1", "y1", "x2", "y2", "dash", "both", "color", "g"]
};
var NEEDS = {
  svc: ["x", "y", "w", "h", "svc", "text", "o"],
  rect: ["x", "y", "w", "h", "text"],
  ellipse: ["x", "y", "w", "h", "text"],
  diamond: ["x", "y", "w", "h", "text"],
  text: ["x", "y", "text"],
  draw: ["x", "y", "pts"],
  arrow: ["a", "b", "text"]
};
var NUMS = /* @__PURE__ */ new Set(["x", "y", "w", "h", "x1", "y1", "x2", "y2"]);
function problems(e, ids) {
  const out = [];
  const fields = FIELDS[e.t];
  if (!fields) return [`t is ${JSON.stringify(e.t)}; use one of ${Object.keys(FIELDS).join(", ")}`];
  for (const k of Object.keys(e)) if (!fields.includes(k)) out.push(`${k} isn\u2019t a field of a ${e.t} element`);
  for (const k of NEEDS[e.t]) if (!(k in e)) out.push(`${k} is missing`);
  for (const k of Object.keys(e)) {
    const v = e[k];
    if (NUMS.has(k) && !num(v)) out.push(`${k} must be a number`);
    if ((k === "text" || k === "g") && !str(v)) out.push(`${k} must be a string`);
    if (k === "text" && str(v) && v.length > 400) out.push("text is over 400 characters");
    if (k === "g" && str(v) && v.length > 40) out.push("g is over 40 characters");
    if (k === "color" && !(str(v) && /^#[0-9a-f]{6}$/.test(v))) out.push("color must look like #1971c2");
    if ((k === "dash" || k === "both") && typeof v !== "boolean") out.push(`${k} must be true or false`);
  }
  if (e.t === "svc") {
    const svc = SVC[e.svc];
    if (!svc) out.push(`svc ${JSON.stringify(e.svc)} isn\u2019t a known service`);
    const o = e.o;
    if (typeof o !== "object" || o === null || Array.isArray(o)) {
      if ("o" in e) out.push('o must be an object of settings, like {"az": true}');
    } else if (svc) {
      const keys = optsFor(svc.id).map(([k]) => k);
      for (const [k, v] of Object.entries(o)) {
        if (typeof v !== "boolean") out.push(`o.${k} must be true or false`);
        if (!keys.includes(k))
          out.push(`o.${k} isn\u2019t a setting of ${svc.name}; it has ${keys.join(", ") || "none"}`);
      }
    }
    for (const k of ["tables", "api"])
      if (k in e && !Array.isArray(e[k])) out.push(`${k} must be a list`);
    if (Array.isArray(e.tables))
      e.tables.forEach((t, i) => {
        if (!str(t?.name) || !Array.isArray(t?.fields) || !t.fields.every((f) => str(f?.name) && str(f?.type)))
          out.push(`tables[${i}] needs a name and fields of {name, type}`);
      });
    if (Array.isArray(e.api))
      e.api.forEach((a, i) => {
        if (!METHODS.includes(a?.method) || !["path", "req", "res", "note"].every((k) => str(a?.[k])))
          out.push(`api[${i}] needs method (${METHODS.join(", ")}), path, req, res and note`);
      });
  }
  if (e.t === "draw" && !(Array.isArray(e.pts) && e.pts.every((p) => Array.isArray(p) && p.length === 2 && num(p[0]) && num(p[1]))))
    out.push("pts must be a list of [x, y] points");
  if (e.t === "arrow")
    for (const [end, x, y] of [
      ["a", "x1", "y1"],
      ["b", "x2", "y2"]
    ]) {
      const v = e[end];
      if (v === null) {
        if (!num(e[x]) || !num(e[y])) out.push(`${end} is null, so ${x} and ${y} are needed`);
      } else if (!str(v) || !ids.has(v)) out.push(`${end} is ${JSON.stringify(v)}, which isn\u2019t an element id`);
    }
  return out;
}
function checkDrawingFile(text) {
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
async function toDrawingLink(els, origin = "https://www.excaliarch.com") {
  const packed = await new Response(
    new Blob([JSON.stringify(els)]).stream().pipeThrough(new CompressionStream("deflate-raw"))
  ).arrayBuffer();
  let bin = "";
  for (const b of new Uint8Array(packed)) bin += String.fromCharCode(b);
  return `${origin}/${LINK}${btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}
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

// scripts/excaliarch.ts
var SITE = (process.env.EXCALIARCH_URL ?? "https://www.excaliarch.com").replace(/\/$/, "");
var args = process.argv.slice(2);
var local = args.includes("--local");
var [cmd, file] = args.filter((a) => a !== "--local");
if (!["check", "show", "link"].includes(cmd) || !file) {
  console.error("usage: excaliarch.mjs check|show|link [--local] <file.excaliarch>");
  process.exit(2);
}
var result = checkDrawingFile(readFileSync(file, "utf8"));
if (result.errors) {
  console.error(`${file} has ${result.errors.length} mistake${result.errors.length > 1 ? "s" : ""}:`);
  for (const e of result.errors) console.error(`- ${e}`);
  process.exit(1);
}
if (cmd === "check") console.log(`OK: ${result.els.length} elements`);
if (cmd === "show") console.log(outlineDrawing(result.els));
if (cmd === "link") console.log(local ? await toDrawingLink(result.els, SITE) : await shortLink(result.els));
async function shortLink(els) {
  try {
    const res = await fetch(`${SITE}/api/shares`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ els })
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok && body.id) return `${SITE}/o/${body.id}`;
    console.error(`Couldn\u2019t make a short link (${body.message ?? res.status}); here is a long one instead.`);
  } catch (err) {
    console.error(`Couldn\u2019t reach ${SITE} (${err.message}); here is a long link instead.`);
  }
  return toDrawingLink(els, SITE);
}
