// Solana mainnet JSON-RPC (no SDK, no key). Reads the mint accounts of the tokenized stocks that memecoins are paired with:
// token program, onchain supply, and whether the issuer holds mint/freeze authority.
const RPC = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
const T22 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
export async function readMints(mints) {
  const out = {};
  for (let i = 0; i < mints.length; i += 100) {
    const chunk = mints.slice(i, i + 100);
    const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getMultipleAccounts', params: [chunk, { encoding: 'jsonParsed' }] }) });
    if (!r.ok) throw new Error('Solana RPC HTTP ' + r.status);
    const j = await r.json();
    (j.result?.value || []).forEach((acc, k) => {
      const info = acc?.data?.parsed?.info;
      if (!info) return;
      const ext = (info.extensions || []).map((e) => e.extension);
      out[chunk[k]] = {
        program: acc.owner === T22 ? 'Token-2022' : 'SPL Token',
        supply: Number(info.supply) / 10 ** info.decimals,
        decimals: info.decimals,
        mintAuthority: !!info.mintAuthority,
        freezeAuthority: !!info.freezeAuthority,
        extensions: ext,
      };
    });
  }
  return out;
}
