#!/usr/bin/env python3
"""Importa o histórico da Mega-Sena do arquivo XLSX publicado pela CAIXA.

Não grava resultados se a planilha não passar pelas validações estruturais.
A fonte oficial é consultada a cada execução; o arquivo bruto fica como artefato
temporário do workflow e a base normalizada é publicada em data/megasena/.
"""
from __future__ import annotations
import csv, hashlib, json, os, re, sys
from datetime import datetime
from pathlib import Path
from urllib.request import Request, urlopen
from openpyxl import load_workbook

URL = "https://servicebus2.caixa.gov.br/portaldeloterias/api/resultados/download?modalidade=Mega-Sena"
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "megasena"
RAW = Path("/tmp/mega_sena_caixa.xlsx")

def download():
    req = Request(URL, headers={"User-Agent": "Mozilla/5.0 CONFERE-LOTERIAS/1.0", "Accept": "*/*"})
    with urlopen(req, timeout=60) as response:
        data = response.read()
    if not data.startswith(b"PK"):
        raise RuntimeError("A resposta da CAIXA não parece ser um arquivo XLSX (assinatura ZIP ausente).")
    RAW.write_bytes(data)
    return hashlib.sha256(data).hexdigest(), len(data)

def norm_header(v):
    return re.sub(r"[^a-z0-9]", "", str(v or "").strip().lower())

def parse_date(v):
    if isinstance(v, datetime):
        return v.date().isoformat()
    s = str(v or "").strip()
    for fmt in ("%d/%m/%Y", "%Y-%m-%d"):
        try: return datetime.strptime(s, fmt).date().isoformat()
        except ValueError: pass
    raise ValueError(f"Data inválida: {v!r}")

def parse():
    wb = load_workbook(RAW, read_only=True, data_only=True)
    ws = wb[wb.sheetnames[0]]
    rows = ws.iter_rows(values_only=True)
    header = next(rows)
    cols = {norm_header(v): i for i, v in enumerate(header) if v is not None}
    contest_col = next((cols[k] for k in ("concurso", "numero", "numerodoconcurso") if k in cols), None)
    date_col = next((cols[k] for k in ("datasorteio", "datadosorteio", "data") if k in cols), None)
    ball_cols = []
    for n in range(1, 7):
        idx = next((cols[k] for k in (f"bola{n}", f"dezena{n}", f"numero{n}") if k in cols), None)
        if idx is None:
            raise RuntimeError(f"Coluna da dezena {n} não encontrada. Cabeçalhos: {list(cols)}")
        ball_cols.append(idx)
    if contest_col is None or date_col is None:
        raise RuntimeError(f"Colunas concurso/data não encontradas. Cabeçalhos: {list(cols)}")
    records, seen = [], set()
    for row in rows:
        raw_num = row[contest_col] if contest_col < len(row) else None
        if raw_num is None or not str(raw_num).strip().isdigit():
            continue  # ignora avisos/rodapés da própria planilha
        contest = int(raw_num)
        if contest in seen:
            raise RuntimeError(f"Concurso duplicado: {contest}")
        seen.add(contest)
        date = parse_date(row[date_col])
        balls = []
        for idx in ball_cols:
            val = row[idx]
            if val is None or not str(val).strip().isdigit():
                raise RuntimeError(f"Dezena ausente/inválida no concurso {contest}: {val!r}")
            balls.append(f"{int(val):02d}")
        if len(set(balls)) != 6 or any(not 1 <= int(x) <= 60 for x in balls):
            raise RuntimeError(f"Dezenas inválidas no concurso {contest}: {balls}")
        records.append({"modalidade":"megasena","concurso":contest,"data_sorteio":date,"dezenas":sorted(balls,key=int)})
    wb.close()
    records.sort(key=lambda x: x["concurso"])
    if not records:
        raise RuntimeError("Nenhum concurso válido foi encontrado.")
    expected = list(range(records[0]["concurso"], records[-1]["concurso"] + 1))
    actual = [r["concurso"] for r in records]
    gaps = sorted(set(expected) - set(actual))
    if records[0]["concurso"] != 1:
        raise RuntimeError(f"Histórico não começa no concurso 1 (começa em {records[0]['concurso']}).")
    if gaps:
        raise RuntimeError(f"Histórico contém lacunas; primeiros concursos ausentes: {gaps[:20]}")
    if records[0]["dezenas"] != ["04","05","30","33","41","52"] or records[0]["data_sorteio"] != "1996-03-11":
        raise RuntimeError("Concurso 1 diverge da amostra já validada contra o JSON da CAIXA.")
    return records

def main():
    digest, size = download()
    records = parse()
    OUT.mkdir(parents=True, exist_ok=True)
    payload = {
      "modalidade":"megasena", "fonte":URL, "coletado_em":datetime.now().astimezone().isoformat(),
      "sha256_arquivo_origem":digest, "tamanho_arquivo_bytes":size,
      "primeiro_concurso":records[0]["concurso"], "ultimo_concurso":records[-1]["concurso"],
      "quantidade_concursos":len(records), "status":"validado_estruturalmente_com_concurso_1",
      "observacao":"Dezenas e datas importadas da planilha CAIXA. Rateio e ganhadores não estão neste arquivo."
    }
    (OUT / "historico.json").write_text(json.dumps({**payload,"concursos":records},ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    with (OUT / "historico.csv").open("w",newline="",encoding="utf-8-sig") as f:
        w=csv.writer(f); w.writerow(["concurso","data_sorteio","dezena1","dezena2","dezena3","dezena4","dezena5","dezena6"])
        for r in records: w.writerow([r["concurso"],r["data_sorteio"],*r["dezenas"]])
    print(json.dumps(payload,ensure_ascii=False,indent=2))

if __name__ == "__main__":
    try: main()
    except Exception as exc:
        print(f"ERRO NA IMPORTAÇÃO: {exc}",file=sys.stderr); sys.exit(1)
