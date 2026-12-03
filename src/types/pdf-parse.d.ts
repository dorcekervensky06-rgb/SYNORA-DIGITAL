declare module "pdf-parse" {
  type PdfParseResult = { text?: string; numpages?: number; info?: Record<string, unknown> };
  function pdfParse(data: Buffer | Uint8Array): Promise<PdfParseResult>;
  export default pdfParse;
}
