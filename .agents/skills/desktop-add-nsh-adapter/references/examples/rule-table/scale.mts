// The input is a canonical unsigned decimal. Scales come from the validated JSON.
export function scale(text: string, scales: readonly number[]): string {
  if (!/^(0|[1-9][0-9]{0,19})$/.test(text)) return 'invalid';
  const value = BigInt(text);
  if (value > 0xffff_ffff_ffff_ffffn) return 'invalid';
  const units = scales.map(BigInt);
  let index = units.findLastIndex(unit => value >= unit);
  if (index < 0) index = 0;
  while (true) {
    const unit = units[index];
    const rounded = (value + unit / 2n) / unit;
    if (index + 1 === units.length || rounded * unit < units[index + 1]) {
      return rounded + '@' + unit;
    }
    index++;
  }
}
