const DAY = 86400000;

export const SERIES_RITMOS = {
  total: "Total de registros fechados",
  acceso: "Acceso, contactos y mediaciones",
  entrevistas: "Entrevistas",
  actividades: "Actividades, encuentros y visitas",
  seguimientos: "Seguimientos y reactivaciones",
  conocimiento: "Incorporación de conocimiento relacional",
};

const FOLLOW_UP = new Set(["reactivacion_contacto", "respuesta_seguimiento", "seguimiento_indirecto"]);
const ACCESS = new Set(["intento", "respuesta", "mediacion", "mediacion_intentada", "gestion"]);
const KNOWLEDGE = new Set(["identificacion", "referencia", "contexto"]);

function serieDelRegistro(tipo, categoria) {
  if (FOLLOW_UP.has(tipo) || categoria === "seguimiento" || categoria === "suspension") return "seguimientos";
  if (tipo === "participacion_o_vinculo_evento" || KNOWLEDGE.has(categoria)) return "conocimiento";
  if (ACCESS.has(categoria)) return "acceso";
  if (categoria === "actividad" || categoria === "encuentro") return "actividades";
  if (categoria === "entrevista") return "entrevistas";
  return null;
}

export function agregarRitmos(datos, reglas) {
  const inicio = Date.parse(datos.inicio);
  const corte = Date.parse(datos.corte);
  const primerLunes = inicio - ((new Date(inicio).getUTCDay() + 6) % 7) * DAY;
  const semanas = [];
  for (let lunes = primerLunes; lunes <= corte; lunes += 7 * DAY) {
    const domingo = lunes + 6 * DAY;
    semanas.push({
      desde: (Math.max(lunes, inicio) - inicio) / DAY,
      hasta: (Math.min(domingo, corte) - inicio) / DAY,
      incompleta: lunes < inicio || domingo > corte,
      series: Object.fromEntries(Object.keys(SERIES_RITMOS).map(serie => [serie, {exacta: 0, acotada: 0}])),
    });
  }
  for (const registro of datos.acontecimientos) {
    const excepcion = reglas.excepciones_evento[registro.id_evento];
    if (excepcion?.ocultar_temporal) continue;
    const {precision, tipo} = registro;
    const exacta = precision === "exacta";
    if (!exacta && precision !== "hasta" && precision !== "intervalo") continue;
    const fecha = Date.parse(registro.fecha_visual);
    if (!Number.isFinite(fecha) || fecha < inicio || fecha > corte) continue;
    const {series} = semanas[Math.floor((fecha - primerLunes) / (7 * DAY))];
    const campo = exacta ? "exacta" : "acotada";
    series.total[campo]++;
    const serie = serieDelRegistro(tipo, excepcion?.categoria ?? reglas.categorias[tipo]);
    if (serie) series[serie][campo]++;
  }
  return semanas;
}
