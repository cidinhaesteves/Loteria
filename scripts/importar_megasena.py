#!/usr/bin/env python3
"""Baixa e valida o histórico XLSX da Mega-Sena publicado pelo portal CAIXA.

Uso:
  python scripts/importar_megasena.py
  python scripts/importar_megasena.py --output-dir data/megasena

O script não altera arquivos existentes antes de concluir todas as validações.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import urllib.request
from datetime import date, datetime
from pathlib import Path

URL = "https://servicebus2.caixa.gov.br/portaldeloterias/api/resultados/download?modalidade=Mega-Sena"
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; ConfereLoterias/1.0)", "Accept": "*/*"}

def baixar() -> bytes:
    req = urllib.request.Request(URL, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=60) as response:
        data = response.read()
        content_type = response.headers.get("Content-Type", "")
    if not data:
        raise RuntimeError("A CAIXA retornou um arquivo vazio.")
    if not (data[:2] == b"PK" or "spreadsheet" in content_type.lower() or "excel" in content_type.lower()):
        raise RuntimeError("A resposta não parece ser um XLSX. Início recebido: " + repr(data[:120]))
    return data

def normalizar(v: object) -> str:
    return re.sub(r"[^a-z0-9]", "", str(v or "").strip().lower())

def data_iso(v: object) -> str:
    if isinstance(v, datetime):
        return v.date().isoformat()
    if isinstance(v, date):
        return v.isoformat()
    s = str(v or "").strip()
    for fmt in ("%d/%m/%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(s, fmt).date().isoformat()
        except ValueError:
            pass
    raise ValueError(f"Data de sorteio não reconhecida: {v!r}")

def numero(v: object) -> int:
    if isinstance(v, bool) or v is None:
        raise ValueError(f"Número inválido: {v!r}")
    return int(float(str(v).replace(",", ".")))

def localizar_colunas(headers: list[object]) -> tuple[int, int, list[int]]:
    nomes = [normalizar(h) for h in headers]
    concurso = next((i for i, h in enumerate(nomes) if h in {"concurso", "numerodoconcurso"}), None)
    data_idx = next((i for i, h in enumerate(nomes) if h in {"data", "datadosorteio", "datasorteio"}), None)
    dezenas = []
    for i, h in enumerate(nomes):
        if re.fullmatch(r"(bola|dezena|numerosorteado)0*([1-6])", h):
            dezenas.append((int(re.search(r"([1-6])$", h).group(1)), i))
    dezenas_idx = [i for _, i in sorted(dezenas)]
    if concurso is None or data_idx is None or len(dezenas_idx) != 6:
        raise RuntimeError(
            "Não foi possível identificar automaticamente as colunas essenciais. "
            f"Cabeçalhos encontrados: {headers!r}. Nenhum dado foi publicado."
        )
    return concurso, data_idx, dezenas_idx

def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output-dir", default="data/megasena")
    args = parser.parse_args()

    try:
        from openpyxl import load_workbook
    except ImportError:
        print("Dependência ausente: instale com python -m pip install openpyxl", file=sys.stderr)
        return 2

    raw = baixar()
    digest = hashlib.sha256(raw).hexdigest()
    from io import BytesIO
    wb = load_workbook(BytesIO(raw), read_only=True, data_only=True)
    ws = wb[wb.sheetnames[0]]
    rows = ws.iter_rows(values_only=True)
    headers = list(next(rows))
    ci, di, bi = localizar_colunas(headers)

    registros = []
    vistos = set()
    for row in rows:
        if not row or all(v is None for v in row):
            continue
        concurso = numero(row[ci])
        data = data_iso(row[di])
        dezenas = [numero(row[i]) for i in bi]
        if concurso <= 0 or concurso in vistos:
            raise RuntimeError(f"Concurso inválido ou duplicado: {concurso}")
        if len(set(dezenas)) != 6 or any(n < 1 or n > 60 for n in dezenas):
            raise RuntimeError(f"Dezenas inválidas no concurso {concurso}: {dezenas}")
        vistos.add(concurso)
        registros.append({
            "modalidade": "megasena",
            "concurso": concurso,
            "data_sorteio": data,
            "dezenas": [f"{n:02d}" for n in sorted(dezenas)],
            "fonte_url": URL,
            "fonte_tipo": "download XLSX do portal CAIXA",
            "status_validacao": "validado_estruturalmente"
        })

    if not registros:
        raise RuntimeError("Nenhum concurso foi encontrado.")
    registros.sort(key=lambda x: x["concurso"])
    numeros = [r["concurso"] for r in registros]
    if len(numeros) != len(set(numeros)):
        raise RuntimeError("Foram encontrados concursos duplicados.")
    lacunas = [n for n in range(numeros[0], numeros[-1] + 1) if n not in set(numeros)]

    saida = Path(args.output_dir)
    saida.mkdir(parents=True, exist_ok=True)
    payload = {
        "modalidade": "megasena",
        "fonte_url": URL,
        "arquivo_sha256": digest,
        "coletado_em_utc": datetime.utcnow().replace(microsecond=0).isoformat() + "Z",
        "total_concursos": len(registros),
        "primeiro_concurso": numeros[0],
        "ultimo_concurso": numeros[-1],
        "lacunas": lacunas,
        "status": "validado_sem_lacunas" if not lacunas else "validado_com_lacunas",
        "concursos": registros
    }
    destino = saida / "historico.json"
    temporario = destino.with_suffix(".json.tmp")
    temporario.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporario.replace(destino)

    relatorio = {k: v for k, v in payload.items() if k != "concursos"}
    (saida / "relatorio-importacao.json").write_text(json.dumps(relatorio, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(relatorio, ensure_ascii=False, indent=2))
    return 0

if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:
        print(f"FALHA NA IMPORTAÇÃO: {exc}", file=sys.stderr)
        raise SystemExit(1)
