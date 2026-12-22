# CONFERE LOTERIAS — Plano da base histórica

Documento técnico da etapa de construção da base de resultados. Esta é uma especificação de trabalho; não representa uma base já carregada nem uma integração já validada.

## Objetivo

Receber os dados do recibo por QR Code, identificar modalidade e número do concurso e localizar o resultado correspondente. A comparação das apostas só será liberada quando o recibo tiver sido interpretado e o resultado tiver sido validado.

## Fonte primária

- Portal oficial: https://loterias.caixa.gov.br/
- A CAIXA informa no Manual de Produtos que o portal permite consultar concursos anteriores e acessar a opção “Download de Resultados”. Referência: Manual de Produtos Loterias CAIXA, versão 18, agosto de 2025, seção 18.1.3.1.
- O portal também expõe respostas JSON por concurso em um serviço utilizado pelo próprio portal: https://servicebus2.caixa.gov.br/portaldeloterias/api/

**Ressalva:** esse serviço não é uma API pública formalmente documentada. Endpoints, parâmetros, proteção contra requisições automatizadas, cabeçalhos e formato podem mudar. A aplicação não deve depender de chamadas diretas do navegador ao serviço, nem tratar uma resposta isolada como prova suficiente de integridade.

## Estratégia de ingestão

1. Fazer uma carga histórica inicial por modalidade, priorizando os arquivos de “Download de Resultados” disponibilizados no portal oficial.
2. Investigar e validar o formato dos arquivos de download para cada modalidade; não presumir que todas usam o mesmo layout.
3. Usar o serviço JSON do portal como mecanismo auxiliar para buscar concursos individuais e atualizar os concursos recentes, após validar o comportamento real.
4. Normalizar os dados em registros independentes por modalidade e concurso, preservando também o payload original e a data/hora da coleta.
5. Validar continuidade dos números de concurso, datas, campos obrigatórios, quantidade e domínio dos números sorteados e consistência das faixas de premiação.
6. Marcar cada registro com origem, momento da coleta e estado de validação. Em caso de divergência entre fontes, bloquear a conferência automática e sinalizar revisão.
7. Atualizar a base após novos sorteios, sem apagar o histórico anterior. Registrar alterações e falhas de atualização.

## Modalidades previstas

| Modalidade | Identificador técnico candidato | Observação |
|---|---|---|
| Mega-Sena | megasena | Dezenas e faixas de 6, 5 e 4 acertos |
| Lotofácil | lotofacil | Dezenas e faixas de 15 a 11 acertos |
| Quina | quina | Dezenas e faixas de 5 a 2 acertos |
| Lotomania | lotomania | Dezenas, inclusive regra de zero acerto |
| Dupla Sena | duplasena | Dois sorteios no mesmo concurso |
| Timemania | timemania | Dezenas e Time do Coração |
| Dia de Sorte | diadesorte | Dezenas e Mês da Sorte |
| +Milionária | maismilionaria | Dezenas e trevos; regras próprias |
| Super Sete | supersete | Colunas; não tratar como dezenas simples |
| Loteca | loteca | Prognósticos/resultados por partida; não é comparação de dezenas |
| Loteria Federal | federal | Bilhetes/prêmios; não é comparação de dezenas |

Os identificadores acima são candidatos técnicos encontrados em implementações que consomem o serviço do portal. Devem ser confirmados contra o portal e os arquivos oficiais antes de serem usados em produção.

## Modelo normalizado proposto

Cada concurso deverá conter, no mínimo:

- `modalidade`: identificador interno estável;
- `numero_concurso`: inteiro;
- `data_sorteio`: data oficial;
- `resultado`: estrutura específica da modalidade, sem forçar todos os jogos a um array genérico;
- `premiacao`: faixas, quantidade de ganhadores e valores, quando publicados;
- `fonte`: URL ou identificação do arquivo oficial;
- `coletado_em`: timestamp ISO 8601;
- `validacao`: estado, verificações realizadas e eventuais alertas;
- `payload_original`: referência ao dado bruto preservado.

A chave lógica será `modalidade + numero_concurso`. Resultados de modalidades diferentes nunca poderão ser cruzados apenas pelo número do concurso.

## Regras de segurança da conferência

- Conferir o concurso indicado no recibo, não apenas o concurso mais recente.
- Não inferir modalidade, concurso ou apostas quando o QR Code estiver incompleto ou ambíguo.
- Não declarar prêmio com base somente na quantidade de acertos: aplicar as regras oficiais específicas da modalidade e do concurso.
- Separar “resultado encontrado”, “aposta interpretada” e “premiação calculada”.
- Se a leitura do recibo ou a base histórica não passar na validação, apresentar “não foi possível confirmar” em vez de presumir resultado.
- Exibir aviso de que o aplicativo é independente e não substitui a conferência oficial da CAIXA.

## Etapas de implementação

1. Validar amostras reais de download histórico e JSON para as 11 modalidades.
2. Implementar um coletor de dados fora do navegador, com controle de ritmo, repetição segura e logs.
3. Criar arquivos de dados versionados e um manifesto com último concurso validado por modalidade.
4. Implementar testes automatizados de integridade e continuidade.
5. Implementar regras de premiação por modalidade, com casos de teste baseados em concursos oficiais.
6. Só então integrar a leitura de QR Code e a conferência ponta a ponta.

## Estado atual

A aplicação V1.0 ainda é uma PWA estática, com armazenamento local de registros digitados e leitura experimental de QR Code. Ela ainda não possui base histórica, coletor, interpretação validada de recibos ou motor completo de premiação. Este documento registra a arquitetura da próxima etapa sem alterar o funcionamento atual.
