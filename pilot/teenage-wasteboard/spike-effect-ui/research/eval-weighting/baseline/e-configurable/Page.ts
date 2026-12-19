// E · standalone page = the generic module in internal-state mode, configured as a page.
import { configure, makeScoringModule } from './ScoringModule.ts'

export const EPage = makeScoringModule(configure({
  name: 'EPage',
  state: 'internal',
  layout: 'list',
  features: { title: 'Weighted scoring', statusLine: true, selection: 'toggle' },
}))
