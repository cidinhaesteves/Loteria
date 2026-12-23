/* Motor de conferência Mega-Sena.
 * Recebe a base normalizada em JSON e não depende de bibliotecas externas.
 */
export function normalizarDezenas(valores) {
  if (!Array.isArray(valores) || valores.length !== 6) {
    throw new Error("Informe exatamente seis dezenas.");
  }
  const dezenas = valores.map((valor) => {
    const n = Number(String(valor).trim());
    if (!Number.isInteger(n) || n < 1 || n > 60) {
      throw new Error("Cada dezena deve ser um número inteiro entre 01 e 60.");
    }
    return n;
  });
  if (new Set(dezenas).size !== 6) {
    throw new Error("As seis dezenas precisam ser diferentes.");
  }
  return dezenas.sort((a, b) => a - b);
}

export function conferirAposta(aposta, historico) {
  const escolhidas = new Set(normalizarDezenas(aposta));
  if (!historico || !Array.isArray(historico.concursos)) {
    throw new Error("A base histórica da Mega-Sena não foi carregada corretamente.");
  }

  const resultados = [];
  for (const concurso of historico.concursos) {
    const sorteadas = normalizarDezenas(concurso.dezenas);
    const acertos = sorteadas.filter((dezena) => escolhidas.has(dezena)).length;
    if (acertos >= 4) {
      resultados.push({
        concurso: Number(concurso.concurso),
        data_sorteio: concurso.data_sorteio,
        acertos,
        dezenas_acertadas: sorteadas.filter((dezena) => escolhidas.has(dezena))
          .map((dezena) => String(dezena).padStart(2, "0"))
      });
    }
  }

  resultados.sort((a, b) => b.concurso - a.concurso);
  return {
    aposta: [...escolhidas].sort((a, b) => a - b).map((n) => String(n).padStart(2, "0")),
    total_concursos_analisados: historico.concursos.length,
    quadras: resultados.filter((r) => r.acertos === 4).length,
    quinas: resultados.filter((r) => r.acertos === 5).length,
    senas: resultados.filter((r) => r.acertos === 6).length,
    premiacoes: resultados
  };
}

export async function carregarHistoricoMegaSena(url = "./data/megasena/historico.json") {
  const resposta = await fetch(url, { cache: "no-cache" });
  if (!resposta.ok) {
    throw new Error("Histórico da Mega-Sena indisponível (HTTP " + resposta.status + ").");
  }
  const historico = await resposta.json();
  if (historico.modalidade !== "megasena" || !Array.isArray(historico.concursos)) {
    throw new Error("O arquivo encontrado não corresponde ao histórico esperado da Mega-Sena.");
  }
  return historico;
}
