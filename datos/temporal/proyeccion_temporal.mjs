
export function proyectarFecha(datos, reglas, fecha) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha < datos.inicio || fecha > datos.corte) throw new RangeError('Fecha fuera del intervalo');
  const nodos = new Map(datos.nodos.filter(n=>n.fecha_aparicion && n.fecha_aparicion<=fecha).map(n=>[n.id_nodo,{id:n.id_nodo,precision:n.precision,estado:'identificado',entrevista:false,seguimiento:null}]));
  const excluidas=new Set(reglas.aristas_sin_activacion);
  const aristas=new Map(datos.aristas.filter(a=>a.fecha_aparicion && a.fecha_aparicion<=fecha && !excluidas.has(a.id_arista) && nodos.has(a.origen) && nodos.has(a.destino)).map(a=>[a.id_arista,{id:a.id_arista,origen:a.origen,destino:a.destino,precision:a.precision,estado:'contexto',alerta:reglas.aristas_con_alerta.includes(a.id_arista)}]));
  const rango={identificado:0,referido:1,intento:2,contacto:3,encuentro:4,entrevista:5};
  const elevar=(n,s)=>{if(n && (rango[s]??-1)>(rango[n.estado]??-1))n.estado=s;};
  const prioridad={contexto_inicial:0,identificacion:1,referencia:2,mediacion:3,mediacion_intentada:4,intento:5,gestion:6,respuesta:7,encuentro:8,entrevista:9,actividad:10,contexto:11,seguimiento:12,suspension:13,sin_fecha:14};
  const eventos=datos.acontecimientos.filter(e=>e.fecha_visual && e.fecha_visual<=fecha && !reglas.excepciones_evento[e.id_evento]?.ocultar_temporal).map(e=>({...e,categoria:reglas.excepciones_evento[e.id_evento]?.categoria??reglas.categorias[e.tipo]})).sort((a,b)=>a.fecha_visual.localeCompare(b.fecha_visual)||(prioridad[a.categoria]-prioridad[b.categoria])||((a.desempate_local ?? 0)-(b.desempate_local ?? 0))||a.id_evento.localeCompare(b.id_evento));
  for(const e of eventos){
    const a=aristas.get(e.id_arista); const c=e.categoria;

    const directo=e.origen==='investigator'?e.destino:e.destino==='investigator'?e.origen:null;
    const n=nodos.get(e.id_nodo||directo);
    const administrativa=['t-773f2b3c3aad','t-0185429bc20f'].includes(e.id_evento);
    if(a){
      if(c==='intento' && !['contacto','encuentro','entrevista'].includes(a.estado))a.estado='intento';
      if(c==='mediacion_intentada')a.estado='indirecto';
      if(c==='respuesta' && !administrativa && a.estado!=='entrevista')a.estado=directo?'contacto':'contexto';
      if(c==='encuentro' && a.estado!=='entrevista')a.estado=directo?'encuentro':'contexto';
      if(c==='entrevista')a.estado='entrevista';
      if(c==='mediacion' && !directo)a.estado='mediacion';
      if(c==='referencia' && a.estado==='contexto')a.estado='referencia';
      if(c==='suspension')a.seguimiento='suspendido';
      if(c==='seguimiento')a.seguimiento='registrado';
      if(c==='contexto_inicial')a.preexistente=true;
      if(administrativa)a.gestion='reenvio';
    }
    if(c==='contexto_inicial' && n)n.preexistente=true;
    if(c==='actividad' && n)n.actividad_documentada=true;
    if(c==='intento')elevar(n,'intento');
    if(c==='respuesta'&&!administrativa)elevar(n,'contacto');
    if(c==='encuentro')elevar(n,'encuentro');
    if(e.tipo==='visita_realizada'){
      if(a)a.visita=true;
      if(n)n.visita=true;
    }
    if(c==='entrevista'&&n){elevar(n,'entrevista');n.entrevista=true;}
    if(c==='mediacion'&&a)elevar(nodos.get(a.destino),'referido');
    if(c==='mediacion_intentada'&&n)n.acceso_indirecto=true;
    if(c==='seguimiento'&&n)n.seguimiento='registrado';
    if(c==='suspension'&&n)n.seguimiento='suspendido';
    const regla=reglas.excepciones_evento[e.id_evento];
    if(regla?.id_nodo_estado)elevar(nodos.get(regla.id_nodo_estado),regla.estado_nodo);
    if(c==='contexto_inicial'&&a){for(const id of [a.origen,a.destino])nodos.get(id).preexistente=true;}
  }
  for(const e of reglas.evidencia_corte)if(e.fecha<=fecha && aristas.has(e.id_arista))aristas.get(e.id_arista).seguimiento=e.estado;
  for(const e of reglas.notas_contexto)if(e.fecha<=fecha && nodos.has(e.id_nodo))nodos.get(e.id_nodo).seguimiento=e.tipo;

  const delDia=eventos.filter(e=>e.fecha_visual===fecha).map(({id_evento,id_arista,id_nodo,origen,destino,tipo,categoria,precision,fecha_desde,fecha_hasta,fuente})=>({id_evento,id_arista,id_nodo,origen,destino,tipo,categoria,precision,fecha_desde,fecha_hasta,fuente}));
  return {fecha,nodos:[...nodos.values()],aristas:[...aristas.values()],delDia,notasContextoDelDia:reglas.notas_contexto.filter(e=>e.fecha===fecha),evidenciaDelDia:reglas.evidencia_corte.filter(e=>e.fecha===fecha)};
}
