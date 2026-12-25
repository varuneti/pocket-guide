import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist/legacy/build/pdf.min.mjs';
import PdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker';
import { TicketError } from './tickets';

const MAX_PAGES = 20;
const MAX_PIXELS = 12e6; // iPhones refuse canvases much larger than this.

/** Turns every page into a PNG that is sharp enough to scan a code from. */
export async function pdfPages(data: ArrayBuffer): Promise<{ type: string; data: ArrayBuffer }[]> {
  GlobalWorkerOptions.workerPort ??= new PdfWorker();
  const task = getDocument({ data });
  try {
    const doc = await task.promise;
    if (doc.numPages > MAX_PAGES) throw new TicketError(`That PDF has ${doc.numPages} pages. Pick just the ticket.`);
    const out = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const { width, height } = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(3, Math.sqrt(MAX_PIXELS / (width * height))) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width); canvas.height = Math.floor(viewport.height);
      await page.render({ canvas, viewport }).promise;
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'));
      if (!blob) throw new Error('empty canvas');
      out.push({ type: 'image/png', data: await blob.arrayBuffer() });
      canvas.width = canvas.height = 0; // Safari holds on to canvas memory otherwise.
    }
    return out;
  } catch (e) {
    if (e instanceof TicketError) throw e;
    if ((e as Error)?.name === 'PasswordException') throw new TicketError('That PDF is locked with a password. Add a screenshot of it instead.');
    throw new TicketError('Could not read that PDF. Add a screenshot of it instead.');
  } finally { void task.destroy(); }
}
