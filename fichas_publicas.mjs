const response = await fetch(new URL("./contenidos_editoriales.json", import.meta.url));
if (!response.ok) throw new Error("No se pudieron cargar los contenidos editoriales públicos.");
const editorial = await response.json();

export function descripcionEditorialArista(edge) {
  return editorial.relaciones[edge.Id_arista]?.map(part => typeof part === "string" ? part : part.texto).join("");
}

const PROVENANCE = "La información procede del trabajo etnográfico. Las fuentes originales se mantienen bajo reserva.";

const ROLE = {
  researcher: "Investigador", g1: "Informante del grupo principal",
  comparative: "Caso comparativo", expert: "Participación experta",
  bridge: "Papel de mediación", prospect: "Referencia para un posible contacto",
};

const GENERIC = /^(?:no registrad[oa]|sin adscripción adicional|estado documentado \(detalle reservado\)|territorio no publicado|posición metodológica documentada|grupo de investigación \(detalle reservado\)|subred documentada)$/i;
const DUPLICATE_ROLES = /^(?:persona|institución|evento|empresa|investigador|referencia futura)$/i;
const EDIT = {
  "Entrevista no realizada / vía cerrada en esta estancia": "La entrevista no llegó a realizarse durante esta estancia.",
  "Vía cerrada": "La vía de acceso se cerró.",
  "Vía cerrada sin resultados": "La vía de acceso se cerró sin resultados.",
  "Descartado por investigador": "El investigador decidió dejar de explorar esta vía.",
  "Descartado": "Esta vía se dejó de explorar.",
  "Canales fallidos": "Las vías de contacto no dieron resultado.",
  "Canal fallido": "Esta vía de contacto no dio resultado.",
  "Referencia no activada": "La referencia no se convirtió en una gestión de contacto.",
  "No contactado": "No se estableció contacto.",
  "No concretado": "La gestión no llegó a concretarse.",
  "No concretada": "La gestión no llegó a concretarse.",
  "No realizada": "La acción prevista no se realizó.",
  "Mediación en contacto": "Intervino en una gestión de contacto.",
  "Sin resultados": "La gestión no dio resultado.",
  "Seguimiento enero 2027": "El seguimiento quedó previsto para enero de 2027.",
  "Seguimiento enero": "El seguimiento quedó previsto para enero.",
  "Contacto facilitado; seguimiento enero": "Se facilitaron datos de contacto. Quedó previsto un seguimiento en enero.",
  "Mediador/a; no entrevista propia": "Participó en la mediación y no tuvo una entrevista propia.",
  "Mediadora; no entrevista propia": "Participó en la mediación y no tuvo una entrevista propia.",
  "Mediadora; no entrevistada": "Participó en la mediación y no fue entrevistada.",
  "Mediador; sin entrevista": "Participó en la mediación y no fue entrevistado.",
};

const KIND = {
  family: "un vínculo familiar o de pareja",
  event: "una participación o vinculación con la actividad",
  institution: "un vínculo institucional cuya naturaleza puede variar",
  historical: "un vínculo histórico, sin que conste una afiliación actual",
  professional: "un vínculo profesional",
  social: "un vínculo personal",
  attempt: "un intento de contacto",
  interview: "una entrevista etnográfica",
  followup: "un seguimiento",
  reference: "una referencia",
  bridge: "un vínculo de mediación o interlocución",
  access: "una vía de acceso",
  documental: "un vínculo relacionado con la consulta documental",
};

const EVIDENCE = {
  "Participación o lugar de actividad": "una participación o vinculación con el lugar de la actividad",
  "Vinculación institucional documentada (no necesariamente afiliación)": "un vínculo institucional de carácter no especificado",
  "Mediación o interlocución efectiva": "una mediación o interlocución efectiva",
  "Mediación efectiva compartida": "una mediación efectiva compartida",
  "Mediación efectiva": "una mediación efectiva",
  "Intento de mediación sin resultado": "un intento de mediación sin resultado",
  "Solicitud de mediación": "una solicitud de mediación",
  "Referencia contextual": "una referencia de contexto",
  "Mención sin facilitar contacto": "una mención sin que se facilitara el contacto",
  "Recomendación sin facilitación": "una recomendación sin que se facilitara el contacto",
  "Referencia sin concertación": "una referencia sin que se concertara un encuentro",
  "Referencia no contactada": "una referencia sin contacto establecido",
  "Referencia futura": "una referencia para un posible contacto",
  "Recomendación seguida de contacto directo": "una recomendación seguida de un contacto directo",
  "Acceso directo tras recomendación": "un contacto directo posterior a una recomendación",
  "Referencia seguida de participación": "una referencia seguida de participación, sin mediación acreditada",
  "Referencia y aviso previo sin concertación": "una referencia y un aviso previo, sin que se concertara un encuentro",
  "Referencia al taller, no facilitación de contacto": "una referencia al taller, sin que se facilitara el contacto",
  "Comunicación previa no expansiva": "una comunicación previa",
  "Acceso directo": "un contacto directo",
  "Facilitación de WhatsApp no exclusiva": "una facilitación de contacto por WhatsApp de atribución no exclusiva",
  "Facilitación de WhatsApp no utilizado": "una facilitación de contacto por WhatsApp que quedó sin utilizar",
  "Facilitación seguida de correo": "una facilitación de contacto seguida de un correo",
  "Facilitación de asistencia a actividad": "una facilitación de asistencia a una actividad",
  "Activación del contacto por el investigador": "una iniciativa de contacto del investigador",
  "Encuentro espontáneo": "un encuentro espontáneo",
  "Encuentro espontáneo en actividad": "un encuentro espontáneo durante una actividad",
  "Encuentro en entrevista ajena": "un encuentro durante la entrevista de otra persona",
  "Encuentro directo en taller": "un encuentro en un taller",
  "Encuentro contextual": "un encuentro vinculado al contexto de la investigación",
  "Encuentro institucional": "un encuentro en un contexto institucional",
  "Encuentro institucional; ruta documentada": "un encuentro en un contexto institucional",
  "Encuentro presencial; ruta institucional documentada": "un encuentro presencial por una vía institucional",
  "Contacto interpersonal; ruta institucional documentada": "un contacto personal por una vía institucional",
  "Contacto académico establecido sin encuentro": "un contacto académico sin encuentro presencial",
  "Contacto académico establecido y saludo breve": "un contacto académico con un saludo breve",
  "Contacto académico establecido y encuentro breve": "un contacto académico con un encuentro breve",
  "Contacto directo por Instagram y WhatsApp": "un contacto directo por Instagram y WhatsApp",
  "Contacto facilitado; seguimiento enero": "una facilitación de contacto con seguimiento previsto para enero",
  "Conversaciones familiares informales": "conversaciones familiares informales",
  "Encuentro radiofónico": "un encuentro radiofónico",
  "Reenvío confirmado sin respuesta del destinatario": "un reenvío confirmado, sin respuesta de la persona destinataria",
  "Respuesta institucional": "una respuesta institucional",
  "Respuesta al correo institucional": "una respuesta al correo institucional",
  "Interlocución establecida sin encuentro": "una comunicación sin encuentro presencial",
  "Respuesta administrativa sin continuidad": "una respuesta administrativa que no tuvo continuidad",
  "Interlocución escrita sin visita": "una comunicación por escrito, sin visita",
  "Derivación documental por competencias": "una remisión a la entidad competente para una consulta documental",
  "Interlocución documental": "una comunicación relativa a una consulta documental",
  "Gestión de acceso documental pendiente": "una solicitud de acceso documental aún pendiente",
  "Reserva documental futura": "una reserva para una futura consulta documental",
  "Información contextual a petición": "información de contexto facilitada a petición",
  "Vinculación investigadora/documental": "un vínculo de investigación y consulta documental",
  "Seguimiento pendiente": "un seguimiento pendiente",
};

const NODE_STATE = {
  identificado: "Identificación en el registro", referido: "Referencia documentada",
  intento: "Intento de contacto", contacto: "Contacto establecido",
  encuentro: "Encuentro documentado", entrevista: "Entrevista realizada",
};

const PRECISION = {
  intervalo: "La fecha corresponde al límite de un intervalo.",
  hasta: "La fecha marca un límite de evidencia.",
  preexistente: "El vínculo ya existía al comenzar el registro.",
  desconocida: "La fecha precisa se desconoce.",
};

function sentence(value) {
  const clean = value?.trim().replace(/\s*;\s*/g, ". ");
  if (!clean || GENERIC.test(clean)) return "";
  const edited = EDIT[value] || clean.replace(/([.!?] )([a-záéíóú])/g, (_, stop, char) => stop + char.toUpperCase());
  return /[.!?]$/.test(edited) ? edited : edited + ".";
}

function element(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

function section(root, name, content) {
  if (content.childElementCount === 0 && !content.textContent) return;
  const wrapper = element("section");
  wrapper.append(element("h3", name), content);
  root.appendChild(wrapper);
}

function list(items, tag = "ul") {
  const result = element(tag);
  items.forEach(item => {
    const row = element("li");
    row.append(item);
    result.append(row);
  });
  return result;
}

function labelForRelation(edge, projected) {
  if (projected?.visita) return "una visita documentada";
  if (projected?.estado === "intento") return "un intento de contacto";
  if (projected?.estado === "referencia") return "una referencia";
  if (projected?.estado === "indirecto") return "una gestión de acceso indirecto";
  if (projected?.estado === "mediacion") return "una mediación";
  if (projected?.estado === "contacto") return "un contacto";
  if (projected?.estado === "encuentro") return "un encuentro";
  if (projected?.estado === "entrevista") return "una entrevista etnográfica";
  if (projected && ["access", "attempt", "bridge", "documental", "followup", "interview", "reference"].includes(edge.Capa)) {
    return "un vínculo registrado";
  }
  if (edge.Capa === "historical" && /histórico\/familiar/i.test(edge.Estado || "")) {
    return "un vínculo histórico o familiar, sin que conste una afiliación actual";
  }
  if (edge.Capa === "attempt" && edge.Relacion === "Acceso directo") return "una gestión de contacto directo";
  return EVIDENCE[edge.Relacion] || KIND[edge.Capa] || "un vínculo documentado";
}

function relationPhrase(edge, projected, hasWarning, actorLink) {
  const relation = labelForRelation(edge, projected);
  const fragments = document.createDocumentFragment();
  if (edge.Type === "Directed") {
    if (edge.Capa === "interview" && projected.estado === "entrevista") {
      fragments.append(actorLink(edge.Source), " realizó una entrevista etnográfica a ", actorLink(edge.Target), ".");
    } else {
      fragments.append("Se documenta " + relation + " de ", actorLink(edge.Source), " hacia ", actorLink(edge.Target), ".");
    }
  } else {
    fragments.append("Se documenta " + relation + " entre ", actorLink(edge.Source), " y ", actorLink(edge.Target), ".");
  }

  let state = "";
  if (projected.seguimiento === "seguimiento_sin_respuesta") state = "El seguimiento quedó sin respuesta.";
  else if (projected.seguimiento === "suspendido") state = "El seguimiento quedó suspendido.";
  else if (projected.seguimiento === "registrado") state = "Consta seguimiento.";
  const qualifier = [state, PRECISION[projected.precision], hasWarning ? "La evidencia requiere cautela." : ""].filter(Boolean).join(" ");
  if (qualifier) fragments.append(" " + qualifier);
  return fragments;
}

function editorialRelation(edge, actorLink) {
  const phrase = document.createDocumentFragment();
  for (const fragment of editorial.relaciones[edge.Id_arista]) {
    if (typeof fragment === "string") {
      phrase.append(fragment);
    } else {
      const link = actorLink(fragment.actor);
      if (typeof link === "string") phrase.append(fragment.texto);
      else {
        link.textContent = fragment.texto;
        phrase.append(link);
      }
    }
  }
  return phrase;
}

export function renderFichaPublica(root, {
  node, nodeData, model, selectNode, actions, paths, activeNodes, projectedNode, projectedEdges, date, alerts,
}) {
  root.replaceChildren();
  root.classList.add("ficha-publica");
  const id = node.Id;
  const active = other => nodeData[other] && (!activeNodes || activeNodes.has(other));
  const actorLink = other => {
    if (other === id) return node.Label;
    const link = element("button", nodeData[other].Label);
    link.type = "button";
    link.className = "ficha-actor";
    link.addEventListener("click", () => selectNode(other));
    return link;
  };

  root.append(element("h2", node.Label));
  const roleRows = model.roles_tabla.filter(row => row.Id_nodo === id);
  const roles = roleRows.map(row => row.Rol).filter(role => role && !DUPLICATE_ROLES.test(role) && !GENERIC.test(role))
    .filter(role => !role.includes(";") && role !== node.Estado_acceso && !/^Migración infantil$/i.test(role))
    .map(role => role.replace(/^G1(?:-MI)? · /, "").replace(/^Comparativo · /, "Caso comparativo · ")
      .replace(/^Complementario · experto\/nodo de red$/, "Participación experta complementaria"));
  const identity = [];
  if (node.Tipo === "researcher") identity.push(ROLE.researcher);
  else if (node.Clase_nodo !== "Persona" && node.Tipo !== "prospect") {
    identity.push(({Empresa: "Establecimiento", Evento: "Acontecimiento"})[node.Clase_nodo] || node.Clase_nodo);
  }
  identity.push(...roles);
  if (!roles.length && node.Tipo !== "researcher") {
    identity.push(ROLE[node.Tipo] || (node.Clase_nodo === "Persona" ? "Persona mencionada en el trabajo de campo" : ""));
  }
  if (node.Migracion_infantil === "True" && !identity.some(role => /migración infantil/i.test(role))) identity.push("Migración durante la infancia");
  section(root, "Identificación y papel en la investigación", list([...new Set(identity.filter(Boolean))]));

  const activity = [];
  if (projectedNode && node.Tipo !== "researcher") {
    const statuses = [projectedNode.visita ? "Visita realizada" : NODE_STATE[projectedNode.estado]];
    if (projectedNode.actividad_documentada) statuses.push("Actividad documentada");
    if (projectedNode.acceso_indirecto) statuses.push("Acceso indirecto");
    if (projectedNode.seguimiento === "suspension_entrevista") statuses.push("Seguimiento de entrevista suspendido");
    else if (projectedNode.seguimiento) statuses.push("Seguimiento documentado");
    if (projectedNode.preexistente) statuses.push("Vínculo preexistente");
    statuses.filter(Boolean).forEach(status => activity.push(sentence(status)));
    if (activity.length) activity.unshift("Situación documentada hasta el " +
      new Intl.DateTimeFormat("es-UY", {dateStyle: "long", timeZone: "UTC"}).format(new Date(date)) + ".");
  }
  const participation = document.createDocumentFragment();
  if (activity.length) participation.append(list(activity));
  if (date) {
    const label = element("small", "Perfil al cierre de esta edición");
    label.className = "ficha-perfil-cierre";
    participation.append(label);
  }
  const profile = element("p", editorial.perfiles[id]);
  profile.className = "ficha-perfil-editorial";
  participation.append(profile);
  section(root, "Participación en el campo", participation);
  section(root, "Acciones de exploración", actions);

  const chain = model.caminos[id];
  const via = paths.filter(path => path.every(active)).map(path => {
    const branch = document.createDocumentFragment();
    path.forEach((other, index) => {
      if (index) branch.append(" → ");
      branch.append(actorLink(other));
    });
    return branch;
  });
  const antecedents = activeNodes ? [] : [...new Set(chain?.antecedentes || [])].filter(active);
  section(root, "Vías de acceso", via.length ? list(via, "ol") : list(antecedents.map(actorLink)));
  const reached = projectedEdges && new Set([id]);
  if (reached && chain) {
    const branch = new Set(chain.aristas_descendientes);
    const outgoing = new Map();
    for (const edge of model.aristas) {
      if (!branch.has(edge.Id_arista) || !projectedEdges.has(edge.Id_arista)) continue;
      if (!outgoing.has(edge.Source)) outgoing.set(edge.Source, []);
      outgoing.get(edge.Source).push(edge.Target);
    }
    for (const source of reached) {
      for (const target of outgoing.get(source) || []) reached.add(target);
    }
  }
  const contacts = [...new Set(chain?.descendientes || [])].filter(other => active(other) && (!reached || reached.has(other)));
  section(root, "Contactos alcanzados a través de este actor", list(contacts.map(actorLink)));

  const seen = new Set();
  const relations = model.aristas.filter(edge =>
    (edge.Source === id || edge.Target === id) && (!projectedEdges || projectedEdges.has(edge.Id_arista)));
  const phrases = [];
  for (const edge of relations) {
    const warning = alerts.includes(edge.Id_arista) || projectedEdges?.get(edge.Id_arista)?.alerta;
    const phrase = projectedEdges
      ? relationPhrase(edge, projectedEdges.get(edge.Id_arista), warning, actorLink)
      : editorialRelation(edge, actorLink);
    if (seen.has(phrase.textContent)) continue;
    seen.add(phrase.textContent);
    phrases.push(phrase);
  }
  section(root, "Relaciones documentadas", list(phrases));

  const subnets = new Set(model.adscripciones_tabla.filter(row => row.Id_nodo === id).map(row => row.Id_subred));
  const areas = model.catalogo_subredes.filter(row => subnets.has(row.Id_subred) && row.Nombre && !GENERIC.test(row.Nombre));
  section(root, "Ámbitos relacionados", list([...new Set(areas.map(row => row.Nombre))]));
  const note = element("small", PROVENANCE);
  note.className = "ficha-procedencia";
  root.appendChild(note);
}
