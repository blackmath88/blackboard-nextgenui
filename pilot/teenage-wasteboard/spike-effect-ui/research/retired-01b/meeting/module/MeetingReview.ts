// Meeting review · a controlled functional module. Props in (record, statuses, mandate, mode), requests out.
// Its only state is which piece of evidence is on show. Accepting or rejecting is a request the host may refuse.
import { Command } from 'effect/ui'
import { Html, HtmlCommand } from 'effect/ui/html'
import type { Proposal, Segment } from '../../meeting/contract.ts'
import {
  MeetingReviewEvents, MeetingReviewMessage, MeetingReviewModel, MeetingReviewProps, type ProposalStatus,
} from './schema.ts'

/** The transcript row on show. Only one row carries it at a time. */
const Highlighted = Html.ref('MeetingReviewHighlighted', 'li')

export const clock = (s: number) => {
  const t = Math.max(0, Math.floor(s))
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(sec).padStart(2, '0')}`
}

/** Split `text` into plain runs and marked runs for every quote that occurs in it (first occurrence each). */
export const markRuns = (text: string, quotes: ReadonlyArray<string>, active: string | null) => {
  const ranges = quotes
    .map((q) => ({ q, at: text.indexOf(q) }))
    .filter((r) => r.q !== '' && r.at >= 0)
    .map((r) => ({ from: r.at, to: r.at + r.q.length, active: r.q === active }))
    .sort((a, b) => a.from - b.from || b.to - a.to)
  const merged: Array<{ from: number; to: number; active: boolean }> = []
  for (const r of ranges) {
    const last = merged[merged.length - 1]
    if (last && r.from <= last.to) { last.to = Math.max(last.to, r.to); last.active ||= r.active }
    else merged.push({ ...r })
  }
  const runs: Array<{ text: string; mark: null | 'quote' | 'active' }> = []
  let at = 0
  for (const r of merged) {
    if (r.from > at) runs.push({ text: text.slice(at, r.from), mark: null })
    runs.push({ text: text.slice(r.from, r.to), mark: r.active ? 'active' : 'quote' })
    at = r.to
  }
  if (at < text.length) runs.push({ text: text.slice(at), mark: null })
  return runs
}

const STATUS_LABEL: Record<ProposalStatus, string> = { open: 'OPEN', accepted: 'ACCEPTED', rejected: 'REJECTED' }

export const MeetingReview = Html.component({
  name: 'MeetingReview', props: MeetingReviewProps, model: MeetingReviewModel,
  message: MeetingReviewMessage, events: MeetingReviewEvents,
}).make({
  init: () => null,
  update: ($, msg) => {
    const p = $.props
    const statusOf = (id: string): ProposalStatus => p.statuses[id] ?? 'open'
    const known = (id: string) => p.record.proposals.some((x) => x.id === id)
    switch (msg._tag) {
      case 'ShowedEvidence':
        if (!p.record.segments.some((s) => s.id === msg.segment)) return $.model
        return $.set({ segment: msg.segment, quote: msg.quote })
          .run(HtmlCommand.scrollIntoView(Highlighted, () => MeetingReviewMessage.Scrolled(), { block: 'nearest', behavior: 'smooth' }).pipe(Command.asNoop))
      case 'ClearedEvidence':
        return $.set(null)
      case 'Accepted':
        return p.mandate.accept && known(msg.proposal) && statusOf(msg.proposal) === 'open'
          ? $.emit(MeetingReviewEvents.RequestedAccept({ proposal: msg.proposal })) : $.model
      case 'Rejected':
        return p.mandate.accept && known(msg.proposal) && statusOf(msg.proposal) === 'open'
          ? $.emit(MeetingReviewEvents.RequestedReject({ proposal: msg.proposal })) : $.model
      case 'Scrolled':
        return $.model
    }
  },
  view: (h, shown) => {
    const p = h.props
    const r = p.record
    const statusOf = (id: string): ProposalStatus => p.statuses[id] ?? 'open'
    const people = new Map(r.participants.map((x) => [x.id, x] as const))
    const nameOf = (id: string) => people.get(id)?.displayName ?? id
    const segments = new Map(r.segments.map((s) => [s.id, s] as const))
    const decisions = r.proposals.filter((x) => x.kind === 'decision')
    const actions = r.proposals.filter((x) => x.kind === 'action')
    const count = (s: ProposalStatus) => r.proposals.filter((x) => statusOf(x.id) === s).length
    const tally = `${count('accepted')} accepted · ${count('rejected')} rejected · ${count('open')} open`

    const head = h.header.class('mod-head').children(
      h.span.class('mod-title').children('MEETING REVIEW'),
      h.span.class('mod-meta').children(`${r.meeting.date}${r.meeting.synthetic ? ' · SYNTHETIC' : ''}`),
    )
    const status = h.p.class('mt-tally').attrs({ role: 'status', 'aria-live': 'polite' }).children(tally)

    const decide = (x: Proposal) =>
      p.mandate.accept && statusOf(x.id) === 'open'
        ? h.span.class('mt-actions').children(
            h.button.attrs({ type: 'button', 'aria-label': `Accept: ${x.text}` }).class('mt-accept')
              .on('click', MeetingReviewMessage.Accepted({ proposal: x.id })).children('Accept'),
            h.button.attrs({ type: 'button', 'aria-label': `Reject: ${x.text}` }).class('mt-reject')
              .on('click', MeetingReviewMessage.Rejected({ proposal: x.id })).children('Reject'),
          )
        : null

    if (p.mode === 'compact') {
      const open = r.proposals.filter((x) => statusOf(x.id) === 'open')
      return h.section.class('mt mt-compact').attr('aria-label', 'Meeting review, compact').children(
        head,
        h.p.class('mt-title').children(r.meeting.title),
        h.p.class('mt-counts').children(`${decisions.length} decisions · ${actions.length} actions · ${r.segments.length} segments`),
        status,
        open.length === 0
          ? h.p.class('mod-empty').children('No open proposals.')
          : h.ul.class('mt-open').children(...open.map((x) =>
              h.li.key(x.id).class('mt-open-item').children(
                h.span.class('mt-kind').children(x.kind === 'decision' ? (x.tentative ? 'LEANING' : 'DECISION') : 'ACTION'),
                h.span.class('mt-text').children(x.text),
                decide(x),
              ))),
      )
    }

    const evidenceLink = (x: Proposal) =>
      h.ul.class('mt-evidence').attr('aria-label', `Evidence for: ${x.text}`).children(...x.evidence.map((e, i) => {
        const seg = segments.get(e.segment)
        const at = seg ? clock(seg.start) : '?'
        const who = seg ? nameOf(seg.speaker) : 'unknown speaker'
        const active = shown !== null && shown.segment === e.segment && shown.quote === e.quote
        return h.li.key(`${e.segment}-${i}`).children(
          h.button
            .attrs({ type: 'button', 'aria-pressed': `${active}`, 'aria-label': `Show in transcript, ${at}, ${who}: ${e.quote}` })
            .class(active ? 'mt-ev is-active' : 'mt-ev')
            .on('click', active ? MeetingReviewMessage.ClearedEvidence() : MeetingReviewMessage.ShowedEvidence({ segment: e.segment, quote: e.quote }))
            .children(h.span.class('mt-ev-at').children(at), h.span.class('mt-ev-q').children(`“${e.quote}”`)),
        )
      }))

    const proposal = (x: Proposal) => {
      const st = statusOf(x.id)
      return h.li.key(x.id).class(['mt-prop', `is-${st}`, x.tentative ? 'is-tentative' : ''].join(' ').trim()).children(
        h.div.class('mt-prop-line').children(
          h.span.class('mt-state').children(STATUS_LABEL[st]),
          x.tentative ? h.span.class('mt-tag').children('TENTATIVE') : null,
          h.span.class('mt-text').children(x.text),
        ),
        x.kind === 'action'
          ? h.p.class('mt-owner').children(
              `Owner: ${x.owner !== undefined ? nameOf(x.owner) : 'not named'}`,
              ` · Due: ${x.due ?? 'not said'}`,
            )
          : x.due !== undefined ? h.p.class('mt-owner').children(`Due: ${x.due}`) : null,
        evidenceLink(x),
        decide(x),
      )
    }

    const group = (title: string, list: ReadonlyArray<Proposal>) =>
      h.section.class('mt-group').attr('aria-label', title).children(
        h.h3.class('mt-group-head').children(`${title.toUpperCase()} · ${list.length}`),
        list.length === 0 ? h.p.class('mod-empty').children(`No ${title.toLowerCase()} proposed.`) : h.ol.class('mt-props').children(...list.map(proposal)),
      )

    const quotesBySegment = new Map<string, Array<string>>()
    for (const x of r.proposals) for (const e of x.evidence) quotesBySegment.set(e.segment, [...(quotesBySegment.get(e.segment) ?? []), e.quote])

    const row = (s: Segment) => {
      const isShown = shown !== null && shown.segment === s.id
      const runs = markRuns(s.text, quotesBySegment.get(s.id) ?? [], isShown ? shown.quote : null)
      const li = h.li.key(s.id).class(isShown ? 'mt-seg is-shown' : 'mt-seg').children(
        h.span.class('mt-seg-meta').children(
          h.span.class('mt-seg-who').children(nameOf(s.speaker)),
          h.span.class('mt-seg-at').children(`${clock(s.start)}–${clock(s.end)}`),
        ),
        h.p.class('mt-seg-text').children(...runs.map((run) =>
          run.mark === null ? run.text : h.mark.class(run.mark === 'active' ? 'mt-q is-active' : 'mt-q').children(run.text))),
      )
      return isShown ? li.ref(Highlighted) : li
    }

    return h.section.class('mt').attr('aria-label', `Meeting review: ${r.meeting.title}`).children(
      head,
      h.div.class('mt-intro').children(
        h.h2.class('mt-title').children(r.meeting.title),
        h.p.class('mt-who').children(r.participants.map((x) => (x.role ? `${x.displayName} (${x.role})` : x.displayName)).join(' · ')),
        h.p.class('mt-prov').children(`Proposals by ${r.meeting.provenance.producer} ${r.meeting.provenance.version}. Nothing here is accepted until someone accepts it.`),
        status,
        p.mandate.accept ? null : h.p.class('mt-note').children('You can review this meeting, but accepting proposals is not part of your role here.'),
      ),
      h.div.class('mt-body').children(
        h.div.class('mt-proposals').children(group('Decisions', decisions), group('Actions', actions)),
        h.section.class('mt-transcript').attr('aria-label', 'Transcript').children(
          h.h3.class('mt-group-head').children(`TRANSCRIPT · ${r.segments.length}`),
          r.segments.length === 0
            ? h.p.class('mod-empty').children('This record has no transcript segments.')
            : h.ol.class('mt-segs').children(...r.segments.map(row)),
        ),
      ),
    )
  },
})
