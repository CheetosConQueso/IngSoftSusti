import type { protos } from '@google-cloud/talent';

// Alias de tipo para mayor claridad
type ICompensationInfo = protos.google.cloud.talent.v4.ICompensationInfo;
type ICompensationUnit = protos.google.cloud.talent.v4.CompensationInfo.CompensationUnit;
type IMoney = protos.google.type.IMoney;

export interface Compensation {
  min: number;
  max: number;
  currency: string;
  period: 'hourly' | 'daily' | 'monthly' | 'yearly';
}

/**
 * Convierte un objeto google.type.IMoney a un número.
 * @param money El objeto de dinero a convertir.
 * @returns El valor numérico.
 */
const moneyToNumber = (money: IMoney | null | undefined): number => {
  if (!money) {
    return 0;
  }
  // 'units' puede ser un objeto Long, por lo que necesitamos convertirlo a número.
  const units =
    typeof money.units === 'number' ? money.units : Number(money.units || 0);
  const nanos = money.nanos || 0;
  return units + nanos / 1e9;
};

/**
 * Mapea el enum CompensationUnit de Google a nuestro tipo de período local.
 * @param unit La CompensationUnit de la API.
 * @returns El string del período correspondiente o null.
 */
const mapCompensationUnitToPeriod = (
  unit: ICompensationUnit | string | null | undefined,
  protosObj: typeof protos
): Compensation['period'] | null => {
  if (unit === null || unit === undefined) {
    return null;
  }
  // El 'unit' puede venir como el número del enum o como el string del enum.
  const unitString =
    typeof unit === 'number'
      ? protosObj.google.cloud.talent.v4.CompensationInfo.CompensationUnit[unit]
      : unit;

  switch (unitString) {
    case 'HOURLY':
      return 'hourly';
    case 'DAILY':
      return 'daily';
    case 'MONTHLY':
      return 'monthly';
    case 'YEARLY':
      return 'yearly';
    default:
      return null;
  }
};

/**
 * Parsea la información de compensación de la API de Google Talent a un objeto estructurado.
 * Busca la primera entrada de compensación de tipo 'BASE' y la convierte.
 * @param compensationInfo Los datos de compensación brutos de la API.
 * @returns Un objeto de compensación estructurado o null.
 */
export const parseCompensation = async (
  compensationInfo: ICompensationInfo | null | undefined
): Promise<Compensation | null> => {
  if (!compensationInfo?.entries || compensationInfo.entries.length === 0) {
    return null;
  }

  const { protos } = await import('@google-cloud/talent');

  const baseCompensationEntry = compensationInfo.entries.find(
    (entry) =>
      entry.type ===
      protos.google.cloud.talent.v4.CompensationInfo.CompensationType.BASE
  );

  if (!baseCompensationEntry) return null;

  const period = mapCompensationUnitToPeriod(baseCompensationEntry.unit, protos);
  if (!period) return null;

  if (baseCompensationEntry.range) {
    const min = moneyToNumber(baseCompensationEntry.range.minCompensation);
    const max = moneyToNumber(baseCompensationEntry.range.maxCompensation);
    const currency =
      baseCompensationEntry.range.minCompensation?.currencyCode ||
      baseCompensationEntry.range.maxCompensation?.currencyCode ||
      '';
    if (!currency || (min === 0 && max === 0)) return null;
    return { min, max, currency, period };
  }

  if (baseCompensationEntry.amount) {
    const amount = moneyToNumber(baseCompensationEntry.amount);
    const currency = baseCompensationEntry.amount.currencyCode || '';
    if (!currency || amount === 0) return null;
    return { min: amount, max: amount, currency, period };
  }

  return null; // No se encontró ni rango ni monto.
};