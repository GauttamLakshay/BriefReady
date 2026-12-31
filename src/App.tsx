import { useState } from 'react'

const sample = 'I need a bakery website where people can order online. Can we launch soon?'

export default function App() {
  const [request, setRequest] = useState('')
  return <main className="mx-auto max-w-3xl px-6 py-10">
    <header className="flex items-center gap-2 border-b border-[#dbd6e7] pb-5 font-bold">
      <span aria-hidden="true" className="text-2xl text-[#6041be]">✳</span> BriefReady
      <span className="ml-auto text-xs font-medium">TEAM PREVIEW</span>
    </header>
    <h1 className="mt-14 text-3xl font-bold tracking-tight">What did the client ask for?</h1>
    <p className="my-4 text-[#514d65]">This preview accepts text locally. Review and export are still in development.</p>
    <div className="mt-8 flex items-center justify-between">
      <label htmlFor="request" className="font-bold">Client request</label>
      <button type="button" disabled={!!request.trim()} onClick={() => setRequest(sample)}
        className="rounded px-2 py-3 text-sm font-semibold text-[#6041be] enabled:cursor-pointer disabled:text-gray-500">Use an example</button>
    </div>
    <textarea id="request" rows={8} aria-describedby="privacy count" value={request}
      onChange={e => setRequest(e.target.value)}
      className="w-full rounded-xl border border-[#bcb7cd] bg-white p-4"
      placeholder="Paste a project message or email here." />
    <div className="mt-2 flex flex-wrap justify-between gap-3 text-sm">
      <span id="privacy">Your draft clears on refresh.</span>
      <span id="count" role="status">{Array.from(request).length} characters</span>
    </div>
  </main>
}
