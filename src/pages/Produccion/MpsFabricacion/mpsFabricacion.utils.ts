import axios from "axios";
import type { MpsOfItem, MpsOfPrograma } from "./mpsFabricacionApi";

export const DIAS_ENTREGA_OF = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
export function addLocalDays(value: string, days: number): string {
    const date = new Date(`${value}T12:00:00Z`);
    if (!Number.isFinite(date.getTime())) return "";
    date.setUTCDate(date.getUTCDate() + days);
    if (!Number.isFinite(date.getTime())) return "";
    const iso = date.toISOString();
    return /^\d{4}-\d{2}-\d{2}T/.test(iso) ? iso.slice(0, 10) : "";
}
export function todayBogota(): string {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
export function getCurrentIsoWeekMonday(): string {
    const today = todayBogota();
    return addLocalDays(today, -((new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7));
}
export function isoWeek(value: string): { year: number; week: number } {
    const date = new Date(`${value}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
    const year = date.getUTCFullYear();
    return { year, week: Math.ceil((((date.getTime() - Date.UTC(year, 0, 1, 12)) / 86400000) + 1) / 7) };
}
export function buildSemanaMpsCodigo(value: string): string {
    const { year, week } = isoWeek(value);
    return `S${String(week).padStart(2, "0")}-${year}`;
}
export function formatSemanaMpsDisplayDate(value: string): string {
    const date = new Date(`${value.slice(0, 10)}T12:00:00Z`);
    return Number.isFinite(date.getTime()) ? date.toLocaleDateString("es-CO", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" }) : value;
}
export function apiError(error: unknown): string {
    if (axios.isAxiosError(error)) {
        const data = error.response?.data;
        return typeof data === "string" ? data : data?.detail ?? data?.message ?? data?.error ?? error.message;
    }
    return error instanceof Error ? error.message : "No fue posible completar la solicitud.";
}
const scaled = (value: string): bigint => {
    if (!/^\d{1,14}(?:\.\d{1,4})?$/.test(value)) throw new Error("Cantidad decimal inválida.");
    const [integer, fraction = ""] = value.split(".");
    return BigInt(integer) * 10000n + BigInt(fraction.padEnd(4, "0"));
};
function fromScaled(value: bigint): string {
    return `${value / 10000n}.${String(value % 10000n).padStart(4, "0")}`.replace(/\.?0+$/, "");
}
export function multiplyNominal(nominal: string, lots: number): string {
    if (!Number.isInteger(lots) || lots < 0) throw new Error("El número de lotes debe ser entero.");
    const value = scaled(nominal) * BigInt(lots);
    if (value >= 10n ** 18n) throw new Error("La cantidad total excede 14 enteros y 4 decimales.");
    return fromScaled(value);
}
export function formatQuantity(value: string): string {
    const [integer, fraction] = value.split(".");
    return `${BigInt(integer || "0").toLocaleString("es-CO")}${fraction ? `,${fraction.replace(/0+$/, "")}`.replace(/,$/, "") : ""}`;
}
export function totalsByUnit(items: Pick<MpsOfItem, "cantidadTotal" | "unidadMedida" | "estado">[]): [string, string][] {
    const totals = new Map<string, bigint>();
    items.filter(item => item.estado === "ACTIVO").forEach(item => totals.set(item.unidadMedida, (totals.get(item.unidadMedida) ?? 0n) + scaled(item.cantidadTotal)));
    return [...totals].map(([unit, value]) => [unit, fromScaled(value)]);
}
export function isNominal(programa: MpsOfPrograma): boolean { return programa.modeloProgramacion === "LOTES_ENTREGA"; }
export function activeLots(programa: MpsOfPrograma) {
    return programa.items?.filter(item => item.estado === "ACTIVO").flatMap(item => item.lotes.filter(lote => lote.estado === "ACTIVO")) ?? [];
}
