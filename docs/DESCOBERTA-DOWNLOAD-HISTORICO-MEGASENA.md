# Descoberta: download do histórico das Loterias CAIXA

Data da pesquisa: 22/12/2026

## Resultado principal

Foi identificado o endereço de download histórico usado pelo portal das Loterias CAIXA:

```
https://servicebus2.caixa.gov.br/portaldeloterias/api/resultados/download?modalidade=Mega-Sena
```

A documentação técnica do projeto independente Quantilica descreve que esse recurso entrega uma planilha XLSX histórica por modalidade, com todos os concursos desde o primeiro. O mesmo projeto descreve o formato e o uso do recurso de download. A página oficial da Mega-Sena também informa que disponibiliza o download de todos os resultados em ordem crescente.

Referências:
- Portal oficial CAIXA: https://loterias.caixa.gov.br/Paginas/Mega-Sena.aspx
- Documentação técnica: https://docs.quantilica.com/fontes/loterias/loterias-fetcher/dados/datasets/concursos/
- Descrição do coletor: https://docs.quantilica.com/fontes/loterias/loterias-fetcher/

## Limitação desta verificação

O endereço exato do download foi identificado na documentação técnica do coletor, mas a tentativa de abrir o arquivo XLSX diretamente pelo ambiente de pesquisa não conseguiu baixar o binário. Portanto, ainda não foi possível inspecionar o arquivo, contar linhas, validar cabeçalhos ou comparar concursos.

O endpoint de download não deve ser tratado como validado operacionalmente até que o arquivo seja efetivamente baixado e lido.

## Estrutura esperada e cuidados

Segundo a documentação técnica consultada:
- O arquivo histórico é XLSX, com cabeçalho na primeira linha.
- Uma linha representa um concurso.
- Datas aparecem como texto no padrão DD/MM/AAAA.
- Valores monetários podem aparecer como texto no padrão brasileiro, por exemplo R$1.234,56.
- O histórico inclui data, dezenas sorteadas, arrecadação e estimativa do prêmio seguinte, entre outros campos.
- O histórico de concursos e o JSON detalhado de cada concurso são fontes distintas.

Cuidados específicos:
- Dupla Sena possui dois sorteios no mesmo concurso; as doze dezenas precisam ser separadas em dois grupos de seis.
- Loteria Federal e Loteca não seguem a estrutura de dezenas numéricas simples das demais modalidades.
- A documentação informa que o parâmetro da modalidade Super Sete deve usar o nome "Super 7" no endpoint de download.
- Algumas modalidades possuem concursos especiais e regras de premiação próprias; não normalizar tudo como se fossem jogos iguais.

## Estratégia proposta para o CONFERE LOTERIAS

1. Usar a planilha histórica como fonte de carga inicial das dezenas e datas, após validar o arquivo real.
2. Manter o JSON detalhado por concurso como fonte complementar para rateio, ganhadores e dados especiais, quando necessários.
3. Validar amostras antigas, intermediárias e recentes contra o JSON individual da CAIXA e a página oficial.
4. Registrar lacunas, duplicidades e divergências; nunca preencher automaticamente dados ausentes.
5. Armazenar a data da coleta, URL de origem, hash SHA-256 e status de validação da base.
6. Não publicar a base como completa até confirmar sequência de concursos e consistência de todas as linhas.

## Status

- Endpoint de download identificado em documentação técnica: SIM.
- Endpoint acessível diretamente nesta sessão: NÃO CONFIRMADO.
- Arquivo XLSX efetivamente baixado e inspecionado: NÃO.
- Histórico Mega-Sena completo validado: NÃO.
- Amostra do concurso 1 existente no repositório: SIM.
