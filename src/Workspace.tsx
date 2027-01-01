import { useState } from "react";
import { reduce, view, type ReviewState } from "./review";
import type { ReviewEvent, Decision } from "./contracts";

export function Workspace({
  initial,
  reset,
}: {
  initial: ReviewState;
  reset: () => void;
}) {
  const [state, set] = useState(initial);
  const [feedback, tell] = useState("");
  const [all, expand] = useState(false);
  const [output, select] = useState<"brief" | "questions" | "checklist">(
    "brief",
  );
  const v = view(state);
  function send(a: ReviewEvent) {
    const next = reduce(state, a);
    tell(next === state ? "No change. Check the evidence or answer." : "");
    set(next);
  }
  function evidence(id: string) {
    const c = v.doc.clauses.find((c) => c.id === id);
    return c
      ? v.doc.original.slice(c.start, c.end)
      : v.replies.find((r) => r.id === id)?.text;
  }
  function answer(d: Decision) {
    const active = state.active.get(d.key) ?? null;
    return (
      <details>
        <summary>{active ? "Replace reply" : "Record reply"}</summary>
        <form
          key={active}
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget,
              data = new FormData(form);
            if (
              (active || d.status === "Confirmed") &&
              !confirm(
                "Replace this instruction? Its evidence will stay in history.",
              )
            )
              return;
            send({
              type: "ANSWER",
              key: d.key,
              text: String(data.get("reply")),
              choice: data.get("method") as Extract<
                ReviewEvent,
                { type: "ANSWER" }
              >["choice"],
              replaces: active,
              role: "constraint",
            });
          }}
        >
          <textarea
            required
            name="reply"
            aria-label="Client reply"
            placeholder="Paste the client’s exact words"
          />
          {d.key === "payment" && (
            <select aria-label="Payment method" name="method" required>
              <option value="">Choose method</option>
              {["online", "pickup", "both", "other", "open"].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          )}
          <button>Save reply</button>
        </form>
      </details>
    );
  }
  const questions = v.questionKeys.map(
    (k) => v.items.find((i) => i.finding.key === k)!.finding,
  );
  return (
    <main className="workspace mx-auto max-w-6xl px-4 py-8">
      <header className="flex items-center justify-between border-b border-violet-200 pb-4">
        <strong>✳ BriefReady</strong>
        <button
          onClick={() =>
            confirm("Clear this request and all review decisions?") && reset()
          }
        >
          New request
        </button>
      </header>
      <h1
        tabIndex={-1}
        ref={(el) => {
          if (el && !el.dataset.ready) {
            el.dataset.ready = "1";
            el.focus();
          }
        }}
        className="mt-7 text-3xl font-bold"
      >
        Review the brief
      </h1>
      <p className="my-3">
        Local review · {v.checklistKeys.length} approved · {questions.length}{" "}
        open questions
      </p>
      <details>
        <summary>Original request & reply history</summary>
        <pre>{v.doc.original}</pre>
        {v.replies.map((r) => (
          <p key={r.id}>
            {r.id} · {r.key} · {r.text}
          </p>
        ))}
      </details>
      <div role="status">{feedback || v.notice}</div>
      <div className="grid gap-6 mt-6 md:grid-cols-[1.35fr_1fr]">
        <section>
          <h2>Scope & evidence</h2>
          {v.items
            .filter((i) => i.finding.role !== "open")
            .map(({ finding: d, approved, canApprove, needsCheck }) => (
              <article key={d.key} data-key={d.key}>
                <small>
                  {needsCheck
                    ? "Check evidence"
                    : approved
                      ? "Approved"
                      : d.status}{" "}
                  · {d.role}
                </small>
                <h3>{d.label}</h3>
                {d.sourceIds.map((id) => (
                  <blockquote key={id}>
                    {id} · {evidence(id)}
                  </blockquote>
                ))}
                {needsCheck ? (
                  <button onClick={() => send({ type: "REVIEW", item: d })}>
                    Verify against quote
                  </button>
                ) : (
                  canApprove && (
                    <button
                      className="primary"
                      onClick={() =>
                        send({
                          type: approved ? "REVOKE" : "APPROVE",
                          key: d.key,
                        })
                      }
                    >
                      {approved ? "Revoke" : "Approve"}
                    </button>
                  )
                )}
                <button
                  onClick={() => {
                    const label = prompt(
                      "Edit wording and recheck evidence",
                      d.label,
                    );
                    if (label) send({ type: "EDIT", key: d.key, label });
                  }}
                >
                  Edit
                </button>
                {d.role === "constraint" && answer(d)}
              </article>
            ))}
          <details>
            <summary>Add a supported task</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                const key = "manual." + state.entries.size;
                const label = String(data.get("label"));
                if (!label.trim() || state.entries.has(key)) return;
                send({
                  type: "REVIEW",
                  item: {
                    key,
                    label,
                    role: "task",
                    status: "Confirmed",
                    sourceIds: [String(data.get("source"))],
                    flags: [],
                    question: null,
                  },
                });
                e.currentTarget.reset();
              }}
            >
              <input
                name="label"
                required
                maxLength={160}
                aria-label="Task"
                placeholder="Task wording"
              />
              <select required name="source" aria-label="Evidence">
                <option value="">Select supporting quote</option>
                {v.doc.clauses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} · {evidence(c.id)}
                  </option>
                ))}
              </select>
              <button>Add for approval</button>
            </form>
          </details>
          <h2 className="mt-6">Questions for the client</h2>
          {(all ? questions : questions.slice(0, 3)).map((d, i) => (
            <article key={d.key} data-key={d.key}>
              <small>
                {d.status} · {i + 1}
              </small>
              <h3>{d.question}</h3>
              {d.sourceIds.map((id) => (
                <blockquote key={id}>
                  {id} · {evidence(id)}
                </blockquote>
              ))}
              {(["up", "down"] as const).map((direction) => (
                <button
                  key={direction}
                  disabled={
                    direction === "up" ? i === 0 : i === questions.length - 1
                  }
                  onClick={() => send({ type: "MOVE", key: d.key, direction })}
                >
                  Move {direction}
                </button>
              ))}
              <button
                onClick={() => {
                  const question = prompt("Edit question", d.question ?? "");
                  if (question)
                    send({ type: "QUESTION_EDIT", key: d.key, question });
                }}
              >
                Edit question
              </button>
              {answer(d)}
            </article>
          ))}
          {questions.length > 3 && (
            <button onClick={() => expand(!all)}>
              {all ? "Show top three" : "Show all " + questions.length}
            </button>
          )}
        </section>
        <aside>
          <article className="md:sticky md:top-6">
            <h2>Client copy</h2>
            {(["brief", "checklist", "questions"] as const).map((k) => (
              <button
                key={k}
                aria-pressed={output === k}
                onClick={() => {
                  select(k);
                  tell("");
                }}
              >
                {k}
              </button>
            ))}
            <pre data-testid="preview">
              {v.copy[output] || "Nothing to copy yet."}
            </pre>
            <button
              className="primary"
              disabled={!v.copy[output]}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(v.copy[output]);
                  tell("Copied " + output);
                } catch {
                  tell("Select the preview and copy manually.");
                }
              }}
            >
              Copy{" "}
              {output === "questions"
                ? "all " + questions.length + " questions"
                : output}
            </button>
            <p className="mt-4 text-sm">
              Only approved tasks enter the checklist. Refresh clears this
              review.
            </p>
          </article>
        </aside>
      </div>
    </main>
  );
}
