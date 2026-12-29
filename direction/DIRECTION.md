# How Blackboard looks · Now

[VISION.md](../VISION.md) says what Blackboard is and wins if the two disagree.
This page says how it looks. Only Achim changes either one.

**Open both sources in a browser before you write visual code.** Take values from
their code, not from a description. If you cannot open them, make no visual
decisions.

## The page

Copy it. Do not reinterpret it.
Source: [Surround 16](../research/surround-16/16-blackboard-surround.html), never edited.

![The page: a bright conversation on graphite, small live panels beside it](1-page.png)

## The instruments

Real objects, each with its own shape. Not cards.
Source: [Mission 06](../research/mission-06/instruments/index.html) and its
[rules](../research/mission-06/DESIGN.md).

![Three instruments: Decision Mixer, Evidence Inspector, Memory](2-instruments.png)

The page wins outside an instrument, Mission 06 inside it. Its ten instruments
show the style. They are not a list to build: `VISION.md` decides when a new one
is needed.

## Not this

Built from a written description by an agent that never saw the sources. Serif
text, square columns, a form instead of an instrument.

![A rejected build](3-not-this.png)

## Values from Surround 16

| | |
|---|---|
| Type | Helvetica Neue for everything you read. Mono only for small labels and numbers. No serif. |
| Sizes | Answers 15 px, interface 14 px, labels 10 px mono in capitals |
| Conversation | Centred, 691 px wide in a 1440 px window, radius 26 px outside and 21 px inside, `#fbfbfa` |
| Side panels | 324 px wide, radius 11 px, `#f3f4f5` |
| Colours | Ink `#1a1c1e`, navy `#2b3550`, ochre `#b39468`, display `#111315` |
| Orange `#ee5a32` | Only for what matters most now: the main action, the leader or a real conflict |

## Proof in every visual pull request

1. Surround 16 and your build side by side, both at 1440 x 900.
2. Your build at 390 px.
3. Every visible difference, and the reason for it.

Passing tests do not prove that it looks right. Achim decides from the pictures.

## Handing work to another agent

Send the source files or their code with the task, never only a summary of the look.
