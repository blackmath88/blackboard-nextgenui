import { nearestReversal, type Snapshot } from './engine.ts'

self.onmessage = ({ data }: MessageEvent<Snapshot>) => {
  self.postMessage(nearestReversal(data, { limit: 1_048_575 }))
}
