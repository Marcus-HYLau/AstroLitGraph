const words = {
  invalidPDF: "无法读取 PDF，请检查文件是否完整|Unreadable PDF. Check the file is complete|PDF ilegible. Comprueba que el archivo esté completo",
  lockedPDF: "请先解锁 PDF|Unlock the PDF first|Desbloquea el PDF primero",
  resumePaper: "最近打开|Recently opened|Abiertos recientemente",
  allEvidence: "全部证据|All evidence|Todas las evidencias",
  portal: "项目入口|Project portal|Portal del proyecto",
  excerpt: "原文摘录|Excerpt|Fragmento",
  statement: "数据声明|Data statement|Declaración de datos",
  focus: "展开合作网络|Explore coauthors|Explorar coautores",
  backGraph: "返回论文图谱|Paper view|Ver artículo",
  team: "本文作者|On this paper|Autores del artículo",
  outside: "其他合作者|Other collaborators|Otros colaboradores",
  sample: "检索到的论文|Papers found|Artículos encontrados",
  together: "共同论文|Shared papers|Artículos en común",
  position: "署名顺序|Author position|Posición de firma",
  evidenceHint:
    "按 DOI 去重，最多查询每位研究者近期 100 条记录。标有 ≈ 的论文依据姓名及已核实合作者推测，数量仅代表当前样本。|Distinct DOIs from up to 100 recent records per author. ≈ means inferred from name and identified coauthor. Counts describe this sample.|DOI únicos de hasta 100 registros recientes por autor. ≈ indica coincidencia por nombre y coautor identificado. Cifras de la muestra.",
  expandHint:
    "点击姓名查看共同论文，线越粗表示样本中的共同署名越多。|Select a name for papers. Thicker lines indicate more shared papers in this sample.|Selecciona un nombre para ver artículos. Las líneas gruesas indican más coautorías en la muestra.",
  noExternal:
    "样本中暂无其他合作者|No additional coauthors in this sample|Sin más coautores en esta muestra",
  thisWork: "本文|This paper|Este artículo",
  evidenceWorks: "作品与出处|Works and sources|Obras y fuentes",
  focusProfile: "查看作者资料|View author|Ver autor",
  lead: "第一作者|First author|Primer autor",
  inferred: "可能匹配|Possible match|Posible coincidencia",
  partialNetwork:
    "部分检索未完成，当前仅展示可核实的记录。|Some requests failed. Showing available records.|Consulta parcial. Se muestran los registros disponibles.",

  locate: "查找作者|Find author|Buscar autor",
  fit: "复位|Fit|Ajustar",
  minus: "缩小|Zoom out|Alejar",
  plus: "放大|Zoom in|Acercar",

  exists: "这条引用已在库中|Already saved|Ya está en la biblioteca",
  panel: "侧栏|Side panel|Panel",
  intro:
    "核对引用、追踪数据来源，探索作者之间的合作关系。|Check citations, trace data sources and explore collaborations.|Verifica citas, rastrea datos y explora colaboraciones.",

  input: "在线查找论文|Find a paper online|Buscar un artículo",
  find: "检索|Search|Buscar",
  selectFile: "选择文件|Choose file|Elegir archivo",
  importHint:
    "点击选择或拖入 PDF、BibTeX 文件|Choose or drop PDF or BibTeX files|Selecciona o arrastra PDF o BibTeX",
  currentPaper: "当前论文|Current paper|Artículo actual",
  citations: "引用库|Library|Biblioteca",
  details: "来源与收录|Sources & indexing|Fuentes e índices",
  authors: "作者列表|Author list|Autores",
  pick: "点击圆圈查看作者信息|Select a circle to view an author|Pulsa un círculo para ver el autor",
  pause: "暂停浮动|Pause motion|Pausar",
  resume: "恢复浮动|Resume motion|Reanudar",
  invalidFile:
    "请选择 PDF 或 .bib 文件。|Choose a PDF or .bib file.|Selecciona un archivo PDF o .bib.",
  pageFail:
    "此页面无法识别，请打开 PDF 或输入 DOI。|Page unavailable. Open a PDF or enter a DOI.|Página inaccesible. Abre un PDF o escribe el DOI.",
  again: "重试|Retry|Reintentar",
  noClues:
    "未在正文中识别出数据来源。|No data source detected in the text.|No se detectaron fuentes de datos en el texto.",
  request: "正在检索|Searching|Buscando",
  fileBusy:
    "正在处理文件，请稍候。|Processing a file. Please wait.|Procesando un archivo. Espera.",
  ready: "已加入引用库|Added to library|Añadido a la biblioteca",
  noCites: "尚未保存引用|No saved citations|Sin citas guardadas",
  noMatch: "没有符合条件的条目|No matching records|Sin coincidencias",
  noId: "请输入 DOI、arXiv 编号或论文标题。|Enter a DOI, arXiv ID or title.|Introduce DOI, ID arXiv o título.",
  orion: "猎户座星云|Orion Nebula|Nebulosa de Orión",
  graphTitle: "作者图谱|Author graph|Red de autores",
  bibTools: "批量操作|Batch actions|Acciones en lote",
  status: "来源与核验|Sources & verification|Fuentes y verificación",

  checking: "正在交叉核对|Checking records|Verificando",
  unverified: "未核实|Unverified|Sin verificar",
  retryId: "重新核对|Recheck|Verificar de nuevo",
  direct:
    "本文认证 · Crossref|Authenticated in this work · Crossref|Autenticado en este artículo · Crossref",
  matched:
    "跨论文匹配 · 共同作者与单位一致|Matched across papers · coauthors and institution|Coincidencia por coautores y afiliación",
  profile:
    "ORCID 收录本文 · 跨论文匹配|ORCID lists this paper · cross-matched|ORCID incluye este artículo · cotejado",

  incomplete:
    "引用资料不完整。请重新打开原 PDF 识别，或补全信息后再导出。|Incomplete citation. Reopen the PDF or complete its metadata before exporting.|Cita incompleta. Vuelve a abrir el PDF o completa los datos antes de exportar.",
  scanning: "本地文字识别 OCR|Local OCR|OCR local",
  dedup: "预选去重|Select unique|Preseleccionar",
  dedupHint:
    "按相同 DOI 或 Bibcode 保留首条，仅取消勾选后续项。请复核字段和旧键。|Keep the first matching DOI or Bibcode, uncheck later copies. Review fields and keys.|Conserva el primer DOI o Bibcode y desmarca copias. Verifica campos y claves.",
  related: "查找其他合作者|Find coauthors|Buscar colaboradores",
  names:
    "共同署名次数（抽样）|joint publications (sample)|coautorías (muestra)",
  abstract: "摘要|Abstract|Resumen",
  pdf: "打开 PDF|Open PDF|Abrir PDF",
  bib: "导入 .bib|Import .bib|Abrir .bib",
  web: "当前页|This tab|Pestaña",
  tabs: "论文 引用 数据 复现 图谱|Paper Cite Data Code Graph|Artículo Citas Datos Código Red",
  welcome:
    "打开一篇天文论文|Open an astronomy paper|Abre un artículo de astronomía",
  drop: "拖入 PDF 或 BibTeX 文件。本地提取文本，原文件保持不变。|Drop a PDF or BibTeX file here. Local extraction keeps the original intact.|Arrastra un PDF o BibTeX. La extracción local conserva el original.",
  id: "DOI、arXiv 编号或题名|DOI, arXiv ID or title|DOI, ID arXiv o título",
  add: "添加|Add|Añadir",
  edit: "核对与编辑|Check & edit|Revisar y editar",
  save: "保存|Save|Guardar",
  title: "标题|Title|Título",
  author: "作者（用 and 分隔）|Authors (use and)|Autores (usar and)",
  year: "年份|Year|Año",
  journal: "期刊|Journal|Revista",
  key: "引用键|Citation key|Clave",
  library: "本地文献|Library|Biblioteca",
  remove: "移除|Remove|Quitar",
  select: "打开|Open|Abrir",
  offline: "请连接网络|Please connect to the internet|Conéctate a internet",
  searching:
    "正在检索论文并构建图谱…|Finding paper and building graph…|Buscando el artículo y creando la red…",
  down: "检索服务暂不可用，已保留本地结果。|Service unavailable. Local results retained.|Servicio no disponible. Datos locales conservados.",
  verify:
    "可能匹配，请核对标题与作者|Possible match. Check title and authors|Posible coincidencia. Verifica título y autores",
  privacy:
    "PDF 在本机解析。联网检索使用题名或标识符，图谱会查询公开作者档案。|PDFs stay local. Searches use titles or IDs. The graph checks public author profiles.|El PDF queda en tu equipo. Se consultan títulos, identificadores y perfiles públicos.",
  approve: "确定|OK|Aceptar",
  metadata: "查询元数据|Look up metadata|Consultar metadatos",
  apply: "采用此匹配|Use this match|Usar coincidencia",
  none: "未找到记录|No results|Sin resultados",
  empty:
    "未提取到文本，请手动填写。|No text found. Enter metadata manually.|Sin texto. Introduce los datos.",
  busy: "处理中…|Working…|Procesando…",
  error:
    "操作失败，请检查输入、权限或网络|Check input, permissions or connection|Revisa los datos, permisos o conexión",
  cite: "加入引用库|Add to citations|Añadir a citas",
  refs: "参考文献|References|Referencias",
  cited: "被引|Cited by|Citado por",
  adsnote:
    "OpenAlex · 每次最多 50 条|OpenAlex · up to 50 records|OpenAlex · hasta 50 registros",
  copy: "复制|Copy|Copiar",
  done: "已完成|Done|Listo",
  search:
    "搜索作者、标题或键|Search author, title or key|Buscar autor, título o clave",
  sort: "按年份|By year|Por año",
  all: "全选|All|Todo",
  clear: "取消全选|None|Nada",
  preview: "预览导出|Preview|Vista previa",
  export: "下载新文件|Download copy|Descargar copia",
  review: "待核对|Review|Revisar",
  selected: "已勾选|Selected|Selección",
  explain:
    "仅导出勾选项。相同键需改名或取消勾选。合并前检查正文中的旧键。|Only checked items export. Rename or uncheck duplicate keys. Check old keys in your manuscript.|Solo se exporta la selección. Cambia o desmarca claves repetidas. Revisa las claves del manuscrito.",
  version: "版本|Version|Versión",
  conflict: "标识冲突|ID conflict|Conflicto de ID",
  rename: "改键|Rename key|Cambiar clave",
  blocked:
    "请解决重复键和缺失的 crossref 引用|Resolve duplicate keys and missing crossrefs|Resuelve claves duplicadas y referencias ausentes",
  style:
    "CSL 本地排版，请按期刊要求核对|Local CSL format. Verify before use.|Formato CSL local. Verifica antes de usar.",
  need: "请先打开论文|Open a paper first|Abre un artículo primero",
  pdfonly:
    "导入原始 PDF 后才能提取正文证据。|Open the original PDF to extract evidence.|Abre el PDF original para extraer evidencias.",
  sources: "数据线索|Data candidates|Posibles datos",
  evidence:
    "依据原文关键词，未核验具体产品。链接指向项目入口。|Text clues only. Product access unverified. Links open project sites.|Indicios del texto. Acceso sin verificar. Enlaces a portales.",
  unknown: "未确认|Unknown|Sin confirmar",
  public: "文中称公开|Reported public|Público según texto",
  private: "文中称不公开|Reported unavailable|No disponible según texto",
  restricted: "可能受限|Possibly restricted|Posible restricción",
  partial: "部分公开|Partial|Parcial",
  page: "页|Page|Página",
  software: "软件与复现|Software & reproducibility|Software y reproducción",
  links: "仓库线索|Repository links|Repositorios",
  missing:
    "未找到仓库链接，需核实脚本和中间数据。|No repository found. Check scripts and intermediate data.|Sin repositorio. Verifica scripts y datos intermedios.",
  check:
    "请核对版本、脚本与数据是否完整。|Verify versions, scripts and data coverage.|Verifica versiones, scripts y datos.",
  network: "共同署名|Coauthorship|Coautoría",
  more: "更多作者|More authors|Más autores",
  unit: "署名单位|Affiliation|Afiliación",
  recent: "近期机构|Recent institutions|Instituciones recientes",
  peers:
    "本地同名署名关联，身份待核实|Local name matches, verify identity|Coincidencias locales por nombre, verificar identidad",
  wide: "放大|Expand|Ampliar",
  next: "下一页|Next|Siguiente",
  prev: "上一页|Previous|Anterior",
  reset: "清空引用库|Clear citations|Vaciar citas",
  only: "只看待核对|Review only|Solo revisar",
};
export const t = (k) =>
  words[k]?.split("|")[Number(localStorage.lang || 0)] ?? k;
