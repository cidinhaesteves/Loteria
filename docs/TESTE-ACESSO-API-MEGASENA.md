# Teste de acesso à fonte da Mega-Sena

Data da verificação: 22/12/2026

## Objetivo

Confirmar o padrão de consulta dos resultados da Mega-Sena antes de iniciar a coleta histórica em massa.

## Padrões de endereço identificados

A documentação técnica comunitária consultada descreve dois formatos usados pelo serviço interno do Portal de Loterias da CAIXA:

- Último concurso: `https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena`
- Concurso específico: `https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena/{numero}`

Também foi localizada referência ao recurso de resultados por modalidade:

- `https://servicebus2.caixa.gov.br/portaldeloterias/api/resultados?modalidade=Mega-Sena`

Referências técnicas: repositórios públicos que documentam o consumo do serviço e discussão técnica no Stack Overflow em Português. Essas referências ajudam a identificar os endereços, mas não substituem a validação direta dos dados da CAIXA.

## O que foi efetivamente validado

- Concurso 1: consulta JSON específica realizada anteriormente com sucesso.
- O JSON do concurso 1 apresentou número, data, dezenas, situação de acumulação e rateio de premiação.
- O arquivo de amostra correspondente está em `data/megasena/concursos/0001.json`.

## O que ainda não foi validado

Nesta etapa, as tentativas de abrir diretamente pelo ambiente de pesquisa os endereços dos concursos 2 e 1500, o endereço do último concurso e o recurso de resultados por modalidade não retornaram o conteúdo JSON. Isso é uma limitação de acesso do ambiente de consulta usado nesta verificação; não prova que o serviço da CAIXA esteja fora do ar ou que os endereços sejam inválidos.

A referência pública mais recente localizada informa que o concurso regular 3099 foi realizado em 15/12/2026. Esse número é uma pista para orientar a próxima consulta, não uma confirmação obtida diretamente do endpoint da CAIXA.

## Decisão técnica

Não iniciar ainda a geração de milhares de arquivos individuais nem declarar a base histórica completa.

Próxima validação necessária:

1. Consultar diretamente o endpoint da CAIXA para um concurso antigo, um intermediário e o último concurso.
2. Comparar número do concurso, data, dezenas e rateio com a página oficial da CAIXA.
3. Verificar se o recurso de resultados por modalidade entrega um histórico completo ou apenas um conjunto limitado.
4. Só então definir a rotina de importação, tratamento de falhas, retentativas e validação de lacunas.

## Observação de arquitetura

O serviço JSON é um endpoint interno/não formalmente documentado como API pública estável. O projeto deve isolar a integração em um único módulo, prever falhas e permitir atualização da base sem depender da disponibilidade permanente desse endereço.

A aplicação publicada em GitHub Pages é estática. Não se deve presumir que o navegador poderá consultar esse serviço diretamente: políticas de CORS e restrições do navegador precisam ser testadas. Se houver bloqueio, a coleta deverá ocorrer em uma rotina de importação separada, e os resultados validados serão publicados como arquivos estáticos no repositório.
