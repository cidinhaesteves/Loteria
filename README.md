# CONFERE LOTERIAS — V1.0

Aplicação web progressiva (PWA) para cadastrar apostas e realizar conferências informativas de dezenas.

## Estado desta versão
- Interface responsiva para celular e computador.
- Cadastro manual de apostas e armazenamento local no dispositivo.
- Leitura de QR Code quando o navegador oferece suporte à API BarcodeDetector.
- Comparação básica das dezenas informadas pelo usuário.

## Limitações importantes
Esta versão inicial ainda **não** consulta uma base histórica oficial da CAIXA e não implementa integralmente as regras de todas as modalidades. A leitura de QR Code de recibos CAIXA depende de validação do formato real do código. Não use esta versão como confirmação oficial de prêmio.

## Modalidades previstas
Mega-Sena, Lotofácil, Quina, Lotomania, Dupla Sena, Timemania, Dia de Sorte, +Milionária, Super Sete, Loteca e Loteria Federal.

## Executar
Abra `index.html` em um navegador ou publique a pasta na raiz do GitHub Pages. Para instalação como PWA, use HTTPS.

## Próximas etapas
1. Integrar resultados oficiais e validar histórico por modalidade.
2. Implementar regras específicas de cada modalidade.
3. Testar leitura dos QR Codes dos recibos CAIXA.
4. Validar conferências com concursos oficiais conhecidos.

Projeto independente, sem vínculo ou homologação da CAIXA.