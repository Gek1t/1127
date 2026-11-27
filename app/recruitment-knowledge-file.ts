export type KnowledgeChunk = { title: string; content: string };

export function splitKnowledgeFile(filename: string, text: string): KnowledgeChunk[] {
  if (!filename || filename.length > 180 || typeof text !== "string" || text.length > 180000)
    throw Error("请选择不超过180KB的知识库文件");
  const extension = filename.toLowerCase().split(".").at(-1);
  let chunks: KnowledgeChunk[] = [];
  if (extension === "json") {
    let data;
    try { data = JSON.parse(text); } catch { throw Error("JSON文件无法解析"); }
    const rows = Array.isArray(data) ? data : data?.chunks;
    if (!Array.isArray(rows)) throw Error("JSON需为条目数组，或包含chunks数组");
    chunks = rows.map((row, index) => {
      if (typeof row === "string") return { title: filename + " · " + (index + 1), content: row.trim() };
      if (!row || typeof row.content !== "string" || (row.title !== undefined && typeof row.title !== "string"))
        throw Error("每段需包含content正文，可填写title标题");
      return { title: (row.title || filename + " · " + (index + 1)).trim(), content: row.content.trim() };
    });
  } else if (extension === "txt" || extension === "md") {
    const paragraphs = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split(/\n\s*\n|(?=^#{1,6}\s)/m);
    let title = filename;
    let buffer = "";
    const flush = () => { if (buffer.trim()) chunks.push({ title: title.slice(0, 100), content: buffer.trim() }); buffer = ""; };
    for (const paragraph of paragraphs) {
      const value = paragraph.trim();
      if (!value) continue;
      if (/^#{1,6}\s/.test(value)) {
        flush();
        title = value.split("\n")[0].replace(/^#{1,6}\s*/, "");
      }
      const sentences = value.match(/[^。！？.!?\n]+[。！？.!?\n]*/g) ?? [value];
      for (const sentence of sentences) {
        // Long unpunctuated text is bounded; normal prose keeps paragraph/sentence boundaries.
        for (let offset = 0; offset < sentence.length; offset += 900) {
          const segment = sentence.slice(offset, offset + 900);
          if (buffer.length + segment.length > 1100) flush();
          buffer += segment;
        }
      }
      if (buffer) buffer += "\n\n";
    }
    flush();
  } else throw Error("支持UTF-8的TXT、Markdown及已切分的JSON文件");
  if (!chunks.length || chunks.length > 120 || chunks.some(row => !row.title || row.title.length > 100 || !row.content || row.content.length > 5000))
    throw Error("文件需包含1–120段知识，每段标题最多100字、正文最多5000字");
  return chunks;
}
