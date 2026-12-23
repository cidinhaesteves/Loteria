# Motor de conferência Mega-Sena

Este módulo compara uma aposta de seis dezenas com todos os concursos presentes no arquivo histórico normalizado.

## Arquivo esperado

`data/megasena/historico.json`, com a estrutura:

- `modalidade`: `megasena`
- `concursos`: lista de concursos com `concurso`, `data_sorteio` e `dezenas`.

## Regras

- Valida exatamente seis dezenas distintas, de 01 a 60.
- Analisa todos os concursos disponíveis na base.
- Conta quadras (4), quinas (5) e senas (6).
- Retorna concursos premiados do mais recente para o mais antigo.
- Não estima valores de prêmio nem afirma que uma aposta foi registrada na CAIXA.

## Estado

O motor foi criado e possui testes unitários com uma base pequena de teste. A integração visual ao aplicativo depende da publicação do arquivo histórico completo em `data/megasena/historico.json`.
