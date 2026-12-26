export function leseKoerper(buf){
  const n = new DataView(buf).getUint32(0, true), k = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n;
  const teil = (T, off, c) => new T(buf.slice(o + off, o + off + c * T.BYTES_PER_ELEMENT));
  k.netze.forEach(m => { const p = teil(Int16Array, m.pos, m.n * 3);
    m.P = new Float32Array(p.length); for (let i = 0; i < p.length; i++) m.P[i] = p[i] / 16000;
    m.N = teil(Int8Array, m.nor, m.n * 3); m.U = teil(Uint16Array, m.uv, m.n * 2);
    m.J = teil(Uint8Array, m.ji, m.n * 4); m.W = teil(Uint8Array, m.jw, m.n * 4); m.I = teil(Uint16Array, m.idx, m.t); });
  return k;
}

