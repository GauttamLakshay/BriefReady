import { decisionSchema, suggestionSchema } from "../contracts/index";
import type {
  Document as Doc,
  Decision,
  Suggestion,
  ReviewEvent,
  Reply,
  View,
  Row,
} from "../contracts/index";
import dependencies from "./dependencies.json" with { type: "json" };

const parents = new Map<string, string>(Object.entries(dependencies));
const validText = (s: string, n: number) =>
  typeof s === "string" && !!s.trim() && [...s].length <= n;
const unique = (a: string[]) => [...new Set(a)];
const ambiguous =
  /\b(maybe|unsure|perhaps|possibly|undecided|not sure|either|might|or)\b|\?/i;
const unsafe =
  /\b(no|not|never|without|exclude|later|previously|used to|prefer|example|don't|do not|phase 2)\b/i;
const paymentEvidence =
  /\b(pay|payments?|paid|gateway|cards?|cash|checkout|upi)\b/i;
const gateway =
  /\b(integrate|implement|build|add|enable|set up)\b.*\b(gateway|online payments?|card payments?)\b/i;
function method(text: string) {
  if (ambiguous.test(text) || unsafe.test(text)) return "open";
  const online = /\b(online|card|gateway)\b/i.test(text);
  const pickup = /\b(pick[ -]?up|collection|cash on delivery)\b/i.test(text);
  return online && pickup
    ? /\b(and|both)\b/i.test(text) && !/\bonly\b/i.test(text)
      ? "both"
      : "open"
    : online
      ? "online"
      : pickup
        ? "pickup"
        : "open";
}
function missing(key: string, label: string, question: string): Decision {
  return {
    key,
    label,
    question,
    status: "Missing",
    role: "open",
    flags: [],
    sourceIds: [],
  };
}
function dispute(d: Decision): Decision {
  return {
    ...d,
    status: "Unclear",
    role: "open",
    flags: ["conflict"],
    question: d.question || "Please clarify " + d.label + "?",
  };
}
type Entry = { finding: Decision; checked: boolean; approval: string | null };
export type ReviewState = {
  doc: Doc;
  sources: Map<string, string>;
  entries: Map<string, Entry>;
  replies: Reply[];
  active: Map<string, string>;
  mode: View["mode"];
  pending: string | null;
  sent: boolean;
  notice: string | null;
  order: string[];
  suggestions: string[];
};
function words(s: ReviewState, d: Decision) {
  return d.sourceIds.map((id) => s.sources.get(id) ?? "").join(" ");
}
function valid(s: ReviewState, d: Decision, remote = false) {
  if (!(remote ? suggestionSchema : decisionSchema).safeParse(d).success) return false;
  if (
    !d ||
    !/^[a-z][a-z0-9_.-]{0,47}$/.test(d.key) ||
    !validText(d.label, 160) ||
    !Array.isArray(d.flags) ||
    !Array.isArray(d.sourceIds) ||
    d.sourceIds.length > 12 ||
    unique(d.sourceIds).length !== d.sourceIds.length ||
    !d.sourceIds.every(
      (id) =>
        s.sources.has(id) &&
        (id.startsWith("S") ||
          (!remote &&
            (s.active.get(d.key) === id ||
              s.active.get(parents.get(d.key) ?? "") === id))),
    )
  )
    return false;
  if (d.status === "Confirmed")
    return (
      d.question === null &&
      ["task", "excluded", "later", "constraint"].includes(d.role) &&
      d.sourceIds.length > 0
    );
  return (
    d.role === "open" &&
    validText(d.question, 240) &&
    (d.status === "Missing"
      ? d.sourceIds.length === 0
      : d.status === "Unclear" && d.sourceIds.length > 0)
  );
}
function put(s: ReviewState, d: Decision, checked = true) {
  s.entries.set(d.key, { finding: d, checked, approval: null });
}
function add(s: ReviewState, d: Decision, remote = false) {
  const old = s.entries.get(d.key)?.finding;
  if (old && old.status !== "Missing") {
    if (d.status === "Missing" || JSON.stringify(old) === JSON.stringify(d))
      return;
    const ids = unique([...old.sourceIds, ...d.sourceIds]);
    if (ids.length > 12) {
      s.notice = "Too many conflicting sources. Review manually.";
      put(s, dispute(old));
      return;
    }
    put(
      s,
      dispute({
        ...old,
        label: [...unique([old.label, d.label]).join(" / ")]
          .slice(0, 160)
          .join(""),
        sourceIds: ids,
      }),
    );
    return;
  }
  const raw = words(s, d);
  if (
    d.status === "Confirmed" &&
    (d.flags.some((f) => f !== "correction") ||
      (d.role === "task" && (unsafe.test(raw) || ambiguous.test(raw))) ||
      (d.key === "payment" &&
        (!paymentEvidence.test(raw) || method(raw) === "open")))
  )
    d = dispute(d);
  put(s, d, !remote || d.status !== "Confirmed");
}
export function start(doc: Doc, local: Suggestion[]): ReviewState {
  const s: ReviewState = {
    doc,
    sources: new Map(),
    entries: new Map(),
    replies: [],
    active: new Map(),
    mode: "local",
    pending: null,
    sent: false,
    notice: null,
    order: [],
    suggestions: [],
  };
  let end = 0;
  for (const c of doc.clauses) {
    if (
      !/^S[1-9]\d{0,3}$/.test(c.id) ||
      s.sources.has(c.id) ||
      !Number.isInteger(c.start) ||
      !Number.isInteger(c.end) ||
      c.start < end ||
      c.end > doc.original.length ||
      c.start >= c.end ||
      (c.headingId !== null && !s.sources.has(c.headingId)) ||
      !doc.original.slice(c.start, c.end).trim()
    ) {
      s.notice = "Invalid source spans. Check the original request.";
      s.sources.clear();
      break;
    }
    s.sources.set(c.id, doc.original.slice(c.start, c.end));
    end = c.end;
  }
  for (const d of local) {
    if (!valid(s, d, true)) {
      s.notice = "Invalid finding. Check evidence.";
      continue;
    }
    if (s.entries.size >= 300 && !s.entries.has(d.key)) {
      s.notice = limit;
      break;
    }
    add(s, d);
  }
  if (!s.entries.size)
    put(s, missing("scope", "Scope", "What should be delivered?"));
  refresh(s);
  return s;
}
const limit = "Limit reached. Copy this review before starting another.";
function online(s: ReviewState) {
  const p = s.entries.get("payment");
  return (
    !!p?.checked &&
    paymentEvidence.test(words(s, p.finding)) &&
    p.finding.status === "Confirmed" &&
    ["task", "constraint"].includes(p.finding.role) &&
    ["online", "both"].includes(method(words(s, p.finding)))
  );
}
function visible(s: ReviewState, key: string) {
  if (parents.get(key) === "payment") return online(s);
  if (key === "confirmation.email") {
    const c = s.entries.get("confirmation");
    return (
      !!c?.checked &&
      c.finding.status === "Confirmed" &&
      /\be-?mail\b/i.test(words(s, c.finding))
    );
  }
  return true;
}
function refresh(s: ReviewState) {
  function ensure(d: Decision) {
    if (!s.entries.has(d.key)) {
      if (s.entries.size === 300) s.notice = limit;
      else put(s, d);
    }
  }
  const shop = s.entries.get("ordering")?.finding;
  if (shop?.role === "task") {
    ensure(missing("payment", "Payment method", "How will customers pay?"));
    ensure(
      missing("fulfilment", "Fulfilment", "How will orders be fulfilled?"),
    );
  }
  if (online(s)) {
    ensure(
      missing(
        "payment.provider",
        "Payment provider",
        "Which payment provider should we use?",
      ),
    );
    const p = s.entries.get("payment")!.finding;
    if (p.role === "constraint" && gateway.test(words(s, p)))
      ensure({
        ...p,
        key: "payment.gateway",
        role: "task",
        label: "Integrate the payment gateway.",
      });
  }
  if (visible(s, "confirmation.email"))
    ensure(
      missing(
        "confirmation.email",
        "Email collection",
        "How should we obtain permission and collect email addresses?",
      ),
    );
}
function invalidate(s: ReviewState, key: string, seen = new Set<string>()) {
  if (seen.has(key)) return;
  seen.add(key);
  for (const [child, parent] of parents) {
    if (parent !== key) continue;
    invalidate(s, child, seen);
    const e = s.entries.get(child);
    if (e) {
      e.approval = null;
      if (
        s.active.has(child) ||
        e.finding.sourceIds.some((id) => id.startsWith("R"))
      )
        s.entries.delete(child);
      else if (e.finding.status === "Confirmed") e.checked = false;
    }
    s.active.delete(child);
  }
}
function version(s: ReviewState, key: string) {
  const ids: string[] = [];
  const seen = new Set<string>();
  while (!seen.has(key)) {
    seen.add(key);
    ids.push(key, ...(s.entries.get(key)?.finding.sourceIds ?? []));
    const parent = parents.get(key);
    if (!parent) break;
    key = parent;
  }
  return JSON.stringify(ids);
}
function row(s: ReviewState, e: Entry): Row {
  const d = e.finding,
    parent = parents.get(d.key);
  const canApprove =
    e.checked &&
    !s.pending &&
    d.role === "task" &&
    d.status === "Confirmed" &&
    visible(s, d.key) &&
    !d.flags.some((f) => f !== "correction") &&
    !unsafe.test(words(s, d)) &&
    !ambiguous.test(words(s, d)) &&
    (d.key !== "payment" || gateway.test(words(s, d))) &&
    (d.key !== "payment.gateway" || gateway.test(words(s, d)));
  return {
    finding: d,
    needsCheck: !e.checked,
    dependsOn: parent ? [parent] : [],
    canApprove,
    approved: canApprove && e.approval === version(s, d.key),
  };
}
function priority(s: ReviewState, d: Decision) {
  const downstream = new Set([d.key]);
  for (let n = 0; n < parents.size; n++)
    for (const [child, parent] of parents)
      if (downstream.has(parent)) downstream.add(child);
  const date = words(s, d).match(/\b\d{4}-\d\d-\d\d\b/)?.[0];
  const start = Math.min(
    ...s.doc.clauses
      .filter((c) => d.sourceIds.includes(c.id))
      .map((c) => c.start),
  );
  return [
    d.flags.some((f) => f === "conflict") ? 0 : 1,
    -downstream.size,
    d.key.startsWith("records.") ? 0 : 1,
    date ? Number(date.replaceAll("-", "")) : Infinity,
    start,
  ];
}
export function view(s: ReviewState): View {
  const items = [...s.entries.values()]
    .filter((e) => visible(s, e.finding.key))
    .map((e) => row(s, e));
  const questions = items
    .map((i) => i.finding)
    .filter((d) => d.role === "open");
  questions.sort((a, b) => {
    const x = priority(s, a),
      y = priority(s, b);
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i]! - y[i]!;
    return 0;
  });
  const manual = s.order.flatMap((k) => questions.filter((q) => q.key === k));
  const ordered = questions.map((q) =>
    s.order.includes(q.key) ? manual.shift()! : q,
  );
  const tasks = items.filter((i) => i.approved);
  const line = ({ finding: d }: Row) =>
    d.label + " [" + d.sourceIds.join(", ") + "]";
  const group = (title: string, lines: string[]) =>
    lines.length ? [title, ...lines].join("\n") : "";
  const facts = (role: string) =>
    items.filter((i) => !i.needsCheck && i.finding.role === role);
  const brief = [
    group(
      "Confirmed",
      items
        .filter(
          (i) =>
            i.approved || (!i.needsCheck && i.finding.role === "constraint"),
        )
        .map(line),
    ),
    group("Excluded", facts("excluded").map(line)),
    group("Later", facts("later").map(line)),
    group(
      "To be confirmed",
      ordered.map((q) => q.label),
    ),
  ]
    .filter(Boolean)
    .join("\n\n");
  return {
    doc: s.doc,
    mode: s.mode,
    notice: s.notice,
    items,
    replies: s.replies,
    suggestions: s.suggestions,
    showComparison: s.entries.has("payment"),
    questionKeys: ordered.map((q) => q.key),
    checklistKeys: tasks.map((i) => i.finding.key),
    copy: {
      brief,
      checklist: tasks.map((i) => "[ ] " + line(i)).join("\n"),
      questions: ordered.map((q) => q.question).join("\n"),
    },
  };
}
export function reduce(prev: ReviewState, a: ReviewEvent): ReviewState {
  const s: ReviewState = {
    ...prev,
    entries: new Map([...prev.entries].map(([k, e]) => [k, { ...e }] as const)),
    sources: new Map(prev.sources),
    active: new Map(prev.active),
  };
  if (a.type === "AI_BEGIN") {
    if (
      s.sent ||
      a.revision !== s.doc.revision ||
      !/^[\w-]{8,64}$/.test(a.requestId)
    )
      return prev;
    return { ...s, sent: true, pending: a.requestId, mode: "pending" };
  }
  if (a.type === "AI_OK" || a.type === "AI_FAIL") {
    if (
      !s.pending ||
      a.requestId !== s.pending ||
      a.revision !== s.doc.revision
    )
      return prev;
    s.pending = null;
    if (
      a.type === "AI_FAIL" ||
      !Array.isArray(a.suggestions) ||
      a.suggestions.length > 40 ||
      !a.suggestions.every((d) => valid(s, d, true)) ||
      unique([...s.entries.keys(), ...a.suggestions.map((d) => d.key)]).length >
        300
    )
      return {
        ...s,
        mode: "fallback",
        notice: a.type === "AI_FAIL" ? a.code : "Invalid response",
      };
    for (const d of a.suggestions) add(s, d, true);
    s.mode = "assisted";
    refresh(s);
    return s;
  }
  if (a.type === "REVIEW") {
    if (!valid(s, a.item) || !visible(s, a.item.key)) return prev;
    if (!s.entries.has(a.item.key) && s.entries.size >= 300)
      return { ...prev, notice: limit };
    invalidate(s, a.item.key);
    put(s, a.item);
  } else {
    const e = s.entries.get(a.key);
    if (!e || !visible(s, a.key)) return prev;
    const d = e.finding;
    switch (a.type) {
      case "APPROVE":
        if (!row(s, e).canApprove) return prev;
        e.approval = version(s, a.key);
        break;
      case "REVOKE":
        e.approval = null;
        break;
      case "EDIT":
        if (!validText(a.label, 160)) return prev;
        invalidate(s, a.key);
        put(s, { ...d, label: a.label }, false);
        break;
      case "QUESTION_EDIT":
        if (d.role !== "open" || !validText(a.question, 240)) return prev;
        e.finding = { ...d, question: a.question };
        break;
      case "MOVE": {
        const keys = view(s).questionKeys,
          i = keys.indexOf(a.key),
          j = i + (a.direction === "up" ? -1 : 1);
        if (i < 0 || j < 0 || j >= keys.length) return prev;
        keys.splice(i, 1);
        keys.splice(j, 0, a.key);
        s.order = keys;
        break;
      }
      case "ANSWER": {
        const current = s.active.get(a.key) ?? null;
        const payment = a.key === "payment";
        if (
          !validText(a.text, 1200) ||
          a.replaces !== current ||
          payment !== (a.choice !== null) ||
          (current && s.sources.get(current) === a.text)
        )
          return prev;
        if (s.replies.length >= 300) return { ...prev, notice: limit };
        const id = "R" + (s.replies.length + 1);
        s.replies = [
          ...s.replies,
          { key: a.key, text: a.text, id, replaces: current },
        ];
        invalidate(s, a.key);
        s.active.set(a.key, id);
        s.sources.set(id, a.text);
        const base = {
          key: a.key,
          label: [...a.text.trim()].slice(0, 160).join(""),
          sourceIds: [id],
          flags: [],
        };
        if (
          a.role === "open" ||
          ambiguous.test(a.text) ||
          (payment && (a.choice === "open" || method(a.text) !== a.choice)) ||
          (!current &&
            d.status === "Confirmed" &&
            d.sourceIds.some((x) => x.startsWith("S")))
        )
          put(
            s,
            dispute({
              ...base,
              sourceIds: unique([
                ...d.sourceIds.filter((x) => x.startsWith("S")),
                id,
              ]).slice(-12),
              role: "open",
              status: "Unclear",
              question: d.question ?? "Which instruction should apply?",
            }),
          );
        else
          put(s, {
            ...base,
            status: "Confirmed",
            role: a.role,
            question: null,
          });
        break;
      }
      default:
        return prev;
    }
  }
  if (s.pending) {
    s.pending = null;
    s.mode = "local";
  }
  refresh(s);
  return s;
}

