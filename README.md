# @shellicar/claude-orchestrator

Hierarchical Claude agent architecture where context is a managed resource.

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

## Status

Idea stage. This repo exists to capture the vision and evolve the design. The primitives are being built in [@shellicar/claude-cli](https://github.com/shellicar/claude-cli) — context tracking, permission management, system prompt injection, session orchestration.
