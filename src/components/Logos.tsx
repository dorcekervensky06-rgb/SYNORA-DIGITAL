type Props={size?:number};
export function LibraryLogo({size=56}:Props){
  return <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Logo SYNORA Tech">
    <defs><linearGradient id="synoraTechGradient" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#8bdcff"/><stop offset="1" stopColor="#168bd0"/></linearGradient></defs>
    <rect x="4" y="4" width="56" height="56" rx="17" fill="#ffffff" stroke="#70c5ef" strokeWidth="2"/>
    <path d="M17 19h30v7H25v5h15c6 0 9 3 9 8s-3 8-9 8H17v-7h23v-5H25c-6 0-8-3-8-8z" fill="url(#synoraTechGradient)"/>
    <path d="M32 10v5M32 49v5M10 32h5M49 32h5" stroke="#168bd0" strokeWidth="2" strokeLinecap="round"/>
    <circle cx="32" cy="32" r="3" fill="#ffffff"/>
  </svg>;
}
export function AILogo({size=56}:Props){return <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Logo SYNORA AI"><defs><linearGradient id="aig" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#8bdcff"/><stop offset="1" stopColor="#168bd0"/></linearGradient></defs><circle cx="32" cy="32" r="29" fill="#e8f6ff" stroke="#70c5ef" strokeWidth="2"/><rect x="15" y="17" width="34" height="29" rx="10" fill="url(#aig)" stroke="#fff" strokeWidth="1.5"/><path d="M32 10v7M25 46l-4 7M39 46l4 7" stroke="#168bd0" strokeWidth="2.5" strokeLinecap="round"/><circle cx="25" cy="30" r="3" fill="#fff"/><circle cx="39" cy="30" r="3" fill="#fff"/><path d="M25 38q7 6 14 0" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round"/></svg>}
