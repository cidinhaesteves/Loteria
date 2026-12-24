import { carregarHistoricoMegaSena, conferirAposta, normalizarDezenas } from "./assets/megasena-conferidor.js";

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
let scanCanvas=null;
let lastScanAt=0;

function loadBets(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]")}catch{return []}}
function saveBets(items){localStorage.setItem(STORAGE_KEY,JSON.stringify(items))}
function parseNumbers(value){return String(value).split(/[\\s,;.-]+/).filter(Boolean).map(v=>Number(v))}
function makeElement(tag,className,text){const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el}
function render(){
  const bets=loadBets();count.textContent=String(bets.length);
  if(!bets.length){list.innerHTML='<div class="empty">Nenhuma aposta lida ainda. Use o leitor de QR Code acima.</div>';return}
  list.replaceChildren();
  bets.forEach(bet=>{
    const card=makeElement("article","bet");
    const info=makeElement("div");
    info.append(makeElement("strong","",bet.modality+(bet.contest?" • Concurso "+bet.contest:"")));
    info.append(makeElement("p","",(bet.label?bet.label+" — ":"")+bet.numbers));
    info.append(makeElement("p","","Origem: "+(bet.origin==="qr"?"QR Code":"cadastro manual")+" • "+new Date(bet.createdAt).toLocaleString("pt-BR")));
    const controls=makeElement("div","bet-actions");
    if(bet.modality==="Mega-Sena"){
      const check=makeElement("button","check-button","Conferir");
      check.type="button";check.addEventListener("click",()=>conferirCartela(bet,card,check));controls.append(check);
    }
    const del=makeElement("button","delete","Excluir");
    del.type="button";del.setAttribute("aria-label","Excluir esta aposta");
    del.addEventListener("click",()=>{if(confirm("Excluir esta aposta deste dispositivo?")){saveBets(loadBets().filter(x=>x.id!==bet.id));render()}});
    controls.append(del);card.append(info,controls);list.append(card);
  });
}
async function conferirCartela(bet,card,button){
  let area=card.querySelector(".check-result");
  if(!area){area=makeElement("div","check-result");card.append(area)}
  button.disabled=true;button.textContent="Conferindo...";
  try{
    if(!historicoMegaSenaPromise)historicoMegaSenaPromise=carregarHistoricoMegaSena();
    const historico=await historicoMegaSenaPromise;
    let base=historico;
    if(bet.contest){
      const alvo=historico.concursos.filter(c=>String(c.concurso)===String(bet.contest));
      if(!alvo.length)throw new Error("O concurso "+bet.contest+" não consta no histórico carregado.");
      base={...historico,concursos:alvo};
    }
    const resultado=conferirAposta(parseNumbers(bet.numbers),base);
    area.replaceChildren();
    area.append(makeElement("strong","",bet.contest?"Resultado do concurso "+bet.contest:"Conferência no histórico disponível"));
    area.append(makeElement("p","",`Quadras: ${resultado.quadras} • Quinas: ${resultado.quinas} • Senas: ${resultado.senas}`));
    if(!resultado.premiacoes.length)area.append(makeElement("p","muted",bet.contest?"Esta aposta não fez 4, 5 ou 6 acertos neste concurso.":"Nenhuma quadra, quina ou sena encontrada no histórico."));
    else resultado.premiacoes.forEach(hit=>area.append(makeElement("p","",`Concurso ${hit.concurso} • ${hit.data_sorteio.split("-").reverse().join("/")} • ${hit.acertos} acertos: ${hit.dezenas_acertadas.join(", ")}`)));
    area.append(makeElement("small","muted","Conferência matemática. A confirmação e o valor do prêmio devem ser validados nos canais oficiais da CAIXA."));
  }catch(error){historicoMegaSenaPromise=null;area.textContent="Não foi possível conferir: "+error.message}
  finally{button.disabled=false;button.textContent="Conferir novamente"}
}
function stopCamera(){
  scanning=false;
  if(scanFrame!==null)cancelAnimationFrame(scanFrame);
  scanFrame=null;
  if(cameraStream){cameraStream.getTracks().forEach(track=>track.stop());cameraStream=null}
  video.pause();video.srcObject=null;cameraPanel.hidden=true;
}
function findNumbersInObject(value){
  if(!value||typeof value!=="object")return null;
  if(Array.isArray(value)){
    if(value.length===6){try{return normalizarDezenas(value)}catch{}}
    for(const item of value){const found=findNumbersInObject(item);if(found)return found}
    return null;
  }
  for(const [key,val] of Object.entries(value)){
    if(/dez|numer|number|bet|aposta|jogo|games|plays/i.test(key)){
      const vals=Array.isArray(val)?val:typeof val==="string"?val.split(/[^0-9]+/).filter(Boolean):[];
      if(vals.length===6){try{return normalizarDezenas(vals)}catch{}}
    }
    const nested=findNumbersInObject(val);if(nested)return nested;
  }
  return null;
}
function interpretQr(raw){
  let contestNumber=null;
  const contestMatch=raw.match(/(?:concurso|conc\.?|contest)\\s*[:=#-]?\\s*(\\d{3,6})/i);
  if(contestMatch)contestNumber=contestMatch[1];
  let found=null;
  try{const parsed=JSON.parse(raw);found=findNumbersInObject(parsed);if(!contestNumber&&parsed&&typeof parsed==="object")contestNumber=parsed.concurso||parsed.contest||null}catch{}
  try{
    const url=new URL(raw);
    for(const key of ["dezenas","numeros","numbers","aposta","jogo","bet"]){
      const val=url.searchParams.get(key);if(val){const arr=val.split(/[^0-9]+/).filter(Boolean);if(arr.length===6){try{found=normalizarDezenas(arr);break}catch{}}}
    }
    if(!contestNumber)contestNumber=url.searchParams.get("concurso")||url.searchParams.get("contest");
  }catch{}
  if(!found){
    const labeled=raw.match(/(?:dezenas|n[uú]meros|aposta|jogo)\\s*[:=]\\s*([0-9][0-9\\s,;.-]{7,})/i);
    if(labeled){const arr=labeled[1].trim().split(/[^0-9]+/).filter(Boolean);if(arr.length===6){try{found=normalizarDezenas(arr)}catch{}}}
  }
  return {numbers:found,contest:contestNumber?String(contestNumber):"",raw};
}
function showQrPayload(raw){
  const parsed=interpretQr(raw);
  readResult.hidden=false;readResult.replaceChildren();
  if(!parsed.numbers){
    readResult.append(makeElement("strong","","QR Code capturado, mas ainda não contém dezenas reconhecíveis."));
    readResult.append(makeElement("p","","O código foi lido pela câmera, porém o conteúdo não informa seis dezenas em um formato que possamos validar. Nenhuma aposta foi cadastrada e nenhum prêmio foi declarado."));
    const details=makeElement("details");details.append(makeElement("summary","","Ver conteúdo técnico lido"));
    const output=makeElement("textarea","qr-payload");output.readOnly=true;output.value=raw;details.append(output);readResult.append(details);
    scanStatus.textContent="QR Code lido. Aguardando validação do formato oficial do recibo CAIXA.";
    return;
  }
  const bet={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),modality:"Mega-Sena",contest:parsed.contest,numbers:parsed.numbers.map(n=>String(n).padStart(2,"0")).join(" "),label:"Lido automaticamente pelo QR Code",origin:"qr",rawQr:raw,createdAt:new Date().toISOString()};
  const bets=loadBets();
  if(!bets.some(x=>x.rawQr===raw)){bets.unshift(bet);saveBets(bets)}
  render();
  readResult.append(makeElement("strong","","Aposta identificada automaticamente!"));
  readResult.append(makeElement("p","","Dezenas: "+bet.numbers));
  readResult.append(makeElement("p","",parsed.contest?"Concurso identificado: "+parsed.contest:"Concurso não identificado no QR Code."));
  if(parsed.contest){
    const card=[...list.querySelectorAll(".bet")].find(el=>el.textContent.includes(bet.numbers));
    if(card){const button=card.querySelector(".check-button");if(button)conferirCartela(bet,card,button)}
  }else{
    readResult.append(makeElement("p","muted","A aposta foi salva. Para confirmar se houve prêmio, ainda precisamos identificar o concurso correspondente no recibo."));
  }
  scanStatus.textContent="Leitura concluída. A aposta foi salva sem digitação.";
}
async function scanLoop(){
  if(!scanning)return;
  try{
    if(video.readyState>=HTMLMediaElement.HAVE_CURRENT_DATA&&performance.now()-lastScanAt>180){
      lastScanAt=performance.now();
      let raw="";
      if(detector){
        const codes=await detector.detect(video);if(codes.length)raw=codes[0].rawValue||"";
      }else if(window.jsQR){
        const ctx=scanCanvas.getContext("2d",{willReadFrequently:true});
        const w=video.videoWidth,h=video.videoHeight;
        if(w&&h){scanCanvas.width=w;scanCanvas.height=h;ctx.drawImage(video,0,0,w,h);const frame=ctx.getImageData(0,0,w,h);const code=window.jsQR(frame.data,w,h,{inversionAttempts:"attemptBoth"});if(code)raw=code.data}
      }
      if(raw){stopCamera();showQrPayload(raw);return}
    }
  }catch(error){scanStatus.textContent="Falha na leitura: "+error.message;stopCamera();return}
  if(scanning)scanFrame=requestAnimationFrame(scanLoop);
}
async function startCamera(){
  readResult.hidden=true;readResult.replaceChildren();
  if(!navigator.mediaDevices?.getUserMedia){scanStatus.textContent="A câmera exige navegador atualizado e endereço HTTPS.";return}
  if(!window.isSecureContext){scanStatus.textContent="Abra o aplicativo pelo endereço HTTPS para liberar a câmera.";return}
  if(!("BarcodeDetector" in window)&&!window.jsQR){scanStatus.textContent="Leitor QR indisponível neste aparelho. Atualize a página com internet e tente novamente.";return}
  try{
    if("BarcodeDetector" in window){
      try{const formats=await BarcodeDetector.getSupportedFormats();if(formats.includes("qr_code"))detector=new BarcodeDetector({formats:["qr_code"]})}catch{detector=null}
    }
    if(!detector&&!window.jsQR)throw new Error("Este navegador não oferece um leitor compatível.");
    cameraStream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1280},height:{ideal:720}}});
    scanCanvas=document.createElement("canvas");
    video.srcObject=cameraStream;cameraPanel.hidden=false;await video.play();
    scanning=true;scanStatus.textContent="Câmera ativa. Aponte para o QR Code do recibo CAIXA.";
    scanLoop();
  }catch(error){
    stopCamera();
    scanStatus.textContent=error.name==="NotAllowedError"?"Permita o acesso à câmera nas configurações do navegador e tente novamente.":"Não foi possível abrir a câmera: "+error.message;
  }
}
form.addEventListener("submit",event=>{
  event.preventDefault();
  const bet={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),modality:modality.value,contest:contest.value.trim(),numbers:numbers.value.trim(),label:label.value.trim(),origin:"manual",createdAt:new Date().toISOString()};
  const bets=loadBets();bets.unshift(bet);saveBets(bets);form.reset();render();scanStatus.textContent="Aposta salva neste dispositivo.";
});
document.querySelector("#scan-button").addEventListener("click",startCamera);
document.querySelector("#stop-scan-button").addEventListener("click",()=>{stopCamera();scanStatus.textContent="Leitor fechado."});
qrInput.addEventListener("change",async()=>{
  const file=qrInput.files?.[0];if(!file)return;
  try{
    const image=await createImageBitmap(file);let raw="";
    if("BarcodeDetector" in window){try{const codes=await new BarcodeDetector({formats:["qr_code"]}).detect(image);if(codes.length)raw=codes[0].rawValue||""}catch{}}
    if(!raw&&window.jsQR){const canvas=document.createElement("canvas");canvas.width=image.width;canvas.height=image.height;const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.drawImage(image,0,0);const frame=ctx.getImageData(0,0,canvas.width,canvas.height);const code=window.jsQR(frame.data,canvas.width,canvas.height,{inversionAttempts:"attemptBoth"});if(code)raw=code.data}
    image.close();if(raw)showQrPayload(raw);else scanStatus.textContent="Não foi possível localizar o QR Code nesta imagem.";
  }catch(error){scanStatus.textContent="Não foi possível ler: "+error.message}
  qrInput.value="";
});
document.querySelector("#export-button").addEventListener("click",()=>{
  const blob=new Blob([JSON.stringify(loadBets(),null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="minhas-apostas-confere-loterias.json";a.click();URL.revokeObjectURL(url);
});
if("serviceWorker" in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
window.addEventListener("pagehide",stopCamera);
render();
