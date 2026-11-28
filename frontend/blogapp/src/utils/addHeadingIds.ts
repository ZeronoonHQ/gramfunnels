export function addHeadingIds(content: string): string {
  let headingIndex = 0;
  
  return content.replace(/^(#{1,6})\s+(.+)$/gm, (match, hashes, text) => {
    const id = `heading-${headingIndex}`;
    headingIndex++;
    return `${hashes} ${text} {#${id}}`;
  });
}

export function processContentForDisplay(content: string): string {
  return content.replace(/^(#{1,6})\s+(.+?)\s*\{#([^}]+)\}$/gm, (match, hashes, text, id) => {
    const level = hashes.length;
    return `<h${level} id="${id}" className="scroll-mt-20">${text}</h${level}>`;
  });
}