import { carregarHistoricoMegaSena, conferirAposta } from "./assets/megasena-conferidor.js";

const STORAGE_KEY="confere-loterias-apostas-v1";
const form=document.querySelector("#bet-form");
const modality=document.querySelector("#modality");
const numbers=document.querySelector("#numbers");
const contest=document.querySelector("#contest");
const label=document.querySelector("#label");
const list=document.querySelector("#bets-list");
const count=document.querySelector("#bet-count");
const qrInput=document.querySelector("#qr-input");
const scanStatus=document.querySelector("#scan-status");
const cameraPanel=document.querySelector("#qr-camera-panel");
const video=document.querySelector("#qr-video");
const readResult=document.querySelector("#qr-read-result");
let historicoMegaSenaPromise=null;
let cameraStream=null;
let scanning=false;
let detector=null;
let scanFrame=null;

function loadBets(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]")}catch{return []}}
function saveBets(items){localStorage.setItem(STORAGE_KEY,JSON.stringify(items))}
function parseNumbers(value){return String(value).split(/[\\s,;.-]+/).filter(Boolean).map(v=>Number(v))}
function makeElement(tag,className,text){const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el}
function render(){
  const bets=loadBets();count.textContent=String(bets.length);
  if(!bets.length){list.innerHTML='<div class="empty">Você ainda não cadastrou apostas.</div>';return}
  list.replaceChildren();
  bets.forEach(bet=>{
    const card=makeElement("article","bet");
    const info=makeElement("div");
    info.append(makeElement("strong","",bet.modality+(bet.contest?" • Concurso "+bet.contest:"")));
    info.append(makeElement("p","",(bet.label?bet.label+" — ":"")+bet.numbers));
    info.append(makeElement("p","","Salvo em "+new Date(bet.createdAt).toLocaleString("pt-BR")));
    const controls=makeElement("div","bet-actions");
    if(bet.modality==="Mega-Sena"){
      const check=makeElement("button","check-button","Conferir histórico");
      check.type="button";check.addEventListener("click",()=>conferirCartela(bet,card,check));controls.append(check);
    }
    const del=makeElement("button","delete","Excluir");
    del.type="button";del.setAttribute("aria-label","Excluir aposta "+bet.modality);
    del.addEventListener("click",()=>{if(confirm("Excluir esta aposta do histórico deste dispositivo?")){saveBets(loadBets().filter(x=>x.id!==bet.id));render()}});
    controls.append(del);card.append(info,controls);list.append(card);
  });
}
async function conferirCartela(bet,card,button){
  let resultArea=card.querySelector(".check-result");
  if(!resultArea){resultArea=makeElement("div","check-result");card.append(resultArea)}
  button.disabled=true;button.textContent="Conferindo...";
  try{
    if(!historicoMegaSenaPromise)historicoMegaSenaPromise=carregarHistoricoMegaSena();
    const historico=await historicoMegaSenaPromise;
    const resultado=conferirAposta(parseNumbers(bet.numbers),historico);
    resultArea.replaceChildren();
    resultArea.append(makeElement("strong","","Resultado em "+resultado.total_concursos_analisados+" concursos"));
    resultArea.append(makeElement("p","",`Quadras: ${resultado.quadras} • Quinas: ${resultado.quinas} • Senas: ${resultado.senas}`));
    if(!resultado.premiacoes.length)resultArea.append(makeElement("p","muted","Nenhuma quadra, quina ou sena encontrada neste histórico."));
    else{
      const details=makeElement("details");details.append(makeElement("summary","",`Ver ${resultado.premiacoes.length} concurso(s) com 4 ou mais acertos`));
      const rows=makeElement("ul","check-hits");
      resultado.premiacoes.forEach(hit=>rows.append(makeElement("li","",`Concurso ${hit.concurso} • ${hit.data_sorteio.split("-").reverse().join("/")} • ${hit.acertos} acertos (${hit.dezenas_acertadas.join(", ")})`)));
      details.append(rows);resultArea.append(details);
    }
    resultArea.append(makeElement("small","muted","Conferência matemática com o histórico carregado; não substitui o recibo oficial da CAIXA."));
  }catch(error){historicoMegaSenaPromise=null;resultArea.textContent="Não foi possível conferir: "+error.message}
  finally{button.disabled=false;button.textContent="Conferir novamente"}
}
function stopCamera(){
  scanning=false;
  if(scanFrame!==null)cancelAnimationFrame(scanFrame);
  scanFrame=null;
  if(cameraStream){cameraStream.getTracks().forEach(track=>track.stop());cameraStream=null}
  video.pause();video.srcObject=null;cameraPanel.hidden=true;
}
async function scanLoop(){
  if(!scanning||!detector)return;
  try{
    if(video.readyState>=HTMLMediaElement.HAVE_CURRENT_DATA){
      const codes=await detector.detect(video);
      if(codes.length){
        const raw=codes[0].rawValue||"";
        stopCamera();
        showQrPayload(raw);
        return;
      }
    }
  }catch(error){scanStatus.textContent="Erro durante a leitura: "+error.message;stopCamera();return}
  if(scanning)scanFrame=requestAnimationFrame(scanLoop);
}
function showQrPayload(raw){
  readResult.hidden=false;readResult.replaceChildren();
  readResult.append(makeElement("strong","","QR Code lido com sucesso."));
  readResult.append(makeElement("p","","Agora precisamos validar o formato do código do recibo para extrair automaticamente as dezenas da aposta."));
  const output=makeElement("textarea","qr-payload");output.readOnly=true;output.setAttribute("aria-label","Conteúdo lido do QR Code");output.value=raw;readResult.append(output);
  scanStatus.textContent="Código capturado. Ainda não foi interpretado nem cadastrado como aposta.";
}
async function startCamera(){
  readResult.hidden=true;readResult.replaceChildren();
  if(!navigator.mediaDevices?.getUserMedia){scanStatus.textContent="Este navegador não disponibiliza acesso à câmera. Verifique se está usando o site HTTPS em um navegador atualizado.";return}
  if(!("BarcodeDetector" in window)){scanStatus.textContent="Este navegador não oferece o leitor nativo de QR Code. Vamos precisar habilitar um leitor compatível para este aparelho.";return}
  try{
    const formats=await BarcodeDetector.getSupportedFormats();
    if(!formats.includes("qr_code")){scanStatus.textContent="O navegador não oferece suporte à leitura de QR Code.";return}
    detector=new BarcodeDetector({formats:["qr_code"]});
    cameraStream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}}});
    video.srcObject=cameraStream;cameraPanel.hidden=false;await video.play();
    scanning=true;scanStatus.textContent="Câmera ativa. Aponte para o QR Code do volante.";
    scanLoop();
  }catch(error){
    stopCamera();
    scanStatus.textContent=error.name==="NotAllowedError"?"Acesso à câmera negado. Permita o uso da câmera nas configurações do navegador e tente novamente.":"Não foi possível abrir a câmera: "+error.message;
  }
}
form.addEventListener("submit",event=>{
  event.preventDefault();
  const bet={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),modality:modality.value,contest:contest.value.trim(),numbers:numbers.value.trim(),label:label.value.trim(),createdAt:new Date().toISOString()};
  const bets=loadBets();bets.unshift(bet);saveBets(bets);form.reset();render();scanStatus.textContent="Aposta salva somente neste dispositivo.";
});
document.querySelector("#scan-button").addEventListener("click",startCamera);
document.querySelector("#stop-scan-button").addEventListener("click",()=>{stopCamera();scanStatus.textContent="Leitor fechado."});
qrInput.addEventListener("change",async()=>{
  const file=qrInput.files?.[0];if(!file)return;
  if(!("BarcodeDetector" in window)){scanStatus.textContent="Este navegador não oferece leitura de QR Code por imagem.";return}
  try{
    const image=await createImageBitmap(file);const codes=await new BarcodeDetector({formats:["qr_code"]}).detect(image);image.close();
    if(codes.length)showQrPayload(codes[0].rawValue||"");else scanStatus.textContent="Não encontrei QR Code nesta imagem. Tente outra foto, com o código inteiro e nítido.";
  }catch(error){scanStatus.textContent="Não foi possível ler esta imagem: "+error.message}
  qrInput.value="";
});
document.querySelector("#export-button").addEventListener("click",()=>{
  const blob=new Blob([JSON.stringify(loadBets(),null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="minhas-apostas-confere-loterias.json";a.click();URL.revokeObjectURL(url);
});
if("serviceWorker" in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
window.addEventListener("pagehide",stopCamera);
render();
