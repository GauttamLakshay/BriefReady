const paths = {
  menu: 'M4 8H36M4 20H36M4 32H36',
  help: 'M36.5 20a16.5 16.5 0 1 1-33 0 16.5 16.5 0 1 1 33 0 M15.8 14.7c0-5.7 9.1-5.7 9.1-.1 0 4.4-5 4.4-5 8.3M20 28v.6',
  settings:
    'M1 8h19m9 0h10M1 20h4m9 0h25M1 32h16m9 0h13 M28 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M13.5 20a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M25.5 32a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  shield: 'M20 3Q15 8 6 9v10q0 11 14 17 14-6 14-17V9Q25 8 20 3Z',
  paste: 'M13 8H8q-3 0-3 3v24q0 2 3 2h24q3 0 3-3V11q0-3-3-3H13M14 13h12V8q0-6-6-6t-6 6Z',
  file: 'M22 3H7q-2 0-2 3v28q0 3 3 3h24q2 0 2-3V15L22 3v12h12',
  arrow: 'M3 20h31M22 8l12 12-12 12',
  next: 'M13 8l12 12-12 12',
  pencil: 'M2 38l2-9L30 3q2-2 4 0l3 3q2 2 0 4L11 36Z M26 7l7 7',
  check: 'M7 20l9 9L33 11',
  copy: 'M10 27H6q-3 0-3-3V6q0-3 3-3h18q3 0 3 3v5M14 11h20q3 0 3 3v20q0 3-3 3H14q-3 0-3-3V14q0-3 3-3Z',
  question:
    'M8 32H5q-2 0-2-2V9q0-2 2-2h20M11 37H33q2 0 2-2V10q0-3-3-3H10v28q0 2 1 2ZM13 13V3q0-1 2-1h5l3 5v6Z',
  close: 'M6 6l28 28M34 6 6 34',
  request: 'M19 5H7q-3 0-3 3v25q0 3 3 3h25q3 0 3-3v-9M16 25l1-6L34 2l4 4-17 18ZM30 6l4 4',
  analysis: 'M4 36V23h6v13Zm12 0V13h6v23Zm12 0V3h6v33Z',
  clarifications: 'M6 27C-5 5 20-3 33 7c13 11-1 30-19 25-3 3-7 4-12 5Z',
  brief: 'M23 2H8q-3 0-3 3v30q0 3 3 3h23q3 0 3-3V13L23 2v11h11M13 21h14M13 28h14',
}

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 40"
      fill="none"
      stroke="currentColor"
      strokeWidth={['arrow', 'next', 'check'].includes(name) ? 3 : 2.45}
      strokeLinejoin="round"
      strokeLinecap={name === 'menu' ? 'butt' : 'round'}
    >
      <path d={paths[name]} />
    </svg>
  )
}
