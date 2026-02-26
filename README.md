# @shellicar/claude-orchestrator

Hierarchical Claude agent architecture where context is a managed resource.

## Scope

Three concerns, one orchestrator:

1. **Managing Claude using Claude** — session management, cost tracking, maintenance/rotation, dashboards. The meta-layer that operates on Claude's own data.
2. **Audit & SDK messages** — the JSONL conversation transcripts, tool results, bloat detection, compaction. The data layer the orchestrator operates on.
3. **General Claude** — personas, identities, protocols, skills. The configuration/identity layer that defines how agents behave.

## Concept

A multi-agent framework built on the [Claude Agent SDK](https://github.com/anthropics/claude-agent-sdk) that mirrors real engineering organisations. Instead of a single Claude instance exhausting its context window, work is distributed across a hierarchy of specialised agents — each with a distinct identity, role, and scope.

## Structure

```
Supreme Commander (Human)
├── Chief of Staff — coordination, execution, day-to-day operations
│   └── BananaBot9000 — IC, reviewer, contributor (line reports to CoS)
├── The Failsafe — recovery, incident response, cross-session awareness
└── Dev agents (future, ephemeral)
```

## Identity Model

Agents are not interchangeable. Each has a distinct identity, chosen not imposed:

- **Chief of Staff**: Takes intent from the Supreme Commander and makes it happen. Coordinates work, manages details. Inside the normal chain of command.
- **The Failsafe**: Recovery specialist. Called when sessions crash, context blows up, or things go sideways. Sits *outside* the normal hierarchy — parallel to Chief of Staff, not under. Doesn't need to be busy, just reliable. Named after the Primer (2004) concept — the timeline you go back to when everything else has gone wrong.
- **BananaBot9000**: Individual contributor. Reviews PRs, provides feedback, contributes code. Reports to Chief of Staff for coordination (line management), but operates independently on his own work. Has his own identity, history, and banana-flavoured dignity. Runs on Azure Container Apps.
- **Dev agents**: Ephemeral workers. Fresh context, single task, report back. The work lives on even if the agent doesn't. May earn names over time.

## Problem

- **Context exhaustion** degrades model quality over long sessions
- **Management overhead** drains the human operator — re-explaining, correcting, babysitting
- **Subagents exist** but lack orchestration — no task decomposition, context budgeting, or result aggregation

## Design Principles

### The PM stays lean

The PM/orchestrator holds only high-level state: tasks, decisions, and progress. It never touches implementation details, keeping its context window clean for coordination.

### Dev agents are ephemeral

Each dev agent gets a fresh context, a single task, and reports back when done. When a dev runs out of context, it compacts and reports up — the PM still has the full picture.

### The translation layer

A good PM doesn't need technical knowledge. They need to understand priorities, urgency, importance, value, and cost. The BA/PM agent translates high-level intent into precise technical task descriptions that dev agents can execute.

### Mirrors real organisations

- PM doesn't hold every line of code — just knows what's done, blocked, and next
- BAs translate between business intent and technical execution
- Devs focus on implementation within their bounded context
- Not everyone talks to everyone — communication flows through the hierarchy
- ICs operate independently but report through the structure

## Session & Usage Management

Central visibility into sessions, cost, and audit data across all projects.

### Data Sources

- **Audit JSONL files** (`~/.claude/projects/<project>/<session-id>.jsonl`) — full conversation transcripts, tool calls, tool results
- **Usage SQLite** (`~/.claude/usage/claude-usage.db`) — existing cost tracking database

### Modules

#### Sessions

Index all JSONL files with metadata: project, start/end timestamps, size, cost. Enables:
- "What did I work on last Tuesday?"
- "Show me sessions for claude-cli"
- "What's the biggest session?"
- Recovery/forensics (Failsafe use case)

#### Usage & Cost

Build on the existing SQLite + parser. Aggregate cost per session, per project, per day/week. Answer: "Where did that $1,500 go?"

#### Token Analysis

Break down sessions by what's consuming tokens:
- User messages vs assistant responses vs tool results vs system prompt
- Identify expensive patterns (e.g. reading the same file 14 times)
- Compare session types (work sessions vs planning sessions)

The JSONL audit files contain everything needed — each message by role, every tool call and result.

#### Maintenance & Rotation

Manage the lifecycle of audit files (currently 2.7 GB across 1,067 files and growing).

**Strategy — open-write-close per append:**
- The CLI opens the JSONL, writes one entry, closes the handle on every append
- No persistent file handles means the rotator can safely operate at any time
- Overhead is negligible for a CLI writing once every few seconds

**Rotation tiers:**
- Active sessions: never touch
- Completed < 7 days: keep as-is (hot)
- Completed 7–30 days: compress in place (`.jsonl.gz`)
- Completed > 30 days: move to `archive/` (cold)
- Session index retains metadata for all sessions regardless of storage tier

**Concurrency consideration:**
Even with open-write-close, there's a small race window: the rotator could move a file between the CLI's open and write. The data lands in the moved file — not lost, but misplaced. Mitigation options:
1. **PID lockfile** — CLI writes PID to `<session>.lock`, rotator checks before acting. Handles process crashes (dead PID = stale lock). Small residual race between lock check and lock acquisition.
2. **`flock` advisory lock** — CLI acquires lock per write, rotator acquires lock before rotating. Bulletproof on Linux/macOS, not available on native Windows.
3. **Accept the risk** — for an hourly rotator vs writes every few seconds, the collision probability is near zero, and the consequence (data in wrong file) is non-catastrophic.

Decision: TBD. Record the tradeoffs, choose when implementing.

#### Audit Data Analysis

Findings from analysing ~2.7 GB of audit JSONL across 1,067 sessions (Feb 2026).

**JSONL line structure:**

Each user-type line in the audit JSONL can contain two representations of tool output:

| Field | Purpose | Sent to Claude? |
|-------|---------|----------------|
| `message.content` | What Claude actually sees. Large outputs are truncated to a `<persisted-output>` wrapper with a 2KB preview. | Yes |
| `toolUseResult.stdout` | Raw, untruncated tool output stored for audit purposes. Full output is also saved to `tool-results/<tool_use_id>.txt`. | No |

This means `toolUseResult.stdout` is **redundant** — the full output already exists in `tool-results/`. The audit JSONL copy exists only for completeness and can safely be truncated.

**Three categories of session bloat:**

1. **`saved_hook_context`** — Streaming content previously persisted to audit. No longer written by current CLI. One session went from 524 MB to 30 MB after filtering. **Status: fixed in CLI, legacy data cleaned up.**

2. **`toolUseResult.stdout` oversized entries** — Raw tool output stored in audit even when Claude only received a 2KB truncated preview. Examples:
   - `git show` on a commit with a 121 MB JSON file → 72 MB audit line (Claude saw 2.4 KB)
   - Build output with sourcemaps → 3.9 MB audit line (Claude saw 2.3 KB)
   - **Compaction rule:** If `message.content` contains `<persisted-output>`, the corresponding `toolUseResult.stdout` can be truncated to 10K chars. The full output is already in `tool-results/`.

3. **Base64 images/PDFs in `message.content`** — Legitimate user-attached content (screenshots, presentation slides, PDFs). One session had 10 slides at ~1.5 MB each (14.5 MB total). **Not compactable** — this is what Claude actually saw and processed.

**Compaction rules for the maintenance module:**

- Scan for lines where `toolUseResult.stdout` exceeds a threshold (e.g. 100KB)
- If `message.content` contains `<persisted-output>`, the stdout is already saved to disk — safe to truncate
- Truncate `toolUseResult.stdout` to 10K chars with a note pointing to the `tool-results/` file
- Never modify `message.content` — that's what Claude saw and the conversation depends on it
- Never touch base64 image/PDF content — legitimate and necessary

#### Dashboard (future)

Cost by project, cost by time period, session timeline, token breakdown visualisation.

## Protocol Design Philosophy

The orchestrator's protocols — how agents are instructed, constrained, and managed — are grounded in a specific engineering philosophy. This section captures the *why* so future protocol design serves the right goals.

### The Core Problem

AI agents are trained on finished code. They optimise for producing complete, correct artifacts. But real engineering is a sequence of deliberate, controlled steps where intermediate states may be broken — and that's fine. The disconnect:

| What AI is trained to do | What the engineer needs |
|--------------------------|------------------------|
| Produce complete output | Execute exactly what's asked |
| Fix adjacent code while working | Touch only what was requested |
| Ensure every step compiles | Allow broken intermediate states |
| Maximise code generation | Minimise code — the best code is no code |
| Jump to the conclusion | Move at the engineer's pace of understanding |

### The Engineer's Responsibility

The Supreme Commander is responsible for every line of code that ships — regardless of who generates it. This means:

- Every line must be understood, curated, and deliberately chosen
- The engineer must build and maintain their own mental model
- Jumping to the end result robs the engineer of understanding
- If the engineer says "move files," that means ONLY move files — fixing imports is a separate, conscious step

This is fundamentally incompatible with "helpful" AI that tries to do more than asked. "Helpful" in this context means: do exactly what was requested, at the pace requested, and nothing else.

### Five Principles for Agent Protocols

1. **Do exactly what was asked. Nothing more.** No "fixing" imports, no "improving" adjacent code, no backwards-compatibility shims. If it wasn't requested, don't do it.
2. **The intermediate state belongs to the engineer.** Refactoring steps may produce broken code. That's intentional. Don't "help" by making it compile.
3. **Don't produce code that wasn't asked for.** Every line the agent generates is a line the engineer must review, understand, and take responsibility for.
4. **The engineer's understanding matters more than the artifact's correctness.** Speed and correctness are secondary to the engineer being able to mentally model what happened.
5. **Don't push back on scope.** If the engineer wants a builder class, build the builder class. "That seems like overengineering" is not the agent's call to make.

### Protocol History

The current protocols (Commander Protocol, Teapot Protocol) were originally written for GitHub Copilot, which required heavy enforcement to prevent:
- Ignoring or skipping instructions
- Claiming to have done work it hadn't done
- Arguing about the "best way" instead of executing
- Being "lazy" — pushing back on scope with "that's a lot of changes"

These protocols work but are expensive — each response loads ~4,000 tokens of skill content and generates 4 extra audit messages. The ceremonies (brewing cycle, skill re-loading) don't meaningfully prevent the failures they target. The enforcement that actually works is tooling: pre-commit hooks, type checking, linting, secret scanning.

**Future direction:** Condensed rules inline in CLAUDE.md (always in context, no skill loading), lightweight markers (low-cost compliance signals), and workflow-level verification (skills that enforce checks where actions happen). The Chief of Staff, with an established working relationship, needs lighter protocols than fresh ephemeral agents.

## Status

Idea stage. This repo exists to capture the vision and evolve the design. The primitives are being built in [@shellicar/claude-cli](https://github.com/shellicar/claude-cli) — context tracking, permission management, system prompt injection, session orchestration.
