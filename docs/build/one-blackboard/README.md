# One Blackboard · first slice

The conversation, the left panel and one instrument, waiting for the owner's verdict on the look.

## Start

From `pilot/teenage-wasteboard`, once: `npm ci --ignore-scripts && npm --prefix spike-effect-ui ci --ignore-scripts`. Then:

```sh
npm --prefix spike-effect-ui start
```

Open <http://127.0.0.1:4344/>. The first start takes about 15 seconds, because it compiles the connection to the model on this Mac. Without that model the rules still work.

## Pictures

![Surround 16 and the new build, both at 1440 × 900, at work](side-by-side-working.png)
![Both empty](side-by-side-empty.png)

[At 390 px](phone-390.png) · [the mixer arriving](desktop-mixer-arrives.png) · [after accepting and reloading](desktop-reloaded.png)

## Every visible difference from Surround 16

Measured in Chrome at 1440 × 900: chat, screen, header, title, dot display, counter, greeting, composer, text field, send key and small print have the same position, size, type, colour and radius.

### Replaced

| Surround 16 | Here | Why |
|---|---|---|
| "PANEL 01 / BLACKBOARD · SURROUND · 16" | "BLACKBOARD / SURROUND" | It is the product, not prototype 16. Theirs also breaks over two lines at 1440 |
| Five lamps G1 to G5 | Two lamps in the same style: RULES, ON-DEVICE MODEL | G1 to G5 explain the prototype. These say who answered last |
| Comparison sheet with four small faders | Decision Mixer in its aluminium housing | You asked for it. 06's rules apply inside it |
| "Thought for 2.2s" and "4.4s · 133 tok" | "answered by rules" or "answered by the model on this Mac · can be wrong" | Those figures were scripted. The label is true |
| Short topic as title | Your first question, cut if long | Nothing writes a topic title yet |
| Scripted summary lines | Lines from the record, with the turn they belong to | Real state |
| "comparisons, evidence, timelines" in the greeting, "PANEL can make mistakes", "point at something" | Without the list, "Blackboard can make mistakes", "change something" | Only what exists is promised |

### Added

| Here | Why |
|---|---|
| Undo cards in the summary, "Accepted" in bold | Undo existed already and needs a place |
| Suggestions with ACCEPT and NO in an answer | The assistant only suggests a weight or a choice. Drawn as Surround's proposal cards |
| A chip pressed in the composer stays, struck through | You can see what you leave out, and take it back |
| "Delete this conversation?" after START OVER | It really deletes |

### Left out

| Surround 16 | Why |
|---|---|
| BOARD 1 to 5 and LIVE, the Sound switch, the + key, copy and repeat under an answer | Nothing behind them yet |
| Suggested questions and the tip above the composer | Scripted. A new conversation starts without a prompt |
| "?" on a sheet with "Why am I seeing this", and the #01 chip in its title | Not built. The #02 in front of a line does go to its turn |
| Dotted names that light up the board | Not built |
| The visual drawn in the answer first, then flying to the board | Not built. It appears on the board, and the answer keeps its token |
| Compact sheets when the work moves on | Only one instrument so far |

### Phone and narrow windows

Surround 16 has no layout below its 600 px chat. Mine: the same chat at full width, the mixer under it, then the summary, and the page scrolls.

## Where the mixer differs from 06

- Faders go from 0 to 3, not 5, and there is one for each thing that matters to you, not always four. That is what the record holds.
- The five lamps above a fader are your rating and can be pressed, so they have more room.
- ACCEPT instead of COMMIT, dark once it is kept. It records your choice.
- Added REMOVE and ×. Not built: the compact form and the week count.
- Narrower: 324 px instead of 372, the room Surround leaves at 1440.

## What to know

- **You have to rate the places** before a fader can change a ranking. The rules never invent ratings.
- The model answers only what the rules can't follow. It can suggest names you typed, and it can't rate, weigh or accept. Its answers can be wrong and took up to 11 seconds here.
- Timeline, tasks and the other instruments still open when asked for, on a plain sheet with their old inside.
- This branch starts from `main`, as asked. It does not contain #60, #64 or #65: one comparison for each conversation, no kept dates for decisions, English rules only.
