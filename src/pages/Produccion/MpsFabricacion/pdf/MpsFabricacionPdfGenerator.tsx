import jsPDF from "jspdf";
import { autoTable } from "jspdf-autotable";
import { getEmpresaBrandingDocumentalVigente } from "../../../../api/EmpresaIdentidadDocumentalApi";
import { addContainedPng } from "../../../../utils/pdfBranding";
import type { MpsOfPrograma } from "../mpsFabricacionApi";
import { buildSemanaMpsCodigo, formatQuantity, formatSemanaMpsDisplayDate, totalsByUnit } from "../mpsFabricacion.utils";

export async function downloadMpsFabricacionPdf(programa: MpsOfPrograma): Promise<void> {
    const doc = await generateMpsFabricacionPdf(programa);
    doc.save(`MPS-OF-${buildSemanaMpsCodigo(programa.weekStartDate)}.pdf`);
}

export async function getMpsFabricacionPdfBlob(programa: MpsOfPrograma): Promise<Blob> {
    return (await generateMpsFabricacionPdf(programa)).output("blob");
}

async function generateMpsFabricacionPdf(programa: MpsOfPrograma): Promise<jsPDF> {
    const branding = await getEmpresaBrandingDocumentalVigente();
    return buildMpsFabricacionPdf(programa, branding.logoDataUrl);
}

export function buildMpsFabricacionPdf(programa: MpsOfPrograma, logoDataUrl: string): jsPDF {
    const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
    const margin = 12;
    addContainedPng(doc, logoDataUrl, margin, margin, 25, 20);
    doc.setFontSize(15); doc.text("Programación Fabricación (Semanal) - MPS OF", margin + 32, margin + 6);
    doc.setFontSize(9); doc.text(`${buildSemanaMpsCodigo(programa.weekStartDate)} · ${formatSemanaMpsDisplayDate(programa.weekStartDate)} a ${formatSemanaMpsDisplayDate(programa.weekEndDate)}`, margin + 32, margin + 13);
    doc.text(`MPS OF #${programa.id} · ${programa.estado} · Revisión ${programa.revisionNumero}`, margin + 32, margin + 19);
    const nominal = programa.modeloProgramacion === "LOTES_ENTREGA";
    const head = nominal ? [["Entrega", "Semiterminado", "Lote nominal", "Nº lotes", "Cantidad total", "Lanzamiento", "Lotes / OF", "Observación"]] : [["Inicio original", "Semiterminado", "Cantidad original", "Final original", "OF / lote", "Estado", "Observación"]];
    const body = nominal ? programa.items.map(item => [formatSemanaMpsDisplayDate(item.fechaEntrega), `${item.semiTerminadoId} · ${item.semiTerminadoNombre}`, `${formatQuantity(item.loteSizeAplicado)} ${item.unidadMedida}`, String(item.numeroLotes), `${formatQuantity(item.cantidadTotal)} ${item.unidadMedida}`, `${formatSemanaMpsDisplayDate(item.fechaInicio)} (${item.tiempoDiasFabricacionAplicado} días)`, item.lotes.map(lote => `#${lote.loteOrdinal}: ${lote.estado === "CANCELADO" ? "Cancelado" : lote.ordenFabricacionId ? `OF ${lote.ordenFabricacionId} / ${lote.lote ?? "—"}` : "Pendiente"}`).join("\n"), `${item.estado === "CANCELADO" ? "CANCELADO · " : ""}${item.observaciones ?? ""}`])
        : programa.propuestas.map(line => [line.fechaInicio, `${line.semiTerminadoId} · ${line.semiTerminadoNombre}`, `${line.cantidad} ${line.unidadMedida}`, line.fechaFinal, line.ordenFabricacionId ? `OF ${line.ordenFabricacionId} / ${line.lote ?? "—"}` : "Pendiente", line.estado, line.observaciones ?? ""]);
    autoTable(doc, { startY: 39, head, body, theme: "grid", margin: { left: margin, right: margin }, styles: { fontSize: 7, cellPadding: 1.7, valign: "top" }, headStyles: { fillColor: [31, 151, 148], textColor: 255 } });
    doc.addPage(); doc.setFontSize(12); doc.text("Trazabilidad del programa MPS OF", margin, 20); doc.setFontSize(9);
    const lines = [`Modelo: ${nominal ? "Lotes nominales por entrega" : "Programa anterior por inicio"}`, `Última actualización: ${programa.actualizadoPor ?? "—"} · ${programa.actualizadoEn ?? "—"}`, `Aprobación: ${programa.aprobadoPorUsername ?? "—"} · ${programa.fechaAprobacion ?? "—"}`, `Emisión: ${programa.generadoPorUsername ?? "—"} · ${programa.fechaGeneracionOfs ?? "—"}`];
    if (nominal) lines.push(...totalsByUnit(programa.items).map(([unit, value]) => `Total activo: ${formatQuantity(value)} ${unit}`));
    lines.forEach((line, index) => doc.text(line, margin, 30 + index * 7));
    for (let page = 1; page <= doc.getNumberOfPages(); page++) { doc.setPage(page); doc.setFontSize(8); doc.text(`MPS OF · Página ${page} de ${doc.getNumberOfPages()}`, 285, 204, { align: "right" }); }
    return doc;
}
