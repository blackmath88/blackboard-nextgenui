import { Schema } from 'effect'
import { defineMessageUnion } from 'foldkit/message'

import { InspectorTab, Page } from './model.js'

export const Message = defineMessageUnion({
  OpenedPage: { page: Page },
  SelectedSpecimen: { id: Schema.String },
  SelectedRefused: { id: Schema.String },
  SelectedInspector: { tab: InspectorTab },
  ToggledInspector: {},
  ResetSpecimen: { id: Schema.String },

  // surface → host. `effect` is re-checked against the stored surface in the host.
  SurfaceEvent: { host: Schema.String, node: Schema.String, effect: Schema.Unknown },
  ConfirmedApproval: { host: Schema.String },
  DeclinedApproval: { host: Schema.String },
  DismissedQuestion: { host: Schema.String },

  // loop
  ChangedDraft: { value: Schema.String },
  SubmittedDraft: {},
  ClickedPrompt: { prompt: Schema.String },
  TickedStream: {},
  InspectedPacket: { index: Schema.NullOr(Schema.Number) },
  ResetLoop: {},
})
export type Message = typeof Message.Type
