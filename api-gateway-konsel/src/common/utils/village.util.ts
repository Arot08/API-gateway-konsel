/**
 * Utilitas normalisasi kode wilayah & desa Siskeudes.
 * Memastikan integrasi pihak ketiga bersih tanpa perlu repot mengurusi trailing dot (titik di akhir).
 */

/**
 * Menghilangkan trailing dot dan spasi: '01.2003.' -> '01.2003'
 */
export function normalizeVillageCode(code?: string | null): string {
  if (!code) return '';
  const trimmed = code.trim();
  return trimmed.endsWith('.') ? trimmed.slice(0, -1) : trimmed;
}

/**
 * Menjamin trailing dot untuk query SQL Server SISKEUDES: '01.2003' -> '01.2003.'
 */
export function toSiskeudesVillageCode(code?: string | null): string {
  if (!code) return '';
  const trimmed = code.trim();
  return trimmed.endsWith('.') ? trimmed : `${trimmed}.`;
}

/**
 * Memeriksa apakah kode desa yang diminta termasuk dalam daftar kode desa yang diizinkan
 */
export function isVillageAuthorized(
  requestedCode: string,
  allowedVillages: string[],
): boolean {
  if (!requestedCode || !allowedVillages || allowedVillages.length === 0) {
    return false;
  }

  // Jika memiliki hak akses wildcard (misal admin kabupaten/inspektorat)
  if (allowedVillages.includes('*')) {
    return true;
  }

  const normalizedRequested = normalizeVillageCode(requestedCode);
  return allowedVillages.some(
    (allowed) => normalizeVillageCode(allowed) === normalizedRequested,
  );
}

