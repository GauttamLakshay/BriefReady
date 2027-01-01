import type { Document as ReviewDocument, Clause, Suggestion } from '../contracts/index'
import {
  isHeading,
  matchingText,
  command,
  exclusion,
  deferred,
  example,
  history,
  preference,
  conditional,
  correction,
  online,
  pickup,
  gatewayRequest,
  contentOwner,
} from './language'

type Flag = Suggestion['flags'][number]
type Role = 'task' | 'constraint' | 'excluded' | 'later'
const clip = (s: string, limit = 160) => Array.from(s.trim()).slice(0, limit).join('')
/** UTF-16 offsets into the untouched original. Never deduplicate clauses. */
export function splitClauses(original: string): Clause[] {
  const clauses: Clause[] = []
  let activeHeading: string | null = null
  for (const line of original.matchAll(/[^\r\n]+/g)) {
    const value = line[0],
      base = line.index!
    if (!value.trim()) continue
    const headingLine = isHeading(value)
    // Only split at sentence punctuation followed by whitespace and a new word; avoid common abbreviations.
    const boundaries = [0]
    if (!headingLine)
      for (const m of value.matchAll(/[.!?](?=\s+\p{Lu})/gu)) {
        const before = value.slice(0, m.index! + 1)
        if (
          /^\s*(?:\d+|[a-z])\.$/i.test(before) ||
          /\b(?:Mr|Mrs|Ms|Dr|Prof|e\.g|i\.e|vs|etc)\.$/i.test(before) ||
          /\b[A-Z]\.$/.test(before)
        )
          continue
        boundaries.push(m.index! + 1)
      }
    boundaries.push(value.length)
    for (let i = 1; i < boundaries.length; i++) {
      const offset = boundaries[i - 1],
        raw = value.slice(offset, boundaries[i])
      if (!raw.trim()) continue
      const start = base + offset + raw.length - raw.trimStart().length
      const end = base + offset + raw.trimEnd().length
      const id = `S${clauses.length + 1}`
      clauses.push({ id, start, end, headingId: headingLine ? null : activeHeading })
      if (headingLine) activeHeading = id
    }
  }
  return clauses
}
const featureRules: Array<[string, RegExp, string]> = [
  ['feature.student_records', /\b(?:(?:student|pupil)\s+(?:records?|data|information)|school\s+records?|records?\s+(?:of|for)\s+(?:all\s+)?(?:the\s+)?students?)\b/i, 'Manage student records'],
  ['feature.attendance', /\b(?:track|record|manage|mark|view)\s+(?:student\s+)?attendance\b/i, 'Manage attendance'],
  ['feature.grades', /\b(?:track|record|manage|enter|view)\s+(?:student\s+)?(?:grades|marks|results)\b/i, 'Manage grades'],
  ['feature.export', /\b(?:export|download)\s+(?:the\s+)?(?:records?|reports?|data|CSV|spreadsheets?)\b/i, 'Export records or reports'],
  ['feature.notifications', /\b(?:send|provide|enable|add|receive)\s+(?:email|SMS|push)?\s*(?:notifications?|alerts?)\b/i, 'Send notifications'],
  [
    'website',
    /\b(?:website|web site|landing page|microsite|web portal|site|(?:online )?(?:shop|store))\b/i,
    'Build the website',
  ],
  [
    'ordering',
    /\b(?:order(?:ing)? online|online order(?:s|ing)?|place (?:an? )?orders?|accept orders?|order(?:ing)? (?:form|system)|shopping cart|checkout)\b/i,
    'Enable online ordering',
  ],
  [
    'feature.booking',
    /\b(?:appointments?|bookings?|reservations?|schedule a visit)\b/i,
    'Enable booking requests',
  ],
  [
    'feature.tracking',
    /\b(?:live )?(?:order|parcel|shipment|delivery) tracking\b/i,
    'Provide order tracking',
  ],
  ['feature.chat', /\b(?:chat widget|live chat|chatbot)\b/i, 'Provide chat'],
  [
    'feature.menu',
    /\b(?:add|include|build|show|display|create) (?:an? |the |our )?(?:online )?menu(?! page)\b/i,
    'Display the menu',
  ],
  [
    'feature.contact',
    /\b(?:contact (?:form|page)|enquiry form|inquiry form|contact us)\b/i,
    'Provide a contact form or page',
  ],
  ['feature.gallery', /\b(?:photo gallery|image gallery|portfolio gallery|gallery)\b/i, 'Provide a gallery'],
  ['feature.search', /\b(?:search (?:function|bar|feature|products)|searchable)\b/i, 'Provide search'],
  [
    'feature.login',
    /\b(?:log[ -]?in|sign[ -]?up|user accounts?|authentication)\b/i,
    'Provide account access',
  ],
  ['feature.stock', /\b(?:inventory|stock levels?|stock tracking)\b/i, 'Provide stock information'],
  ['feature.newsletter', /\b(?:newsletter|mailing list|email subscription)\b/i, 'Provide newsletter signup'],
  ['feature.blog', /\b(?:blog|news section)\b/i, 'Provide a blog or news section'],
  [
    'feature.admin',
    /\b(?:admin (?:panel|dashboard)|content management|CMS)\b/i,
    'Provide content administration',
  ],
  ['feature.map', /\b(?:interactive map|location map|embed a map)\b/i, 'Provide a location map'],
  [
    'pages',
    /\b(?:home page|homepage|about page|pricing page|menu page|pages? (?:for|include)|\d+ pages?)\b/i,
    'Required pages',
  ],
  [
    'feature.accessibility',
    /\b(?:WCAG|accessibility|screen readers?|keyboard navigation)\b/i,
    'Accessibility requirements',
  ],
  ['feature.responsive', /\b(?:responsive|mobile[- ]friendly|mobile devices?)\b/i, 'Support mobile devices'],
]
const questions: Record<string, string> = {
  'feature.student_records': 'Which student record functions should the system include?',
  'records.fields': 'Which information must each student record contain (e.g. contact details, attendance or grades)?',
  'records.access': 'Who may view, create, edit or delete student records, and which records may each role access?',
  'records.lifecycle': 'How should existing records be imported, backed up, retained and deleted?',
  'records.privacy': 'What privacy, consent and security requirements apply to student information?',
  'feature.attendance': 'How should attendance be recorded and corrected?',
  'feature.grades': 'How should grades be entered and reviewed?',
  'feature.export': 'Which reports and export formats are required?',
  'feature.notifications': 'Which events should send notifications and to whom?',
  'payment.gateway': 'Should the site integrate online payments?',
  platform: 'Which platform is required for the site?',
  'feature.tracking': 'Is order tracking required for this release?',
  'feature.chat': 'Should the new site include chat?',
  'feature.booking': 'Should visitors be able to request bookings?',
  'feature.login': 'Should visitors be able to sign in?',
  ordering: 'Should the site accept orders online?',
  website: 'What should the website deliver?',
  deadline: 'Which date should the site go live?',
  payment: 'Should customers pay online, at pickup or both?',
  'payment.provider': 'Which payment provider should be used?',
  fulfilment: 'Will you offer pickup, delivery or both?',
  'content.owner': 'Who will supply the content and images?',
  acceptance: 'What criteria will define a completed project?',
  design: 'What design or visual references should we follow?',
  performance: 'What measurable performance target is required?',
  pages: 'Which pages are required?',
}
const vague =
  /\b(?:soon|asap|quickly|modern|beautiful|nice|fast|simple|professional|user[- ]friendly|affordable|seamless|intuitive|etc\.?|somehow)\b/i
function contextFlags(s: string): Flag[] {
  const flags: Flag[] = []
  if (example.test(s)) flags.push('example')
  if (history.test(s)) flags.push('history')
  if (conditional.test(s)) flags.push('conditional')
  if (preference.test(s)) flags.push('preference')
  if (correction.test(s)) flags.push('correction')
  return flags
}
const date =
  /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?|\d{1,2}(?:st|nd|rd|th)?\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)(?:,?\s+\d{4})?|(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)|\d+\s+(?:days?|weeks?|months?))\b/i
// Split predicates for matching only. A source clause may support multiple rows.
// A leading example/condition governs the whole list until an explicit contrast.
function predicates(raw: string) {
  return raw.split(/\s*(?:;|\bbut\b|\bwhereas\b)\s*/i).flatMap((group) => {
    const pieces = group.split(
      /\s+(?:with\s+(?=no\b)|(?=without\b))|(?:,\s*|\s+and\s+)(?=(?:do not|don't|no\b|not\b|exclude\b|omit\b|i will|we will|you will|(?:the )?client will|customers (?:must |can )?pay|please |add\b|build\b|include\b|create\b|enable\b|implement\b|launch\b|(?:in )?phase [2-9]\b))/i,
    )
    const first = pieces[0]
    return pieces.map((part, i) => ({
      part: part.trim(),
      inherited:
        i === 0
          ? ''
          : [
              example.test(first) ? 'example' : '',
              conditional.test(group) ? 'if' : '',
              history.test(first) ? 'previously' : '',
              preference.test(first) ? 'optional' : '',
              deferred.test(first) ? 'later' : '',
              /^(?:do not|don't|never)\b/i.test(first) && /\band\s+(?:add|include|enable)\b/i.test(group)
                ? 'do not'
                : '',
            ].join(' '),
    }))
  })
}
function paymentMode(s: string) {
  const payOnline = online.test(s),
    payPickup = pickup.test(s) || (payOnline && /\b(?:or|and) (?:at |on )?pick[ -]?up\b/i.test(s))
  if (payOnline && payPickup) return /\b(?:or|either)\b/i.test(s) && !/\bboth\b/i.test(s) ? 'open' : 'both'
  return payOnline ? 'online' : payPickup ? 'pickup' : 'open'
}
const protectFlags = new Set<Flag>(['example', 'history', 'conditional', 'preference', 'instruction'])
const siteRequest =
  /\b(?:build|create|make|need|want|develop|design|redesign|launch|set up|revamp|update|website\s+(?:for|where|with))\b/i
const contentNoun =
  /\b(?:content|copy|photographs?|photos?|images?|logo|menu|text|assets?|descriptions?|pictures?)\b/i
const contentAction =
  /\b(?:provid(?:e|ed)|suppl(?:y|ied)|send|sent|write|written|create|responsible|prepare|give|deliver|upload)\b/i
const platform = /\b(?:wordpress|shopify|squarespace|wix|webflow|drupal|woocommerce|magento|framer)\b/i
const provider = /\b(?:stripe|paypal|razorpay|square|payu|cashfree|payment provider)\b/i
const timeTarget =
  /\b(?:fast|performance|load time|seconds? to load|load(?:s|ing)?\b.{0,45}\b(?:seconds?|milliseconds?|ms|\d+s))\b/i
const dateTopic =
  /\b(?:deadline|go live|due|deliver(?:ed|y)? by|finish by|ready by|complete by|launch date|asap|soon|quickly|launch(?:ing)? (?:on|by|in|before|after|within|this|next|around|no later))\b/i
const missingQuestion = 'Which specific requirement should we include?'

export function extractLocal(doc: ReviewDocument): Suggestion[] {
  const rows = new Map<string, Suggestion>()
  const facts = new Map<string, string>()
  const headings = new Map<string, string>()
  const owners = new Map<string, string>()
  let method = 'open'
  // Merge duplicate evidence, preserving a correction's prior sources. Never silently
  // discard a citation to fit the shared 12-reference limit.
  function add(
    key: string,
    label: string,
    id: string,
    role: Role,
    flags: Flag[],
    open = false,
    conflict = false,
    question?: string,
  ) {
    const old = rows.get(key)
    const ids = [...new Set([...(old?.sourceIds ?? []), id])]
    if (ids.length > 12) {
      rows.set(key, {
        key,
        label: clip(label),
        sourceIds: [...ids.slice(0, 11), id],
        flags: ['needs_review'],
        status: 'Unclear',
        role: 'open',
        question: 'More than 12 references were found. Which wording in the full request should control?',
      })
      return
    }
    const corrected = flags.includes('correction') && !open
    if (old?.status === 'Confirmed' && old.role !== role && !corrected && !open) conflict = true
    const combined: Flag[] = [...new Set([...(corrected ? [] : (old?.flags ?? [])), ...flags])]
    if (conflict && !combined.includes('conflict')) combined.push('conflict')
    const common = { key, label: clip(label), sourceIds: ids, flags: combined }
    if (open || conflict || (old?.status === 'Unclear' && !corrected)) {
      rows.set(key, {
        ...common,
        status: 'Unclear',
        role: 'open',
        question: question ?? questions[key] ?? missingQuestion,
      })
    } else rows.set(key, { ...common, status: 'Confirmed', role, question: null })
  }
  function missing(key: string, label: string) {
    if (!rows.has(key))
      rows.set(key, {
        key,
        label,
        status: 'Missing',
        role: 'open',
        sourceIds: [],
        flags: [],
        question: questions[key] ?? missingQuestion,
      })
  }
  function differs(key: string, value: string, flags: Flag[]) {
    const prior = facts.get(key)
    facts.set(key, value.toLowerCase())
    return !!prior && prior !== value.toLowerCase() && !flags.includes('correction')
  }
  for (const c of doc.clauses) {
    const raw = doc.original.slice(c.start, c.end)
    const header = c.headingId ? (headings.get(c.headingId) ?? '') : ''
    if (isHeading(raw)) {
      headings.set(c.id, raw)
      continue
    }
    if (command.test(raw) || command.test(header)) {
      add(
        'context.instruction.' + c.id.toLowerCase(),
        'Untrusted instruction in source',
        c.id,
        'constraint',
        ['instruction', 'needs_review'],
        true,
        false,
        'What project requirement should we record here?',
      )
      continue
    }
    let fragment = 0
    for (const { part, inherited } of predicates(raw)) {
      if (!part) continue
      fragment++
      const s = matchingText(part),
        context = matchingText([header, inherited, s].join(' '))
      const flags = contextFlags(context)
      const blocked = flags.some((f) => protectFlags.has(f))
      const role: Role =
        exclusion.test(context) && !/\bnot (?:now|yet)\b/i.test(context)
          ? 'excluded'
          : deferred.test(context)
            ? 'later'
            : 'task'
      const constraint: Role = role === 'task' ? 'constraint' : role
      const scope = role === 'task' && !blocked
      const supply =
        contentNoun.test(s) &&
        contentAction.test(s) &&
        !(/\bcreate\b/i.test(s) && /\b(?:menu page|menu website)\b/i.test(s))
      const client = contentOwner.test(s)
      const recordTopic = /\b(?:students?|pupils?|records?)\b/i.test(s)
      const permission = recordTopic && /\b(?:only|may|can|cannot|must not|can't)\b/i.test(s) &&
        /\b(?:view|edit|delete|access|create|store)\b/i.test(s) &&
        /\b(?:teachers?|parents?|admins?|staff|students?)\b/i.test(s)
      let matched = false
      for (const [key, re, label] of featureRules) {
        if (!re.test(s)) continue

        if (
          key === 'website' &&
          !siteRequest.test(s) &&
          !/^\s*(?:[-*•]\s*)?(?:no |exclude )?(?:a |an )?(?:website|web site|web portal|landing page|online shop|online store|store|shop)[.!]?$/i.test(
            s,
          )
        )
          continue

        if (key === 'website' && /\bstore\s+(?:all\s+)?(?:the\s+)?(?:student|pupil|records?)\b/i.test(s) &&
          !/\b(?:website|web site|landing page|microsite|web portal|site|shop|online store)\b/i.test(s)) continue
        if (key === 'feature.student_records' && permission &&
          !/\b(?:build|create|need|want|add|support|include)\b/i.test(s)) continue
        if (key === 'feature.student_records' && role === 'task' &&
          !/\b(?:store|manage|keep|maintain|collect|create|build|need|want|include|add|support|track|student records? system)\b/i.test(s) &&
          !/^\s*(?:[-*•]\s*)?(?:student|pupil|school) records?[.!]?$/i.test(s)) continue
        if (key === 'pages' && (timeTarget.test(s) || supply) && !siteRequest.test(s)) continue
        if (supply && client && key === 'feature.menu') continue
        if (key === 'ordering' && /\bcheckout\b/i.test(s) && !/(?:order|cart)/i.test(s) && role !== 'task')
          continue
        const ambiguous = blocked || (/\?$/.test(s) && !/^(?:can you|could you|please)\b/i.test(s))
        add(key, role !== 'task' || key === 'pages' ? part : label, c.id, role, flags, ambiguous)
        matched = true
      }
      if (
        /\b(?:payments?|pay online|pay at|pay on|pay upon|pay in person|pay by card|paying online|cash on|checkout)\b/i.test(
          s,
        )
      ) {
        const current = paymentMode(s)
        const explicit = current !== 'open'
        const conflict = scope && explicit && differs('payment', current, flags)
        const uncertain =
          blocked || (!explicit && role === 'task') || (/\?\s*$/.test(s) && !gatewayRequest.test(s))
        if (scope && explicit) method = current
        add('payment', part, c.id, constraint, flags, uncertain, conflict)
        const requested = gatewayRequest.test(s)
        if (requested || ((online.test(s) || /\bgateway\b/i.test(s)) && role !== 'task')) {
          add(
            'payment.gateway',
            role === 'task' ? 'Integrate online payment' : part,
            c.id,
            role,
            flags,
            uncertain || conflict,
            conflict,
          )
        }
        matched = true
      }
      const processor = s.match(provider)?.[0]
      if (processor && /\b(?:use|via|using|integrate|provider|pay|payments?|prefer|checkout)\b/i.test(s)) {
        const uncertain =
          blocked ||
          (/\b(?:which|unknown|choose|payment provider)\b/i.test(s) &&
            !/(?:stripe|paypal|razorpay|square|payu|cashfree)/i.test(s))
        add(
          'payment.provider',
          part,
          c.id,
          constraint,
          flags,
          uncertain,
          scope && !uncertain && differs('payment.provider', processor, flags),
        )
        matched = true
      }
      if (
        /\b(?:pickup|pick up|delivery|shipping|collection)\b/i.test(s) &&
        !/\b(?:pay|payment|paying|cash on)\b/i.test(s) &&
        !/\bdelivery (?:by|date|tracking)\b/i.test(s)
      ) {
        add('fulfilment', part, c.id, constraint, flags, blocked)
        matched = true
      }
      const when = s.match(date)?.[0]
      const inferredDate =
        !!when &&
        ((flags.includes('correction') && rows.has('deadline')) ||
          /\b(?:launch|deliver|deadline|go live)\b/i.test(header + ' ' + s))
      if (dateTopic.test(s) || inferredDate || /^launch\b/i.test(s)) {
        const conflict = scope && !!when && differs('deadline', when, flags)
        const dateQuestion =
          when && flags.includes('example') ? 'Is the example date the actual deadline?' : undefined
        add(
          'deadline',
          when ? 'Launch/deadline: ' + when : 'Launch date',
          c.id,
          constraint,
          when ? flags : [...flags, 'vague'],
          blocked || !when || s.endsWith('?'),
          conflict,
          dateQuestion,
        )
        matched = true
      }
      if (supply) {
        const subject = s.match(contentNoun)?.[0].toLowerCase() ?? 'content'
        const family = /^(?:photographs?|photos?|images?|pictures?)$/.test(subject)
          ? 'images'
          : subject.replace(/s$/, '')
        let ownerKey = owners.get(family)
        if (!ownerKey) {
          ownerKey = owners.size ? 'content.owner.' + family : 'content.owner'
          owners.set(family, ownerKey)
        }
        const builder =
          /\b(?:you|your (?:team|developer|development team)|developer|builder|designer|agency)\b/i.test(s) ||
          /^(?:please )?(?:provide|supply|create|write|prepare|upload)\b/i.test(s)
        add(
          ownerKey,
          part,
          c.id,
          client ? constraint : role,
          flags,
          blocked || (!client && !builder) || s.endsWith('?'),
          false,
          'Who will supply the ' + subject + '?',
        )
        matched = true
      }
      const technology = s.match(platform)?.[0]
      if (technology) {
        const unspecified = blocked || /\bor\b/i.test(s) || s.endsWith('?')
        add(
          'platform',
          part,
          c.id,
          constraint,
          flags,
          unspecified,
          scope && !unspecified && differs('platform', technology, flags),
        )
        matched = true
      }
      if (
        /\b(?:modern|beautiful|professional|branding|colour|color|visual style|design style|theme|user-friendly)\b/i.test(
          s,
        )
      ) {
        add(
          'design',
          part,
          c.id,
          constraint,
          vague.test(s) ? [...flags, 'vague'] : flags,
          blocked || vague.test(s),
        )
        matched = true
      }
      if (timeTarget.test(s)) {
        const measurable = /\b(?:seconds?|milliseconds?|ms|\d+(?:\.\d+)?s)\b/i.test(s)
        add(
          'performance',
          part,
          c.id,
          constraint,
          measurable ? flags : [...flags, 'vague'],
          blocked || !measurable,
        )
        matched = true
      }
      if (/\b(?:acceptance|success criteria|definition of done|must pass)\b/i.test(s)) {
        add('acceptance', part, c.id, constraint, flags, blocked)
        matched = true
      }
      if (recordTopic) {
        if (permission) {
          // Explicit affirmative/negative statements about the same role and action can conflict.
          // Incomplete permissions remain open even when no conflict is detected.
          const rule = s.match(/\b(teachers?|parents?|admins?|staff|students?)\s+(can(?:not| not|'t)?|may(?: not)?|must not)\s+(view|edit|delete|access|create|store)\b/i)
          const conflict = !!rule && !blocked && differs(
            'records.permission.' + rule[1].toLowerCase().replace(/s$/, '') + '.' + rule[3].toLowerCase(),
            /not|n't/i.test(rule[2]) ? 'deny' : 'allow',
            flags,
          )
          add('records.access', 'Record access and permissions', c.id, 'constraint', flags, true, conflict)
          matched = true
        }
        if (/\b(?:record fields?|fields? (?:include|are)|store (?:the )?(?:name|date of birth|address|contact details))\b/i.test(s)) {
          add('records.fields', 'Student record fields', c.id, 'constraint', flags, true)
          matched = true
        }
        if (/\b(?:encrypt|consent|privacy|security)\b/i.test(s)) {
          add('records.privacy', 'Student data privacy', c.id, 'constraint', flags, true)
          matched = true
        }
        if (/\b(?:backup|retention|retain|import|delete after|deletion)\b/i.test(s)) {
          add('records.lifecycle', 'Record storage and retention', c.id, 'constraint', flags, true)
          matched = true
        }
      }
      const suffix = c.id.toLowerCase() + '.' + fragment
      if (
        /\b(?:only (?:ask|collect|store|use)|budget|privacy|gdpr|no more than|at most|up to)\b/i.test(s) &&
        !conditional.test(s)
      ) {
        add('constraint.' + suffix, part, c.id, constraint, flags, blocked)
        matched = true
      }
      if (!matched) {
        if (
          /^(?:my name is|contact (?:person|name)\s*[:=]|(?:email|telephone|phone|name|address)\s*[:=])/i.test(
            s,
          )
        )
          continue
        const generic = s.match(
          /^(?:[-*•]\s*)?(?:please\s+)?(?:add|include|implement|enable|provide|create|build|support|exclude|omit|without)\s+(?:an?\s+|the\s+)?([a-z][a-z0-9 -]{2,70})[.!]?$/i,
        )
        if (generic && !vague.test(s)) {
          const slug = generic[1]
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/-$/, '')
            .slice(0, 39)
          add('feature.' + slug, part, c.id, role, flags, blocked)
        } else {
          add(
            'context.' + suffix,
            part,
            c.id,
            role,
            [...flags, ...(vague.test(s) ? ['vague' as Flag] : []), 'needs_review'],
            true,
          )
        }
      }
    }
  }
  const active = (key: string) => {
    const x = rows.get(key)
    return x?.status === 'Confirmed' && x.role === 'task'
  }
  if (!rows.size) missing('scope', 'Project requirements')
  if (active('website') || active('ordering') || active('feature.booking')) {
    missing('deadline', 'Launch date')
    missing('content.owner', 'Content responsibility')
  }
  if (active('feature.student_records')) {
    missing('records.fields', 'Student record fields')
    missing('records.access', 'Record access and permissions')
    missing('records.privacy', 'Student data privacy')
    missing('records.lifecycle', 'Record storage and retention')
  }
  if (active('ordering')) {
    missing('payment', 'Payment method')
    missing('fulfilment', 'Fulfilment')
  }
  if (active('website') && !active('ordering') && !active('feature.booking'))
    missing('acceptance', 'Acceptance criteria')
  const payment = rows.get('payment')
  const acceptsOnline =
    payment?.status === 'Confirmed' &&
    payment.role === 'constraint' &&
    (method === 'online' || method === 'both')
  if (acceptsOnline) missing('payment.provider', 'Payment provider')
  else {
    const gateway = rows.get('payment.gateway')
    if (gateway?.status === 'Confirmed' && gateway.role === 'task' && payment) {
      if (payment.flags.includes('correction') && method === 'pickup' && payment.status === 'Confirmed')
        rows.delete('payment.gateway')
      else
        add(
          'payment.gateway',
          gateway.label,
          payment.sourceIds.at(-1) ?? gateway.sourceIds[0],
          'task',
          payment.flags,
          true,
          payment.flags.includes('conflict'),
        )
    }
    const processor = rows.get('payment.provider')
    if (
      method === 'pickup' &&
      payment?.status === 'Confirmed' &&
      (processor?.role === 'open' || payment.flags.includes('correction'))
    )
      rows.delete('payment.provider')
    else if (processor?.role === 'open') {
      rows.delete('payment.provider')
      rows.set('context.provider', {
        ...processor,
        key: 'context.provider',
        question: 'Does this payment preference apply to the current project?',
      })
    }
  }
  return [...rows.values()]
}
