# BriefReady

> Turn an ambiguous client request into a reviewable project brief, a clear set of follow-up questions, and a deadline-based task plan.

BriefReady is an AI-assisted requirements-clarification workspace for freelancers, students, small teams, and project managers. A user starts with the original client message, and BriefReady separates it into eight requirement areas, marks details as confirmed, unclear, or missing, identifies conflicts, generates clarification questions, and allows the reviewed brief to become a timed project task plan and PDF.

The project does not assume that an AI-generated brief is correct. Users can edit both the original request and extracted fields, and a complete downloadable plan is gated until all eight requirement areas are marked confirmed.

---

## Table of contents

- [Problem statement](#problem-statement)
- [Why this problem matters](#why-this-problem-matters)
- [Our solution](#our-solution)
- [Innovation](#innovation)
- [How the AI agent works](#how-the-ai-agent-works)
- [Features](#features)
- [Minimum viable product](#minimum-viable-product)
- [Uniqueness](#uniqueness)
- [Technology stack](#technology-stack)
- [Why these technologies](#why-these-technologies)
- [Implementation](#implementation)
- [Requirements model](#requirements-model)
- [Task planning implementation](#task-planning-implementation)
- [Feasibility](#feasibility)
- [Research supporting the solution](#research-supporting-the-solution)
- [Architecture](#architecture)
- [Local setup](#local-setup)
- [Environment variables](#environment-variables)
- [Deployment](#deployment)
- [Testing and validation](#testing-and-validation)
- [Limitations and responsible use](#limitations-and-responsible-use)
- [Future roadmap](#future-roadmap)

---

## Problem statement

Freelance and small-project work often begins with a short, informal request such as:

> "Build me a modern, user-friendly website ASAP. It should have a homepage, about page, and contact form. The site needs to work on mobile."

This sentence contains useful information, but it is incomplete in several important ways:

- "Modern" and "user-friendly" are subjective.
- "ASAP" has no exact delivery date or milestone.
- The expected audience is not stated.
- The budget is unknown.
- Responsibilities are unclear.
- It is not explicit whether there are forms, integrations, content, or accessibility requirements beyond the short request.
- It may contain contradictions that are easy to overlook.

The core problem is not only that natural language is difficult to read mechanically. The problem is that ambiguity and missing context can turn into scope creep, repeated clarification, unrealistic promises, mismatched deliverables, missed deadlines, and conflict after work has already started.

BriefReady addresses this earlier stage: **before implementation begins**, when the team can still ask clarifying questions and set a shared understanding.

---

## Why this problem matters

Requirements clarity is a practical and commercial issue.

- Unclear scope makes effort and cost difficult to estimate.
- Subjective words can mean different things to different people.
- Missing responsibilities cause work to be repeated or assumed.
- A vague deadline makes planning and communication unstable.
- Conflicting statements can cause one stakeholder's requirement to invalidate another.
- A project brief that is created manually is easy to postpone, especially for a freelancer responding to several requests.

BriefReady reduces the cost of the first-pass analysis while keeping the client conversation and human judgment in the process.

---

## Our solution

BriefReady provides a structured workflow:

1. The user creates a project and pastes the original client request.
2. An API sends the request through a LangGraph workflow.
3. Gemini performs semantic extraction when a server-side API key is available.
4. A deterministic fallback extractor independently identifies common dates, deadlines, currencies, deliverables, features, constraints, and responsibilities.
5. The system presents eight requirement areas and labels each value as confirmed, unclear, or missing.
6. The system generates targeted clarification questions and flags possible conflicts.
7. The user reviews and edits the brief.
8. When all eight areas are confirmed, BriefReady creates a weighted task plan between the current time and the confirmed deadline.
9. The user downloads a PDF containing the confirmed brief and timed tasks.
10. Projects and edited briefs remain in the visitor's browser through local storage.

The key output is not "a completed interpretation." It is a transparent, editable map of what is known, what is uncertain, what is absent, and what may be contradictory.

---

## Innovation

BriefReady innovates through a combination of AI and deterministic safeguards:

### 1. Ambiguity is a first-class status

Instead of only extracting text, the app classifies every requirement area as:

- **Confirmed:** explicitly stated.
- **Unclear:** subjective or underspecified.
- **Missing:** absent from the request.

This makes uncertainty visible instead of hiding it inside a fluent AI summary.

### 2. AI extraction is paired with a fallback engine

The app does not fail or become unusable when Gemini is unavailable. Local pattern and date/currency extraction supplies useful baseline information. The model and fallback outputs are merged for deadline, budget, and deliverable fields. This is a deliberately conservative design: machine-extracted values can be recovered by deterministic logic, and the system never suggests that a value was confirmed unless the request supports the status.

### 3. Human validation controls planning

PDF task planning is blocked unless all eight requirement areas are confirmed. If the user edits the brief, the project can move from AI-generated uncertainty to explicit human-confirmed requirements.

### 4. Conflict detection is shown with source context

Conflicting statements are displayed separately, while the original request remains visible. The user can compare the analysis with the source instead of trusting only the generated summary.

### 5. Requirements become an executable schedule

BriefReady does more than rewrite text. It transforms confirmed fields into individual tasks, assigns owners, weights the tasks, and distributes the available time proportionally across the deadline window.

### 6. Privacy-first project storage

The MVP stores projects and brief edits in browser local storage. The server only receives the text needed to analyze a request; project history is not centrally stored.

---

## How the AI agent works

BriefReady is a small agentic workflow rather than an unrestricted chatbot.

### Agent role

The agent extracts structured information from a supplied project request. It is instructed to:

- Return only JSON with known keys.
- Classify explicit, subjective, and absent details.
- Preserve unusual deliverable names.
- Capture exact deadline and budget expressions.
- Produce clarification questions.
- Identify possible conflicts.
- Avoid inventing information.

### Agent workflow

The implementation uses LangGraph with one constrained extraction node:

1. **Receive:** the Express API validates the request and character limit.
2. **Extract:** the LangGraph state graph invokes the Gemini model, or the fallback extractor when no Gemini key is configured.
3. **Normalize:** the server merges model results with deterministic extraction for the deadline, budget, and deliverables.
4. **Classify:** exactly eight requirement fields are reconstructed using `confirmed`, `unclear`, or `missing`.
5. **Return:** the API returns requirements, questions, conflicts, and the provider used.

The agent is intentionally bounded. It does not browse, execute shell commands, access a database, or make project decisions outside the supplied JSON contract.

### Use of AI

Gemini is used specifically for semantic interpretation, including meaning that simple regular expressions may miss. The app uses deterministic logic for:

- Recognizing known currency formats.
- Parsing weekdays and specific times.
- Detecting certain named deliverables.
- Resolving ordinal weekdays.
- Gating PDF eligibility.
- Allocating and validating task durations.

This hybrid approach is more robust than relying exclusively on a language model, and it keeps part of the behavior testable.

---

## Features

### Request capture

- Project name and original client request.
- In-app example request.
- A 12,000-character limit.
- Original source text retained with every result.

### AI-assisted requirement analysis

- Eight requirement categories:
  - Objective
  - Deliverables
  - Features
  - Constraints
  - Deadline
  - Budget
  - Responsibilities
  - Audience
- Confirmed, unclear, and missing status for every category.
- Clarification questions for vague or under-defined details.
- Conflict explanations.
- Gemini and fallback-provider status.

### Human review and editing

- Edit the original request and re-run analysis.
- Edit every requirement value.
- Change the status of each requirement.
- Confirm or remove AI uncertainty.
- Copy a text summary of the brief.

### Project workspace

- Recent-project overview.
- Project search for larger local workspaces.
- Browser-local saving indicator.
- Responsive navigation for desktop and mobile.
- Loading, validation, and retry states.

### Planning and export

- PDF eligibility only after all eight areas are confirmed.
- Deadline parsing for weekdays, ordinal weekdays, times, and explicit calendar dates.
- Positive and complete task time allocation.
- Owner and duration labels.
- Downloadable A4 project brief and task-plan PDF.

---

## Minimum viable product

The MVP is the complete first-stage workflow:

> **Raw request -> requirement map -> human review -> confirmed brief -> deadline-based task plan**

Included in the MVP:

- React interface.
- Express API.
- Gemini semantic analysis with a fallback extractor.
- LangGraph orchestration.
- Eight-field requirement model.
- Status and conflict reporting.
- Clarification questions.
- Local project storage.
- Editable briefs.
- Deadline-based task allocation.
- PDF export.
- Automated tests for extraction and planning behavior.

The MVP does not require user accounts, a database, team collaboration, payment processing, or a third-party project-management integration.

---

## Uniqueness

BriefReady differs from a conventional generative AI chatbot in four ways:

1. **Structured output:** It organizes the request into a predefined requirements model instead of producing an open-ended paragraph.
2. **Uncertainty awareness:** It distinguishes confirmed, unclear, and missing information.
3. **Human control:** It allows users to edit source-derived fields and statuses before export.
4. **Downstream usefulness:** It converts the approved brief into a timed task plan and PDF.

A general AI chat can rewrite a request, but it does not necessarily enforce a requirement schema, expose missing fields, preserve source context, prevent premature PDF planning, or schedule tasks to a confirmed deadline.

BriefReady is also domain-neutral enough for many project types while retaining a specific output model for the ambiguity problems freelancers encounter most often.

---

## Technology stack

| Technology | Where it is used | Why it was chosen for this feature |
|---|---|---|
| React 18 | Interactive frontend, project workspace, editors, dialogs, and dashboard | Declarative component state is suitable for the project list, active project, loading states, and editable forms |
| Vite 6 | Frontend build and local development server | Fast development startup and HMR, with a simple proxy from `/api` to port 3001 during local development |
| JavaScript (ES modules) | Frontend and backend | A consistent language across the browser and Node server reduces context switching and avoids an unnecessary compiled boundary |
| Tailwind CSS and PostCSS | Utility styling and CSS processing | Tailwind accelerates the responsive interface; PostCSS supplies the build pipeline |
| Express 4 | REST API at `/api/analyze` and `/api/health` | Small, explicit HTTP API with mature middleware and straightforward Node deployment |
| Node.js | API runtime and test runner | Keeps the application one JavaScript ecosystem and supports the same deployment for the API |
| LangGraph | Agent state graph and extraction workflow | Makes the analysis step explicit and provides a compileable, bounded workflow rather than an ad hoc chain |
| Google Gemini through LangChain | Semantic extraction of requirements, questions, and conflicts | Suitable for interpreting informal language, synthesizing fields, and following the strict JSON prompt contract |
| `chrono-node` | Date and relative-deadline parsing | Provides a tested natural-language date parser instead of maintaining a large date grammar locally |
| jsPDF | Browser-generated PDF export | Produces downloadable PDF files locally without sending project data to a separate document service |
| `cors` | Cross-origin API access | Allows the separately deployed static frontend to call the API in development and production |
| `dotenv` | Local server environment variables | Loads server-only configuration such as Gemini credentials and port values |
| Node test runner | Unit and integration-style logic tests | Uses the built-in test framework, avoiding unnecessary test-framework dependencies |
| Concurrently | Runs Vite and the Express API together | Provides one-command local development for the frontend and backend |

---

## Why these technologies

### React instead of a more complex framework

React was selected because BriefReady is primarily an interactive stateful client, not a server-rendered application. React gives fine-grained control over project state, editing modes, and loading states without requiring Next.js server routing or framework infrastructure.

A framework such as Next.js could support server-rendered routes and server actions, but those features are not needed for the current MVP and would add deployment and API integration complexity.

### Vite instead of a traditional Webpack setup

Vite is small and fast for this single-page application. It provides local HMR and straightforward production output. It also supports a configurable development proxy, allowing the frontend to call `/api` while the Express server listens on port 3001.

### Express instead of a serverless or heavier backend framework

Express is appropriate for two clearly scoped endpoints. NestJS or a larger enterprise framework would introduce modules, decorators, dependency containers, and more configuration that the MVP does not justify.

### LangGraph instead of calling Gemini without orchestration

The graph defines a controlled workflow and state boundary. It also makes it possible to add verification, retry, or multi-node operations later. The MVP only needs one extraction node, so an external agent framework is intentionally not used.

### Gemini and LangChain instead of using a general chatbot in the browser

The Gemini key remains server-side. This prevents key exposure and allows the response to be validated and merged with fallback extraction. LangChain provides an API adapter for Gemini and keeps the model call behind application code instead of coupling it directly to React.

Using browser-only AI would force the application to expose a credential or require a user-specific provider setup. Keeping AI on the API is safer for the MVP.

### `chrono-node` instead of bespoke date parsing

Project deadlines include natural language such as "this Thursday" and "the second Friday of April 2027 at 2:30 p.m." `chrono-node` handles broad date parsing, while a small custom ordinal-weekday parser handles edge cases and certainty checks.

### jsPDF instead of a remote PDF service

jsPDF creates the document in the browser. This avoids adding a PDF microservice or sending the complete project brief to a third-party document API. It is suitable for the MVP and keeps PDF generation available offline after the app has loaded.

### Local storage instead of a database

The MVP's requirements do not require shared projects or server persistence. Local storage provides an immediate, private, zero-infrastructure workspace. A database will become appropriate only when accounts, synchronization, team collaboration, or server-side project history are added.

---

## Implementation

### Frontend request flow

The React frontend:

1. Creates a project object.
2. Saves it to React state and browser local storage.
3. Sends the original request to `POST /api/analyze`.
4. Updates the project with requirements, questions, conflicts, and provider details.
5. Provides editing and re-analysis controls.
6. Generates the PDF locally from the updated analysis.

In production, the frontend uses `VITE_API_URL` as the API origin. In local development, an empty API URL preserves the Vite `/api` proxy.

### API flow

The Express API:

- Enables JSON request parsing with a 100 KB limit.
- Validates that `request` is a non-empty string.
- Rejects requests longer than 12,000 characters with HTTP 413.
- Calls `analyzeRequest`.
- Redacts the Gemini key from logged errors.
- Avoids exposing detailed model errors in production.
- Exposes a health endpoint.

### Analysis merge

The server:

1. Runs Gemini extraction when `GEMINI_API_KEY` is configured.
2. Always creates a deterministic fallback analysis.
3. Reconstructs exactly the eight required fields.
4. Uses deterministic values for explicit dates, budgets, and deliverables when the model is missing or incomplete.
5. Marks deadline, budget, and deliverable fields confirmed when the deterministic fallback identifies an explicit value.

This merge improves extraction resilience but does not claim perfect semantic understanding.

---

## Requirements model

| Key | Purpose |
|---|---|
| `objective` | The central outcome of the project |
| `deliverables` | Concrete outputs such as pages, forms, reports, or applications |
| `features` | Requested functionality or integrations |
| `constraints` | Platform, compatibility, accessibility, or process restrictions |
| `deadline` | Delivery date, milestone, or time requirement |
| `budget` | Explicit cost or spending range |
| `responsibilities` | Work allocated to the client or freelancer |
| `audience` | Intended users or visitors |

Every field has a label, value, and status. An empty or absent value may be marked missing. Subjective language may be marked unclear. Only explicit text should be confirmed by the extraction logic.

---

## Task planning implementation

The task planner:

1. Requires all eight fields to be confirmed.
2. Parses a future deadline.
3. Rejects elapsed deadlines.
4. Creates tasks for:
   - the objective,
   - audience,
   - responsibilities,
   - deliverables,
   - features, and
   - constraints.
5. Gives each task a relative weight.
6. Allocates at least one minute to every task.
7. Divides the remaining window by weight and remainder fractions.
8. Verifies that all task durations sum to the complete deadline window.
9. Schedules tasks sequentially from the current time to the deadline.

The PDF includes the original field values, owner, duration, and start/end timestamps.

This is a planning aid, not a validated estimate of project effort. It evenly schedules within a deadline using simple weights; it does not predict real implementation time.

---

## Feasibility

BriefReady is technically feasible because it is built from existing, accessible components:

- A browser-only React interface provides immediate feedback.
- An Express API can validate and route requests.
- Gemini provides semantic extraction as an external service.
- LangGraph provides a structured orchestration boundary.
- `chrono-node` provides date parsing for deadline values.
- jsPDF provides client-side export.
- Local storage requires no database or infrastructure in the MVP.
- Node's built-in test runner supports repeatable automated validation.

The system can operate without external AI through the deterministic fallback. This means analysis does not become completely unavailable if the Gemini key is absent or the provider is temporarily unreachable.

Operational feasibility also follows from the deployment model: the frontend can be a static site, and the API can be a small Node web service. There is no distributed database or separate PDF service in the MVP.

---

## Research supporting the solution

The following sources support the design rationale. They do **not** prove that BriefReady's specific implementation is accurate or effective; product-specific evaluation is still required.

1. **Berry, D. M., and Kamsties, E. (2004), "Ambiguity in Requirements Specification."**
   - The chapter discusses how ambiguity in natural-language requirements specifications can undermine interpretation.
   - Supporting relevance: ambiguity should be exposed and clarified rather than silently resolved.
   - https://doi.org/10.1007/978-1-4615-0465-8_2

2. **Necula, S.-C., Dumitriu, F., and Greavu-Șerban, V. (2024), "A Systematic Literature Review on Using Natural Language Processing in Software Requirements Engineering," *Electronics*, 13(11), 2055.**
   - The review covers NLP and machine-learning techniques in requirements engineering.
   - Supporting relevance: AI-assisted extraction is an active field, but integration challenges mean human review remains important.
   - https://doi.org/10.3390/electronics13112055

3. **Amershi, S., Weld, D., Vorvoreanu, M., et al. (2019), "Guidelines for Human-AI Interaction," CHI.**
   - The paper presents interaction guidelines for keeping AI systems understandable and controllable.
   - Supporting relevance: users should be able to review, correct, and guide extracted output.
   - https://doi.org/10.1145/3290605.3300233

4. **Ji, Z., Lee, N., Frieske, R., et al. (2023), "Survey of Hallucination in Natural Language Generation," *ACM Computing Surveys*, 55(12), Article 248.**
   - The survey describes unsupported or unintended content generated by language systems and mitigation research.
   - Supporting relevance: values should remain connected to the source request and human review should be preserved.
   - https://doi.org/10.1145/3571730

5. **ISO/IEC/IEEE 29148:2018, *Systems and software engineering - Life cycle processes - Requirements engineering*.**
   - The standard discusses qualities such as unambiguous, consistent, complete, and verifiable requirements.
   - Supporting relevance: BriefReady surfaces missing details and conflicts for clarification.
   - https://www.iso.org/standard/72089.html

6. **ISO 21502:2020, *Project, programme and portfolio management - Guidance on project management*.**
   - The standard provides project-management process guidance that includes planning and scheduling considerations.
   - Supporting relevance: a requirements brief can feed planning and schedule communication.
   - https://www.iso.org/standard/74947.html

7. **Tabassi, E. (2023), *Artificial Intelligence Risk Management Framework (AI RMF 1.0)*, NIST AI 100-1.**
   - NIST provides a framework for managing AI risks and encouraging trustworthy use.
   - Supporting relevance: AI-generated briefs need oversight, testing, documentation, and careful communication.
   - https://doi.org/10.6028/NIST.AI.100-1

---

## Architecture

```text
Browser / React
  |
  | POST /api/analyze
  v
Express API
  |
  | LangGraph state graph
  v
Gemini extraction          Deterministic fallback extraction
  |                              |
  +---------- merge ------------+
                 |
                 v
      Requirements + questions + conflicts
                 |
                 v
      Editable React brief
                 |
                 v
      Confirmed task planner + jsPDF
```

Projects and edits are stored in browser `localStorage`; the server does not require a database for the MVP.

---

## Local setup

### Prerequisites

- Node.js
- npm

### Install and run

```bash
npm install
npm run dev
```

Open:

- Frontend: http://localhost:5173
- API: http://localhost:3001
- Health check: http://localhost:3001/api/health

The development command runs Vite and the Node API concurrently. Vite proxies `/api` to `http://localhost:3001`.

---

## Environment variables

Create or update `.env` in the project root:

```env
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
PORT=3001
VITE_API_URL=
```

| Variable | Required | Use |
|---|---:|---|
| `GEMINI_API_KEY` | No | Enables Gemini semantic extraction; keep server-side only |
| `GEMINI_MODEL` | No | Gemini model name; defaults to `gemini-3.5-flash-lite` |
| `PORT` | No | Express API port; defaults to 3001 |
| `VITE_API_URL` | No | Public API origin for a separate frontend deployment |

Never put `GEMINI_API_KEY` in a `VITE_` variable or React source. The key should only be available to the API service.

For local development, leave `VITE_API_URL` empty. For a separately hosted frontend, set it to the API origin such as:

```env
VITE_API_URL=https://your-api.onrender.com
```

Vite embeds `VITE_` values at build time, so the frontend must be rebuilt after changing this variable.

---

## Deployment

### API Web Service

Suggested Render settings:

- Runtime: Node
- Build command: `npm ci`
- Start command: `npm start`
- `GEMINI_API_KEY`: configured as a secret
- `GEMINI_MODEL`: optional
- `NODE_ENV=production`

Render provides `PORT`, and the server uses it automatically.

### Frontend Static Site

Suggested Render settings:

- Build command: `npm ci && npm run build`
- Publish directory: `dist`
- `VITE_API_URL`: API service URL, without a trailing slash

The API currently allows cross-origin requests with `cors()`. Before a public release, it should be restricted to the deployed frontend origin.

---

## Testing and validation

Run all tests:

```bash
npm test
```

The test suite currently validates:

- Weekday and specific-time deadline recognition.
- Indian and international currency extraction.
- Named deliverable extraction.
- PDF eligibility for all eight confirmed fields.
- Ordinal weekday and time parsing.
- Positive task durations.
- Exact task-duration allocation.
- Rejection of elapsed deadlines.

Test status should be reported honestly; this README does not replace the output of the test runner.

---

## Limitations and responsible use

BriefReady is a requirements-assistance tool, not an authoritative requirements analyst.

Important limitations include:

- Gemini can omit, reinterpret, or hallucinate details.
- Natural-language ambiguity may not be detected.
- Dates can depend on locale and the reference date.
- `chrono-node` and regex patterns do not cover every language or format.
- Budget extraction is limited to recognized currency patterns.
- Conflict detection is rule-based and does not replace legal or contractual review.
- Task weights are heuristic and do not represent measured developer productivity.
- A confirmed deadline is not proof of feasibility.
- The browser-only MVP is not synchronized across devices.
- Data in local storage can be cleared by browser settings or browser data removal.
- The MVP has no authentication or server-side access control.

The interface should therefore be used as a starting point for a client conversation, not as an automatically binding project contract.

For responsible use:

- Keep the original request visible.
- Let users edit extracted values.
- Do not present a missing fact as confirmed.
- Require human confirmation before PDF download.
- Review confidentiality before sending client requests to Gemini.
- Use a production CORS allowlist.
- Validate AI output with real project requests.

---

## Future roadmap

Potential extensions include:

1. **Better verification**
   - Add a source-provenance field for every extracted value.
   - Validate model JSON before merging it.
   - Add confidence scores with explicit explanations.

2. **Client collaboration**
   - Add accounts and server-side project storage.
   - Share drafts with clients.
   - Track answers and decision history.

3. **Project integrations**
   - Export to Trello, Jira, Notion, or Google Tasks.
   - Generate calendar milestones.
   - Import brief text from email or uploaded documents.

4. **Planning improvements**
   - Add team availability and working hours.
   - Use resource and skill estimates.
   - Include buffers and dependencies.
   - Replace simple weights with measured estimation data.

5. **Multi-language support**
   - Support multilingual requests.
   - Add localized date and currency parsing.

6. **Evaluation**
   - Create a labeled requirements-extraction dataset.
   - Measure precision and recall for each field.
   - Measure ambiguity detection and conflict detection.
   - Conduct usability testing with freelancers and clients.

7. **Security and governance**
   - Restrict CORS to the production origin.
   - Add rate limiting and request quotas.
   - Add audit logs and secret rotation.
   - Add a configurable AI-provider policy.
