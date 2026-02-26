# @shellicar/claude-orchestrator

Hierarchical Claude agent architecture where context is a managed resource.

## Concept

A multi-agent framework built on the [Claude Agent SDK](https://github.com/anthropics/claude-agent-sdk) that mirrors real engineering organisations. Instead of a single Claude instance exhausting its context window, work is distributed across a hierarchy of specialised agents.

```
Human -> PM Agent -> BA Agent -> Dev Agent 1
                              -> Dev Agent 2
                              -> Dev Agent N
```

## Problem

- **Context exhaustion** degrades model quality over long sessions
- **Management overhead** drains the human operator — re-explaining, correcting, babysitting
- **Subagents exist** but lack orchestration — no task decomposition, context budgeting, or result aggregation

## Design Principles

### The PM stays lean

The PM/orchestrator holds only high-level state: tasks, decisions, and progress. It never touches implementation details, keeping its context window clean for coordination.

### Dev agents are disposable

Each dev agent gets a fresh context, a single task, and reports back when done. When a dev runs out of context, it compacts and reports up — the PM still has the full picture.

### The translation layer

A good PM doesn't need technical knowledge. They need to understand priorities, urgency, importance, value, and cost. The BA/PM agent translates high-level intent into precise technical task descriptions that dev agents can execute.

### Mirrors real organisations

- PM doesn't hold every line of code — just knows what's done, blocked, and next
- BAs translate between business intent and technical execution
- Devs focus on implementation within their bounded context
- Not everyone talks to everyone — communication flows through the hierarchy

## Status

Idea stage. This repo exists to capture the vision and evolve the design. The primitives are being built in [@shellicar/claude-cli](https://github.com/shellicar/claude-cli) — context tracking, permission management, system prompt injection, session orchestration.
