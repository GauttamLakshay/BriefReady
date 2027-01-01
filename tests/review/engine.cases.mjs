import { test } from "vitest";
import assert from "node:assert/strict";
import { start, reduce, view } from "../../src/review/index.ts";
import initial from "./examples/first-view.json" with { type: "json" };
import response from "./examples/response.json" with { type: "json" };
import { default as flow } from "./examples/payment-change.json" with { type: "json" };
const local = response.suggestions;
const fresh = () => start(initial.doc, local);
const events = flow.steps.map((s) => s.event);
const run = (...actions) => actions.reduce(reduce, fresh());
const keys = (s) => view(s).checklistKeys;
const begin = { type: "AI_BEGIN", requestId: response.requestId, revision: 1 };
const ok = { ...begin, type: "AI_OK", suggestions: local };
const edit = { type: "EDIT", key: "website", label: "Build bakery site" };
test("initial order and copies", () => {
  assert.deepEqual(view(fresh()).questionKeys, initial.questionKeys);
  assert.deepEqual(view(fresh()).copy, initial.copy);
});
test("five payment transitions and switching back", () => {
  let s = fresh();
  for (const step of flow.steps) {
    s = reduce(s, step.event);
    const v = view(s);
    assert.deepEqual(keys(s), step.checklistKeys);
    assert.equal(
      v.questionKeys.includes("payment.provider"),
      step.providerVisible,
    );
    assert.equal(v.replies.at(-1)?.id ?? null, step.activeReply);
    assert.equal(
      v.copy.checklist.includes("gateway"),
      keys(s).includes("payment.gateway"),
    );
  }
  assert.equal(view(s).copy.brief.includes("gateway"), false);
  assert.deepEqual(keys(reduce(s, { ...events[2], replaces: "R2" })), [
    "website",
    "ordering",
  ]);
});
test("edit needs review then new approval", () => {
  const s = run(events[0], edit, events[0]);
  assert.deepEqual(keys(s), []);
  const r = reduce(s, { type: "REVIEW", item: view(s).items[0].finding });
  assert.deepEqual(keys(r), []);
  assert.deepEqual(keys(reduce(r, events[0])), ["website"]);
  assert.deepEqual(
    keys(reduce(reduce(r, events[0]), { type: "REVOKE", key: "website" })),
    [],
  );
});
test("invalid evidence and non-task roles", () => {
  for (const change of [
    { sourceIds: ["S99"] },
    { sourceIds: [] },
    { role: "excluded" },
    { role: "later" },
    { role: "constraint" },
    { flags: ["conflict"] },
  ]) {
    const s = start(initial.doc, [{ ...local[0], ...change }]);
    assert.deepEqual(keys(reduce(s, events[0])), []);
  }
});
test("duplicates, stale replacements and previews", () => {
  const s = run(...events);
  for (const a of [events[4], events[2], { type: "PREVIEW" }])
    assert.equal(reduce(s, a), s);
});
test("bad remote response fails as a unit", () => {
  const s = run(begin, {
    ...ok,
    suggestions: [local[0], { ...local[1], sourceIds: ["S99"] }],
  });
  assert.equal(view(s).mode, "fallback");
  assert.deepEqual(view(s).items, initial.items);
});
test("pending and stale responses", () => {
  const s = run(begin);
  assert.equal(reduce(s, { ...ok, revision: 2 }), s);
  assert.deepEqual(keys(reduce(s, events[0])), []);
  const changed = reduce(s, edit);
  assert.equal(reduce(changed, ok), changed);
  assert.equal(view(changed).mode, "local");
});
test("contradictory and ambiguous replies", () => {
  for (const text of [
    "Pay at pickup only",
    "Maybe online",
    "Online or pickup?",
  ]) {
    const v = view(run({ ...events[2], text }));
    assert.ok(v.questionKeys.includes("payment"));
    assert.ok(!v.questionKeys.includes("payment.provider"));
  }
});
test("no gateway from preference alone", () => {
  assert.deepEqual(
    keys(run({ ...events[2], text: "Pay online." }, events[3])),
    [],
  );
});
test("manual order and question wording survive unrelated edits", () => {
  const v = view(
    run(
      { type: "MOVE", key: "deadline", direction: "up" },
      { type: "QUESTION_EDIT", key: "deadline", question: "Launch when?" },
      edit,
    ),
  );
  assert.equal(v.questionKeys[0], "deadline");
  assert.ok(v.copy.questions.startsWith("Launch when?"));
});
test("booking approval survives changed confirmation channel", () => {
  const original =
    "Let patients book appointments. Only collect name and phone.";
  const doc = {
    revision: 2,
    original,
    clauses: [{ id: "S1", start: 0, end: original.length, headingId: null }],
  };
  const s = start(doc, [
    { ...local[0], key: "feature.booking", label: "Enable booking" },
    {
      ...local[3],
      key: "confirmation",
      label: "Contact method",
      question: "How to confirm?",
    },
  ]);
  const answer = {
    ...events[2],
    choice: null,
    key: "confirmation",
    text: "Send email confirmations.",
  };
  const r = reduce(
    reduce(s, { type: "APPROVE", key: "feature.booking" }),
    answer,
  );
  assert.deepEqual(view(r).questionKeys, ["confirmation.email"]);
  const final = reduce(r, {
    ...answer,
    replaces: "R1",
    text: "Staff will call instead.",
  });
  assert.deepEqual(view(final).questionKeys, []);
  assert.deepEqual(keys(final), ["feature.booking"]);
});
test("missing payment slot inferred from ordering", () => {
  assert.ok(
    view(start(initial.doc, local.slice(0, 2))).questionKeys.includes(
      "payment",
    ),
  );
});
test("payment preference cannot be approved as implementation", () => {
  const original = "We prefer online payments.";
  const doc = {
    revision: 1,
    original,
    clauses: [{ id: "S1", start: 0, end: original.length, headingId: null }],
  };
  const s = start(doc, [
    { ...local[0], key: "payment", label: "Implement payments" },
  ]);
  assert.deepEqual(keys(reduce(s, { type: "APPROVE", key: "payment" })), []);
});
test("a manual verification cannot turn ordering into payment work", () => {
  const s = run(
    {
      type: "REVIEW",
      item: { ...local[0], key: "payment", label: "Add card payments" },
    },
    { type: "APPROVE", key: "payment" },
  );
  assert.deepEqual(keys(s), []);
});
test("conflicts rank before downstream questions", () => {
  const s = start(initial.doc, [
    ...local,
    { ...local[0], role: "excluded", label: "Exclude website" },
  ]);
  assert.equal(view(s).questionKeys[0], "website");
  assert.deepEqual(keys(reduce(s, events[0])), []);
});

