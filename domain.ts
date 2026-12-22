/** Alan adını karşılaştırma ve kayıt için normalize eder: şema, www, yol ve büyük harf kaldırılır. */
export function normalizeDomain(input: string): string {
  return input.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
}
