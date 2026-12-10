// Safe mode: offensive or crude token names are masked before they reach the page (on by default; SAFE_MODE=0 turns it off locally).
export const BAD = /n[i1!]gg|fagg|retard|kike|chink|spic\b|tranny|rape|nazi|hitler|turd|\bcock|\bdick\b|pussy|cunt|shit|fuck|porn|nude|slut|whore|bitch|\bpenis\b|\bass\b|\.ass\b|\barse|\banal\b|\bsex|\btits?\b|titties|\bcum\b|\bhoe\b|\bboob|enormous tits|\bnigga/i;
export const SAFE = process.env.SAFE_MODE !== '0';
export const maskName = (s) => (SAFE && BAD.test(s || '') ? '[name hidden]' : s);
export const maskSym = (s) => (SAFE && BAD.test(s || '') ? '???' : s);
