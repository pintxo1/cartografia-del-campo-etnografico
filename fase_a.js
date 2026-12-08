let renderPublicFicha;
let describeEditorialRelation;
const tooltipCategories = {
  access: "Acceso al campo", bridge: "Mediación", family: "Vínculo familiar",
  institution: "Vínculo institucional", interview: "Entrevista",
  reference: "Referencia o recomendación", professional: "Vínculo profesional",
  historical: "Vínculo histórico", attempt: "Intento de contacto",
  followup: "Seguimiento", event: "Vínculo con una actividad",
  social: "Vínculo personal", documental: "Acceso documental",
};
let cartographyDocumentation;
const RITMOS_MARCAS = {
  llegada: "2026-09-21",
  buenosAiresDesde: "2026-11-29",
  buenosAiresHasta: "2026-12-04",
};
let ritmoSemanas;
let ritmoSeries;
const svg = document.querySelector("main svg");
const nodes = [...document.querySelectorAll(".node")];
const labels = [...document.querySelectorAll(".label")];
const edges = [...document.querySelectorAll(".edge")];
const panel = document.querySelector("#info");
const detail = document.querySelector("#detail");
let nodeData = {};
let edgeData = [];
let selectedId = null;
let allLabels = false;
let viewBox = [0, 0, 1800, 1100];
let pointerStart = null;
let pointerViewBox = null;
let panoramaViewBox = null;
const TEMPORAL_VIEWBOX = [-24, -24, 1848, 1148];
let consolidated = null;
let activeMode = "panorama";
let activeDoor = null;
let activeSubnets = new Set();
let shortLabels = {};
let labelOffsets = {};
let mapCountLabel = null;
let temporalData = null;
let temporalRules = null;
let projectTemporalDate = null;
let temporalMode = false;
let temporalProjection = null;
let temporalCurrentDate = null;
let temporalPlaybackTimer = null;
let temporalFlashTimers = new Set();
let activeTemporalNodeIds = new Set();
let activeTemporalEdgeIds = new Set();
let temporalNodesById = new Map();
let temporalEdgesById = new Map();
const TEMPORAL_NODE_STATES = [
  "identificado", "referido", "intento", "contacto", "encuentro", "entrevista",
];
const TEMPORAL_EDGE_STATES = [
  "contexto", "intento", "indirecto", "contacto", "encuentro", "entrevista",
  "mediacion", "referencia",
];
const TEMPORAL_AREA_SUBNETS = Object.freeze({
  "Red de acceso A": ["s-1608c60fb5d6", "s-66bed7b53253", "s-f0d37c17867a"],
  "Red personal": ["s-57ad9fd5916b", "s-87830f6ca374"],
  "Red de acceso B": ["s-08c44fa578a3", "s-c6a341d1d4c4"],
  "Centro Gallego": ["s-4a29d6da171c", "n-f98fd7b00253", "s-018e138c0e69", "s-514d9635b90e", "s-dd7b92c978e2"],
  Patronato: ["s-1a7ae0fedd0e"],
  "Otras colectividades": ["s-3a0af815b01a", "s-f85e66149caa", "n-d51bd6e412a5"],
  "Red institucional": ["s-e9aa66faebe7"],
  "Alimentación y comercio": ["s-8ea0011f5953", "s-0c7de2d39ca0"],
  "Archivos y museos": ["s-c6f82a036b2c", "s-b10ee6af3b4b", "s-8431006a5f58"],
});
const AREA_COLORS = Object.freeze({
  "Red de acceso A": "#7250A4",
  "Red personal": "#7250A4",
  "Red de acceso B": "#7250A4",
  "Centro Gallego": "#27618E",
  "Patronato": "#27618E",
  "Otras colectividades": "#27618E",
  "Red institucional": "#226D59",
  "Alimentación y comercio": "#8B5A18",
  "Archivos y museos": "#535E70",
});
const AREA_ORIGINAL_FILLS = Object.freeze({
  "Red de acceso A": "#b79aec",
  "Red personal": "#b79aec",
  "Red de acceso B": "#b79aec",
  "Centro Gallego": "#70b8ef",
  "Patronato": "#70b8ef",
  "Otras colectividades": "#70b8ef",
  "Red institucional": "#6cd6b4",
  "Alimentación y comercio": "#e9b76c",
  "Archivos y museos": "#a4afc2",
});
const PRESENTACION_VALORES = Object.freeze({
  g1: "Informante G1",
  "g1-mi": "Informante G1 con migración infantil",
  comparative: "Caso comparativo",
  expert: "Experto",
  bridge: "Mediador",
  institution: "Institución",
  event: "Evento",
  business: "Empresa",
  reference: "Referencia",
});

async function load() {
  const response = await fetch("app/modelo-consolidado.json");
  if (!response.ok) throw new Error("No se pudieron cargar los datos derivados");
  const payload = await response.json();
  consolidated = payload;
  nodeData = Object.fromEntries(payload.nodos.map(node => [node.Id, node]));
  edgeData = payload.aristas;
  const [temporalResponse, rulesResponse, temporalModule, ritmoModule] = await Promise.all([
    fetch("datos/temporal/cronologia_borrador_04.json"),
    fetch("datos/temporal/reglas_temporales.json"),
    import("./datos/temporal/proyeccion_temporal.mjs"),
    import("./ritmos_temporales.mjs"),
  ]);
  if (!temporalResponse.ok || !rulesResponse.ok) {
    throw new Error("No se pudieron cargar los datos y reglas de la modalidad temporal");
  }
  temporalData = await temporalResponse.json();
  temporalRules = await rulesResponse.json();
  projectTemporalDate = temporalModule.proyectarFecha;
  ritmoSeries = ritmoModule.SERIES_RITMOS;
  ritmoSemanas = ritmoModule.agregarRitmos(temporalData, temporalRules);
  try {
    shortLabels = await (await fetch("diccionario_etiquetas.json")).json();
  } catch (error) {
    shortLabels = {};
  }
  try {
    labelOffsets = await (await fetch("geometria/desplazamientos_etiquetas_c6.json")).json();
  } catch (error) {
    labelOffsets = {};
  }
  ({renderFichaPublica: renderPublicFicha, descripcionEditorialArista: describeEditorialRelation} = await import("./fichas_publicas.mjs"));
  const documentationResponse = await fetch("sobre_cartografia.json");
  if (!documentationResponse.ok) throw new Error("No se pudo cargar la documentación de la cartografía.");
  cartographyDocumentation = await documentationResponse.json();
  reconcileConsolidatedGeometry();
  applyC5Geometry();
  applyLabelPresentation();
  initialize();
}

function reconcileConsolidatedGeometry() {
  edges.forEach(edge => {
    if (edge.dataset.a === "n-6f4fa38472f2" && edge.dataset.b === "n-311564c63476") {
      edge.dataset.arista = "r-3ad72ae7a2fc";
      edge.dataset.layer = "historical";
      edge.setAttribute("data-arista", "r-3ad72ae7a2fc");
      edge.setAttribute("data-layer", "historical");
    }
  });
  const byKey = new Map();
  edges.forEach((edge, index) => {
    const key = `${edge.dataset.a}|${edge.dataset.b}|${edge.dataset.layer}`;
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(edge);
  });
  consolidated.aristas.forEach((edge, index) => {
    if (edge.Id_arista) {
      const possible = byKey.get(`${edge.Source}|${edge.Target}|${edge.Capa}`)
        || byKey.get(`${edge.Target}|${edge.Source}|${edge.Capa}`);
      if (possible?.length) {
        const element = possible.shift();
        element.dataset.arista = edge.Id_arista;
      }
    }
  });
  edges.forEach(edge => {
    if (!edge.dataset.arista) edge.dataset.arista = "";
  });
  svg.querySelectorAll(".node title, .edge title").forEach(title => title.remove());
  addConsolidatedNodes();
  addConsolidatedEdges();
}



function applyC5Geometry() {
  const effective = {
    "n-bd5f6c0ac9f7": { x: 1055, y: 330 },
    "n-f3f1282ff387": { x: 1355, y: 820 },
    "n-fc09fc6bd7a4": { x: 1250, y: 850 },
    "n-6a891e6234bb": { x: 540, y: 760 },
    "n-b6d830503997": { x: 500, y: 790 },
    "n-d21f639a9363": { x: 650, y: 800 },
    "n-9891397e947a": { x: 840, y: 940 },
    "n-12178fcb7c38": { x: 754, y: 304 },
  };
  for (const [id, position] of Object.entries(effective)) {
    const node = document.querySelector(`.node[data-id="${id}"]`);
    if (!node) continue;
    const old = consolidated.geometria.nodes.find(n => n.Id === id);
    node.removeAttribute("transform");
    node.querySelectorAll("circle").forEach(element => {
      if (element.classList.contains("core") || element.getAttribute("r")) {
        element.setAttribute("cx", String(position.x));
        element.setAttribute("cy", String(position.y));
      }
    });
    node.querySelectorAll("rect").forEach(element => {
      element.setAttribute("x", String(position.x - (Number(element.getAttribute("width") || 8) / 2)));
      element.setAttribute("y", String(position.y - (Number(element.getAttribute("height") || 8) / 2)));
    });
    node.querySelectorAll("path.core").forEach(element => {
      const original = old?.shape === "diamond"
        ? `M${position.x} ${position.y - 4.2} L${position.x + 4.2} ${position.y} L${position.x} ${position.y + 4.2} L${position.x - 4.2} ${position.y} Z`
        : element.getAttribute("d");
      element.setAttribute("d", original);
    });
    document.querySelectorAll(`.label[data-id="${id}"]`).forEach(label => {
      const offset = labelOffsets[id] || { x: 11, y: 4, alineacion: "start" };
      label.setAttribute("x", String(position.x + offset.x));
      label.setAttribute("y", String(position.y + offset.y));
      label.setAttribute("text-anchor", offset.alineacion || "start");
    });
  }
  const allMovedIds = new Set(Object.keys(effective));
  edges.forEach(edge => {
    if (!allMovedIds.has(edge.dataset.a) && !allMovedIds.has(edge.dataset.b)) return;
    const sourceId = edge.dataset.a;
    const targetId = edge.dataset.b;
    const source = effective[sourceId] || consolidated.geometria.nodes.find(n => n.Id === sourceId);
    const target = effective[targetId] || consolidated.geometria.nodes.find(n => n.Id === targetId);
    if (!source || !target) return;
    const mx = (source.x + target.x) / 2;
    const my = (source.y + target.y) / 2;
    const dx = target.x - source.x;
    const dy = target.y - source.y;
    const length = Math.sqrt(dx * dx + dy * dy) || 1;
    const cx = mx - dy / length * 12;
    const cy = my + dx / length * 12;
    edge.setAttribute("d", `M${source.x} ${source.y} Q${cx} ${cy} ${target.x} ${target.y}`);
  });
}

function applyLabelPresentation() {
  const positions = new Map(consolidated.geometria.nodes.map(n => [n.Id, n]));
  for (const label of labels) {
    const id = label.dataset.id;
    if (shortLabels[id]) label.textContent = shortLabels[id];
    const offset = labelOffsets[id];
    const position = positions.get(id);
    if (!offset || !position) continue;


    if (label.closest(".node")) continue;
    label.setAttribute("x", String(position.x + offset.x));
    label.setAttribute("y", String(position.y + offset.y));
    label.setAttribute("text-anchor", ["start", "middle", "end"].includes(offset.alineacion) ? offset.alineacion : "start");
  }
}

function addConsolidatedNodes() {
  const approved = consolidated.geometria;
  const extra = [
    { Id: "n-c5d57119561d", x: 1500, y: 125, shape: "circle", label: "A-832" },
    { Id: "n-e2641f9af573", x: 1720, y: 710, shape: "triangle", label: "V-447" },
  ];
  extra.forEach(item => {
    if (document.querySelector(`.node[data-id="${item.Id}"]`)) return;
    const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
    group.setAttribute("class", "node");
    group.setAttribute("data-id", item.Id);
    group.setAttribute("transform", `translate(${item.x} ${item.y})`);
    let core;
    if (item.shape === "triangle") {
      core = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
      core.setAttribute("points", "0,-9 8,7 -8,7");
    } else {
      core = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      core.setAttribute("r", "8");
    }
    core.setAttribute("class", "core");
    core.setAttribute("fill", item.shape === "triangle" ? "#8fbaae" : "#7fb9e9");
    core.setAttribute("stroke", "#111d29");
    core.setAttribute("stroke-width", "1.1");
    group.appendChild(core);
    const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
    label.setAttribute("class", "label");
    label.setAttribute("data-id", item.Id);
    label.setAttribute("data-default", "1");
    label.setAttribute("x", "11");
    label.setAttribute("y", "4");
    label.setAttribute("font-size", "12.5");
    label.setAttribute("fill", "#c0cfdf");
    label.textContent = item.label;
    group.appendChild(label);
    svg.appendChild(group);
  });
  nodes.push(...[...document.querySelectorAll(".node")].filter(n => ["n-c5d57119561d", "n-e2641f9af573"].includes(n.dataset.id)));
  labels.push(...[...document.querySelectorAll(".label")].filter(l => ["n-c5d57119561d", "n-e2641f9af573"].includes(l.dataset.id)));
}

function addConsolidatedEdges() {
  const represented = new Set([...edges].map(edge => edge.dataset.arista).filter(Boolean));
  const additions = consolidated.aristas.filter(edge => !represented.has(edge.Id_arista));
  const approved = consolidated.geometria.nodes.find(n => n.Id === "n-c5d57119561d");
  const positions = Object.fromEntries(consolidated.geometria.nodes.map(n => [n.Id, n]));
  additions.forEach(edge => {
    if (!positions[edge.Source] || !positions[edge.Target]) {
      if (edge.Source === "n-c5d57119561d") positions[edge.Source] = { x: 1500, y: 125 };
      if (edge.Target === "n-c5d57119561d") positions[edge.Target] = { x: 1500, y: 125 };
      if (edge.Source === "n-e2641f9af573") positions[edge.Source] = { x: 1720, y: 710 };
      if (edge.Target === "n-e2641f9af573") positions[edge.Target] = { x: 1720, y: 710 };
      if (edge.Source === "n-df0bab7a045a") positions[edge.Source] = { x: 1680.1, y: 792.6 };
      if (edge.Target === "n-df0bab7a045a") positions[edge.Target] = { x: 1680.1, y: 792.6 };
    }
    const a = positions[edge.Source];
    const b = positions[edge.Target];
    if (!a || !b) return;
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("class", "edge");
    path.setAttribute("data-a", edge.Source);
    path.setAttribute("data-b", edge.Target);
    path.setAttribute("data-layer", edge.Capa);
    path.setAttribute("data-arista", edge.Id_arista);
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.sqrt(dx * dx + dy * dy) || 1;
    const cx = mx - dy / length * 14;
    const cy = my + dx / length * 14;
    path.setAttribute("d", `M${a.x} ${a.y} Q${cx} ${cy} ${b.x} ${b.y}`);
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", edgeColor(edge.Capa));
    path.setAttribute("stroke-width", edge.Capa === "access" ? "1.4" : "0.95");
    path.setAttribute("stroke-opacity", "0.28");
    if (edge.Capa === "reference" || edge.Capa === "attempt") path.setAttribute("stroke-dasharray", "4 5");
    svg.insertBefore(path, svg.querySelector(".node"));
    edges.push(path);
  });
}

function initialize() {
  mapCountLabel = [...svg.querySelectorAll("text")].find(text => /^\d+ nodos · \d+ relaciones$/.test(text.textContent.trim())) || null;
  updateMapCountLabel(consolidated.nodos.length, consolidated.aristas.length);
  for (const node of nodes) node.tabIndex = 0;
  applyTheme(localStorage.getItem("cartografia-publica-theme") || "dark");
  applyViewBox();
  bindInteractions();
  installConsolidatedControls();
  installTemporalControls();
  installPresentationControls();
  labels.forEach(label => label.classList.toggle("hide", !allLabels && label.dataset.default === "0"));
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(entries => {
      const entry = entries[0];
      if (!entry) return;
      if (viewBox[2] === 1800 && viewBox[3] === 1100) fitFullView();
    });
    observer.observe(document.querySelector("main"));
  }
  const saved = localStorage.getItem("cartografia-publica-selection");
  if (saved && nodeData[saved]) selectNode(saved);
}

function bindInteractions() {
  nodes.forEach(node => {
    const id = node.dataset.id;
    node.addEventListener("mouseenter", () => {
      if (!selectedId && activeMode === "panorama") illuminate(id);
    });
    node.addEventListener("mouseleave", () => {
      if (!selectedId && activeMode === "panorama") clearHighlight();
      if (activeMode === "chain" && activeDoor) selectChain(activeDoor);
      if (activeMode === "subnet" && activeSubnets.size) selectMultipleSubnets([...activeSubnets]);
    });
    node.addEventListener("click", () => selectNode(id));
    node.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectNode(id);
      }
    });
  });

  document.querySelector("#reset").addEventListener("click", resetView);
  document.querySelector("#close").addEventListener("click", () => closeDetail(true));
  document.querySelector("#all").addEventListener("click", toggleAllLabels);
  document.querySelector("#zoom").textContent = "Ampliar";
  document.querySelector("#zoom").addEventListener("click", zoomIn);
  if (!document.querySelector("#fit")) {
    const fit = document.createElement("button");
    fit.id = "fit";
    fit.textContent = "Encajar";
    fit.type = "button";
    document.querySelector("#zoom").insertAdjacentElement("afterend", fit);
    fit.addEventListener("click", fitFullView);
  }
  document.querySelector("#theme-light").addEventListener("click", toggleTheme);

  svg.addEventListener("wheel", handleWheel, { passive: false });
  svg.addEventListener("pointerdown", startPan);
  svg.addEventListener("pointermove", movePan);
  svg.addEventListener("pointerup", endPan);
  svg.addEventListener("pointercancel", cancelPan);
  const tooltip = document.createElement("div");
  tooltip.id = "edge-tooltip";
  tooltip.setAttribute("role", "tooltip");
  tooltip.hidden = true;
  document.body.appendChild(tooltip);

  const line = (className, text) => {
    const item = document.createElement("div");
    item.className = className;
    item.textContent = text;
    tooltip.append(item);
  };
  const place = (x, y) => {
    const gap = 12;
    const rect = tooltip.getBoundingClientRect();
    const left = x + gap + rect.width < innerWidth ? x + gap : x - gap - rect.width;
    const top = y + gap + rect.height < innerHeight ? y + gap : y - gap - rect.height;
    tooltip.style.left = `${Math.max(6, Math.min(left, innerWidth - rect.width - 6))}px`;
    tooltip.style.top = `${Math.max(6, Math.min(top, innerHeight - rect.height - 6))}px`;
  };
  const display = (element, event) => {
    tooltip.replaceChildren();
    if (element.classList.contains("node")) {
      const node = nodeData[element.dataset.id];
      if (!node || (temporalMode && !activeTemporalNodeIds.has(node.Id))) return;
      line("tooltip-actors", node.Label);
      const role = node.Clase_nodo === "Persona"
        ? (PRESENTACION_VALORES[node.Tipo] || (node.Tipo === "researcher" ? "Investigador" : "Persona"))
        : ({Empresa: "Establecimiento", Evento: "Acontecimiento"}[node.Clase_nodo] || node.Clase_nodo);
      if (role) line("tooltip-kind", role);
      const state = temporalMode ? temporalNodesById.get(node.Id) : null;
      if (state) line("tooltip-description", temporalNodeStateLabel(state).split(" · ")[0]);
    } else {
      const edge = edgeData.find(row => row.Id_arista === element.dataset.arista);
      if (!edge || (temporalMode && !activeTemporalEdgeIds.has(edge.Id_arista))) return;
      const source = nodeData[edge.Source].Label;
      const target = nodeData[edge.Target].Label;
      line("tooltip-actors", edge.Type === "Directed" ? `${source} → ${target}` : `${source} y ${target}`);
      line("tooltip-kind", tooltipCategories[edge.Capa] || "Relación documentada");
      if (temporalMode) {
        line("tooltip-description", `En la fecha activa · ${temporalEdgeStateLabel(temporalEdgesById.get(edge.Id_arista))}`);
        line("tooltip-caption", "Descripción al cierre de esta edición");
      }
      const description = describeEditorialRelation(edge, source, target);
      if (description) line("tooltip-description", description);
    }
    tooltip.hidden = false;
    if (event.type === "focus") {
      const box = element.getBoundingClientRect();
      place(box.right, box.top);
    } else place(event.clientX, event.clientY);
  };
  const hide = () => { tooltip.hidden = true; };
  for (const element of [...nodes, ...edges]) {
    element.addEventListener("mouseenter", event => display(element, event));
    element.addEventListener("mousemove", event => {
      if (!tooltip.hidden) place(event.clientX, event.clientY);
    });
    element.addEventListener("mouseleave", hide);
  }
  for (const node of nodes) {
    node.addEventListener("focus", event => display(node, event));
    node.addEventListener("blur", hide);
  }
  for (const edge of edges) {
    edge.addEventListener("mouseenter", () => {
      if (!selectedId && activeMode === "panorama") {
        edge.classList.add("selection-lit");
        nodes.find(node => node.dataset.id === edge.dataset.a)?.classList.add("selection-selected");
        nodes.find(node => node.dataset.id === edge.dataset.b)?.classList.add("selection-selected");
      }
    });
    edge.addEventListener("mouseleave", () => {
      if (!selectedId && activeMode === "panorama") clearHighlight();
    });
  }
}

function edgeColor(capa) {
  return ({
    access: "#73afe0", reference: "#a5b1c0", family: "#bc9ee8",
    institution: "#73afe0", historical: "#91a5b8", professional: "#e6b76b",
    attempt: "#cf7f78", bridge: "#73afe0", social: "#bc9ee8",
    followup: "#88bd8e", interview: "#c0cfdf", documental: "#a4afc2",
    event: "#8fc79a",
  })[capa] || "#a4afc2";
}

function installConsolidatedControls() {
  const header = document.querySelector("header");
  if (!header || document.querySelector("#mode-control")) return;
  const wrapper = document.createElement("span");
  wrapper.id = "mode-control";
  wrapper.innerHTML = `
    <label for="exploration-mode">Exploración</label>
    <select id="exploration-mode">
      <option value="panorama">Panorámica</option>
      <option value="immediate">Relaciones inmediatas</option>
      <option value="chain">Cadena de acceso</option>
      <option value="subnet">Subredes y ámbitos</option>
    </select>
    <select id="door-root" aria-label="Puerta de entrada" hidden></select>
    <details id="subnet-picker" hidden>
      <summary>Subredes</summary>
      <div id="subnet-options"></div>
    </details>
    <span id="subnet-summary" hidden></span>
    <label><input id="only-intersections" type="checkbox"> Solo intersecciones</label>
    <label><input id="show-alternatives" type="checkbox"> Entradas alternativas</label>
    <label><input id="show-terminal-options" type="checkbox"> Terminales opcionales</label>
    <label><input id="show-references" type="checkbox"> Referencias y facilitaciones</label>
    <label><input id="show-context" type="checkbox" checked> Contexto incidente</label>
    <button id="clear-exploration" type="button">Panorámica</button>`;
  header.appendChild(wrapper);
  const style = document.createElement("style");
  style.textContent = `#mode-control{display:flex;align-items:center;gap:6px}#mode-control select{max-width:190px}`;
  document.head.appendChild(style);
  wrapper.querySelector("#exploration-mode").addEventListener("change", event => setExplorationMode(event.target.value));
  wrapper.querySelector("#clear-exploration").addEventListener("click", resetExploration);
  populateDoorRoot();
  populateSubnetSelect();
  wrapper.querySelector("#only-intersections").addEventListener("change", () =>
    refreshActiveExploration()
  );
  wrapper.querySelector("#door-root").addEventListener("change", event => selectChain(event.target.value));
  for (const id of ["show-alternatives", "show-terminal-options", "show-references", "show-context"]) {
    wrapper.querySelector(`#${id}`).addEventListener("change", () => refreshActiveExploration());
  }
}

function installTemporalControls() {
  const header = document.querySelector("header");
  const main = document.querySelector("main");
  if (!header || !main || document.querySelector("#temporal-controls")) return;

  const modeLabel = document.createElement("label");
  modeLabel.htmlFor = "display-mode";
  modeLabel.textContent = "Modalidad";
  const modeSelect = document.createElement("select");
  modeSelect.id = "display-mode";
  modeSelect.setAttribute("aria-label", "Modalidad de visualización");
  modeSelect.innerHTML = `
    <option value="panorama">Panorámica general</option>
    <option value="temporal">Evolución temporal</option>`;
  header.append(modeLabel, modeSelect);

  const dock = document.createElement("section");
  dock.id = "temporal-controls";
  dock.hidden = true;
  dock.setAttribute("aria-label", "Controles de evolución temporal");
  dock.innerHTML = `
    <div class="temporal-toolbar">
      <div class="temporal-control-row" role="group" aria-label="Navegar por el calendario">
        <button id="temporal-start" type="button" aria-label="Ir al inicio" title="Ir al inicio">Inicio</button>
        <button id="temporal-prev-day" type="button" aria-label="Día anterior" title="Día anterior">−1</button>
        <button id="temporal-prev-event" type="button" aria-label="Acontecimiento anterior" title="Acontecimiento anterior">◀</button>
        <button id="temporal-play" type="button">Reproducir</button>
        <button id="temporal-next-event" type="button" aria-label="Acontecimiento siguiente" title="Acontecimiento siguiente">▶</button>
        <button id="temporal-next-day" type="button" aria-label="Día siguiente" title="Día siguiente">+1</button>
        <button id="temporal-end" type="button" aria-label="Ir al cierre" title="Ir al cierre">Cierre</button>
        <select id="temporal-speed" aria-label="Velocidad de reproducción">
          <option value="1">1×</option><option value="2">2×</option><option value="4">4×</option>
        </select>
        <label class="temporal-skip-label"><input id="temporal-skip-empty" type="checkbox" checked> Saltar días vacíos</label>
      </div>
      <div class="temporal-popovers">
        <details id="temporal-day-detail" name="temporal-overlay">
          <summary>Acontecimientos del día</summary>
          <div class="temporal-overlay">
            <div id="temporal-events" aria-label="Acontecimientos de la fecha"></div>
          </div>
        </details>
        <details id="temporal-help" name="temporal-overlay">
          <summary>Ayuda y leyenda</summary>
          <div class="temporal-overlay">
            <p><strong>Cómo leer el relieve.</strong> Cada vértice corresponde al recuento de una semana de lunes a domingo. La línea une los valores observados. La trama distingue las fechas acotadas y el borde discontinuo marca semanas incompletas.</p>
            <dl>
              <dt>Total de registros fechados</dt><dd>Registros con fecha operativa en la cronología, con las exclusiones de la proyección.</dd>
              <dt>Acceso, contactos y mediaciones</dt><dd>Un intento es una gestión para contactar. Un contacto establecido requiere evidencia de intercambio. Una mediación registra intervención o facilitación y no garantiza contacto posterior.</dd>
              <dt>Entrevistas</dt><dd>Registros de entrevistas realizadas.</dd>
              <dt>Actividades, encuentros y visitas</dt><dd>Registros de actividades realizadas, encuentros y visitas. Los vínculos de participación se cuentan en conocimiento relacional.</dd>
              <dt>Seguimientos y reactivaciones</dt><dd>Gestiones posteriores y cambios documentados en el seguimiento.</dd>
              <dt>Incorporación de conocimiento relacional</dt><dd>Identificaciones, referencias y vínculos que pasan a formar parte del registro.</dd>
            </dl>
            <p>Una <strong>fecha acotada</strong> señala el límite de un intervalo o de la evidencia disponible. El registro se cuenta en la semana de esa fecha operativa. Los recuentos describen lo documentado y su precisión. No miden acciones únicas ni la intensidad de los vínculos.</p>
    <ul id="temporal-legend" aria-label="Leyenda temporal">
      <li><span class="temporal-key temporal-key-context" aria-hidden="true"></span>Contexto preexistente</li>
      <li><span class="temporal-key temporal-key-identified" aria-hidden="true"></span>Identificación / referencia</li>
      <li><span class="temporal-key temporal-key-attempt" aria-hidden="true"></span>Intento de contacto</li>
      <li><span class="temporal-key temporal-key-contact" aria-hidden="true"></span>Contacto establecido</li>
      <li><span class="temporal-key temporal-key-mediation" aria-hidden="true"></span>Mediación / acceso indirecto</li>
      <li><span class="temporal-key temporal-key-activity" aria-hidden="true"></span>Encuentro / actividad compartida</li>
      <li><span class="temporal-key temporal-key-interview" aria-hidden="true"></span>Entrevista realizada</li>
      <li><span class="temporal-key temporal-key-uncertain" aria-hidden="true"></span>Intervalo / límite de evidencia</li>
    </ul>
          </div>
        </details>
      </div>
    </div>
    <section class="ritmos" aria-label="Ritmos de constitución del campo">
      <div class="ritmos-controls">
        <output id="temporal-date" for="temporal-slider"></output>
        <label class="temporal-visually-hidden" for="ritmos-serie">Serie semanal</label>
        <select id="ritmos-serie" aria-describedby="ritmos-criterio"></select>
        <output id="ritmos-semana" aria-live="off"></output>
      </div>
      <div class="temporal-slider-wrap">
        <svg id="ritmos-grafica" aria-hidden="true" preserveAspectRatio="none"></svg>
        <input id="temporal-slider" type="range" min="0" max="284" step="1" value="0" aria-label="Fecha seleccionada">
        <div id="temporal-ticks" aria-hidden="true"></div>
      </div>
      <p class="temporal-visually-hidden" id="ritmos-criterio">Registros por semana. Use las flechas del selector de fecha o pulse en el relieve. La trama representa fechas acotadas.</p>
      <div class="temporal-footer">
        <div id="temporal-milestones" class="temporal-milestones" aria-label="Hitos del recorrido"></div>
        <div id="temporal-counts" role="status" aria-live="polite"></div>
      </div>
    </section>`;
  main.insertAdjacentElement("afterend", dock);
  document.body.classList.add("temporal-ready");
  renderTemporalTicks();
  installRitmos(dock);

  modeSelect.addEventListener("change", event => setTemporalMode(event.target.value === "temporal"));
  dock.querySelector("#temporal-start").addEventListener("click", () => moveTemporalDate(temporalData.inicio));
  dock.querySelector("#temporal-prev-day").addEventListener("click", () => moveTemporalByDays(-1));
  dock.querySelector("#temporal-next-day").addEventListener("click", () => moveTemporalByDays(1));
  dock.querySelector("#temporal-prev-event").addEventListener("click", () => moveTemporalByEvent(-1));
  dock.querySelector("#temporal-next-event").addEventListener("click", () => moveTemporalByEvent(1));
  dock.querySelector("#temporal-end").addEventListener("click", () => moveTemporalDate(temporalData.corte));
  dock.querySelector("#temporal-play").addEventListener("click", toggleTemporalPlayback);
  dock.querySelector("#temporal-speed").addEventListener("change", () => {
    if (temporalPlaybackTimer !== null) startTemporalPlayback();
  });
  dock.querySelector("#temporal-slider").addEventListener("input", event => {
    stopTemporalPlayback();
    moveTemporalDate(temporalDateFromIndex(Number(event.target.value)), false);
  });
}

function temporalDateFromIndex(index) {
  const start = Date.parse(`${temporalData.inicio}T00:00:00Z`);
  return new Date(start + index * 86400000).toISOString().slice(0, 10);
}

function temporalIndexFromDate(date) {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${temporalData.inicio}T00:00:00Z`)) / 86400000);
}

function temporalEventDates() {
  return [...new Set(temporalData.acontecimientos.map(event => event.fecha_visual).filter(Boolean))].sort();
}

function renderTemporalTicks() {
  const container = document.querySelector("#temporal-ticks");
  if (!container) return;
  const maximum = temporalIndexFromDate(temporalData.corte);
  document.querySelector("#temporal-slider").max = String(maximum);
  const marks = [
    { date: temporalData.inicio, label: "26 feb" },
    { date: "2026-05-14", label: "14 may · diario" },
    { date: RITMOS_MARCAS.llegada, label: "21 sep · llegada a Uruguay" },
    { date: "2026-09-29", label: "29 sep · entrevistas" },
    { date: RITMOS_MARCAS.buenosAiresDesde, label: "29 nov–4 dic · Buenos Aires" },
    { date: temporalData.corte, label: "7 dic" },
  ];
  container.replaceChildren();
  const milestones = document.querySelector("#temporal-milestones");
  milestones.replaceChildren();
  marks.forEach(mark => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = mark.label;
    button.addEventListener("click", () => moveTemporalDate(mark.date));
    milestones.appendChild(button);
  });
  const monthLabel = iso => new Intl.DateTimeFormat("es", {month:"short",timeZone:"UTC"}).format(new Date(`${iso}T00:00:00Z`));
  const months = [{date:temporalData.inicio,label:monthLabel(temporalData.inicio)}];
  const first = new Date(`${temporalData.inicio}T00:00:00Z`);
  const month = new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,1));
  while (month.toISOString().slice(0,10) < temporalData.corte) {
    const iso=month.toISOString().slice(0,10);
    if(temporalIndexFromDate(iso)>12 && maximum-temporalIndexFromDate(iso)>12)
      months.push({date:iso,label:monthLabel(iso)});
    month.setUTCMonth(month.getUTCMonth()+1);
  }
  months.push({date:temporalData.corte,label:monthLabel(temporalData.corte)});
  months.forEach(mark => {
    const tick = document.createElement("span");
    tick.className = "temporal-tick";
    tick.style.left = `${temporalIndexFromDate(mark.date) / maximum * 100}%`;
    tick.textContent = mark.label;
    container.appendChild(tick);
  });
}

function installRitmos(dock) {
  const selector = dock.querySelector("#ritmos-serie");
  for (const [id, label] of Object.entries(ritmoSeries)) selector.add(new Option(label, id));
  selector.addEventListener("change", renderRitmos);
  const chart = dock.querySelector("#ritmos-grafica");
  const pointDate = event => {
    const bounds = chart.getBoundingClientRect();
    const last = temporalIndexFromDate(temporalData.corte);
    const day = Math.floor((event.clientX - bounds.left) / bounds.width * (last + 1));
    return temporalDateFromIndex(Math.min(last, Math.max(0, day)));
  };
  chart.addEventListener("click", event => {
    stopTemporalPlayback();
    moveTemporalDate(pointDate(event), false);
  });
  chart.addEventListener("pointermove", event => {
    const date = pointDate(event);
    if (chart.dataset.explora === date) return;
    chart.dataset.explora = date;
    updateRitmoCursor(temporalCurrentDate);
  });
  chart.addEventListener("pointerleave", () => {
    delete chart.dataset.explora;
    updateRitmoCursor(temporalCurrentDate);
  });
  dock.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    const overlay = dock.querySelector(".temporal-popovers details[open]");
    if (!overlay) return;
    overlay.open = false;
    overlay.querySelector("summary").focus();
    event.stopPropagation();
  });
  const slider = dock.querySelector("#temporal-slider");
  slider.setAttribute("aria-describedby", "ritmos-criterio ritmos-semana");
  renderRitmos();
}

function renderRitmos() {
  const series = document.querySelector("#ritmos-serie").value;
  const chart = document.querySelector("#ritmos-grafica");
  const days = temporalIndexFromDate(temporalData.corte) + 1;
  const counts = ritmoSemanas.map(week => week.series[series]);
  const maximum = Math.max(1, ...counts.map(count => count.exacta + count.acotada));
  const height = 80;
  const baseline = 75;
  const x = day => day * 1000 / days;
  const y = count => baseline - 66 * count / maximum;
  const area = getCount => {
    const vertices = ritmoSemanas.map((week, i) => {
      const centre = (week.desde + week.hasta + 1) / 2;
      return `L${x(centre)} ${y(getCount(counts[i]))}`;
    });
    return `M0 ${baseline} L0 ${y(getCount(counts[0]))} ${vertices.join(" ")} L1000 ${y(getCount(counts.at(-1)))} L1000 ${baseline} Z`;
  };
  chart.setAttribute("viewBox", `0 0 1000 ${height}`);
  chart.dataset.maximum = maximum;
  chart.innerHTML = `
    <defs><pattern id="ritmos-trama" width="7" height="5" patternUnits="userSpaceOnUse">
      <path d="M0 5L7 0" class="ritmos-trama"/>
    </pattern></defs>
    <path class="ritmos-total" d="${area(count => count.exacta + count.acotada)}"/>
    <path class="ritmos-exacto" d="${area(count => count.exacta)}"/>
    <path class="ritmos-guia" d="M0 ${baseline}H1000"/>
    ${ritmoSemanas.filter(week => week.incompleta).map(week =>
      `<rect class="ritmos-parcial" x="${x(week.desde)}" y="2" width="${x(week.hasta + 1) - x(week.desde)}" height="${baseline}"/>`).join("")}
    <line class="ritmos-hito" x1="${x(temporalIndexFromDate(RITMOS_MARCAS.llegada) + 0.5)}"
      x2="${x(temporalIndexFromDate(RITMOS_MARCAS.llegada) + 0.5)}" y1="0" y2="${baseline}"/>
    <rect class="ritmos-estancia" x="${x(temporalIndexFromDate(RITMOS_MARCAS.buenosAiresDesde))}" y="0"
      width="${x(temporalIndexFromDate(RITMOS_MARCAS.buenosAiresHasta) - temporalIndexFromDate(RITMOS_MARCAS.buenosAiresDesde) + 1)}"
      height="5"/>
    <line id="ritmos-cursor" y1="0" y2="${height}"/>
    <line id="ritmos-exploracion" y1="0" y2="${height}" hidden/>`;
  updateRitmoCursor(temporalCurrentDate || temporalData.inicio);
}

function updateRitmoCursor(date) {
  const chart = document.querySelector("#ritmos-grafica");
  const cursor = chart.querySelector("#ritmos-cursor");
  const dateX = value => String((temporalIndexFromDate(value) + 0.5) * 1000 / (temporalIndexFromDate(temporalData.corte) + 1));
  cursor.setAttribute("x1", dateX(date));
  cursor.setAttribute("x2", dateX(date));
  chart.dataset.fecha = date;
  const hovered = chart.dataset.explora;
  const preview = chart.querySelector("#ritmos-exploracion");
  preview.toggleAttribute("hidden", !hovered);
  if (hovered) {
    preview.setAttribute("x1", dateX(hovered));
    preview.setAttribute("x2", dateX(hovered));
  }
  const index = temporalIndexFromDate(hovered || date);
  const week = ritmoSemanas.find(entry => index >= entry.desde && index <= entry.hasta);
  const series = document.querySelector("#ritmos-serie").value;
  const {exacta, acotada} = week.series[series];
  const output = document.querySelector("#ritmos-semana");
  const format = new Intl.DateTimeFormat("es-UY", {day: "numeric", month: "short", timeZone: "UTC"});
  const desde = format.format(new Date(temporalDateFromIndex(week.desde)));
  const hasta = format.format(new Date(temporalDateFromIndex(week.hasta)));
  const partial = week.incompleta ? " (incompleta)" : "";
  output.textContent = `${desde}–${hasta}${partial} · ${exacta} exactos · ${acotada} acotados · escala 0–${chart.dataset.maximum}`;
}

function setTemporalMode(enabled) {
  document.querySelector("#edge-tooltip")?.setAttribute("hidden", "");
  if (temporalMode === enabled) return;
  stopTemporalPlayback();
  temporalMode = enabled;
  const dock = document.querySelector("#temporal-controls");
  const modeSelect = document.querySelector("#display-mode");
  modeSelect.value = enabled ? "temporal" : "panorama";
  document.querySelectorAll("[data-display-choice]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.displayChoice === modeSelect.value)));
  dock.hidden = !enabled;
  document.body.classList.toggle("temporal-mode", enabled);
  svg.classList.toggle("temporal-active", enabled);
  if (enabled) {
    panoramaViewBox = [...viewBox];
    fitFullView();
    temporalCurrentDate = null;
    applyTemporalProjection(temporalData.inicio);
    return;
  }
  if (panoramaViewBox) {
    viewBox = panoramaViewBox;
    panoramaViewBox = null;
    applyViewBox();
  }
  dock.querySelectorAll(".temporal-popovers details[open]").forEach(details => { details.open = false; });
  updateMapCountLabel(consolidated.nodos.length, consolidated.aristas.length);
  clearTemporalFlash();
  temporalProjection = null;
  activeTemporalNodeIds.clear();
  activeTemporalEdgeIds.clear();
  temporalNodesById.clear();
  temporalEdgesById.clear();
  svg.querySelectorAll(".temporal-marker").forEach(marker => marker.remove());
  [...nodes, ...labels, ...edges, ...svg.querySelectorAll("[data-area-header]")].forEach(element => {
    [...element.classList].filter(name => name.startsWith("temporal-")).forEach(name => element.classList.remove(name));
    element.removeAttribute("data-temporal-state");
  });
  if (activeMode === "chain" && activeDoor) selectChain(activeDoor);
  else if (activeMode === "subnet" && activeSubnets.size) selectMultipleSubnets([...activeSubnets]);
  else if (selectedId) illuminate(selectedId);
  else clearHighlight();
  if (selectedId && panel.classList.contains("open")) showPublicFicha(selectedId);
}

function moveTemporalDate(date, animate = true) {
  if (!temporalMode) return;
  const bounded = date < temporalData.inicio ? temporalData.inicio : date > temporalData.corte ? temporalData.corte : date;
  applyTemporalProjection(bounded, animate);
}

function moveTemporalByDays(amount) {
  const current = temporalCurrentDate || temporalData.inicio;
  const next = Math.max(0, Math.min(temporalIndexFromDate(temporalData.corte), temporalIndexFromDate(current) + amount));
  moveTemporalDate(temporalDateFromIndex(next));
}

function moveTemporalByEvent(direction) {
  const current = temporalCurrentDate || temporalData.inicio;
  const candidates = temporalEventDates();
  const next = direction < 0
    ? candidates.filter(date => date < current).at(-1)
    : candidates.find(date => date > current);
  if (next) moveTemporalDate(next);
}

function toggleTemporalPlayback() {
  if (temporalPlaybackTimer !== null) stopTemporalPlayback();
  else startTemporalPlayback();
}

function startTemporalPlayback() {
  stopTemporalPlayback();
  if (temporalCurrentDate >= temporalData.corte) return;
  const speed = Number(document.querySelector("#temporal-speed").value);
  const delay = 650 / speed;
  document.querySelector("#temporal-play").textContent = "Pausar";
  temporalPlaybackTimer = window.setInterval(() => {
    const current = temporalCurrentDate || temporalData.inicio;
    const skipEmpty = document.querySelector("#temporal-skip-empty").checked;
    let next;
    if (skipEmpty) next = temporalEventDates().find(date => date > current) || temporalData.corte;
    else next = temporalDateFromIndex(temporalIndexFromDate(current) + 1);
    if (!next || next > temporalData.corte) {
      stopTemporalPlayback();
      return;
    }
    moveTemporalDate(next);
  }, delay);
}

function stopTemporalPlayback() {
  if (temporalPlaybackTimer !== null) {
    window.clearInterval(temporalPlaybackTimer);
    temporalPlaybackTimer = null;
  }
  const button = document.querySelector("#temporal-play");
  if (button) button.textContent = "Reproducir";
}

function clearTemporalFlash() {
  temporalFlashTimers.forEach(timer => window.clearTimeout(timer));
  temporalFlashTimers.clear();
  [...nodes, ...edges].forEach(element => element.classList.remove("temporal-flash"));
}

function applyTemporalProjection(date, animate = false) {
  document.querySelector("#edge-tooltip")?.setAttribute("hidden", "");
  const previousDate = temporalCurrentDate;
  temporalCurrentDate = date;
  temporalProjection = projectTemporalDate(temporalData, temporalRules, date);
  temporalNodesById = new Map(temporalProjection.nodos.map(node => [node.id, node]));
  temporalEdgesById = new Map(temporalProjection.aristas.map(edge => [edge.id, edge]));
  activeTemporalNodeIds = new Set(temporalNodesById.keys());
  activeTemporalEdgeIds = new Set(temporalEdgesById.keys());
  updateMapCountLabel(temporalProjection.nodos.length, temporalProjection.aristas.length);
  clearTemporalFlash();
  populateDoorRoot();

  nodes.forEach(node => {
    const state = temporalNodesById.get(node.dataset.id);
    node.classList.toggle("temporal-hidden", !state);
    node.classList.toggle("temporal-visible", Boolean(state));
    node.classList.toggle("temporal-preexisting", Boolean(state?.preexistente));
    node.classList.toggle("temporal-uncertain", Boolean(state && state.precision !== "exacta" && state.precision !== "preexistente"));
    TEMPORAL_NODE_STATES.forEach(name => node.classList.toggle(`temporal-node-${name}`, state?.estado === name));
    if (state) {
      node.dataset.temporalState = state.estado;
      const marker = ensureTemporalMarker(node);
      const markerState = temporalMarkerState(state);
      marker.dataset.state = markerState;
      marker.setAttribute("class", `temporal-marker temporal-marker-${markerState}`);
    } else {
      node.removeAttribute("data-temporal-state");
      node.querySelector(".temporal-marker")?.remove();
    }
  });

  labels.forEach(label => {
    const state = temporalNodesById.get(label.dataset.id);
    label.classList.toggle("temporal-hidden", !state);
    label.classList.toggle("temporal-uncertain", Boolean(state && state.precision !== "exacta" && state.precision !== "preexistente"));
    if (state) label.dataset.temporalState = state.estado;
    else label.removeAttribute("data-temporal-state");
  });

  edges.forEach(edge => {
    const state = temporalEdgesById.get(edge.dataset.arista);
    edge.classList.toggle("temporal-hidden", !state);
    TEMPORAL_EDGE_STATES.forEach(name => edge.classList.toggle(`temporal-edge-${name}`, state?.estado === name));
    edge.classList.toggle("temporal-uncertain", Boolean(state && state.precision !== "exacta"));
    edge.classList.toggle("temporal-alert", Boolean(state?.alerta));
    if (state) edge.dataset.temporalState = state.estado;
    else edge.removeAttribute("data-temporal-state");
  });

  updateTemporalAreaLabels();
  updateTemporalControls(temporalProjection);
  if (selectedId && !activeTemporalNodeIds.has(selectedId)) {
    selectedId = null;
    localStorage.removeItem("cartografia-publica-selection");
    closeDetail();
  } else if (selectedId && panel.classList.contains("open")) {
    showPublicFicha(selectedId);
  }
  if (activeMode === "chain" && activeDoor) selectChain(activeDoor);
  else if (activeMode === "subnet" && activeSubnets.size) selectMultipleSubnets([...activeSubnets]);
  else if (selectedId) illuminate(selectedId);
  else clearHighlight();
  if (animate && previousDate && date > previousDate) flashTemporalEvents(temporalProjection);
}

function ensureTemporalMarker(node) {
  let marker = node.querySelector(".temporal-marker");
  if (marker) return marker;
  const core = node.querySelector(".core");
  if (!core) throw new Error(`El actor ${node.dataset.id} no tiene un símbolo principal para el marcador temporal`);
  const bounds = core.getBBox();
  marker = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  marker.setAttribute("class", "temporal-marker");
  marker.setAttribute("cx", String(bounds.x + bounds.width + 3));
  marker.setAttribute("cy", String(bounds.y - 3));
  marker.setAttribute("r", "2.3");
  marker.setAttribute("pointer-events", "none");
  node.appendChild(marker);
  return marker;
}

function updateTemporalAreaLabels() {
  const activeSubnets = new Set(
    (consolidated.adscripciones_tabla || [])
      .filter(row => activeTemporalNodeIds.has(row.Id_nodo))
      .map(row => row.Id_subred)
  );
  svg.querySelectorAll("[data-area-header='1']").forEach(label => {
    const relevant = TEMPORAL_AREA_SUBNETS[label.textContent.trim()];
    if (!relevant) return;
    label.classList.toggle("temporal-area-hidden", !relevant.some(id => activeSubnets.has(id)));
  });
}

function updateTemporalControls(projection) {
  const slider = document.querySelector("#temporal-slider");
  slider.value = String(temporalIndexFromDate(projection.fecha));
  slider.setAttribute("aria-valuetext", projection.fecha);
  slider.style.setProperty("--progress", `${100 * Number(slider.value) / Number(slider.max)}%`);
  document.querySelector("#temporal-date").textContent = new Intl.DateTimeFormat("es-UY", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(`${projection.fecha}T00:00:00Z`));
  const interviews = projection.nodos.filter(node => node.entrevista).length;
  document.querySelector("#temporal-counts").textContent =
    `${projection.nodos.length} actores · ${projection.aristas.length} relaciones · ${interviews} entrevistas documentadas`;
  updateRitmoCursor(projection.fecha);
  renderTemporalEvents(projection);
}

function updateMapCountLabel(nodeCount, edgeCount) {
  if (mapCountLabel) mapCountLabel.textContent = `${nodeCount} nodos · ${edgeCount} relaciones`;
}

function renderTemporalEvents(projection) {
  const container = document.querySelector("#temporal-events");
  container.replaceChildren();
  container.scrollTop = 0;
  const contextualNotes = projection.notasContextoDelDia || [];
  const cutoffEvidence = projection.evidenciaDelDia || [];
  if (!projection.delDia.length && !contextualNotes.length && !cutoffEvidence.length) {
    const empty = document.createElement("p");
    empty.className = "temporal-no-events";
    empty.textContent = "Sin acontecimientos registrados.";
    container.appendChild(empty);
    return;
  }
  projection.delDia.forEach(event => {
    const original = temporalData.acontecimientos.find(item => item.id_evento === event.id_evento);
    const item = document.createElement("article");
    item.className = "temporal-event";
    const heading = document.createElement("strong");
    const ids = [...new Set([event.id_nodo, event.origen, event.destino].filter(id => id && activeTemporalNodeIds.has(id)))];
    const names = ids.map(id => nodeData[id]?.Label || id);
    heading.textContent = `${(event.tipo === "visita_realizada" ? "Visita realizada" : temporalCategoryLabel(event.categoria))}${names.length ? ` · ${names.join(" — ")}` : ""}`;
    item.appendChild(heading);
    const meta = document.createElement("p");
    const precision = temporalPrecisionLabel(event.precision);
    meta.textContent = [precision, event.fuente].filter(Boolean).join(" · ");
    item.appendChild(meta);
    if (original?.nota) {
      const evidence = document.createElement("details");
      const summary = document.createElement("summary");
      summary.textContent = "Nota retrospectiva";
      const note = document.createElement("p");
      note.textContent = original.nota;
      evidence.append(summary, note);
      item.appendChild(evidence);
    }
    container.appendChild(item);
  });
  contextualNotes.forEach(context => {
    const item = document.createElement("article");
    item.className = "temporal-event temporal-context-note";
    const heading = document.createElement("strong");
    const actor = activeTemporalNodeIds.has(context.id_nodo) ? nodeData[context.id_nodo]?.Label : null;
    heading.textContent = `Nota contextual · ${temporalCategoryLabel(context.tipo)}${actor ? ` · ${actor}` : ""}`;
    const meta = document.createElement("p");
    meta.textContent = context.fuente || "Fuente no registrada";
    const note = document.createElement("p");
    note.textContent = context.nota;
    item.append(heading, meta, note);
    container.appendChild(item);
  });
  cutoffEvidence.forEach(evidence => {
    const item = document.createElement("article");
    item.className = "temporal-event temporal-cutoff-evidence";
    const heading = document.createElement("strong");
    const edge = consolidated.aristas.find(record => record.Id_arista === evidence.id_arista);
    const participants = edge
      ? [edge.Source, edge.Target].filter(id => activeTemporalNodeIds.has(id)).map(id => nodeData[id]?.Label || id)
      : [];
    heading.textContent = `Evidencia de corte · ${temporalEvidenceLabel(evidence.estado)}${participants.length ? ` · ${participants.join(" — ")}` : ""}`;
    const meta = document.createElement("p");
    meta.textContent = [evidence.fuente, "estado conocido en esta fecha de corte"].filter(Boolean).join(" · ");
    item.append(heading, meta);
    container.appendChild(item);
  });
}

function temporalCategoryLabel(category) {
  const labelsByCategory = {
    contexto_inicial: "Contexto inicial",
    identificacion: "Identificación",
    intento: "Intento de contacto",
    respuesta: "Contacto o respuesta",
    encuentro: "Encuentro o visita",
    entrevista: "Entrevista realizada",
    mediacion: "Mediación o facilitación",
    referencia: "Referencia o recomendación",
    mediacion_intentada: "Mediación intentada",
    contexto: "Contexto relacional",
    actividad: "Actividad realizada",
    seguimiento: "Seguimiento",
    gestion: "Gestión administrativa",
    suspension: "Suspensión de seguimiento",
    sin_fecha: "Sin fecha determinada",
    suspension_entrevista: "Suspensión de entrevista",
  };
  return labelsByCategory[category] || String(category || "Acontecimiento");
}

function temporalEvidenceLabel(state) {
  return ({
    seguimiento_sin_respuesta: "seguimiento enviado, sin respuesta constatada",
  })[state] || String(state || "Estado documentado");
}

function temporalNodeStateLabel(node) {
  const state = ({
    identificado: "Identificación / referencia",
    referido: "Actor referido; facilitación aún no presumida",
    intento: "Intento de contacto",
    contacto: "Contacto establecido",
    encuentro: "Encuentro documentado",
    entrevista: "Entrevista realizada",
  })[node.estado] || "Estado no registrado";
  const annotations = [];
  if (node.preexistente) annotations.push("vínculo preexistente; no fecha de origen");
  if (node.acceso_indirecto) annotations.push("acceso indirecto, sin contacto directo");
  if (node.actividad_documentada) annotations.push("actividad documentada");
  if (node.seguimiento === "suspension_entrevista") {
    annotations.push("seguimiento de entrevista suspendido; el contacto previo se conserva");
  } else if (node.seguimiento) {
    annotations.push("seguimiento registrado");
  }
  if (node.entrevista && node.estado !== "entrevista") annotations.push("entrevista documentada");
  return [node.visita ? "Visita realizada" : state, ...annotations].join(" · ");
}

function temporalMarkerState(node) {
  if (node.entrevista) return "entrevista";
  if (node.seguimiento === "suspension_entrevista") return "suspension";
  if (node.seguimiento) return "seguimiento";
  if (node.actividad_documentada) return "actividad";
  if (node.acceso_indirecto) return "indirecto";
  return node.estado;
}

function temporalEdgeStateLabel(edge) {
  if (!edge) return "Estado temporal no disponible";
  const state = ({
    contexto: "Contexto relacional",
    referencia: "Referencia; no implica facilitación",
    mediacion: "Mediación documentada",
    indirecto: "Acceso indirecto; sin contacto directo",
    intento: "Intento de contacto",
    contacto: "Contacto establecido",
    encuentro: "Encuentro documentado",
    entrevista: "Entrevista realizada",
  })[edge.estado] || edge.estado;
  const annotations = [];
  if (edge.precision && edge.precision !== "exacta") annotations.push(temporalPrecisionLabel(edge.precision));
  if (edge.alerta) annotations.push("advertencia documental");
  return [edge.visita ? "Visita realizada" : state, ...annotations].join(" · ");
}

function temporalPrecisionLabel(precision) {
  return ({
    exacta: "Fecha exacta",
    intervalo: "Límite superior de intervalo",
    hasta: "Límite de evidencia",
    preexistente: "Vínculo preexistente; no fecha de origen",
    desconocida: "Fecha desconocida",
  })[precision] || (precision ? `Precisión: ${precision}` : "");
}

function flashTemporalEvents(projection) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const elements = new Set();
  projection.delDia.forEach(event => {
    if (event.id_arista && activeTemporalEdgeIds.has(event.id_arista)) {
      const edge = edges.find(item => item.dataset.arista === event.id_arista);
      if (edge) elements.add(edge);
    }
    [event.id_nodo, event.origen, event.destino].filter(Boolean).forEach(id => {
      if (!activeTemporalNodeIds.has(id)) return;
      const node = nodes.find(item => item.dataset.id === id);
      if (node) elements.add(node);
    });
  });
  (projection.evidenciaDelDia || []).forEach(evidence => {
    const edge = edges.find(item => item.dataset.arista === evidence.id_arista);
    if (edge && activeTemporalEdgeIds.has(evidence.id_arista)) elements.add(edge);
  });
  elements.forEach(element => element.classList.add("temporal-flash"));
  const timer = window.setTimeout(() => {
    elements.forEach(element => element.classList.remove("temporal-flash"));
    temporalFlashTimers.delete(timer);
  }, 450);
  temporalFlashTimers.add(timer);
}

function populateDoorRoot() {
  const select = document.querySelector("#door-root");
  const doors = consolidated.puertas_tabla || [];
  const selectedBeforeRefresh = select.value;
  const permitted = id => !temporalMode || activeTemporalNodeIds.has(id);
  const map = new Map(doors.filter(row => permitted(row.Id_nodo)).map(row => [row.Id_nodo, row]));
  Object.entries(consolidated.caminos || {}).forEach(([id, chain]) => {
    if (chain.descendientes?.length && !map.has(id) && nodeData[id] && permitted(id)) {
      map.set(id, {
        Id_nodo: id,
        Clase: "Mediador secundario",
      });
    }
  });
  select.innerHTML = [...map.values()].sort((a, b) =>
    (nodeData[a.Id_nodo]?.Label || a.Id_nodo).localeCompare(
      nodeData[b.Id_nodo]?.Label || b.Id_nodo,
      "es"
    )
  ).map(row =>
    `<option value="${escapeHtml(row.Id_nodo)}">${escapeHtml(nodeData[row.Id_nodo]?.Label || row.Id_nodo)} · ${escapeHtml(row.Clase)}</option>`
  ).join("");
  if ([...select.options].some(option => option.value === selectedBeforeRefresh)) {
    select.value = selectedBeforeRefresh;
  }
}

function populateSubnetSelect() {
  const options = document.querySelector("#subnet-options");
  if (!options) return;
  const presentationNames = {
    academia: "Red institucional",
    documentacion: "Archivos y museos",
  };
  options.innerHTML = consolidated.catalogo_subredes.map(row => {
    const name = presentationNames[row.Id_subred] || row.Nombre;
    return `<label><input type="checkbox" class="subnet-check" value="${escapeHtml(row.Id_subred)}"> ${escapeHtml(name)} · ${escapeHtml(row.Ambito)}</label>`;
  }).join("");
  options.querySelectorAll(".subnet-check").forEach(input =>
    input.addEventListener("change", () => {
      const selected = [...options.querySelectorAll(".subnet-check:checked")].map(box => box.value);
      selectMultipleSubnets(selected);
    })
  );
}

function setExplorationMode(mode) {
  activeMode = mode;
  document.querySelector("#door-root").hidden = mode !== "chain";
  document.querySelector("#subnet-picker").hidden = mode !== "subnet";
  document.querySelector("#subnet-summary").hidden = mode !== "subnet";
  if (mode === "panorama") resetExploration();
  if (mode === "chain") {
    const root = document.querySelector("#door-root").value;
    if (root) selectChain(root);
  }
  if (mode === "subnet") {
    const selected = [...document.querySelectorAll(".subnet-check:checked")].map(option => option.value);
    if (selected.length) selectMultipleSubnets(selected);
    else if (activeSubnets.size) selectMultipleSubnets([...activeSubnets]);
  }
  if (mode === "immediate" && selectedId) {
    clearHighlight();
    illuminate(selectedId);
  }
}

function resetExploration() {
  activeMode = "panorama";
  activeDoor = null;
  activeSubnets = new Set();
  document.querySelector("#exploration-mode").value = "panorama";
  document.querySelector("#door-root").hidden = true;
  document.querySelector("#subnet-picker").hidden = true;
  document.querySelector("#subnet-summary").hidden = true;
  renderSubnetMembershipRings(new Map());
  clearHighlight();
}

function selectChain(rootId) {
  activeMode = "chain";
  activeDoor = rootId;
  const chain = consolidated.caminos[rootId];
  if (!chain) return;
  const keep = new Set([rootId, "investigator", ...chain.descendientes, ...chain.antecedentes]);
  const aristaIds = new Set([...(chain.aristas_descendientes || []), ...(chain.aristas_antecedentes || [])]);
  const alternatives = document.querySelector("#show-alternatives")?.checked;
  const terminals = document.querySelector("#show-terminal-options")?.checked;
  const references = document.querySelector("#show-references")?.checked;
  const context = document.querySelector("#show-context")?.checked;
  if (alternatives) (chain.entradas_alternativas_sin_expansion || []).forEach(id => aristaIds.add(id));
  if (terminals) (chain.terminales_opcionales || []).forEach(id => aristaIds.add(id));
  if (references) (chain.referencias_y_facilitaciones_entrantes || []).forEach(id => aristaIds.add(id));
  if (context) (chain.contexto_incidente || []).forEach(id => aristaIds.add(id));
  if (rootId === "n-3502fd41cf33" && context) {
    ["r-3b3fc83e0d02", "r-276cd87aa762", "r-a16358b7a8d9", "r-88511e4df88f"].forEach(id => aristaIds.add(id));
  }
  if (rootId === "n-3502fd41cf33" && context) {
    ["n-3502fd41cf33", "n-d38d37df04cc", "n-2dd7a1703b0c", "n-664f1c08e1ac"].forEach(id => keep.add(id));
  }
  if (rootId === "n-2aff5ed24bb2" && context) {
    ["n-2aff5ed24bb2", "n-4a7d494aba89", "n-1bd41636748a", "n-9891397e947a", "n-3b9c1b195ca3", "n-7fc7f646458f"].forEach(id => keep.add(id));
  }
  for (const idArista of aristaIds) {
    const edge = consolidated.aristas.find(e => e.Id_arista === idArista);
    if (edge) { keep.add(edge.Source); keep.add(edge.Target); }
  }
  illuminateSet(keep, [...aristaIds]);
}

function selectSubnet(subnetId) {
  activeMode = "subnet";
  activeSubnets = new Set([subnetId]);
  const view = consolidated.vistas_subredes[subnetId];
  if (!view) return;
  illuminateSet(new Set(view.nodos), view.aristas);
}

function selectMultipleSubnets(subnetIds) {
  activeMode = "subnet";
  activeSubnets = new Set(subnetIds);
  const nodeIds = new Set();
  const aristaIds = new Set();
  const memberships = new Map();
  const views = subnetIds.map(subnetId => consolidated.vistas_subredes[subnetId]).filter(Boolean);
  views.forEach((view, index) => {
    const subnetId = subnetIds[index];
    const visibleNodes = view.nodos.filter(id => !temporalMode || activeTemporalNodeIds.has(id));
    const visibleEdges = view.aristas.filter(id => !temporalMode || activeTemporalEdgeIds.has(id));
    visibleNodes.forEach(id => nodeIds.add(id));
    visibleEdges.forEach(id => aristaIds.add(id));
    visibleNodes.forEach(id => {
      if (!memberships.has(id)) memberships.set(id, new Set());
      memberships.get(id).add(subnetId);
    });
  });
  const counts = subnetIds.map(subnetId => {
    const view = consolidated.vistas_subredes[subnetId];
    const count = (view?.nodos || []).filter(id => !temporalMode || activeTemporalNodeIds.has(id)).length;
    return { id: subnetId, count };
  });
  const intersection = subnetIds.length
    ? [...nodeIds].filter(id => subnetIds.every(subnetId =>
        consolidated.vistas_subredes[subnetId]?.nodos?.includes(id)
      ))
    : [];
  const onlyIntersections = document.querySelector("#only-intersections")?.checked;
  if (onlyIntersections) {
    nodeIds.clear();
    intersection.forEach(id => nodeIds.add(id));
    aristaIds.clear();
    consolidated.aristas.forEach(edge => {
      if ((!temporalMode || activeTemporalEdgeIds.has(edge.Id_arista))
        && intersection.includes(edge.Source) && intersection.includes(edge.Target)) {
        aristaIds.add(edge.Id_arista);
      }
    });
  }
  renderSubnetMembershipRings(memberships);
  const summary = document.querySelector("#subnet-summary");
  const names = subnetIds.map(id => consolidated.catalogo_subredes.find(row => row.Id_subred === id)?.Nombre || id);
  if (summary) {
    summary.hidden = false;
    summary.innerHTML = `<strong>${escapeHtml(names.join(" + "))}</strong><br>` +
      counts.map(c => `${escapeHtml(consolidated.catalogo_subredes.find(row => row.Id_subred === c.id)?.Nombre || c.id)}: ${c.count}`).join(" · ") +
      `<br>Total distintos: ${nodeIds.size} · Compartidos: ${intersection.length}${intersection.length ? " (" + intersection.map(id => escapeHtml(nodeData[id]?.Label || id)).join(", ") + ")" : ""}`;
  }
  illuminateSet(nodeIds, [...aristaIds]);
}

function refreshActiveExploration() {
  if (activeMode === "chain" && activeDoor) selectChain(activeDoor);
  if (activeMode === "subnet" && activeSubnets.size) selectMultipleSubnets([...activeSubnets]);
}

function renderSubnetMembershipRings(memberships) {
  nodes.forEach(node => {
    node.querySelectorAll("[data-subnet-ring]").forEach(ring => ring.remove());
  });
  const palette = ["#27618E", "#8B5A18", "#7250A4", "#226D59", "#535E70"];
  memberships.forEach((subnetSet, id) => {
    if (subnetSet.size < 2) return;
    const node = nodes.find(item => item.dataset.id === id);
    if (!node) return;
    [...subnetSet].forEach((subnetId, index) => {
      const core = node.querySelector(".core");
      if (!core) return;
      const bounds = core.getBBox();
      const cx = bounds.x + bounds.width / 2;
      const cy = bounds.y + bounds.height / 2;
      const ring = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      ring.setAttribute("data-subnet-ring", "1");
      ring.setAttribute("cx", String(cx));
      ring.setAttribute("cy", String(cy));
      ring.setAttribute("r", String(10 + index * 3));
      ring.setAttribute("fill", "none");
      ring.setAttribute("stroke", palette[index % palette.length]);
      ring.setAttribute("stroke-width", "2");
      ring.setAttribute("stroke-dasharray", index ? "4 2" : "");
      ring.setAttribute("pointer-events", "none");
      node.insertBefore(ring, core);
    });
  });
}

function illuminateSet(nodeIds, aristaIds) {
  const idSet = new Set([...nodeIds].filter(id => !temporalMode || activeTemporalNodeIds.has(id)));
  const edgeSet = new Set([...aristaIds].filter(id => !temporalMode || activeTemporalEdgeIds.has(id)));
  nodes.forEach(node => {
    const selected = idSet.has(node.dataset.id);
    node.classList.toggle("selection-external", !selected);
    node.classList.toggle("selection-selected", selected);
    if (node.dataset.id === "investigator") {
      node.classList.toggle("selection-external", activeMode === "subnet");
      node.classList.toggle("investigator-context", activeMode === "subnet");
    }
  });
  labels.forEach(label => {
    const selected = idSet.has(label.dataset.id);
    label.classList.toggle("selection-external", !selected);
    label.classList.toggle("selection-selected", selected);
  });
  edges.forEach(edge => {
    const arista = edge.dataset.arista;
    const hit = edgeSet.has(arista);
    edge.classList.toggle("selection-lit", hit);
    edge.classList.toggle("selection-context", !hit);
  });
}

function incidentEdges(id) {
  return edges.filter(edge => edge.dataset.a === id || edge.dataset.b === id);
}

function illuminate(id) {
  const related = new Set([id]);
  edges.forEach(edge => {
    const hit = (edge.dataset.a === id || edge.dataset.b === id)
      && (!temporalMode || activeTemporalEdgeIds.has(edge.dataset.arista));
    edge.classList.toggle("lit", hit);
    edge.classList.toggle("dim", !hit);
    if (hit) {
      related.add(edge.dataset.a);
      related.add(edge.dataset.b);
    }
  });
  nodes.concat(labels).forEach(element => {
    const hit = related.has(element.dataset.id);
    element.classList.toggle("dim", !hit);
    element.classList.toggle("lit", hit);
  });
  labels.forEach(label => {
    const hit = related.has(label.dataset.id);
    label.classList.toggle("hide", !allLabels && !hit && label.dataset.default === "0");
  });
}

function clearHighlight() {
  nodes.concat(labels, edges).forEach(element => element.classList.remove("dim", "lit"));
  nodes.forEach(node => node.classList.remove("selection-external", "selection-selected", "investigator-context"));
  labels.forEach(label => label.classList.remove("selection-external", "selection-selected"));
  edges.forEach(edge => edge.classList.remove("selection-context", "selection-lit"));
  labels.forEach(label =>
    label.classList.toggle("hide", !allLabels && label.dataset.default === "0")
  );
}

function fichaActions(id) {
  const actionRow = document.createElement("div");
  const immediate = document.createElement("button");
  immediate.textContent = "Relaciones inmediatas";
  immediate.addEventListener("click", () => {
    setExplorationMode("immediate");
    illuminate(id);
  });
  const chainAction = document.createElement("button");
  chainAction.textContent = "Cadena completa";
  chainAction.addEventListener("click", () => {
    setExplorationMode("chain");
    document.querySelector("#door-root").value = id;
    selectChain(id);
  });
  actionRow.appendChild(immediate);
  if (consolidated.caminos[id]) actionRow.appendChild(chainAction);
  const memberships = consolidated.adscripciones_tabla.filter(row => row.Id_nodo === id);
  if (memberships.length) {
    const subnets = [...new Set(memberships.map(row => row.Id_subred))];
    const subnetAction = document.createElement("button");
    subnetAction.textContent = `Subredes (${subnets.length})`;
    subnetAction.addEventListener("click", () => {
      setExplorationMode("subnet");
      const box = document.querySelector(`.subnet-check[value="${subnets[0]}"]`);
      if (box) box.checked = true;
      selectMultipleSubnets(subnets);
    });
    actionRow.appendChild(subnetAction);
  }
  return actionRow;

}

function showPublicFicha(id) {
  renderPublicFicha(detail, {
    node: nodeData[id], nodeData, model: consolidated, selectNode,
    actions: fichaActions(id), paths: traceEffectivePaths(id),
    activeNodes: temporalMode ? activeTemporalNodeIds : null,
    projectedNode: temporalMode ? temporalNodesById.get(id) : null,
    projectedEdges: temporalMode ? temporalEdgesById : null,
    date: temporalMode ? temporalCurrentDate : null,
    alerts: temporalRules.aristas_con_alerta,
  });
}

function selectNode(id) {
  document.querySelector("#edge-tooltip")?.setAttribute("hidden", "");
  if (temporalMode && !activeTemporalNodeIds.has(id)) return;
  if (selectedId && selectedId !== id) {
    closeDetail();
    resetExploration();
  } else if (activeMode === "panorama") clearHighlight();
  selectedId = id;
  localStorage.setItem("cartografia-publica-selection", id);
  detail.scrollTop = 0;
  if (activeMode === "chain" && activeDoor) selectChain(activeDoor);
  else if (activeMode === "subnet" && activeSubnets.size) selectMultipleSubnets([...activeSubnets]);
  else if (activeMode === "immediate") illuminate(id);
  else illuminate(id);
  const node = nodeData[id];
  if (!node) return;
  panel.classList.add("open");
  document.body.classList.add("detail-open");
  showPublicFicha(id);
}

function closeDetail(restoreFocus = false) {
  const wasOpen = panel.classList.contains("open");
  panel.classList.remove("open");
  document.body.classList.remove("detail-open");
  document.querySelectorAll("#info details[open], #subnet-picker[open], .presentation-filters[open]")
    .forEach(control => { control.open = false; });
  if (restoreFocus && wasOpen && selectedId) {
    nodes.find(node => node.dataset.id === selectedId)?.focus({ preventScroll: true });
  }
}

function clearMapSelection() {
  document.querySelector("#edge-tooltip")?.setAttribute("hidden", "");
  closeDetail();
  selectedId = null;
  localStorage.removeItem("cartografia-publica-selection");
  document.querySelectorAll(".subnet-check:checked").forEach(box => { box.checked = false; });
  document.querySelector("#only-intersections").checked = false;
  resetExploration();
}

function resetView() {
  clearMapSelection();
  fitFullView();
}

function fitFullView() {
  if (temporalMode) {
    viewBox = [...TEMPORAL_VIEWBOX];
    applyViewBox();
    return;
  }
  const panelOpen = document.querySelector("#info")?.classList.contains("open");
  const margin = panelOpen ? 140 : 90;
  viewBox = [-margin, -margin * 0.72, 1800 + margin * 2, 1100 + margin * 1.44];
  applyViewBox();
}

function zoomIn() {
  const [x, y, width, height] = viewBox;
  const nextWidth = Math.max(280, width * 0.72);
  const nextHeight = nextWidth * (1100 / 1800);
  viewBox = [
    x + (width - nextWidth) / 2,
    y + (height - nextHeight) / 2,
    nextWidth,
    nextHeight,
  ];
  applyViewBox();
}

function toggleAllLabels() {
  allLabels = !allLabels;
  const button = document.querySelector("#all");
  button.textContent = allLabels ? "Etiquetas principales" : "Todas las etiquetas";
  labels.forEach(label =>
    label.classList.toggle("hide", !allLabels && label.dataset.default === "0")
  );
}

function handleWheel(event) {
  event.preventDefault();
  const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const [x,y,w,h] = viewBox;
  const next = Math.max(280, Math.min(zoomFitWidth(), w * (event.deltaY < 0 ? .86 : 1.16)));
  const f = next / w;
  viewBox = [p.x-(p.x-x)*f, p.y-(p.y-y)*f, next,h*f];
  applyViewBox();
}

function startPan(event) {
  if (event.button !== 0 || !event.isPrimary || event.target.closest?.(".node")) return;
  pointerStart = {
    x: event.clientX, y: event.clientY, id: event.pointerId, moved: false,
    blank: !event.target.closest?.(".edge, .label"),
  };
  pointerViewBox = [...viewBox];
  svg.setPointerCapture?.(event.pointerId);
}

function movePan(event) {
  if (pointerStart?.id !== event.pointerId) return;
  const distance = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y);
  if (!pointerStart.moved && distance < 5) return;
  pointerStart.moved = true;
  const rect = svg.getBoundingClientRect();
  const scale = Math.min(rect.width / pointerViewBox[2], rect.height / pointerViewBox[3]);
  const dx = (event.clientX - pointerStart.x) / scale;
  const dy = (event.clientY - pointerStart.y) / scale;
  viewBox = [
    pointerViewBox[0] - dx,
    pointerViewBox[1] - dy,
    pointerViewBox[2],
    pointerViewBox[3],
  ];
  applyViewBox();
}

function endPan(event) {
  if (pointerStart?.id !== event.pointerId) return;
  const { blank, moved } = pointerStart;
  const distance = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y);
  const target = document.elementFromPoint(event.clientX, event.clientY);
  cancelPan(event);
  if (blank && !moved && distance < 5 && svg.contains(target) && !target.closest(".node, .edge, .label")) {
    clearMapSelection();
  }
}

function cancelPan(event) {
  if (pointerStart?.id !== event.pointerId) return;
  pointerStart = null;
  pointerViewBox = null;
}

function applyViewBox() {
  svg.setAttribute("viewBox", viewBox.join(" "));
  syncPresentationZoom();
  localStorage.setItem("cartografia-publica-viewbox", JSON.stringify(viewBox));
}

function toggleTheme() {
  const next = document.body.classList.contains("theme-light") ? "dark" : "light";
  applyTheme(next);
}

function applyTheme(theme) {
  document.body.classList.toggle("theme-light", theme === "light");
  document.body.dataset.theme = theme;
  localStorage.setItem("cartografia-publica-theme", theme);
  const button = document.querySelector("#theme-light");
  button.setAttribute("aria-checked", String(theme === "light"));
  button.querySelector(".theme-name").textContent = theme === "light" ? "Tema claro" : "Tema nocturno";
  const background = document.querySelector("#approved-background");
  if (background) background.setAttribute("fill", theme === "light" ? "#FFFFFF" : "url(#bg)");
  const frame = svg.querySelector("rect[width='1800']");
  if (frame) frame.setAttribute("fill", theme === "light" ? "#FFFFFF" : "url(#bg)");
  applyAreaHeaderColors(theme);
}

function applyAreaHeaderColors(theme) {
  const renameHeaders = {
    "Red académica": "Red institucional",
    "Documentación y espacios de observación": "Archivos y museos",
  };
  const originalHeaders = {
    "Red de acceso A": "#b79aec",
    "Red personal": "#b79aec",
    "Red de acceso B": "#b79aec",
    "Centro Gallego": "#70b8ef",
    "Patronato": "#70b8ef",
    "Otras colectividades": "#70b8ef",
    "Red académica": "#6cd6b4",
    "Red institucional": "#6cd6b4",
    "Alimentación y comercio": "#e9b76c",
    "Documentación y espacios de observación": "#a4afc2",
    "Archivos y museos": "#a4afc2",
  };
  svg.querySelectorAll("text").forEach(text => {
    const name = text.textContent.trim();
    if (renameHeaders[name]) text.textContent = renameHeaders[name];
  });
  svg.querySelectorAll("text").forEach(text => {
    const name = text.textContent.trim();
    if (!originalHeaders[name]) return;
    text.dataset.areaHeader = "1";
  });
  if (theme !== "light") {
    svg.querySelectorAll('text[data-area-header="1"]').forEach(text => {
      const name = text.textContent.trim();
      text.setAttribute("fill", originalHeaders[name]);
      text.style.removeProperty("fill");
    });
    return;
  }
  svg.querySelectorAll("text").forEach(text => {
    const name = text.textContent.trim();
    if (AREA_COLORS[name]) {
      text.setAttribute("fill", AREA_COLORS[name]);
      text.style.setProperty("fill", AREA_COLORS[name], "important");
    }
  });
}

function traceEffectivePaths(targetId) {
  const semanticByEdge = new Map(
    (consolidated.semantica_tabla || []).map(row => [row.Id_arista, row])
  );
  const effective = consolidated.aristas.filter(edge => {
    if (temporalMode && !activeTemporalEdgeIds.has(edge.Id_arista)) return false;
    const semantic = semanticByEdge.get(edge.Id_arista);
    return edge.Source === "investigator"
      ? semantic?.Expandir === "1" || edge.Capa === "access"
      : semantic?.Expandir === "1";
  });
  const predecessors = new Map();
  effective.forEach(edge => {
    if (!predecessors.has(edge.Target)) predecessors.set(edge.Target, []);
    predecessors.get(edge.Target).push(edge.Source);
  });
  const paths = [];
  function walk(current, reversed) {
    if (current === "investigator") {
      paths.push(["investigator", ...reversed]);
      return;
    }
    const previous = predecessors.get(current) || [];
    if (!previous.length || reversed.length > 12) return;
    previous.forEach(source => walk(source, [current, ...reversed]));
  }
  walk(targetId, []);
  const ordered = paths
    .map(path => path.filter((id, index, arr) => arr.indexOf(id) === index))
    .filter(path => path[0] === "investigator" && path[path.length - 1] === targetId)
    .filter((path, index, arr) => arr.findIndex(other =>
      other.join("|") === path.join("|")) === index);
  return ordered.slice(0, 8);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

load().catch(error => {
  console.error(error);
  document.body.dataset.loadError = error.message;
});
/* D.4 — presentation layer, no model or map geometry changes. */
function installCartographyDocumentation(content) {
  const dialog = document.createElement("dialog");
  dialog.id = "cartografia-doc";
  dialog.setAttribute("aria-labelledby", "cartografia-doc-title");
  dialog.innerHTML = `
    <div class="cartografia-doc-bar">
      <h2 id="cartografia-doc-title"></h2>
      <button type="button" class="cartografia-doc-close">Cerrar</button>
    </div>
    <div class="cartografia-doc-layout">
      <nav aria-label="Apartados de Sobre la cartografía"></nav>
      <article tabindex="0" aria-labelledby="cartografia-doc-section"></article>
    </div>`;
  dialog.querySelector("h2").textContent = content.titulo;
  const close = dialog.querySelector(".cartografia-doc-close");
  const navigation = dialog.querySelector("nav");
  const article = dialog.querySelector("article");
  const addText = (tag, text, parent) => {
    const element = document.createElement(tag);
    element.textContent = text;
    parent.append(element);
    return element;
  };
  const showSection = index => {
    const section = content.apartados[index];
    navigation.querySelectorAll("button").forEach((button, i) => {
      if (i === index) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
    article.replaceChildren();
    if (index === 0) addText("p", content.subtitulo, article).className = "cartografia-doc-subtitle";
    addText("h3", section.titulo, article).id = "cartografia-doc-section";
    for (const block of section.bloques) {
      const row = addText(block.tipo === "subtitulo" ? "h4" : "p", null, article);
      if (block.referencia) {
        row.id = `bibliografia-${block.referencia}`;
        row.tabIndex = -1;
      }
      for (const part of block.partes || [block.texto]) {
        if (typeof part === "string") {
          row.append(part);
        } else if (part.ref || part.url) {
          const link = addText("a", part.texto, row);
          link.href = part.ref ? `#bibliografia-${part.ref}` : part.url;
          if (part.ref) link.dataset.reference = part.ref;
        } else {
          addText(part.estilo === "strong" ? "strong" : "em", part.texto, row);
        }
      }
    }
    article.scrollTop = 0;
  };
  article.addEventListener("click", event => {
    const link = event.target.closest("a[data-reference]");
    if (!link) return;
    event.preventDefault();
    showSection(content.apartados.findIndex(section => section.id === "bibliografia"));
    const entry = document.getElementById(`bibliografia-${link.dataset.reference}`);
    entry.scrollIntoView({block: "start"});
    entry.focus({preventScroll: true});
  });
  content.apartados.forEach((section, index) => {
    const button = addText("button", section.titulo, navigation);
    button.type = "button";
    button.addEventListener("click", () => showSection(index));
  });
  showSection(0);
  document.body.append(dialog);

  const opener = document.createElement("button");
  opener.type = "button";
  opener.id = "cartografia-doc-open";
  opener.setAttribute("aria-haspopup", "dialog");
  opener.setAttribute("aria-controls", dialog.id);
  opener.innerHTML = '<span class="cartografia-doc-icon" aria-hidden="true">i</span><span class="cartografia-doc-label">Sobre la cartografía</span>';
  opener.addEventListener("click", () => {
    stopTemporalPlayback();
    document.querySelector("#edge-tooltip")?.setAttribute("hidden", "");
    dialog.showModal();
    close.focus({preventScroll: true});
  });
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("keydown", event => {
    if (event.key === "Escape") event.stopPropagation();
  });
  dialog.addEventListener("close", () => opener.focus({preventScroll: true}));
  return opener;
}

function installPresentationControls() {
  const header = document.querySelector("header");
  const title = header.querySelector("strong");
  const modeSelect = document.querySelector("#display-mode");
  const modeLabel = header.querySelector('label[for="display-mode"]');
  const modes = document.createElement("div");
  modes.className = "presentation-modes";
  modes.setAttribute("role", "group");
  modes.setAttribute("aria-label", "Modalidad de visualización");
  for (const [value, text] of [["panorama","Panorámica"],["temporal","Evolución temporal"]]) {
    const button = document.createElement("button");
    button.type = "button"; button.dataset.displayChoice = value; button.textContent = text;
    button.setAttribute("aria-pressed", String(modeSelect.value === value));
    button.addEventListener("click", () => { modeSelect.value = value; modeSelect.dispatchEvent(new Event("change")); });
    modes.appendChild(button);
  }
  modeSelect.hidden = true; modeLabel.hidden = true;
  const primary = document.createElement("div"); primary.className="presentation-primary";
  header.prepend(primary);
  const heading = document.createElement("div");
  heading.className = "cartografia-heading";
  heading.append(title, installCartographyDocumentation(cartographyDocumentation));
  primary.append(heading, modes);
  primary.append(document.querySelector("#theme-light"));
  const tools = document.createElement("div"); tools.className="presentation-tools";
  header.insertBefore(tools, header.querySelector("#mode-control"));
  const zoom = document.createElement("div"); zoom.className="presentation-zoom";
  zoom.setAttribute("role","group"); zoom.setAttribute("aria-label","Zoom de la cartografía");
  zoom.innerHTML='<button type="button" id="zoom-minus" aria-label="Alejar">−</button><input id="zoom-range" type="range" min="100" max="700" step="5" value="100" aria-label="Nivel de zoom"><button type="button" id="zoom-plus" aria-label="Acercar">+</button><output id="zoom-percent" for="zoom-range">100%</output>';
  document.querySelector("#zoom").hidden = true;
  tools.append(zoom, document.querySelector("#fit"),document.querySelector("#reset"),document.querySelector("#all"));
  const explorer = document.querySelector("#mode-control");
  const filters = document.createElement("details"); filters.className="presentation-filters";
  filters.innerHTML='<summary>Filtros de exploración</summary><div class="presentation-settings-content"></div>';
  for (const id of ["only-intersections","show-alternatives","show-terminal-options","show-references","show-context"]) filters.querySelector("div").append(document.querySelector(`#${id}`).closest("label"));
  explorer.append(filters); tools.append(explorer);
  header.querySelector("small")?.setAttribute("hidden", "");
  const slider = document.querySelector("#zoom-range");
  slider.addEventListener("input",()=> setPresentationZoom(Number(slider.value)));
  document.querySelector("#zoom-minus").addEventListener("click",()=>setPresentationZoom(100*zoomFitWidth()/viewBox[2]/1.25));
  document.querySelector("#zoom-plus").addEventListener("click",()=>setPresentationZoom(100*zoomFitWidth()/viewBox[2]*1.25));
  fitFullView();
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    closeDetail(true);
  });
}
function zoomFitWidth() {
  return temporalMode ? TEMPORAL_VIEWBOX[2] : 1980;
}

function setPresentationZoom(percent) {
  const value=Math.max(100,Math.min(700,percent));
  if(value===100){fitFullView();return;}
  const [x,y,w,h]=viewBox, next=100*zoomFitWidth()/value, f=next/w;
  viewBox=[x+(w-next)/2,y+(h-h*f)/2,next,h*f]; applyViewBox();
}
function syncPresentationZoom(){
  const slider=document.querySelector("#zoom-range"); if(!slider)return;
  const value=Math.max(100,Math.round(100*zoomFitWidth()/viewBox[2]));
  slider.value=String(Math.min(700,value));
  document.querySelector("#zoom-percent").textContent=`${value}%`;
}
