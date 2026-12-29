const PATHS = {
  home: 'M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10',
  spark: 'M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
  camera: 'M4 8h3l2-3h6l2 3h3a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1zM12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z',
  chart: 'M5 20V11M12 20V4M19 20v-6',
  gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4.500v5M8 14.500v5',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9.500h.01',
  pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  drop: 'M12 3s6 6.500 6 11a6 6 0 01-12 0c0-4.500 6-11 6-11z',
  moon: 'M20 14.500A8.500 8.500 0 119.500 4a7 7 0 0010.500 10.500z',
  run: 'M14 5.500a1.500 1.500 0 100-.01M7 21l3-6 3 2v4M10 15l1-6-4 2v3M11 9l3-1 2 4 3 1',
  shower: 'M5 21V6a3 3 0 016 0M7 9h8a4 4 0 00-8 0zM8 13v.01M11 14v.01M14 13v.01M9 17v.01M13 17v.01',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  check: 'M5 12.500l4.500 4.500L19 7',
  x: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  chevron: 'M9 5l7 7-7 7',
  back: 'M15 5l-7 7 7 7',
  copy: 'M9 9h11v11H9zM15 5H4v11',
  share: 'M12 15V3M8 7l4-4 4 4M5 12v8h14v-8',
  download: 'M12 4v11M8 11l4 4 4-4M5 20h14',
  upload: 'M12 16V5M8 9l4-4 4 4M5 20h14',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-4 4-6 8-6s7 2 8 6',
  link: 'M10 14l4-4M8 12l-2 2a3.500 3.500 0 005 5l2-2M16 12l2-2a3.500 3.500 0 00-5-5l-2 2',
  alert: 'M12 4l9 16H3zM12 10v4M12 17v.01',
  paste: 'M8 5H6v16h12V5h-2M9 3h6v4H9z',
}
export type IconName = keyof typeof PATHS

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
