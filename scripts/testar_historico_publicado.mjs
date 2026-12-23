import assert from "node:assert/strict";
const base="https://raw.githubusercontent.com/cidinhaesteves/Loteria/main/data/megasena/";
const manifestResponse=await fetch(base+"manifest.json");
assert.equal(manifestResponse.ok,true,"Manifesto não foi publicado");
const manifest=await manifestResponse.json();
assert.equal(manifest.modalidade,"megasena");
assert.equal(manifest.quantidade_partes,41);
const chunks=await Promise.all(manifest.partes.map(async part=>{
  const response=await fetch(new URL(part,base+"manifest.json"));
  assert.equal(response.ok,true,"Parte não encontrada: "+part);
  return response.text();
}));
const history=JSON.parse(chunks.join("\n"));
assert.equal(history.modalidade,"megasena");
assert.equal(history.concursos.length,manifest.quantidade_concursos);
assert.equal(history.concursos.length,3099);
const ids=history.concursos.map(x=>Number(x.concurso));
assert.equal(ids[0],1);
assert.equal(ids.at(-1),3099);
assert.equal(new Set(ids).size,ids.length,"Existem concursos duplicados");
for(const item of history.concursos){
  assert.equal(item.dezenas.length,6,"Quantidade de dezenas inválida no concurso "+item.concurso);
  const nums=item.dezenas.map(Number);
  assert.equal(new Set(nums).size,6,"Dezenas repetidas no concurso "+item.concurso);
  assert.ok(nums.every(n=>Number.isInteger(n)&&n>=1&&n<=60),"Dezena fora do intervalo no concurso "+item.concurso);
}
console.log("Histórico publicado e concatenado corretamente: 3.099 concursos, seis dezenas válidas em cada.");
