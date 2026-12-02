export function parsePercentInput(value: string): number | null {
  const normalized = value.trim();
  if (!/^\\d{1,3}(\\.\\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ""] = normalized.split(".");
  const basisPoints = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(basisPoints) && basisPoints <= 10_000 ? basisPoints : null;
}

export function formatBasisPoints(value: number): string {
  return (value / 100).toFixed(2);
}
