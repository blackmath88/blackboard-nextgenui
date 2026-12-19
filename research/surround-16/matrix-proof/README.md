# Surround 16 · Foldkit comparison study

> **Historical reference.** This is an isolated Foldkit control study. The current application is the [Effect UI workspace](../../../pilot/teenage-wasteboard/spike-effect-ui/README.md).

This isolated experiment tests whether Effect and Foldkit can preserve the appearance and behaviour of the [original comparison](../16-blackboard-surround.html). The original remains unchanged. This is one instrument, with a static question and a local context preview. There is no provider, lift animation, save or outbound request.

Use Node 24 and run from the repository root on this branch.

```sh
cd research/surround-16/matrix-proof
npm ci --ignore-scripts
npm run check
npm run dev
```

Open http://127.0.0.1:4340/ and try the following.

1. The score order is Harbor 75, Lumen 70 and Kiln 65.
2. Use the TEACH slider or focus it and press End. The order becomes Lumen 80, Harbor 70 and Kiln 57. Select Lumen. Verify that the weight and selection appear together.
3. Switch off Board context. The preview empties and scores stay put. No provider exists in this test.
4. Open the question mark for the reason and omissions. Return to the matrix. Use Reset to restore the original weights.
5. At smaller widths the comparison sits above the example reply. Check that the entire control is visible and reachable by keyboard.

The Vite build reads the frozen file's first stylesheet. All elements, including the seven-segment scores, are rendered by Foldkit. Standard range inputs drive typed messages underneath the reference faders. The model and messages use Effect Schema. The selected platform and rankings remain separate.

To compare with the original, render both at 1440 × 900 and device scale 1 in the same browser. Compare the settled region from x=1095, y=60 with width 322 and height 448. Repeat after step 2. See the [engine assessment](../ENGINE.md) for the measurements and their limits.
