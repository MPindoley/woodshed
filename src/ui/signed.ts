/** A whole number with its sign: '+12', '−8' (a real minus), and '0' for anything that rounds to it. */
export const signed = (x: number) => `${x >= 0.5 ? '+' : x <= -0.5 ? '−' : ''}${Math.round(Math.abs(x))}`
