# Mega-Sena — especificação da primeira base histórica

## Escopo

Primeira modalidade a ser integrada ao CONFERE LOTERIAS. O objetivo é armazenar um registro por concurso da Mega-Sena e permitir localizar um resultado por número do concurso, sem digitação de dezenas pelo usuário.

## Fonte oficial e referência

- Página oficial da modalidade: https://loterias.caixa.gov.br/Paginas/Mega-Sena.aspx
- Serviço JSON utilizado pelo portal: https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena
- Manual de Produtos Loterias CAIXA: https://www.caixa.gov.br/Downloads/loterias-manual-de-produtos/MANUAL_DE_PRODUTOS_v18.pdf

A página oficial oferece a opção “Download de resultados” e consulta por número de concurso. O manual define o universo de 01 a 60, seis números sorteados e as faixas de 6, 5 e 4 acertos.

O serviço JSON acima é observado no portal, mas não possui contrato público formal conhecido. Sua disponibilidade e formato precisam ser testados no ambiente de coleta. Não é considerado uma API garantida.

## Estrutura de dados da Mega-Sena

Cada registro normalizado deverá conter:

- `modalidade`: `megasena`
- `concurso`: inteiro positivo
- `data_sorteio`: data ISO `YYYY-MM-DD`
- `dezenas`: exatamente seis strings de dois dígitos, únicas, de `01` a `60`, ordenadas numericamente para apresentação
- `dezenas_ordem_sorteio`: sequência original, se a fonte disponibilizar
- `acumulou`: booleano ou nulo se não publicado
- `arrecadacao_total`: número ou nulo
- `estimativa_premio`: campos numéricos opcionais
- `premiacao`: estrutura com faixas sena, quina e quadra, incluindo quantidade de ganhadores e valor por aposta, quando publicados
- `fonte_url`: origem específica da coleta
- `coletado_em`: timestamp ISO 8601
- `status_validacao`: `validado`, `pendente` ou `divergente`
- `observacoes_validacao`: lista de alertas

A chave única será `megasena:<concurso>`.

## Validações obrigatórias

1. Concurso é inteiro positivo.
2. A data existe e pode ser interpretada.
3. Existem exatamente seis dezenas distintas.
4. Cada dezena é um inteiro entre 1 e 60.
5. Não há repetição de concurso.
6. A sequência histórica não tem lacunas silenciosas. Se houver concurso ausente, registrar a lacuna e não marcar a base como completa.
7. Conferir concursos de amostra diretamente na página oficial da CAIXA.
8. Se houver divergência entre download histórico e consulta individual, marcar o registro como divergente e bloquear a conferência automática até revisão.
9. Campos de premiação ausentes permanecem nulos; nunca converter ausência em zero.
10. Preservar arquivo/payload bruto e metadados da importação para auditoria.

## Motor de conferência

Para cada aposta lida do recibo:
- validar de 6 a 20 números únicos entre 01 e 60;
- localizar somente o concurso indicado no recibo;
- calcular a interseção entre dezenas apostadas e sorteadas;
- classificar a maior faixa obtida: 6 = Sena, 5 = Quina, 4 = Quadra, menos de 4 = sem premiação;
- para apostas múltiplas, calcular a quantidade de combinações premiadas de cada faixa segundo a tabela oficial e aplicar as regras oficiais do concurso;
- apresentar quantidade de acertos e faixa. Só apresentar valor financeiro quando os dados oficiais de rateio daquele concurso estiverem presentes e validados.

A aplicação não deve declarar prêmio oficial nem substituir o recibo ou a conferência da CAIXA.

## Situação da implementação

**Ainda não há arquivo histórico importado nesta etapa.** A tentativa de abrir diretamente o endpoint JSON da CAIXA pelo leitor web não foi concluída, pois o serviço não respondeu por esse meio. Isso não prova que o serviço esteja fora do ar; significa apenas que precisamos testar a coleta por um cliente HTTP apropriado ou obter o arquivo oficial de download.

## Critério para declarar a base pronta

A base Mega-Sena só será marcada como pronta quando:
- houver arquivo de origem identificado;
- todos os concursos do intervalo importado estiverem presentes ou lacunas explicitamente documentadas;
- todas as linhas passarem nas validações estruturais;
- uma amostra distribuída entre início, meio, concursos recentes e concursos especiais for comparada com a CAIXA;
- a versão do arquivo e a data de coleta estiverem registradas.


## Fontes adicionais identificadas na pesquisa

- A página oficial da Mega-Sena contém a seção “Download de resultados”, descrita pela própria CAIXA como acesso aos resultados de todos os sorteios já realizados: https://loterias.caixa.gov.br/Paginas/Mega-Sena.aspx
- O Manual de Produtos CAIXA, versão 19 (março de 2026), confirma que o portal permite consultar concursos anteriores e acessar “Download de Resultados”. Também descreve as informações específicas da Mega-Sena. https://www.caixa.gov.br/Downloads/loterias-manual-de-produtos/MANUAL_DE_PRODUTOS_v19.pdf
- Foi localizado um dataset independente com CSV/JSON e hash publicado, que declara cobrir concursos 1 a 3.099 até 15/12/2026: https://valorfinal.com.br/dados/loteria-megasena. Ele pode ser usado somente como fonte secundária de comparação e teste de integridade, nunca como substituto da fonte CAIXA. O próprio dataset informa que não contém rateio nem ganhadores.
- Também foi localizado um repositório público com planilha histórica XLSX: https://github.com/AlceuPantoni/loterrrias. É igualmente uma referência secundária, sujeita a conferência contra a CAIXA.

## Atualização da estratégia de validação

A carga inicial deve partir do download histórico oferecido pela página oficial da CAIXA. Fontes independentes podem ajudar a detectar divergências e testar o parser, mas nenhum registro será marcado como validado apenas por coincidir com uma base de terceiros. O arquivo oficial e sua forma de extração ainda precisam ser obtidos e inspecionados em ambiente de coleta; a pesquisa web confirmou a existência do recurso, mas não forneceu diretamente o arquivo binário/HTML para importação automatizada.
