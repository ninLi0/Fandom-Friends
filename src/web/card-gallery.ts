/** Stack results in the shortest column while keeping the cards in reading and keyboard order. */
export function stackCards(gallery: HTMLElement): () => void {
  let frame = 0;
  function layout() {
    const cards = Array.from(gallery.querySelectorAll<HTMLElement>(":scope > .result"));
    const style = getComputedStyle(gallery);
    // The responsive grid supplies the same column widths before and after positioning the cards.
    const tracks = style.gridTemplateColumns.split(" ");
    const stacked = cards.length > 0 && tracks.length > 1 && gallery.clientWidth > 0;
    gallery.classList.toggle("masonry", stacked);
    if (!stacked) {
      gallery.style.height = "";
      return;
    }

    const gap = parseFloat(style.columnGap);
    const width = (gallery.getBoundingClientRect().width - gap * (tracks.length - 1)) / tracks.length;
    gallery.style.setProperty("--card-width", width + "px");
    const heights = cards.map(card => card.getBoundingClientRect().height);
    const bottoms = tracks.map(() => 0);
    const rowGap = parseFloat(style.rowGap);
    cards.forEach((card, index) => {
      const top = Math.min(...bottoms);
      const column = bottoms.indexOf(top);
      card.style.setProperty("--card-left", column * (width + gap) + "px");
      card.style.setProperty("--card-top", top + "px");
      bottoms[column] = top + heights[index]! + rowGap;
    });
    gallery.style.height = Math.max(...bottoms) - rowGap + "px";
  }

  const resize = new ResizeObserver(() => {
    if (!frame) frame = requestAnimationFrame(() => { frame = 0; layout(); });
  });
  resize.observe(gallery);
  const changes = new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.removedNodes) if (node instanceof HTMLElement) resize.unobserve(node);
      for (const node of record.addedNodes) if (node instanceof HTMLElement) resize.observe(node);
    }
    layout();
  });
  changes.observe(gallery, { childList: true });
  return () => {
    changes.disconnect();
    resize.disconnect();
    cancelAnimationFrame(frame);
  };
}
