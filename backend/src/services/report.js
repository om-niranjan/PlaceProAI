const safePdfText = value => String(value ?? '')
  .replace(/[^\x20-\x7e]/g, '?')
  .replaceAll('\\', '\\\\')
  .replaceAll('(', '\\(')
  .replaceAll(')', '\\)');

function reportLines(report) {
  return [
    'PlacePro AI RecruitX - Placement Report',
    `Generated: ${new Date(report.generatedAt).toISOString()}`,
    '',
    'Summary',
    `Active students: ${report.summary.students}`,
    `Open jobs: ${report.summary.jobs}`,
    `Applications: ${report.summary.applications}`,
    `Selected candidates: ${report.summary.selected}`,
    '',
    'Students by department / branch',
    ...(report.departments.length ? report.departments.map(item => `${item._id}: ${item.count}`) : ['No student department records']),
    '',
    'Applications by status',
    ...(report.applicationStatuses.length ? report.applicationStatuses.map(item => `${item._id}: ${item.count}`) : ['No applications']),
  ];
}

export function buildPlacementReportPdf(report) {
  const pages = [];
  const lines = reportLines(report);
  for (let index = 0; index < lines.length; index += 48) pages.push(lines.slice(index, index + 48));
  const pageIds = pages.map((_, index) => 4 + index * 2);
  const objects = new Map();
  objects.set(1, '<< /Type /Catalog /Pages 2 0 R >>');
  objects.set(2, `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  objects.set(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');

  pages.forEach((pageLines, index) => {
    const pageId = pageIds[index];
    const contentId = pageId + 1;
    const drawing = [
      'BT',
      '/F1 11 Tf',
      '52 790 Td',
      '14 TL',
      ...pageLines.flatMap((line, lineIndex) => [
        `(${safePdfText(line)}) Tj`,
        ...(lineIndex < pageLines.length - 1 ? ['T*'] : []),
      ]),
      'ET',
    ].join('\n');
    objects.set(pageId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`);
    objects.set(contentId, `<< /Length ${Buffer.byteLength(drawing, 'ascii')} >>\nstream\n${drawing}\nendstream`);
  });

  const maxId = Math.max(...objects.keys());
  let pdf = '%PDF-1.4\n';
  const offsets = Array(maxId + 1).fill(0);
  for (let id = 1; id <= maxId; id += 1) {
    offsets[id] = Buffer.byteLength(pdf, 'ascii');
    pdf += `${id} 0 obj\n${objects.get(id)}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'ascii');
  pdf += `xref\n0 ${maxId + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= maxId; id += 1) pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${maxId + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'ascii');
}
