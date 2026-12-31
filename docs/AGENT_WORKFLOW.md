# AI agent workflow

## Recommended workflow

1. Ask the agent to read `AGENTS.md` and all linked product/architecture docs.
2. Ask for a contradiction/risk review only. Do not ask it to generate code yet.
3. Approve the scaffold task.
4. Work one task ID at a time.
5. Require a plan for native/media/data tasks.
6. Require tests and exact command output summary.
7. Review diffs before merging.
8. Keep tasks and decisions current.

## Initial prompt

```text
You are the senior engineer responsible for implementing DailyFrame.
First read AGENTS.md, CLAUDE.md, README.md, docs/PRODUCT.md, docs/PRD.md,
docs/ARCHITECTURE.md, docs/STACK.md, docs/IMPLEMENTATION_PLAN.md,
docs/ENGINEERING_CONVENTIONS.md, docs/TESTING.md and docs/TASKS.md.

Do not write application code yet. Audit the documents for contradictions,
missing decisions, risky assumptions, dependency compatibility gaps, and
requirements that are not testable. Return:
1. critical contradictions,
2. decisions that block scaffold,
3. proposed exact first milestone,
4. test plan,
5. files you would create/change.

Do not invent current package versions. Do not add backend/cloud/paid SDKs.
Wait for approval before implementation.
```

## Task prompt template

```text
Implement only task DF-XXX from docs/TASKS.md.
Read the task's linked PRD requirements and relevant ADRs first.
Inspect the current repository and actual dependency versions.
Make the smallest complete vertical slice. Add tests and update documentation.
Do not change unrelated files or alter locked product rules.
Run the required checks and report exact commands/results.
If the task requires an unapproved dependency or conflicts with a decision,
stop and explain before coding.
```
