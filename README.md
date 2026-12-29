<p align="center"><a href="https://www.excaliarch.com"><img src="banner.svg" alt="Excaliarch" width="400"></a></p>

# Excaliarch challenges

The system design challenges played on [excaliarch.com](https://www.excaliarch.com). Each challenge is one YAML file: the brief a student reads, the questions they can ask, and how their whiteboard design is scored. People and AI tools can read and write them without touching app code.

Everything here is public, answers included. Reading an answer before you try only cheats yourself.

## Files

- `index.yaml`: the order challenges appear on the path, easiest first. Every challenge file must be listed.
- `<id>.yaml`: one challenge. The file name is its id and its address: `short-links.yaml` → `/practice/short-links`.

## A challenge, top to bottom

```yaml
name: URL shortener
level: Beginner            # shown on the card
minutes: 25                # default time limit
blurb: Turn long links into short codes and redirect people fast.
maxServices: 12            # more services than this loses points

functional:                # what it must do
  - Create a short code for a long URL
nonFunctional:             # how well: scale, speed, limits
  - 100 million new links a month

estimates:                 # back-of-envelope sums the student fills in
  - question: New links per second, on average
    unit: links/s
    answer: 38.6           # a student answer from half to double this counts
    working: 100M ÷ 2.6M seconds in a month

questions:                 # clarifying questions and the interviewer's answers
  - question: How long do links live?
    keywords: expir|live|ttl   # words that match a typed question (a regular expression)
    answer: Five years by default.

rules:                     # how a design is scored
  - area: fit              # fit | scale | rely | secure | clarity
    points: 4
    rule: A service writes links to a durable database
    check: path(client, compute, db)
    fix: Connect users → an entry point → compute → DynamoDB or RDS.

wrongSettings:             # optional: settings that lose points here
  - setting: fifo
    area: scale
    points: 2
    rule: Jobs aren’t forced into order
    fix: Jobs don’t depend on each other, and FIFO caps throughput.

reference:                 # one good answer; it must score 100
  services:
    u: { service: client, at: [0, 1] }
    app: { service: lambda, at: [3, 1], label: Link service }
    db: { service: dynamo, at: [4, 0], label: Links by code, without: [ttl] }
  arrows:
    - u > app: open link   # from > to: label. Arrows point from caller to receiver.
    - app > db: read, write
  guided: [u, app]         # what the Guided level starts with; the gaps are the lesson
```

Every app-wide rule (users reach the system through an entry point, auth, rate limits, and so on) is applied to every challenge already. `rules` are only what's special about this one.

## Checks

A `check` reads the student's drawing as services joined by arrows. Services are matched by **role** (below), so `db` accepts DynamoDB or RDS.

| Check | True when |
|---|---|
| `path(client, compute, db)` | a route of arrows visits those roles in that order, with anything in between |
| `direct(client, cdn)` | one arrow goes straight from the first role to the second |
| `has(cache)` | the drawing has that role |
| `count(compute) >= 3` | how many services have that role; also `>`, `<=`, `<`, `==` |

- `a|b` means either role: `path(client, queue|stream, compute)`.
- `role[setting]` only counts services with that setting turned on: `has(kv[ttl])`, `path(compute[idem], psp)`. In `path`, only the first role can have one.
- Join checks with `and` and `or`, and group them with brackets: `has(kv) and (has(cache) or count(fn) >= 2)`.

### Roles

| Role | Services |
|---|---|
| `client` | client (Users) |
| `edge` | alb, apigw, ws |
| `cdn` | cloudfront |
| `waf` | waf |
| `dns` | dns |
| `auth` | cognito |
| `compute` | lambda, ecs, eks, ec2, stepfn |
| `fn` | lambda, stepfn |
| `workflow` | stepfn |
| `transcode` | mediaconvert |
| `db` | rds, dynamo |
| `rdb` | rds |
| `kv` | dynamo |
| `cache` | redis |
| `object` | s3 |
| `search` | opensearch |
| `warehouse` | redshift, athena |
| `async` | sqs, sns, eventbridge, kinesis, msk |
| `queue` | sqs |
| `stream` | kinesis, msk |
| `pubsub` | sns, eventbridge |
| `deliver` | firehose |
| `ws` | ws |
| `push` | push |
| `psp` | psp (payment provider) |
| `third` | thirdparty |
| `secrets` | secrets |
| `obs` | cloudwatch |

### Settings

`auth` checks auth tokens · `auto` scales out automatically · `az` replica in another zone · `dlq` failed records kept aside · `fifo` FIFO ordering · `idem` idempotent handlers · `life` lifecycle to cheaper storage · `part` high-cardinality partition key · `pool` functions pool database connections · `priv` block public access · `rate` rate limits callers · `rep` read replicas · `ttl` entries expire.

Trade-offs, off unless you turn them on: `cors`, `long` (15-minute timeout), `prov` (provisioned capacity), `pub`, `rcache`, `retry`, `sticky`, `strong` (strongly consistent reads), `wb`.

In `reference`, each service starts with every setting it has except the trade-offs. Use `with: [...]` to turn trade-offs on and `without: [...]` to turn settings off.

## Adding a challenge

1. Copy a challenge close to yours, rename it, and add its id to `index.yaml`.
2. Write the brief, estimates and questions first, then the reference design, then rules that the reference passes and a weaker design fails.
3. Run the tests from the app (`npm test`). They check that every file loads, every reference scores 100, and each scripted question gets its own answer. A mistake names the file and the field, e.g. `short-links.yaml: rules[0].check: unknown role "dbs"`.
4. Open a pull request saying what the challenge teaches.

## Lessons

`lessons/` holds the courses on excaliarch.com/courses. `lessons/index.yaml` lists the modules and every lesson's id and title; a lesson with a file (`lessons/<id>.yaml`) is playable, the rest show as coming soon.

A lesson, top to bottom:

```yaml
title: The web request lifecycle
summary: One line under the title.
minutes: 8
level: Beginner
challenge: short-links          # optional: the "Try a challenge" link at the end
learn:                          # "You'll learn": ticked once the step `at` is reached
  - { text: What DNS does, at: dns }
metrics:                        # optional chips above the scene
  - { id: dns, label: DNS lookup, unit: ms }
total: true                     # optional: add a Total chip
nodes:                          # the scene: icon is a service id, at is [column, row]
  you: { icon: client, at: [0, 1], label: you }
  dns: { icon: dns, at: [1.2, 0], label: DNS resolver }
steps:
  - id: dns
    label: Find the server      # short name on the timeline
    tag: Problem                # optional chip
    title: Turn the name into an address
    text: |
      Paragraphs, separated by a blank line.
    idea: The key idea, one or two sentences.
    show: [you, dns]            # optional: nodes on screen (default: as before)
    focus: dns                  # optional: highlight one node
    flows:                      # packets, played in order: request, response or handshake
      - { from: you, to: dns, kind: request, label: where is shop.example? }
    metrics: { dns: 20 }        # chip values from this step on
    quiz: ...                   # optional, see below
```

Quizzes are scored by fixed rules, and every one has `question` and `explain`:

- `predict`: a slider. `min`, `max`, `step`, `unit`, `answer`, and `within` (how close counts).
- `culprit`: tap the scene. `answer` is a node id.
- `order`: `items`, in the right order; they're shown shuffled.
- `choice`: `options`, and `answer` as the index of the right one.
- `breaks`: like `choice`, plus `design`: a challenge id whose reference design opens in the traffic simulation.

Quote text that contains `: ` or, inside `{ }`, a comma. Unknown fields are refused, so a typo fails with the file and field named.

## Agent skill: draw diagrams with Claude, Cursor or Codex

`skills/excaliarch/` is a skill that teaches coding agents the `.excaliarch` file format and every service on the board. The agent writes a diagram, checks it, and gives you a link that opens it on [excaliarch.com](https://www.excaliarch.com). It can also read a design back and print it in the terminal.

Install it:

- **Claude Code**: `/plugin marketplace add JasonShin/excaliarch`, then `/plugin install excaliarch@excaliarch`
- **By hand** (Claude Code, Cursor, Codex and other tools that read `SKILL.md`): copy `skills/excaliarch` into `~/.claude/skills/` (Claude Code; Cursor reads it too), `.cursor/skills/` in a project (Cursor), or `~/.agents/skills/` (Codex)

Then ask, for example: *"Draw an Excaliarch diagram of a URL shortener with a cache and click counting, and give me the link."*

The script needs Node 18 or later and nothing else:

```sh
node skills/excaliarch/scripts/excaliarch.mjs check design.excaliarch   # every mistake, by element and field
node skills/excaliarch/scripts/excaliarch.mjs show design.excaliarch    # services, settings and arrows as text
node skills/excaliarch/scripts/excaliarch.mjs link design.excaliarch    # a short link that opens it on the board
node skills/excaliarch/scripts/excaliarch.mjs link --local design.excaliarch  # a long link; the design never leaves your machine
```

`link` stores the design on excaliarch.com (like the Share button) and prints `https://www.excaliarch.com/o/…`. Stored designs are permanent and anyone with the link can open them; the same id works view-only at `/s/…` and as an embed at `/embed/…`. `link --local` instead carries the design inside the link (after `#`), so it never reaches a server. On the board you can also open a file from ☰ → Open, drop it on the board, or paste its text.

Both files are generated from the app's service catalogue: don't edit them by hand.

## License

[CC BY 4.0](LICENSE): use and adapt these challenges for anything, as long as you credit Excaliarch (excaliarch.com).
