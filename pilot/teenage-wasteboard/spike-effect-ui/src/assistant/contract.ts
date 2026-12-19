// What an assistant may answer. Two channels:
//   board     — the Wasteboard engine's existing Reply contract (decoded and checked by the engine, unchanged);
//   workspace — proposals about the composition and about human decisions, in a closed vocabulary.
// Every workspace proposal is data. It names a known module, an existing instance or an existing atom; it carries
// no code, markup, styles or permissions. Decoding is strict: an extra key is a refusal, not a warning.
import { Schema } from 'effect'
import { Mode, ModuleId, Region } from '../workspace/journal.ts'

export const WorkspaceOp = Schema.Union([
  /** Bring a known module into the workspace. */
  Schema.Struct({ op: Schema.Literal('mount'), module: ModuleId, mode: Mode, region: Region }),
  /** Take an instance out. Its accepted record stays in the journal. */
  Schema.Struct({ op: Schema.Literal('unmount'), instance: Schema.String }),
  /** Change how an instance is presented (size, place). */
  Schema.Struct({ op: Schema.Literal('present'), instance: Schema.String, mode: Mode, region: Region }),
  /** Suggest a scenario value. Never applied without the user: it becomes a human decision only on acceptance. */
  Schema.Struct({ op: Schema.Literal('adjust'), assumption: Schema.String, value: Schema.Finite }),
  /** Suggest selecting an existing option. Same rule as adjust. */
  Schema.Struct({ op: Schema.Literal('select'), entity: Schema.String }),
  /** Open an existing decision for review in the decision record. */
  Schema.Struct({ op: Schema.Literal('review'), decision: Schema.String }),
])
export type WorkspaceOp = typeof WorkspaceOp.Type

export const WorkspaceChannel = Schema.Struct({
  /** The layout revision the assistant read. A proposal against an older layout is refused as stale. */
  basis: Schema.Struct({ layout: Schema.Number }),
  ops: Schema.Array(WorkspaceOp).check(Schema.isMaxLength(6)),
})
export type WorkspaceChannel = typeof WorkspaceChannel.Type

/** The envelope. `board` stays `unknown` here on purpose: the engine is its only judge. */
export const AssistantReply = Schema.Struct({
  board: Schema.Unknown,
  workspace: Schema.optionalKey(WorkspaceChannel),
})
export type AssistantReply = typeof AssistantReply.Type

export const decodeAssistantReply = (raw: unknown) =>
  Schema.decodeUnknownResult(AssistantReply)(raw, { onExcessProperty: 'error' })

/** What the host shows the assistant about the composition (added beside the engine's packet). */
export interface WorkspaceContext {
  readonly layout: number
  readonly catalogue: ReadonlyArray<{ readonly module: ModuleId; readonly modes: ReadonlyArray<Mode> }>
  readonly mounted: ReadonlyArray<{ readonly instance: string; readonly module: ModuleId; readonly mode: Mode; readonly region: Region }>
  /** Scenario values the assistant may suggest changing, with their bounds. */
  readonly adjustable: ReadonlyArray<{ readonly assumption: string; readonly label: string; readonly value: number; readonly min: number; readonly max: number }>
  /** What it may propose at all in this experience. */
  readonly may: ReadonlyArray<WorkspaceOp['op']>
}

/** One request to an assistant: the engine packet (unknown here; built and owned by the engine) plus the workspace. */
export interface AssistantRequest {
  readonly requestId: string
  readonly question: string
  readonly packet: unknown
  readonly workspace: WorkspaceContext
}
