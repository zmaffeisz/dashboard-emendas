// Relatório de andamento das contratações de uma emenda, em Word (.docx) editável,
// sobre o papel timbrado da SES (assets/templates/timbrado-ses.docx).
//
// Sem biblioteca externa: o .docx é um ZIP. Lemos o modelo, mantemos todas as partes
// (cabeçalho, rodapé, imagens, estilos) como estão e trocamos só o corpo de
// word/document.xml. Descompressão via DecompressionStream (navegadores atuais).

const TEMPLATE_URL = "assets/templates/timbrado-ses.docx";
const LARGURA_UTIL = 9746; // A4 11906 - margens 1080+1080 (twips)

// ───────── ZIP mínimo ─────────
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function lerZip(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("Modelo .docx inválido (ZIP sem diretório central).");
  const total = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const entradas = [];
  for (let n = 0; n < total; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error("Diretório central do .docx corrompido.");
    const nomeLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const comLen = dv.getUint16(p + 32, true);
    const e = {
      central: buf.slice(p, p + 46 + nomeLen + extraLen + comLen),
      metodo: dv.getUint16(p + 10, true),
      crc: dv.getUint32(p + 16, true),
      csize: dv.getUint32(p + 20, true),
      usize: dv.getUint32(p + 24, true),
      nome: dec.decode(buf.subarray(p + 46, p + 46 + nomeLen)),
      nomeBytes: buf.slice(p + 46, p + 46 + nomeLen),
      hora: dv.getUint16(p + 12, true),
      data: dv.getUint16(p + 14, true)
    };
    const lo = dv.getUint32(p + 42, true);
    const lNome = dv.getUint16(lo + 26, true);
    const lExtra = dv.getUint16(lo + 28, true);
    e.dados = buf.slice(lo + 30 + lNome + lExtra, lo + 30 + lNome + lExtra + e.csize);
    entradas.push(e);
    p += 46 + nomeLen + extraLen + comLen;
  }
  return entradas;
}

async function inflar(dados) {
  const stream = new Blob([dados]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function escreverZip(entradas) {
  const partes = [];
  const centrais = [];
  let offset = 0;
  const u16 = (v) => { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, v, true); return b; };
  const u32 = (v) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v >>> 0, true); return b; };
  const juntar = (...arrs) => {
    const out = new Uint8Array(arrs.reduce((a, x) => a + x.length, 0));
    let o = 0;
    arrs.forEach((x) => { out.set(x, o); o += x.length; });
    return out;
  };
  entradas.forEach((e) => {
    const local = juntar(
      u32(0x04034b50), u16(20), u16(0x0800), u16(e.metodo), u16(e.hora), u16(e.data),
      u32(e.crc), u32(e.csize), u32(e.usize), u16(e.nomeBytes.length), u16(0), e.nomeBytes
    );
    // Reescreve o registro do diretório central com os dados finais desta entrada.
    const c = e.central.slice();
    const dv = new DataView(c.buffer);
    dv.setUint16(6, 20, true);
    dv.setUint16(8, 0x0800, true);
    dv.setUint16(10, e.metodo, true);
    dv.setUint32(16, e.crc, true);
    dv.setUint32(20, e.csize, true);
    dv.setUint32(24, e.usize, true);
    dv.setUint32(42, offset, true);
    centrais.push(c);
    partes.push(local, e.dados);
    offset += local.length + e.dados.length;
  });
  const tamCentral = centrais.reduce((a, x) => a + x.length, 0);
  const eocd = juntar(
    u32(0x06054b50), u16(0), u16(0), u16(entradas.length), u16(entradas.length),
    u32(tamCentral), u32(offset), u16(0)
  );
  return new Blob([...partes, ...centrais, eocd], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  });
}

// ───────── WordprocessingML ─────────
const esc = (s) => String(s ?? "")
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function run(texto, o = {}) {
  const pr = (o.b ? "<w:b/><w:bCs/>" : "") + (o.i ? "<w:i/>" : "") +
    (o.cor ? `<w:color w:val="${o.cor}"/>` : "") +
    (o.sz ? `<w:sz w:val="${o.sz}"/><w:szCs w:val="${o.sz}"/>` : "");
  return `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ""}<w:t xml:space="preserve">${esc(texto)}</w:t></w:r>`;
}

function par(runs, o = {}) {
  const corpo = Array.isArray(runs) ? runs.join("") : runs;
  return `<w:p><w:pPr>${o.keepNext ? "<w:keepNext/>" : ""}<w:spacing w:before="${o.before ?? 0}" w:after="${o.after ?? 0}" w:line="240" w:lineRule="auto"/><w:jc w:val="${o.jc ?? "both"}"/></w:pPr>${corpo}</w:p>`;
}

function celula(texto, largura, o = {}) {
  const sombra = o.fundo ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fundo}"/>` : "";
  const runs = String(texto ?? "").split("\n")
    .map((l) => par(run(l, { b: o.b, sz: o.sz ?? 17, cor: o.cor }), { jc: o.jc ?? "left" })).join("");
  return `<w:tc><w:tcPr><w:tcW w:w="${largura}" w:type="dxa"/>${sombra}<w:vAlign w:val="center"/></w:tcPr>${runs}</w:tc>`;
}

function tabela(colunas, linhas, o = {}) {
  const borda = (n) => `<w:${n} w:val="single" w:sz="4" w:space="0" w:color="8C8C8C"/>`;
  const grade = colunas.map((c) => `<w:gridCol w:w="${c.w}"/>`).join("");
  const cab = `<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>${colunas.map((c) =>
    celula(c.titulo, c.w, { b: true, fundo: "D9E2F3", jc: c.jc ?? "left", sz: o.sz ?? 17 })).join("")}</w:tr>`;
  const corpo = linhas.map((l, idx) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${colunas.map((c, k) =>
    celula(l.celulas[k], c.w, { jc: c.jc ?? "left", sz: o.sz ?? 17, b: l.negrito, cor: l.cor, fundo: l.fundo || (idx % 2 ? "F5F7FA" : "") })).join("")}</w:tr>`).join("");
  const larg = colunas.reduce((a, c) => a + c.w, 0);
  return `<w:tbl><w:tblPr><w:tblW w:w="${larg}" w:type="dxa"/><w:jc w:val="${o.jc ?? "left"}"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(borda).join("")}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="40" w:type="dxa"/><w:left w:w="70" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="70" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${grade}</w:tblGrid>${cab}${corpo}</w:tbl>`;
}

// Vários números na mesma célula (empenhos, patrimônios) ficam um por linha.
const quebrar = (v) => String(v ?? "—").split(/\s*;\s*/).filter(Boolean).join("\n") || "—";
// Número do processo SEI: quebra depois da barra para não partir no meio do ano.
const quebrarProcesso = (v) => {
  const s = String(v ?? "—");
  return s.length > 16 && s.includes("/") ? s.replace("/", "/\n") : s;
};

function montarCorpo(d) {
  const x = [];
  const rotulo = (r, v) => par([run(r, { b: true }), run(v)], { jc: "both" });
  if (d.seiEmenda) x.push(rotulo("Processo SEI: ", d.seiEmenda));
  x.push(rotulo("Referência: ", `Emenda ${d.tipo ? d.tipo.toLowerCase() + " " : ""}nº ${d.numero}${d.ano ? "/" + d.ano : ""}`));
  x.push(rotulo("Assunto: ", "Andamento das contratações referentes à emenda"));
  x.push(par(""));
  x.push(par(run(`➢ Gabinete de ${d.parlamentar || "—"}`, { b: true })));
  x.push(par(""));
  x.push(par(
    run(`Em atenção à Emenda ${d.tipo ? d.tipo.toLowerCase() + " " : ""}nº ${d.numero}${d.ano ? "/" + d.ano : ""}, no valor de ${d.valorCedido}` +
      `${d.objeto ? `, destinada a “${d.objeto}”` : ""}, a Secretaria da Saúde informa a situação atual da contratação dos itens, com posição em ${d.dataExtenso}.`),
    { after: 200 }));

  if (d.resumo?.length) {
    x.push(par(run("Resumo da situação", { b: true }), { after: 80, keepNext: true }));
    x.push(tabela(
      [{ titulo: "Situação", w: 7746 }, { titulo: "Itens", w: 2000, jc: "center" }],
      [...d.resumo.map((r) => ({ celulas: [r.situacao, String(r.itens)] })),
        { celulas: ["Total de itens", String(d.totalItens)], negrito: true, fundo: "EDEDED" }]
    ));
    x.push(par("", { after: 200 }));
  }

  x.push(par(run("Detalhamento por item", { b: true }), { after: 80, keepNext: true }));
  if (d.itens.length) {
    x.push(tabela(
      [
        { titulo: "Item", w: 1560 },
        { titulo: "Unidade beneficiada", w: 1250 },
        { titulo: "Qtde", w: 520, jc: "center" },
        { titulo: "Recurso da emenda", w: 1050, jc: "right" },
        { titulo: "Situação", w: 1450 },
        { titulo: "Empenho", w: 900 },
        { titulo: "Patrimônio", w: 1300 },
        { titulo: "Processo SEI", w: 1716 }
      ],
      d.itens.map((i) => ({ celulas: [i.item, i.unidade, i.qtde, i.recurso, i.situacao, quebrar(i.empenho), quebrar(i.patrimonio), quebrarProcesso(i.processo)] })),
      { sz: 15 }
    ));
  } else {
    x.push(par(run("Nenhum item cadastrado para esta emenda até o momento.", { i: true })));
  }
  x.push(par("", { after: 200 }));
  x.push(par(run("Permanecemos à disposição para os esclarecimentos que se fizerem necessários."), { after: 480 }));
  x.push(par(run(`Sorocaba, ${d.dataExtenso}.`), { jc: "left", after: 720 }));
  x.push(par(run("Patrick Santos Maffei", { b: true }), { jc: "center" }));
  x.push(par(run("Supervisor de Área de Saúde"), { jc: "center" }));
  return x.join("");
}

export async function gerarRelatorioEmendaDocx(dados) {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("Este navegador não suporta a geração do Word. Use uma versão atual do Chrome, Edge ou Firefox.");
  }
  const resp = await fetch(TEMPLATE_URL, { cache: "no-cache" });
  if (!resp.ok) throw new Error("Não foi possível carregar o modelo timbrado (" + resp.status + ").");
  const entradas = lerZip(new Uint8Array(await resp.arrayBuffer()));
  const alvo = entradas.find((e) => e.nome === "word/document.xml");
  if (!alvo) throw new Error("O modelo timbrado não tem word/document.xml.");
  const xmlOriginal = new TextDecoder().decode(alvo.metodo === 8 ? await inflar(alvo.dados) : alvo.dados);
  const ini = xmlOriginal.indexOf("<w:body>");
  const sect = xmlOriginal.lastIndexOf("<w:sectPr");
  if (ini < 0 || sect < 0) throw new Error("Estrutura inesperada no modelo timbrado.");
  const novoXml = xmlOriginal.slice(0, ini + 8) + montarCorpo(dados) + xmlOriginal.slice(sect);
  const bytes = new TextEncoder().encode(novoXml);
  alvo.dados = bytes;
  alvo.metodo = 0;
  alvo.crc = crc32(bytes);
  alvo.csize = bytes.length;
  alvo.usize = bytes.length;
  return escreverZip(entradas);
}
