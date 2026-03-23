# PRESEARCH.md -- Shipyard Coding Agent

> Completed before writing any code. All architecture decisions locked.

---

## Phase 1: Open Source Research

### 1. OpenCode (github.com/opencode-ai/opencode)

**Source files read:** `packages/opencode/src/session/prompt.ts` (main loop), `tool/edit.ts` (file editing), `session/compaction.ts` (context management), `tool/tool.ts` (tool registry), `permission/permission.ts` (permission gates)

**File Editing -- Anchor-based string replacement:**
- Primary tool: `edit(filePath, oldString, newString, replaceAll?)`
- `oldString` must appear exactly once in the file (uniqueness validation prevents accidental edits)
- File modification tracking via `ModTime()` -- read-before-write enforced
- Permission gates show unified diff preview before applying
- Fallback tools: `write()` for full rewrites, `patch()` for unified diffs
- LSP integration: 100ms post-edit delay for diagnostics, compiler errors fed back to LLM

**Context management -- Automatic compaction + pruning:**
- Overflow triggers at `context_limit - output_tokens - 20K buffer`
- Compaction agent generates structured summary (Goal, Instructions, Discoveries, Accomplished, Relevant Files)
- Pruning protects last ~40K tokens of tool output, strips older outputs while keeping execution records
- Token estimation: character-based ratio calculation (no tokenizer library)
- Media (images/PDFs) stripped during summarization, converted to text placeholders

**Error handling:**
- Known weakness: infinite loops on malformed JSON tool calls
- No loop breaker for repeated identical failures
- Permission denials propagate as tool errors to LLM for intelligent retry
- Feature requests exist for configurable retry (classify validation errors as non-retryable)

**What I would take:**
- Anchor-based `edit(old, new)` pattern -- proven most reliable for LLM-driven edits
- Compaction agent with structured summaries (not just truncation)
- Tool.define() pattern with Zod validation schemas
- 20+ built-in tools covering file I/O, search (ripgrep-backed), bash, web, delegation

**What I would do differently:**
- Add loop breaker for repeated failures (max 3 identical retries then escalate)
- Use cascading fallback for edits (exact match -> whitespace-normalized -> fuzzy -> full rewrite)
- Implement proper error classification (transient vs deterministic)

---

### 2. Open SWE / LangChain Open Engineer (github.com/langchain-ai/open-swe)

**Note:** The repo was renamed from "open-engineer" to "open-swe" and rebuilt on the Deep Agents framework.

**Source studied:** Architecture docs, blog posts, DeepWiki technical documentation

**Architecture -- 4-agent LangGraph pipeline:**
- **Manager Graph**: Entry point, message classification, session routing
- **Planner Graph**: Repository context gathering, execution plan generation, HITL approval gate
- **Programmer Graph**: Executes plans in sandbox, writes code, runs tests
- **Reviewer Graph**: Quality control, validates outputs, iterates with Programmer, opens PRs
- Parent-child coordination via LangGraph client API (`langGraphClient.runs.create()`)
- Built on LangGraph + Deep Agents framework (3-layer composition)

**File editing -- Tool-based with line-range patches:**
- Uses `edit_file` tool (line-based patching, not full rewrites)
- Workflow: `grep_raw` -> `view/read_file` -> `edit` -> `execute` (validate)
- Deep Agents built-in tools: `read_file`, `write_file`, `edit_file`, `ls`, `glob`, `grep`
- Context-based diff matching with cascading fallbacks (exact -> trimmed endings -> trimmed whitespace)

**Context management -- Pre-hydrated + middleware-driven:**
- Complete issue descriptions, Slack threads, PR comments injected at initialization
- Repository conventions from `AGENTS.md` injected into system prompt
- Middleware compresses/summarizes tool outputs before entering context window
- Large contexts offloaded to persistent storage via filesystem backend
- LangGraph checkpointing at every super-step (time travel debugging)

**Multi-agent coordination:**
- Subagent state fully isolated -- parent receives summary outputs only (no raw data)
- Custom subagents do NOT inherit tools by default (explicit `skills` parameter)
- Deterministic thread IDs (GitHub issue #, Slack thread ID) for message routing
- Concurrent messages queued per thread for sequential processing

**Error handling -- Safety net middleware:**
- `open_pr_if_needed` runs after agent completion (deterministic, not LLM-dependent)
- `ToolErrorMiddleware` catches exceptions, formats structured error messages
- Middleware cannot be skipped by agent routing decisions
- Sandbox restart between phases for clean state

**What I would take:**
- LangGraph state management with reducer annotations (`Annotated[list, add_messages]`)
- AGENTS.md convention injection pattern
- Safety net middleware (deterministic post-processing)
- Subagent state isolation (parent sees summaries only)
- ~14 curated tools ("curation over accumulation")

**What I would do differently:**
- Skip the 4-agent overhead for MVP -- single agent with tool calls is simpler
- Use anchor-based replacement instead of line-range (more robust to line drift)
- Add LangSmith tracing from day 1 (zero-config with env vars)

---

### 3. Claude Code (docs.anthropic.com/claude-code)

**Source studied:** Official docs (code.claude.com), Anthropic engineering blogs, Pragmatic Engineer deep dive

**Agent loop -- Three-phase REPL:**
- Gather context -> Take action -> Verify results
- Turn-based: `while(tool_call) -> execute tool -> feed results -> repeat`
- Loop terminates when Claude produces text without tool calls
- Minimal scaffolding philosophy: "Every model release, we delete a bunch of code"
- 90% of Claude Code's own codebase is written by itself

**File editing -- str_replace_based_edit_tool:**
- Commands: `view`, `str_replace` (anchor-based), `insert` (line number), `create`, `undo_edit`
- `str_replace`: requires exact match of `old_str`, replaces with `new_str`
- Must match whitespace, indentation, line endings exactly
- Line numbers included in view output for precise targeting
- Checkpoints before every edit (rewind capability)

**Sub-agent coordination:**
- Hierarchical: main session spawns specialized sub-agents with isolated contexts
- Agent types: Explore (read-only), General-purpose (all tools), Plan (read-only), Bash (CLI only)
- Foreground (blocking) vs Background (async with pre-approved permissions)
- No nesting: subagents cannot spawn other subagents
- Configuration via YAML frontmatter in `.claude/agents/`

**Permission model:**
- Read-only by default, asks before modifications
- 5 modes: Default, Auto-accept edits, Plan mode, Don't ask, Bypass permissions
- Sandboxing reduces permission prompts by 84%

**Context management:**
- Auto-compaction at ~95% capacity (configurable via env var)
- Clears older tool results first, then summarizes conversation
- Persistent rules go in CLAUDE.md (survives compaction)
- Subagent isolation: each gets fresh context window, returns summary only
- Tool search optimization: MCP tools deferred when >10% of context

**What I would take:**
- `str_replace(old_str, new_str)` as the primary edit mechanism
- Three-phase loop (gather -> act -> verify)
- Subagent isolation pattern (fresh context, summary return)
- Checkpoint-before-edit for safe rollback
- Minimal scaffolding philosophy

**What I would do differently:**
- Add `undo_edit` capability (Claude 4 removed it, I think it's valuable)
- Implement multi-file atomic edits (Claude Code edits one file at a time)
- Use LangGraph for state management instead of custom loop (better tracing)

---

### 4. Our Software Factory (Gauntlet/software-factory/)

**Existing reusable code we already have:**

| Component | File | Reusable? |
|---|---|---|
| **LLM Bridge** | `core/runtime/llm.ts` | YES -- Multi-provider (Anthropic/OpenAI), 3-tier routing, token tracking |
| **Agent Executor** | `core/runtime/agent-executor.ts` | YES -- Role-based prompts, JSON output parsing, self-eval, CI runner |
| **ACP Protocol** | `core/protocol/acp.ts` | YES -- JSON-RPC 2.0 EventEmitter bus for inter-agent messaging |
| **Athena Orchestrator** | `core/orchestrator/athena.ts` | PARTIAL -- 7-phase pipeline, concurrent batch execution, dependency resolution |
| **State Manager** | `core/runtime/state.ts` | YES -- In-memory + file-persisted, event-driven, debounced writes |
| **Daemon** | `core/runtime/daemon.ts` | YES -- Express + WebSocket server, real-time broadcasting, preview management |
| **Agent Templates** | `agents/templates/*.md` | YES -- 9 role templates (athena, architect, engineer, ui-agent, qa, pm, repair, eval, reviewer) |
| **Instinct8 Scoring** | `core/scoring/instinct8.ts` | YES -- 3-dimension scoring (goal coherence, constraint recall, behavioral alignment) |
| **Git Ops** | `core/runtime/git-ops.ts` | YES -- Clone, pull, commit operations |

**Key patterns to port:**
- Concurrent ticket execution with dependency graph resolution
- Self-eval -> QA -> PM decision loop (execute -> score -> ship/continue/escalate)
- Agent teardown after completion (memory conservation)
- Conventions injection from `shared/conventions.json`
- Learning persistence (cross-run knowledge)

**What's missing for Shipyard:**
- **Surgical file editing** -- factory uses full-file writes (`writeFileSync`), not surgical edits
- **Persistent agent loop** -- factory is batch-mode (decompose -> execute -> done), not interactive
- **Context injection** -- factory injects via prompt engineering, no runtime injection mechanism
- **Tracing** -- no LangSmith integration, only token counting

---

### 2. File Editing Strategy Decision

**Chosen strategy: Anchor-based replacement (search and replace)**

**Justification:**
- Used by Claude Code, OpenCode, Aider, Cline, RooCode -- proven in production at scale
- LLMs produce more reliable output in before/after format than diffs or line numbers
- No line-number drift problem (anchors are content-based, not position-based)
- No language-specific parser required (works on any file type)
- Simple to implement, simple to debug

**Mechanism:**
```
edit_file(path, old_string, new_string)
```
1. Read file contents
2. Search for `old_string` (exact match)
3. Verify uniqueness (must appear exactly once)
4. Replace with `new_string`
5. Write file back
6. Return success/failure + diff preview

**Cascading fallback (4-tier):**
1. Exact match
2. Whitespace-normalized match (trim leading/trailing per line)
3. Fuzzy match (Levenshtein distance < 10% of string length)
4. Full file rewrite (last resort, logged as degraded edit)

**Failure modes and handling:**
- **No match found**: Return error with closest match suggestion, agent retries with more context
- **Multiple matches**: Return error with match count and locations, agent provides more surrounding context
- **File changed between read and edit**: Re-read file, attempt match again, fail if still no match
- **Syntax error after edit**: Run linter/typecheck, feed errors back to agent for correction

---

## Phase 2: Architecture Design

### 3. System Diagram

```
                         +------------------+
                         |   User (CLI/Web) |
                         +--------+---------+
                                  |
                         instruction / context injection
                                  |
                         +--------v---------+
                         |  Agent Server    |
                         |  (Express + WS)  |
                         +--------+---------+
                                  |
                    +-------------+-------------+
                    |                           |
           +--------v--------+        +--------v--------+
           | Persistent Loop |        | Context Store   |
           | (instruction    |        | (injected specs,|
           |  queue + state) |        |  schemas, test  |
           +--------+--------+        |  results)       |
                    |                  +--------+--------+
                    |                           |
           +--------v---------------------------v--------+
           |           LangGraph StateGraph              |
           |                                             |
           |  +--------+    +--------+    +--------+     |
           |  | Plan   |--->| Execute|--->| Verify |     |
           |  | Node   |    | Node   |    | Node   |     |
           |  +--------+    +---+----+    +---+----+     |
           |       ^             |             |          |
           |       |        tool calls    tool calls      |
           |       |             |             |          |
           |       |    +--------v--------+    |          |
           |       |    | Tool Router     |    |          |
           |       |    | - read_file     |    |          |
           |       |    | - edit_file     |    |          |
           |       |    | - write_file    |    |          |
           |       |    | - bash          |    |          |
           |       |    | - grep/glob     |    |          |
           |       |    | - spawn_agent   |    |          |
           |       |    +--------+--------+    |          |
           |       |             |             |          |
           |       +------error--+---success---+          |
           |                                             |
           |  Error Branch:                              |
           |  execute fails -> read error -> retry       |
           |  3 retries -> escalate to user              |
           +---------------------------------------------+
                    |
           +--------v--------+
           | LangSmith Trace |
           | (every node,    |
           |  every tool)    |
           +-----------------+
```

### 4. File Editing Strategy (Step by Step)

1. **Agent reads file** via `read_file(path)` -- returns content with line numbers
2. **Agent identifies target** -- determines the block to change
3. **Agent calls** `edit_file(path, old_string, new_string)`:
   a. Server reads current file content
   b. Searches for `old_string` using 4-tier cascade (exact -> normalized -> fuzzy -> full)
   c. If unique match: replace, write, return diff
   d. If no match: return error + closest candidate
   e. If multiple matches: return error + match count
4. **Agent verifies** via `bash("npx tsc --noEmit")` or test command
5. **If verification fails**: agent reads error, calls edit_file again to fix

**When location is wrong:**
- Error message includes file content snippet around the best fuzzy match
- Agent re-reads file to update its mental model
- Agent retries with more surrounding context in `old_string`
- After 3 failed attempts: agent falls back to `write_file` (full rewrite) + logs degradation

### 5. Multi-Agent Design

**Orchestration model: Supervisor pattern via LangGraph**

```
                    +------------------+
                    |   Supervisor     |
                    |   (main agent)   |
                    +--------+---------+
                             |
              +--------------+--------------+
              |              |              |
     +--------v---+  +------v------+  +----v--------+
     | Worker A   |  | Worker B    |  | Worker C    |
     | (frontend) |  | (backend)   |  | (tests)     |
     +------------+  +-------------+  +-------------+
```

- **Supervisor** decomposes task into subtasks, assigns to workers
- **Workers** execute independently with isolated context windows
- **Communication**: Workers report results back to supervisor via LangGraph state
- **Output merging**: Supervisor collects all worker outputs, resolves conflicts (last-write-wins for same file, manual merge for overlapping edits)
- **Conflict resolution**: If two workers edit the same file, supervisor detects via file hash comparison and re-runs the later worker with the merged file

**Implementation**: LangGraph `StateGraph` with `Send()` for parallel worker dispatch

### 6. Context Injection Spec

**Types of context:**

| Context Type | Format | Injection Point |
|---|---|---|
| Spec/PRD | Markdown string | System prompt (pre-loaded) |
| Schema (DB/API) | SQL DDL or TypeScript types | System prompt or tool result |
| Previous output | File contents or summary | State (conversation history) |
| Test results | Stdout/stderr text | Tool result (after bash execution) |
| Codebase conventions | AGENTS.md / CLAUDE.md content | System prompt (always present) |
| Runtime user message | Free text | User message (mid-loop injection) |

**Injection mechanism:**
- **At loop start**: System prompt includes persistent context (specs, conventions, schemas)
- **Mid-loop**: User can inject new context via WebSocket message -- server appends to conversation as a new user message
- **Post-tool**: Tool results automatically injected (file contents, command output, test results)
- **Cross-turn**: LangGraph checkpointing preserves full conversation state

**Format**: All context injected as plain text with markdown headers for structure. No JSON wrapping for context (LLMs handle markdown better than structured formats for comprehension).

### 7. Additional Tools

| Tool | Description |
|---|---|
| `read_file(path)` | Read file with line numbers |
| `edit_file(path, old, new)` | Anchor-based surgical edit with 4-tier fallback |
| `write_file(path, content)` | Create or overwrite entire file |
| `bash(command, timeout?)` | Execute shell command, return stdout/stderr |
| `grep(pattern, path?, glob?)` | Ripgrep-backed content search |
| `glob(pattern)` | File pattern matching |
| `ls(path)` | List directory contents |
| `spawn_agent(task, tools?)` | Spawn isolated sub-agent for parallel work |
| `inject_context(text)` | Add context to current conversation mid-loop |
| `ask_user(question)` | Pause loop, ask user for clarification |

---

## Phase 3: Stack and Operations

### 8. Framework Choice

**LangGraph (TypeScript) + Claude (Anthropic SDK)**

Why:
- LangGraph gives us state management, checkpointing, and tracing out of the box
- TypeScript matches our existing codebase (Ship, software factory)
- LangSmith tracing is automatic with env vars (zero code changes)
- Our software factory already uses Anthropic SDK with multi-provider routing
- `StateGraph` pattern maps cleanly to plan -> execute -> verify loop

Why not alternatives:
- Custom loop: No built-in persistence, tracing requires manual implementation
- Python/FastAPI: Stack mismatch with Ship (TypeScript), slower iteration
- LangChain alone: No graph-based state management, harder multi-agent

### 9. Persistent Loop

**Where**: Express + WebSocket server (same pattern as our software factory daemon)

**Kept alive**:
- Express server runs continuously on `localhost:4200`
- WebSocket connection for real-time UI updates
- Agent loop runs inside the server process
- Instructions arrive via WebSocket message or REST POST
- State persisted to disk (JSON) with debounced writes (200ms)
- Graceful shutdown saves state on SIGTERM/SIGINT

**Not fire-and-forget**: Server maintains conversation state between instructions. New instruction appends to existing conversation, agent continues with full context.

### 10. Token Budget

**Per invocation budget**: ~8K output tokens, ~100K context window

**Cost cliffs:**
- Claude Sonnet 4.5: $3/M input, $15/M output
- Single edit cycle (read + edit + verify): ~2K input + 1K output = ~$0.02
- Full feature (5-10 edit cycles): ~$0.10-0.20
- Ship rebuild (50-100 features): ~$5-20

**Mitigation:**
- Use Haiku for simple operations (read, grep, glob)
- Use Sonnet for planning and complex edits
- Context compaction at 80% capacity
- Sub-agent isolation prevents context bloat

### 11. Bad Edit Recovery

1. **Detection**: Run typecheck/linter after every edit (`bash("npx tsc --noEmit")`)
2. **Automatic retry**: Feed error output back to agent, agent fixes (max 3 retries)
3. **Checkpoint rollback**: If 3 retries fail, revert file to pre-edit state
4. **Escalation**: After rollback, agent reports failure to supervisor or user
5. **Git safety net**: All edits happen on a branch; `git diff` shows all changes for review

### 12. Trace Logging

**What gets logged (via LangSmith):**
- Every LLM call: input messages, output, token counts, latency
- Every tool call: tool name, arguments, result, duration
- Every node transition: from-node, to-node, state snapshot
- Every error: error type, stack trace, recovery action

**Complete run trace for a typical edit:**
```
[Trace: edit-login-component]
  1. plan_node
     - LLM call: "Read the login component and add email validation"
     - Tool: read_file("src/components/Login.tsx") -> 150 lines
     - Tool: grep("email.*valid", "src/") -> 2 matches
     - Decision: edit Login.tsx, add Zod validation
  2. execute_node
     - Tool: edit_file("src/components/Login.tsx", old_block, new_block) -> success
     - Tool: bash("npx tsc --noEmit") -> 0 errors
  3. verify_node
     - Tool: bash("npx vitest run Login.test") -> 5/5 pass
     - LLM call: "Verification complete, all tests pass"
     - -> END (success)

  Tokens: 3,200 input / 890 output
  Cost: $0.023
  Duration: 8.2s
  Trace URL: https://smith.langchain.com/o/xxx/projects/p/xxx/r/xxx
```

---

## Existing Code Reuse Plan

From `software-factory/`:

| What | Source | Adaptation Needed |
|---|---|---|
| LLM Bridge | `core/runtime/llm.ts` | Port directly, add LangSmith callback |
| ACP Bus | `core/protocol/acp.ts` | Use as-is for inter-agent messaging |
| State Manager | `core/runtime/state.ts` | Simplify (remove ticket/project specifics) |
| Daemon Server | `core/runtime/daemon.ts` | Strip factory-specific routes, add agent loop routes |
| Agent Templates | `agents/templates/*.md` | Create new coding-agent-specific templates |
| Instinct8 Scoring | `core/scoring/instinct8.ts` | Use for self-eval quality gates |
| Git Ops | `core/runtime/git-ops.ts` | Use for branch management during edits |

**New code needed:**
- `edit_file` tool with 4-tier cascading fallback
- LangGraph StateGraph wiring (plan -> execute -> verify nodes)
- LangSmith tracing integration
- Context injection middleware
- Sub-agent spawning via LangGraph `Send()`

---

---

## 2026 Gap Analysis

### Cost Model Reality Check

The original estimate of $5-20 for a full Ship rebuild (50-100 features) is unrealistic for a 101K LOC codebase. Updated projections:

| Scenario | Input tokens | Output tokens | Cost (Sonnet 4.6) | Cost (Opus 4.6) |
|----------|-------------|---------------|-------------------|-----------------|
| Single edit cycle | ~5K | ~2K | $0.045 | $0.18 |
| Feature (10 cycles) | ~50K | ~20K | $0.45 | $1.80 |
| Module (50 cycles) | ~250K | ~100K | $2.25 | $9.00 |
| Full rebuild (500+ cycles) | ~2.5M | ~1M | $22.50 | $90.00 |

**Realistic full rebuild estimate: $200-500** (includes planning passes, failed attempts, verification loops, and review passes via Opus). The original $5-20 assumed zero retries and single-pass execution.

**Mitigations that actually move the needle:**
- Prompt caching (90% reduction on repeated system prompts + context)
- Sonnet for execution, Opus only for planning/review (4x cost delta)
- Batch API for non-interactive runs (50% discount)
- Context compaction before each cycle (prevents runaway input growth)

### Context Window (2026 State)

As of 2026, context windows are:
- Claude Opus 4.6: 200K input tokens
- Claude Sonnet 4.6: 200K input tokens
- GPT-5.3: 256K input tokens

The original doc assumed 100K. With 200K, a single context window can hold ~800-1000 files of typical size (200 lines avg). This means the agent can reason about ~60% of Ship's codebase in a single pass without compaction.

**Implications for Shipyard:**
- Planning node can ingest entire module context (all files in a directory tree) without chunking
- Verification node can hold full type-check error output even for large projects
- Compaction is still needed for multi-step runs (10+ edit cycles accumulate tool results fast)
- Sub-agent isolation remains valuable for parallelism, not just context management

### MCP + Prompt Caching (Standard 2026 Practice)

**Prompt caching** is now a standard optimization, not experimental. Claude's prompt caching:
- Caches system prompt + static context blocks across requests
- 90% cost reduction on cached prefix tokens
- 5-minute TTL per cache entry (auto-refreshed on subsequent calls)
- Shipyard's system prompt + conventions + schemas = ~10K tokens, cached across all tool calls

**MCP (Model Context Protocol)** enables:
- Tool discovery at runtime (agent can find and use new tools without restart)
- Standardized tool schemas shared across providers
- For Shipyard: MCP could expose Ship API endpoints as tools dynamically
- MVP: hardcode tools. Post-MVP: MCP tool registry for extensibility

### Multi-Agent Conflict Resolution

The original design proposed "last-write-wins for same file, manual merge for overlapping edits." This is insufficient for production use.

**Real conflict scenarios:**
1. Two workers edit different functions in the same file (non-overlapping) — should auto-merge
2. Two workers edit the same function (overlapping) — needs supervisor arbitration
3. Worker A adds an import, Worker B adds a different import to the same file — should auto-merge
4. Worker A refactors a function, Worker B calls the old signature — needs re-plan

**Shipyard's conflict strategy:**
- **Detection**: File hash comparison before/after each worker. Hash mismatch = potential conflict.
- **Non-overlapping**: Apply edits sequentially (second worker re-reads file, re-applies its edit)
- **Overlapping**: Supervisor node re-plans the conflicting step with both workers' context
- **Structural**: Type-check after merge. If errors, feed errors to the worker that introduced them.
- **MVP approach**: Sequential execution (no parallel workers initially). Conflict resolution is Phase 6.

---

## Sources

### OpenCode
- [OpenCode GitHub](https://github.com/opencode-ai/opencode)
- [How Coding Agents Actually Work: Inside OpenCode](https://cefboud.com/posts/coding-agents-internals-opencode-deepdive/)
- [Inside OpenCode: How to Build an AI Coding Agent](https://medium.com/@gaharwar.milind/inside-opencode-how-to-build-an-ai-coding-agent-that-actually-works-28c614494f4f)
- [Building Agent Teams in OpenCode](https://dev.to/uenyioha/porting-claude-codes-agent-teams-to-opencode-4hol)
- [Context Management and Compaction](https://deepwiki.com/sst/opencode/2.4-context-management-and-compaction)

### Open SWE / LangChain
- [Introducing Open SWE](https://blog.langchain.com/introducing-open-swe-an-open-source-asynchronous-coding-agent/)
- [Open SWE Framework](https://blog.langchain.com/open-swe-an-open-source-framework-for-internal-coding-agents/)
- [Building Multi-Agent Applications with Deep Agents](https://blog.langchain.com/building-multi-agent-applications-with-deep-agents/)
- [Deep Agents Overview](https://docs.langchain.com/oss/python/deepagents/overview)
- [DeepWiki: Open SWE Architecture](https://deepwiki.com/langchain-ai/open-swe)

### Claude Code
- [How Claude Code Works](https://code.claude.com/docs/en/how-claude-code-works)
- [Create Custom Subagents](https://code.claude.com/docs/en/sub-agents)
- [Text Editor Tool](https://platform.claude.com/docs/en/docs/build-with-claude/tool-use/text-editor-tool)
- [Claude Code Sandboxing](https://www.anthropic.com/engineering/claude-code-sandboxing)
- [How Claude Code is Built](https://newsletter.pragmaticengineer.com/p/how-claude-code-is-built)

### File Editing Strategy
- [Code Surgery: How AI Assistants Make Precise Edits](https://fabianhertwig.com/blog/coding-assistants-file-edits/)
- [AI File Editing Playbook](https://wuu73.org/aiguide/infoblogs/coding_file_edits/index.html)
- [Edit Formats -- Aider](https://aider.chat/docs/more/edit-formats.html)

### LangGraph + Tracing
- [Context Engineering for Agents](https://blog.langchain.com/context-engineering-for-agents/)
- [Turn Claude Code into Domain-Specific Agent](https://blog.langchain.com/how-to-turn-claude-code-into-a-domain-specific-coding-agent/)
- [Trace LangGraph Applications](https://docs.langchain.com/langsmith/trace-with-langgraph)
- [LangSmith for Agent Observability](https://ravjot03.medium.com/langsmith-for-agent-observability-tracing-langgraph-tool-calling-end-to-end-2a97d0024dfb)
