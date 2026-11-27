/** Rasterize the current SVG pose, including shared paper filters and patterns. */
export async function captureStage(svg: SVGSVGElement): Promise<string> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', '800');
  copy.setAttribute('height', '448');
  document.querySelectorAll('svg defs').forEach((defs) => {
    if (!svg.contains(defs)) copy.prepend(defs.cloneNode(true));
  });
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 448;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not capture the stage. Please try again.');
    ctx.fillStyle = '#251329';
    ctx.fillRect(0, 0, 800, 448);
    ctx.drawImage(image, 0, 0, 800, 448);
    // Base64 plus JSON must fit Agora Signaling's 32 KB message limit.
    // Keep headroom for the UUID, metadata and transport overhead.
    for (const width of [800, 640, 480, 360, 280]) {
      canvas.width = width;
      canvas.height = Math.round(width * 560 / 1000);
      ctx.fillStyle = '#251329';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.75, 0.55, 0.35]) {
        const result = canvas.toDataURL('image/jpeg', quality);
        if (result.split(',')[1].length <= 28000) return result;
      }
    }
    throw new Error('The stage image is too large to share. Please try again.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
