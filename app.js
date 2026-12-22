const STORAGE_KEY = "confere-loterias-apostas-v1";
const form = document.querySelector("#bet-form");
const modality = document.querySelector("#modality");
const numbers = document.querySelector("#numbers");
const contest = document.querySelector("#contest");
const label = document.querySelector("#label");
const list = document.querySelector("#bets-list");
const count = document.querySelector("#bet-count");
const qrInput = document.querySelector("#qr-input");
const scanStatus = document.querySelector("#scan-status");

function loadBets(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]")}catch{return []}}
function saveBets(items){localStorage.setItem(STORAGE_KEY,JSON.stringify(items))}
function render(){
  const bets=loadBets();count.textContent=String(bets.length);
  if(!bets.length){list.innerHTML='<div class="empty">Você ainda não cadastrou apostas.</div>';return}
  list.replaceChildren();
  bets.forEach(bet=>{
    const card=document.createElement("article");card.className="bet";
    const info=document.createElement("div");const title=document.createElement("strong");
    title.textContent=bet.modality+(bet.contest?" • Concurso "+bet.contest:"");
    const detail=document.createElement("p");detail.textContent=(bet.label?bet.label+" — ":"")+bet.numbers;
    const date=document.createElement("p");date.textContent="Salvo em "+new Date(bet.createdAt).toLocaleString("pt-BR");
    info.append(title,detail,date);
    const del=document.createElement("button");del.className="delete";del.type="button";del.textContent="Excluir";del.setAttribute("aria-label","Excluir aposta "+bet.modality);
    del.addEventListener("click",()=>{if(confirm("Excluir esta aposta do histórico deste dispositivo?")){saveBets(loadBets().filter(x=>x.id!==bet.id));render()}});card.append(info,del);list.append(card);
  });
}
form.addEventListener("submit",event=>{
  event.preventDefault();
  const bet={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),modality:modality.value,contest:contest.value.trim(),numbers:numbers.value.trim(),label:label.value.trim(),createdAt:new Date().toISOString()};
  const bets=loadBets();bets.unshift(bet);saveBets(bets);form.reset();render();scanStatus.textContent="Aposta salva somente neste dispositivo.";
});
document.querySelector("#scan-button").addEventListener("click",()=>qrInput.click());
qrInput.addEventListener("change",async()=>{
  const file=qrInput.files?.[0];if(!file)return;
  if(!("BarcodeDetector" in window)){scanStatus.textContent="Este navegador não oferece leitura de QR Code por esta função. Você pode cadastrar os dados manualmente.";return}
  try{
    const detector=new BarcodeDetector({formats:["qr_code"]});
    const bitmap=await createImageBitmap(file);const codes=await detector.detect(bitmap);bitmap.close();
    if(!codes.length){scanStatus.textContent="Não encontrei QR Code nesta imagem. Tente outra foto, com o código inteiro e nítido.";return}
    const raw=codes[0].rawValue;
    scanStatus.textContent="QR Code identificado. Conteúdo lido (ainda não validado como formato de aposta CAIXA): "+raw;
  }catch(error){scanStatus.textContent="Não foi possível ler esta imagem neste navegador. Cadastre os dados manualmente."}
  qrInput.value="";
});
document.querySelector("#export-button").addEventListener("click",()=>{
  const data=JSON.stringify(loadBets(),null,2);const blob=new Blob([data],{type:"application/json"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="minhas-apostas-confere-loterias.json";a.click();URL.revokeObjectURL(url);
});
if("serviceWorker" in navigator && location.protocol.startsWith("http")){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}))}
render();