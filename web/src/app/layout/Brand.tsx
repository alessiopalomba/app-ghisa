/** The logo with the name, drawn as paths: it takes the text colour, the pin stays orange. */
export function Brand() {
  return (
    <svg className="logo" viewBox="0 0 500 140" role="img" aria-label="Ghisa" preserveAspectRatio="xMinYMid meet">
      <g transform="translate(0 0) scale(.3125) translate(-76 -40)">
        <rect x="164" y="80" width="30" height="62" rx="0" fill="currentColor" />
        <rect x="318" y="80" width="30" height="62" rx="0" fill="currentColor" />
        <rect x="164" y="218" width="30" height="14" rx="0" fill="currentColor" />
        <rect x="318" y="218" width="30" height="14" rx="0" fill="currentColor" />
        <rect x="164" y="308" width="30" height="14" rx="0" fill="currentColor" />
        <rect x="164" y="398" width="30" height="52" rx="0" fill="currentColor" />
        <rect x="318" y="398" width="30" height="52" rx="0" fill="currentColor" />
        <path fill="currentColor" d="M118 142H368L386 160V200L368 218H118L100 200V160Z" />
        <path fill="currentColor" d="M118 232H202L220 250V290L202 308H118L100 290V250Z" />
        <path fill="currentColor" d="M118 322H368L386 340V380L368 398H118L100 380V340Z" />
        <g>
          <rect x="236" y="250" width="160" height="40" rx="20" fill="#F4511E" />
          <rect x="390" y="222.75" width="17.55" height="94.5" rx="8.100000000000001" fill="#F4511E" />
          <rect x="414.3" y="222.75" width="13.5" height="94.5" rx="5.4" fill="#F4511E" />
          <rect x="434.55" y="222.75" width="17.55" height="94.5" rx="8.100000000000001" fill="#F4511E" />
          <rect x="398.1" y="249.75" width="45.900000000000006" height="40.5" rx="0" fill="#F4511E" />
        </g>
      </g>
      <g transform="translate(130 22) scale(1.02)">
        <g fill="none" stroke="currentColor" strokeWidth="17" strokeLinejoin="miter">
          <path d="M78 26L61 9H27L9 27V79L27 97H61L77 81V56H44" />
          <path d="M106 0V106M106 52L118 42H142L156 56V106" />
          <path d="M186 34V106" />
          <path d="M270 42H228L217 53V59L228 70H256L267 81V86L256 97H212" />
          <path d="M298 42H334L348 56V106M348 70H310L298 80V87L310 97H348" />
        </g>
        <path fill="#F4511E" d="M181 4H191L196 9V19L191 24H181L176 19V9Z" />
      </g>
    </svg>
  )
}
