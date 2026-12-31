import type { ReactNode } from 'react'

// Ghisa's own icons for its functions: cast iron blocks, one orange part lit where --icon-accent is set.
export type IconProps = { size?: number; className?: string; 'aria-hidden'?: boolean | 'true' }

function Svg({ size = 24, children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      {children}
    </svg>
  )
}

export const TodayIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M5 2H7L7 2V4L7 4H5L5 4V2Z" />
    <path d="M13 2H15L15 2V4L15 4H13L13 4V2Z" />
    <path d="M4 3.5H16L17 4.5V7.5L16 8.5H4L3 7.5V4.5Z" />
    <path d="M4 10H9L10 11V14L9 15H4L3 14V11Z" />
    <path d="M4 16.5H16L17 17.5V20.5L16 21.5H4L3 20.5V17.5Z" />
    <path d="M5 21H7L7 21V23L7 23H5L5 23V21Z" />
    <path d="M13 21H15L15 21V23L15 23H13L13 23V21Z" />
    <path d="M11.5 11.25H18V9.5H22V15.500H18V13.750H11.500Z" fill="var(--icon-accent, currentColor)" />
  </Svg>
)

export const TrainingIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M2 8H3L4 9V15L3 16H2L1 15V9Z" />
    <path d="M6 4H8L9 5V19L8 20H6L5 19V5Z" />
    <path d="M16 4H18L19 5V19L18 20H16L15 19V5Z" />
    <path d="M21 8H22L23 9V15L22 16H21L20 15V9Z" />
    <path d="M9 10.5H15L15 10.5V13.5L15 13.5H9L9 13.5V10.5Z" fill="var(--icon-accent, currentColor)" />
  </Svg>
)

export const FoodIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M5 2H7V8H8V2H10V8H11V2H13V9L11 11.5V22H7V11.5L5 9Z" />
    <path d="M16 2H18L20 5V13H18.5V22H15.5V2.5Z" fill="var(--icon-accent, currentColor)" />
  </Svg>
)

export const ProgressIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M3 16H6.5L7.5 17V20L6.5 21H3L2 20V17Z" />
    <path d="M10.25 16H13.75L14.75 17V20L13.75 21H10.25L9.25 20V17Z" />
    <path d="M10.25 9.5H13.75L14.75 10.5V13.5L13.75 14.5H10.25L9.25 13.5V10.5Z" />
    <path d="M17.5 16H21L22 17V20L21 21H17.5L16.5 20V17Z" />
    <path d="M17.5 9.5H21L22 10.5V13.5L21 14.5H17.5L16.5 13.5V10.5Z" />
    <path d="M17.5 3H21L22 4V7L21 8H17.5L16.5 7V4Z" fill="var(--icon-accent, currentColor)" />
  </Svg>
)

export const ProfileIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M9.500 2H14.500L17 4.500V9.500L14.500 12H9.500L7 9.500V4.500Z" fill="var(--icon-accent, currentColor)" />
    <path d="M7 14H17L21 18V22H3V18Z" />
  </Svg>
)

export const CoachIcon = (props: IconProps) => (
  <Svg {...props}>
    <path
      d="M5 3H19L22 6V14L19 17H11L6 21V17H5L2 14V6Z"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="miter"
    />
    <path d="M6 8.75H14L14 8.75V11.25L14 11.25H6L6 11.25V8.75Z" fill="var(--icon-accent, currentColor)" />
    <path d="M14.5 6.5H16.5L17.5 7.5V12.5L16.5 13.5H14.5L13.5 12.5V7.5Z" fill="var(--icon-accent, currentColor)" />
  </Svg>
)

export const RunIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M2 8.500H6.500L8.500 11.500L11.500 10L15 13.500L20 14.500L22 16V17H2Z" />
    <path d="M3 18.5H21L22 19.5V20.5L21 21.5H3L2 20.5V19.5Z" fill="var(--icon-accent, currentColor)" />
  </Svg>
)

export const MorningIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M6 16V13L9.500 9.500H14.500L18 13V16Z" fill="var(--icon-accent, currentColor)" />
    <path d="M11 2.5H13L13 2.5V7L13 7H11L11 7V2.5Z" />
    <path d="M3.500 7L5 5.500L8 8.500L6.500 10Z" />
    <path d="M20.500 7L19 5.500L16 8.500L17.500 10Z" />
    <path d="M3 17.5H21L22 18.5V20.5L21 21.5H3L2 20.5V18.5Z" />
  </Svg>
)

export const SupplementIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M7 2H17L18 3V5L17 6H7L6 5V3Z" fill="var(--icon-accent, currentColor)" />
    <path fillRule="evenodd" d="M6 7.500H18L20 9.500V20L18 22H6L4 20V9.500ZM7 12V17H17V12Z" />
  </Svg>
)

export const InjuryIcon = (props: IconProps) => (
  <Svg {...props}>
    <g transform="rotate(-45 12 12)">
      <path fillRule="evenodd" d="M3.500 6.500H8V17.500H3.500L1 15V9ZM3.500 9V11H5.500V9ZM3.500 13V15H5.500V13Z" />
      <path
        fillRule="evenodd"
        d="M16 6.500H20.500L23 9V15L20.500 17.500H16ZM18.500 9V11H20.500V9ZM18.500 13V15H20.500V13Z"
      />
      <path d="M9.25 6.5H14.75L14.75 6.5V17.5L14.75 17.5H9.25L9.25 17.5V6.5Z" fill="var(--icon-accent, currentColor)" />
    </g>
  </Svg>
)

export const WeekIcon = (props: IconProps) => (
  <Svg {...props}>
    <path
      d="M5 5H19L21 7V19L19 21H5L3 19V7Z"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="miter"
    />
    <path d="M3 7H21L21 7V10L21 10H3L3 10V7Z" />
    <path d="M7 2H9.5L9.5 2V7L9.5 7H7L7 7V2Z" />
    <path d="M14.5 2H17L17 2V7L17 7H14.5L14.5 7V2Z" />
    <path d="M6.5 12H9.5L9.5 12V15L9.5 15H6.5L6.5 15V12Z" />
    <path d="M10.5 12H13.5L13.5 12V15L13.5 15H10.5L10.5 15V12Z" />
    <path d="M14.5 15.5H17.5L17.5 15.5V18.5L17.5 18.5H14.5L14.5 18.5V15.5Z" fill="var(--icon-accent, currentColor)" />
    <path d="M6.5 15.5H9.5L9.5 15.5V18.5L9.5 18.5H6.5L6.5 18.5V15.5Z" />
  </Svg>
)
