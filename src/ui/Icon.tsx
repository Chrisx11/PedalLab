/** One line weight, one grid (20 × 20), for every control in the app. */
const PATH = {
  prev: 'M12.500 4.500L7 10l5.500 5.500', next: 'M7.500 4.500L13 10l-5.500 5.500',
  undo: 'M4 8h8a4 4 0 0 1 0 8H8M7 4.500L3.500 8 7 11.500', redo: 'M16 8H8a4 4 0 0 0 0 8h4M13 4.500L16.500 8 13 11.500',
  link: 'M8.500 11.500l3-3M9 6l1.500-1.500a3.500 3.500 0 0 1 5 5L14 11M11 14l-1.500 1.500a3.500 3.500 0 0 1-5-5L6 9',
  plus: 'M10 5v10M5 10h10', close: 'M5.500 5.500l9 9M14.500 5.500l-9 9', copy: 'M7.500 7.500h8v8h-8zM12.500 7.500v-3h-8v8h3', trash: 'M4.500 6h11M8 6V4.500h4V6M6 6l.7 9.500h6.600L14 6',
  info: 'M10 9.500V14M10 6.200v.1M10 2.800a7.200 7.200 0 1 1 0 14.400 7.200 7.200 0 0 1 0-14.400', play: 'M6.500 4v12l9.500-6z', pause: 'M7 4.500v11M13 4.500v11',
  tuner: 'M10 16.500V5M7.500 7.500L10 4.500l2.500 3M3.500 13a7 7 0 0 1 2.500-6M16.500 13a7 7 0 0 0-2.500-6',
  eq: 'M5 3v5M5 12v5M3 10h4M10 3v2M10 9v8M8 7h4M15 3v8M15 15v2M13 13h4',
  open: 'M3.500 15.500v-11h5l1.500 2h6.500v9z', jack: 'M3 10h6M9 7h4.500v6H9zM13.500 10H17', save: 'M10 3.500v9M6.500 9.500L10 13l3.500-3.500M4 16.500h12',
} as const;
export const Icon = ({ name }: { name: keyof typeof PATH }) => <svg className="icon" viewBox="0 0 20 20" aria-hidden><path d={PATH[name]} /></svg>;
