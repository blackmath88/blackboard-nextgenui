# Frozen implementations (eval-r2)

Commit: `766a24a05a20de92beba2f9e15f3fd6383b87b06`

Working-tree status of the frozen paths at hash time (empty = clean):

```
```

Generated with:

```sh
cd pilot/teenage-wasteboard/spike-effect-ui/research
find eval-weighting/{a-independent,b-visual-primitives,c-interaction-logic,d-capability,e-configurable,spec} eval-weighting/data.ts -type f | sort | xargs shasum -a 256
```

```
82a564ddf563f7a4909caf9435876dace9e54ba1b3e8d1a1f00fb83f0bc96090  eval-weighting/a-independent/Embedded.ts
0ea90aa1e0a9654a886aa91eefcbf885854c699cdf4bbcb56189d3641b04b1ef  eval-weighting/a-independent/Page.ts
96ccff947140feac23d8fd4ad2201e5d72d23a014918a7cc99e41248002bfbdb  eval-weighting/a-independent/a.test.ts
44f810ca7fdefe3dcf85c486c539b47d03e5b5a3d8ae62632ae13a1407ee2f49  eval-weighting/b-visual-primitives/Embedded.ts
b15e47b7bf2fde8651cdc699841a82a85f36dbf022352fa3230ce192c599c09a  eval-weighting/b-visual-primitives/Page.ts
8f4713f68e899a4620c1aa50c7488e644e3d45a62f1b860ee875dda160d74a31  eval-weighting/b-visual-primitives/b.test.ts
64b3cab7abb90c4c7e906dc1c16bd67f930324fe70b5afbfa862576fa5cbfddb  eval-weighting/b-visual-primitives/primitives.ts
380526d696de44c7c616360ff19c31d69f6b767f3c2045903ca19a2378d4f705  eval-weighting/c-interaction-logic/Embedded.ts
3e7a11bafe12724e813b100fbf9f3a148bd7dae43eb1ca9b6c95f3fde20cedd1  eval-weighting/c-interaction-logic/Page.ts
736e0366f9d252bb3ef3511fdf014895a4910a9a2dd029f51f4d91d2e8874408  eval-weighting/c-interaction-logic/c.test.ts
58e92adbb15de042e43a4735cad213e1e3a06ccc42981556bffa683ce01c8ba1  eval-weighting/c-interaction-logic/logic.ts
e3adee5eeadf0b3a39bec6868fc01f04cbe6c0b44b2ce1bed957107f312897bf  eval-weighting/d-capability/Embedded.ts
a9f60f6019d2114087f7aeac50e442b1789dd4260b091550aa088b2b82d6c302  eval-weighting/d-capability/Page.ts
4cd651cd2592b508660ee3a1791c2a02d4c4d9ead69aaaf248e72d9de4759f99  eval-weighting/d-capability/WeightedScoring.ts
030311196d8110a9e75b0f21f04e6964b20dda988eb2c4e52de50d0bd2754cbb  eval-weighting/d-capability/d.test.ts
c04b729e87877c3e9a5c1fa3a4911d6d25741472814e9da8e51d5d9731842fea  eval-weighting/d-capability/schema.ts
f96bcd6cad0227366a76fc4d36b644f0af980ca57586b1df67f4538d11f7a069  eval-weighting/data.ts
fbbcc07f58643b19fb98ba6afbc5a07cdef553d7eb4750f27c9eeff809e88da1  eval-weighting/e-configurable/Embedded.ts
7f53d1469ee4a97c92bea9a6c93f6f984e809f71d70eb186816e91919c6fee62  eval-weighting/e-configurable/Page.ts
ff0ffa9e86fb6c8bbe317dd9d0d0416895738e75d984f9380e29722eaadcfef3  eval-weighting/e-configurable/ScoringModule.ts
290be57cdc13618990709184ecfc9daabc1821ce9d364c3164409755d9cd8649  eval-weighting/e-configurable/e.test.ts
7253b8734126c06add74bbece72a1167ec8a510eb5094cb809d0ee17594f7a39  eval-weighting/spec/spec.ts
```
