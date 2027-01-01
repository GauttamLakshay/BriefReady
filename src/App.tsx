import { useState } from "react";
import { prepare } from "./analysis";
import { start, type ReviewState } from "./review";
import { Workspace } from "./Workspace";
import "./workspace.css";

const sample =
  "I need a bakery website where people can order online. Can we launch soon?";

export default function App() {
  const [request, setRequest] = useState("");
  const [review, setReview] = useState<ReviewState | null>(null);
  const [error, setError] = useState("");
  const [revision, bump] = useState(1);
  if (review)
    return (
      <Workspace
        initial={review}
        reset={() => {
          setReview(null);
          setRequest("");
          setError("");
          bump(revision + 1);
        }}
      />
    );
  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <header className="flex items-center gap-2 border-b border-[#dbd6e7] pb-5 font-bold">
        <span aria-hidden="true" className="text-2xl text-[#6041be]">
          ✳
        </span>{" "}
        BriefReady
        <span className="ml-auto text-xs font-medium">TEAM PREVIEW</span>
      </header>
      <h1 className="mt-14 text-3xl font-bold tracking-tight">
        What did the client ask for?
      </h1>
      <p className="my-4 text-[#514d65]">
        Turn a message into a brief, follow-up questions and an approved
        checklist. Review stays on this device.
      </p>
      <div className="mt-8 flex items-center justify-between">
        <label htmlFor="request" className="font-bold">
          Client request
        </label>
        <button
          type="button"
          disabled={!!request.trim()}
          onClick={() => setRequest(sample)}
          className="rounded px-2 py-3 text-sm font-semibold text-[#6041be] enabled:cursor-pointer disabled:text-gray-500"
        >
          Use an example
        </button>
      </div>
      <textarea
        id="request"
        rows={8}
        aria-describedby="privacy count"
        value={request}
        onChange={(e) => setRequest(e.target.value)}
        className="w-full rounded-xl border border-[#bcb7cd] bg-white p-4"
        placeholder="Paste a project message or email here."
      />
      <div className="mt-2 flex flex-wrap justify-between gap-3 text-sm">
        <span id="privacy">Your draft clears on refresh.</span>
        <span id="count" role="status">
          {Array.from(request).length} characters
        </span>
      </div>
      <p role="alert">{error}</p>
      <button
        className="go"
        onClick={() => {
          const result = prepare(request, revision);
          if (!result.ok) {
            setError(result.message);
            return;
          }
          setReview(start(result.doc, result.local));
        }}
      >
        Review request
      </button>{" "}
      · 6,000 characters max
    </main>
  );
}
