# Why I'm fascinated by Effect UI

*And how it connects to my obsession with Alchemy*

> Owner's essay, shared on 2026-12-19 as the reason this repository is moving from Foldkit to Effect UI. Kept as written; only the formatting was turned into Markdown (diagrams as Mermaid, tables as tables). `Experience.define` below is the owner's proposed abstraction, not an Effect UI API.

I think we're slowly discovering that your interest in Effect, Alchemy, Foldkit and now Effect UI follows a surprisingly consistent line of thinking.

It begins with a question you already formulated in your original Alchemy notes:

> When the activity changes, how much of the surrounding system can change with it, and who has to do the connecting?

Alchemy gave you a way to explore this question through infrastructure.

Effect UI gives you a way to explore it through interaction.

And suddenly, we can start thinking about both together.

---

## 01 — The original fascination with Alchemy

What fascinated you about Alchemy was the possibility of absorbing responsibilities into the application that traditionally existed somewhere outside it.

Think of your original photo booth experiment.

```mermaid
flowchart TD
    A[Photo Booth Application]
    A --> B[Storage]
    A --> C[Database]
    A --> D[Authentication]
    A --> E[Processing]
    A --> F[Hosting]
    A --> G[Distribution]
```

Someone has to provision, configure, connect and eventually retire all these things.

Your Pac-Man analogy was about progressively swallowing that external wiring into the application definition.

```mermaid
flowchart TD
    subgraph Application["Programmable application"]
        A[Photo Booth]
        B[Storage definition]
        C[Database definition]
        D[Access policies]
        E[Processing]
        F[Deployment]
    end
    Application --> G[Actual infrastructure]
```

The underlying resources continue to exist.

What changes is where the knowledge of their relationships lives.

Instead of living across dashboards, configuration files, documentation and the memory of individual engineers, more of it becomes explicit, executable and reviewable.

That's what attracted you to vertical integration.

And it raises a question.

How far can we take this?

---

## 02 — Effect UI continues the same thought

Until now, we've mostly considered the frontend as the final visual representation of our application.

We build the application, establish its infrastructure and then give it a user interface.

```mermaid
flowchart BT
    A[Infrastructure] --> B[Services]
    B --> C[Application logic]
    C --> D[User interface]
```

Effect UI encourages us to reconsider that last layer.

An interface can itself be an arrangement of independently functioning programs, each with defined responsibilities, dependencies, state and lifecycle.

```mermaid
flowchart TD
    A[Application]
    A --> B[Document Viewer]
    A --> C[Analysis Module]
    A --> D[Review Module]
    A --> E[Export Module]
    B --> F[Rendering service]
    C --> G[Analysis service]
    D --> H[Approval service]
    E --> I[Storage service]
```

Each module can bring its own behaviour into the application.

That makes the interface itself something we can compose architecturally.

And this is where the relationship with Alchemy becomes interesting.

---

## 03 — Three technologies, one architectural philosophy

| | Effect | Alchemy | Effect UI |
|---|---|---|---|
| Concern | Computation | Infrastructure | Interaction |
| Building block | Effect | Resource | Component |
| Dependencies | Services | Resource relationships | Services, props, providers |
| Lifecycle | Execution and scopes | Provisioning and reconciliation | Mounting and rendering |
| Failure | Typed errors | Resource failures | Interaction and runtime failures |
| Composition | Programs | Infrastructure stacks | Component trees |
| Environment | Runtime | Infrastructure providers | Rendering hosts |

All three let us describe systems through composable definitions while delegating parts of their execution to a runtime or engine.

The implementations differ considerably. The underlying attraction is similar.

```mermaid
flowchart BT
    E[Effect]
    E --> A[Alchemy]
    E --> U[Effect UI]

    A --> I[Programmable infrastructure]
    U --> V[Programmable interaction]

    I --> S[Composable software systems]
    V --> S
```

For us, Effect is becoming a common language in which we can explore increasingly large parts of a software system.

---

## 04 — From reusable components to reusable capabilities

I think this is one of your most interesting ideas.

Historically, when we've discussed building a component library, we've thought about things like:

- Buttons
- Sliders
- Toggles
- Menus
- Calendars
- Inspectors
- Navigation

All essential.

But what happens when we increase the unit of reuse?

| Visual primitive | Interactive component | Functional module |
|---|---|---|
| Button | Confirmation dialog | Approval workflow |
| Progress bar | Job monitor | Processing pipeline monitor |
| Image | Camera preview | Photo capture |
| Textarea | Transcript editor | Transcription review |
| Table | Findings explorer | Accessibility assessment |
| File input | Document uploader | Document ingestion |
| Chart | Interactive visualization | Benchmark evaluation |

A functional module could package:

- Its own domain model.
- Its own interaction logic.
- Its own commands.
- Its own error handling.
- Its own tests.
- Its own dependency requirements.
- Its own lifecycle.
- Its own visual representation.

It becomes something we can install into an experience.

Reusable behavioural modules are an established software architecture idea. Effect UI gives us a particularly interesting way to implement them within our existing Effect ecosystem.

A camera, for example

```mermaid
flowchart TD
    subgraph Camera["Camera module"]
        A[Camera state]
        B[Interaction logic]
        C[Capture commands]
        D[Error handling]
        E[Visual controls]
        F[Lifecycle]
    end

    G[Camera service] --> Camera
    H[Design system] --> Camera
    I[Permission policy] --> Camera

    Camera --> J[Captured photograph]
```

We could reuse this module in:

- A photo booth.
- A scientific observation application.
- A document scanner.
- A field research application.
- A visual incident reporting system.

The surrounding application determines the purpose, configuration, permissions and destination of the resulting photograph.

The module knows how to perform its particular job.

---

## 05 — Autonomy with governance

This is probably where your professional background in organizational development becomes particularly relevant.

You're interested in decentralization, but you're equally interested in how decentralized systems remain coherent.

The same organizational questions appear in software architecture.

| Organizational design | Software architecture |
|---|---|
| Mandate | Component responsibility |
| Decision-making authority | Allowed operations |
| Resources | Dependencies |
| Collaboration | Events and contracts |
| Corporate identity | Design system |
| Governance | Policies |
| Accountability | Traceability and receipts |
| Organizational structure | Application composition |

An autonomous team can make decisions within its mandate while operating under shared organizational rules.

An autonomous component can behave similarly.

I would therefore explore an architecture with five distinct responsibilities.

```mermaid
flowchart TD
    G[Governance]
    G --> D[Design system]
    G --> P[Permissions]
    G --> C[Composition rules]

    D --> M[Functional modules]
    P --> M
    C --> M

    M --> A[Application experience]
```

The components own their internal behaviour.

The surrounding system establishes:

- What they are allowed to do.
- Which services they receive.
- How they should look.
- How they communicate.
- How long they should exist.
- What evidence they must leave behind.

This is where our interest in Effect UI becomes much more than a frontend engineering question.

We're exploring how to design modular organizations of software.

---

## 06 — UI as infrastructure

This is our more speculative research direction.

Infrastructure as Code allows us to describe an environment programmatically.

What would it mean to describe an entire user experience in a similar way?

Imagine the following conceptual definition. This is our proposed abstraction, not an existing Effect UI API.

```ts
const ReviewWorkspace = Experience.define({
  purpose: "Accessibility review",

  modules: [
    DocumentViewer,
    FindingsExplorer,
    CorrectionInspector,
    ApprovalWorkflow
  ],

  design: LiquidGlass,

  capabilities: [
    ReadDocument,
    ProposeCorrection,
    ApproveCorrection
  ],

  host: Browser,

  lifetime: Duration.days(14)
})
```

From this definition, we could potentially derive:

- The interface.
- Required backend capabilities.
- Infrastructure requirements.
- Access configuration.
- Navigation.
- Available actions.
- Resource lifetimes.
- Cleanup procedures.

```mermaid
flowchart TD
    A[Experience definition]

    A --> B[Effect UI]
    A --> C[Effect]
    A --> D[Alchemy]
    A --> E[Governance]

    B --> F[Interface]
    C --> G[Services]
    D --> H[Infrastructure]
    E --> I[Access policies]

    F --> J[Running experience]
    G --> J
    H --> J
    I --> J
```

This would extend our original vertical integration experiment into the human-facing part of the system.

The particularly interesting question becomes:

> Could we provision an entire working environment as easily as we currently provision a database?

---

## 07 — Software as an activity

This connects directly to our earlier discussions about Alchemy, Sam Goodwin and the forkable company.

Your original criticism was that a company is usually founded once.

But organizations perform activities repeatedly.

- A university runs a training programme.
- A municipality reviews its accessibility.
- A research group starts an experiment.
- A photographer organizes an event.
- A medical practice documents a consultation.
- A team launches a hackathon.
- An engineering agent executes a mission.

Every activity requires a particular combination of infrastructure, people, permissions, information and interfaces.

And every activity has a lifecycle.

```mermaid
flowchart LR
    A[Prepare] --> B[Activate]
    B --> C[Work]
    C --> D[Conclude]
    D --> E[Retain evidence]
    D --> F[Release resources]
```

This is where the combination of Alchemy and Effect UI becomes particularly powerful as a research hypothesis.

We could compose software around the activity itself.

| Activity | Provisioned experience | What survives |
|---|---|---|
| Photo festival | Capture, moderation, gallery | Approved photographs |
| Accessibility assessment | Viewer, findings, corrections | Report and accepted repairs |
| Hackathon | Team spaces, challenges, evaluation | Submissions and results |
| Training | Exercises, demonstrations, feedback | Learning records |
| Scientific observation | Instrument controls, monitoring | Observation data |
| AI coding mission | Assignment, execution, review | Code and verified receipts |

The working environment can be temporary while its meaningful outcomes remain durable.

This is also where we have to be particularly precise about trust. An experience can be copied without automatically copying its users, authority, secrets, consent or access rights.

Reuse the capability. Re-establish the authority.

---

## 08 — And suddenly AI becomes interesting again

We've spent a lot of time exploring AI-generated interfaces, HTML prototypes, Blackboard, HERMES and agent-driven development.

One of the problems with generative UI is that generating a complete application from scratch every time introduces enormous uncertainty.

But imagine an agent that has access to an established library of verified functional modules.

```mermaid
flowchart TD
    A[User intention] --> B[AI proposes a workspace]
    B --> C[Module catalogue]
    C --> D[Validated composition]
    D --> E[Effect UI]
    D --> F[Approved services]
    D --> G[Alchemy resources]
    E --> H[Working environment]
    F --> H
    G --> H
```

The agent could determine:

- Which modules are useful for the task?
- Which information should be visible?
- Which interactions are required?
- Which services are needed?
- Which existing resources can be reused?

A deterministic system validates the proposed composition against the available capabilities and policies.

This connects directly to Blackboard.

A conversation could produce a temporary working environment composed of real, tested software modules.

Imagine telling an assistant:

> We're reviewing the accessibility of these 40 PDFs with three people next Thursday. Prepare the workspace.

The resulting system could assemble a document viewer, findings explorer, assignment board, correction interface and approval workflow.

When the review ends, the temporary workspace can disappear.

The accepted findings and decisions remain.

---

## 09 — How our existing projects fit together

Looking across our repositories, I think a coherent research programme is emerging.

| Project | Role in the wider exploration |
|---|---|
| What Even Is Alchemy | Understanding programmable infrastructure |
| Effect UI | Understanding programmable interaction |
| Foldkit UI Agent | Reusable components and implementation knowledge |
| Teenage Wasteland | Visual identity and interaction design |
| Grimoire | Reusable engineering knowledge |
| Firebringer | Programmable engineering work |
| FRAME | Event-based experiences |
| APERTURE | Programmable scientific capabilities |
| Little Beaver | Temporary analytical capabilities |
| Blackboard | Dynamically composed workspaces |
| Accessibility Red Team | Real-world application and validation |

They are exploring different aspects of a shared question.

How much of the software surrounding a human activity can become composable, programmable and reusable?

---

## 10. What we've already demonstrated

Importantly, we now have some initial evidence beyond the concept.

From our Mission 08A research:

| Hypothesis | Current evidence |
|---|---|
| Components can own independent lifecycles | Demonstrated |
| Application operations can outlive their visual controls | Demonstrated in the synthetic save workflow |
| The same module can consume different capabilities | Demonstrated |
| Access can change during an operation | Demonstrated with synthetic services |
| Interaction logic can travel between rendering environments | Demonstrated with a custom terminal adapter |
| Workspace definitions can inform infrastructure reconciliation | Demonstrated with an offline Alchemy experiment |
| Effect UI automatically reduces implementation complexity | Unproven |
| Entire experiences can be provisioned and retired safely | Open research |
| AI can reliably compose governed applications | Open research |

That distinction is important. We have established some of the building blocks. The larger architectural thesis remains to be tested.

---

## 11. The larger thesis

If I were to formulate this in your voice, as a continuation of *Why I tinker with Alchemy*, I would put it like this:

> My fascination with Alchemy started with the possibility of bringing infrastructure into the programming model of an application.
>
> I wanted to understand how much of the work surrounding an application could become part of its definition. How much of the configuration, integration, provisioning and cleanup could become explicit, executable and reusable?
>
> Effect UI extends that curiosity into the interface itself.
>
> I'm interested in components that carry meaningful behaviour, understand their dependencies, manage their own state and lifecycle, and can participate in different applications under shared governance.
>
> I'm interested in whether we can progressively move from designing individual software products towards designing reusable capabilities that can be assembled around different human activities.
>
> Infrastructure, computation, interaction and governance would each have their own responsibilities, while sharing enough of a programming model to be composed coherently.
>
> Ultimately, I want to explore whether we can create software environments that emerge when an activity begins, adapt while it unfolds, and disappear when they're no longer needed, leaving behind the things that matter.

Alchemy made me curious about programmable infrastructure.

Effect UI makes me curious about programmable experiences.

Together, they make me curious about software as an activity.
