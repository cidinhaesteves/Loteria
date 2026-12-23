import { strict as assert } from "node:assert";
import { conferirAposta, normalizarDezenas } from "../assets/megasena-conferidor.js";

assert.deepEqual(normalizarDezenas(["06","05","04","03","02","01"]), [1,2,3,4,5,6]);
assert.throws(() => normalizarDezenas([1,2,3,4,5,5]), /diferentes/);
assert.throws(() => normalizarDezenas([1,2,3,4,5,61]), /entre 01 e 60/);

const historico = {
  modalidade: "megasena",
  concursos: [
    { concurso: 1, data_sorteio: "1996-03-11", dezenas: ["01","02","03","04","05","06"] },
    { concurso: 2, data_sorteio: "1996-03-18", dezenas: ["01","02","03","04","05","07"] },
    { concurso: 3, data_sorteio: "1996-03-25", dezenas: ["01","02","03","04","08","09"] },
    { concurso: 4, data_sorteio: "1996-04-01", dezenas: ["01","02","03","10","11","12"] }
  ]
};
const resultado = conferirAposta(["01","02","03","04","05","06"], historico);
assert.equal(resultado.total_concursos_analisados, 4);
assert.equal(resultado.quadras, 1);
assert.equal(resultado.quinas, 1);
assert.equal(resultado.senas, 1);
assert.equal(resultado.premiacoes.length, 3);
console.log("Testes do motor Mega-Sena aprovados.");
