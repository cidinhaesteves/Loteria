/* Motor de conferência Mega-Sena. */
export function normalizarDezenas(valores) {
  if (!Array.isArray(valores) || valores.length !== 6) throw new Error("Informe exatamente seis dezenas.");
  const dezenas = valores.map((valor) => {
    const n = Number(String(valor).trim());
    if (!Number.isInteger(n) || n < 1 || n > 60) throw new Error("Cada dezena deve ser um número inteiro entre 01 e 60.");
    return n;
  });
  if (new Set(dezenas).size !== 6) throw new Error("As seis dezenas precisam ser diferentes.");
  return dezenas.sort((a,b)=>a-b);
}

export function conferirAposta(aposta, historico) {
  const escolhidas = new Set(normalizarDezenas(aposta));
  if (!historico || !Array.isArray(historico.concursos)) throw new Error("A base histórica da Mega-Sena não foi carregada corretamente.");
  const resultados = [];
  for (const concurso of historico.concursos) {
    const sorteadas = normalizarDezenas(concurso.dezenas);
    const acertadas = sorteadas.filter(n=>escolhidas.has(n));
    if (acertadas.length >= 4) resultados.push({
      concurso:Number(concurso.concurso), data_sorteio:concurso.data_sorteio,
      acertos:acertadas.length, dezenas_acertadas:acertadas.map(n=>String(n).padStart(2,"0"))
    });
  }
  resultados.sort((a,b)=>b.concurso-a.concurso);
  return {
    aposta:[...escolhidas].sort((a,b)=>a-b).map(n=>String(n).padStart(2,"0")),
    total_concursos_analisados:historico.concursos.length,
    quadras:resultados.filter(r=>r.acertos===4).length,
    quinas:resultados.filter(r=>r.acertos===5).length,
    senas:resultados.filter(r=>r.acertos===6).length,
    premiacoes:resultados
  };
}

export async function carregarHistoricoMegaSena(manifestUrl="./data/megasena/manifest.json") {
  const response=await fetch(manifestUrl,{cache:"no-cache"});
  if(!response.ok) throw new Error("Manifesto do histórico indisponível (HTTP "+response.status+").");
  const manifest=await response.json();
  if(manifest.modalidade!=="megasena" || !Array.isArray(manifest.partes) || !manifest.partes.length) {
    throw new Error("Manifesto do histórico da Mega-Sena inválido.");
  }
  const base=new URL(manifestUrl,location.href);
  const responses=await Promise.all(manifest.partes.map(async part=>{
    const url=new URL(part,base);
    const r=await fetch(url,{cache:"force-cache"});
    if(!r.ok) throw new Error("Parte do histórico indisponível: "+url.pathname);
    return r.text();
  }));
  const historico=JSON.parse(responses.join("\n"));
  if(historico.modalidade!=="megasena" || !Array.isArray(historico.concursos)) throw new Error("Histórico concatenado inválido.");
  if(historico.concursos.length!==manifest.quantidade_concursos) throw new Error("Quantidade de concursos não confere com o manifesto.");
  return historico;
}
