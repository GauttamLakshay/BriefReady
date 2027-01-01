// Test-only consumer harness. Records UI events, never implements approval or dependency rules.
import { createRoot } from 'react-dom/client'
import { Workspace } from '../../../src/App'
import { createSession } from '../../../src/ui/session'
import type { View, ReviewEvent } from '../../../src/contracts'
import initial from '../../../docs/plan/examples/first-view.json'
import revised from '../../../docs/plan/examples/revised-view.json'
import '../../../src/style.css'

const events: ReviewEvent[] = []
Object.assign(window, { events })
const controller = createSession<View>({
  start(doc) {
    return { ...(location.search === '?revised' ? revised : initial), doc } as View
  },
  reduce(state, event) {
    events.push(event)
    return {
      ...state,
      mode: event.type === 'AI_BEGIN' ? 'pending' : event.type === 'AI_OK' ? 'assisted' : 'local',
    }
  },
  view(state) {
    return state
  },
})
createRoot(document.querySelector('#root')!).render(<Workspace controller={controller} />)
