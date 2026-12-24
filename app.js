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
const ocrResult=document.querySelector("#ocr-result");
let ocrWorkerPromise=null;
let historicoMegaSenaPromise=null;
let cameraStream=null;
let scanning=false;
let detector=null;
let scanFrame=null;
let scanCanvas=null;
let lastScanAt=0;

function loadBets(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]")}catch{return []}}
function saveBets(items){localStorage.setItem(STORAGE_KEY,JSON.stringify(items))}
function parseNumbers(value){return String(value).split(/[\s,;.-]+/).filter(Boolean).map(v=>Number(v))}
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
  const original=String(raw||"").trim();
  const payload=original.replace(/^APOSTA\s*/i,"").trim();
  let data=null;
  try{data=JSON.parse(payload)}catch{}
  if(!data||typeof data!=="object"||Array.isArray(data))return {numbers:null,contestStart:"",contestEnd:"",data:null,raw:original};
  const numbers=findNumbersInObject(data);
  const contestStart=String(data.ci||data.concurso||data.contest||"").trim();
  const contestEnd=String(data.cf||"").trim();
  return {numbers,contestStart,contestEnd,data,raw:original};
}
function showQrPayload(raw){
  const parsed=interpretQr(raw);
  readResult.hidden=false;readResult.replaceChildren();
  if(!parsed.numbers){
    readResult.append(makeElement("strong","","QR Code da CAIXA reconhecido."));
    if(parsed.contestStart)readResult.append(makeElement("p","","Concurso inicial informado no código: "+parsed.contestStart));
    if(parsed.contestEnd)readResult.append(makeElement("p","","Concurso final informado no código: "+parsed.contestEnd));
    readResult.append(makeElement("p","","O QR Code contém identificadores do recibo, mas não trouxe as dezenas apostadas. Por isso, ainda não é possível confirmar quadra, quina, sena ou ausência de prêmio."));
    readResult.append(makeElement("p","muted","A leitura da câmera está funcionando. A etapa que falta é consultar, de forma autorizada, o registro do bilhete na CAIXA usando os identificadores do código."));
    scanStatus.textContent="QR Code reconhecido. Aposta ainda não conferida: faltam as dezenas do bilhete.";
    return;
  }
  const bet={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),modality:"Mega-Sena",contest:parsed.contestStart,numbers:parsed.numbers.map(n=>String(n).padStart(2,"0")).join(" "),label:"Lido automaticamente pelo QR Code",origin:"qr",rawQr:raw,createdAt:new Date().toISOString()};
  const bets=loadBets();
  if(!bets.some(x=>x.rawQr===raw)){bets.unshift(bet);saveBets(bets)}
  render();
  readResult.append(makeElement("strong","","Aposta identificada automaticamente!"));
  readResult.append(makeElement("p","","Dezenas: "+bet.numbers));
  readResult.append(makeElement("p","",parsed.contestStart?"Concurso: "+parsed.contestStart:"Concurso não identificado no QR Code."));
  const card=[...list.querySelectorAll(".bet")].find(el=>el.textContent.includes(bet.numbers));
  if(card){const button=card.querySelector(".check-button");if(button)conferirCartela(bet,card,button)}
  scanStatus.textContent="Leitura concluída. A aposta foi salva sem digitação.";
}

function parseOcrReceipt(text){
  const lines=String(text||"").split(/\\r?\\n/).map(s=>s.trim()).filter(Boolean);
  const joined=lines.join(" ");
  const contestMatch=joined.match(/(?:concurso|con\.?)\\s*[:#-]?\\s*(\\d{3,6})/i);
  const dateMatch=joined.match(/\\b(\\d{2}[\\/.-]\\d{2}[\\/.-]\\d{4})\\b/);
  const moneyMatches=[...joined.matchAll(/R\\$\\s?\\d+[,.]\\d{2}/g)].map(m=>m[0]);
  const candidates=[];
  for(const line of lines){
    const nums=(line.match(/\\b\\d{1,2}\\b/g)||[]).map(Number).filter(n=>n>=1&&n<=60);
    if(nums.length>=6){
      for(let i=0;i+5<nums.length;i+=6){
        const group=nums.slice(i,i+6);
        if(new Set(group).size===6)candidates.push(group.sort((a,b)=>a-b));
      }
    }
  }
  const unique=[...new Map(candidates.map(a=>[a.join(","),a])).values()];
  return {contest:contestMatch?.[1]||"",date:dateMatch?.[1]||"",values:moneyMatches,games:unique,lines};
}
async function getOcrWorker(){
  if(!window.Tesseract)throw new Error("Biblioteca OCR ainda não carregou. Verifique a conexão e atualize a página.");
  if(!ocrWorkerPromise)ocrWorkerPromise=window.Tesseract.createWorker("por",1,{logger:m=>{if(m.status==="recognizing text")scanStatus.textContent="Reconhecendo o recibo: "+Math.round((m.progress||0)*100)+"%";}});
  return ocrWorkerPromise;
}
async function readReceiptFromCamera(){
  if(!cameraStream||video.readyState<HTMLMediaElement.HAVE_CURRENT_DATA){scanStatus.textContent="Abra a câmera primeiro e enquadre o recibo inteiro.";return}
  const button=document.querySelector("#ocr-button");button.disabled=true;
  ocrResult.hidden=false;ocrResult.replaceChildren(makeElement("strong","","Processando imagem localmente..."));
  try{
    const canvas=document.createElement("canvas");
    const maxWidth=1800,scale=Math.min(1,maxWidth/video.videoWidth);
    canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);
    const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.drawImage(video,0,0,canvas.width,canvas.height);
    const worker=await getOcrWorker();const result=await worker.recognize(canvas);
    const parsed=parseOcrReceipt(result.data.text||"");
    ocrResult.replaceChildren();
    ocrResult.append(makeElement("strong","","Leitura óptica concluída no aparelho"));
    ocrResult.append(makeElement("p","","Concurso: "+(parsed.contest||"não identificado")));
    ocrResult.append(makeElement("p","","Data reconhecida: "+(parsed.date||"não identificada")));
    ocrResult.append(makeElement("p","","Valores reconhecidos: "+(parsed.values.join(", ")||"não identificados")));
    ocrResult.append(makeElement("p","","Possíveis jogos identificados: "+parsed.games.length));
    parsed.games.forEach((game,i)=>ocrResult.append(makeElement("p","", "Jogo "+(i+1)+": "+game.map(n=>String(n).padStart(2,"0")).join(" - "))));
    if(parsed.games.length){
      const saved=loadBets();
      const created=[];
      parsed.games.forEach((game,i)=>{
        const formatted=game.map(n=>String(n).padStart(2,"0")).join(" ");
        const key="OCR:"+parsed.contest+":"+formatted;
        if(!saved.some(b=>b.ocrKey===key)){
          const bet={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()+i),modality:"Mega-Sena",contest:parsed.contest,numbers:formatted,label:"Reconhecido por OCR local",origin:"ocr",ocrKey:key,createdAt:new Date().toISOString()};
          saved.unshift(bet);created.push(bet);
        }
      });
      if(created.length){saveBets(saved);render();}
      created.forEach(bet=>{
        const card=[...list.querySelectorAll(".bet")].find(el=>el.textContent.includes(bet.numbers));
        const check=card?.querySelector(".check-button");if(card&&check)conferirCartela(bet,card,check);
      });
      if(created.length)ocrResult.append(makeElement("p","",created.length+" jogo(s) reconhecido(s) foram salvos e enviados para conferência matemática."));
    }
    if(!parsed.games.length)ocrResult.append(makeElement("p","muted","Não foi possível reconhecer com segurança uma linha completa de seis dezenas. A imagem não foi enviada para a internet."));
    const details=makeElement("details");details.append(makeElement("summary","","Ver texto integral reconhecido"));
    const output=makeElement("textarea","qr-payload");output.readOnly=true;output.value=result.data.text||"";details.append(output);ocrResult.append(details);
    scanStatus.textContent="OCR concluído localmente. Confira os dados reconhecidos antes de usar o resultado.";
  }catch(error){ocrResult.textContent="Não foi possível processar o recibo: "+error.message;scanStatus.textContent="Falha no OCR."}
  finally{button.disabled=false}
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
      if(raw){scanning=false;if(scanFrame)cancelAnimationFrame(scanFrame);showQrPayload(raw);scanStatus.textContent="QR Code reconhecido. Mantendo a câmera ativa para ler o recibo inteiro...";setTimeout(()=>readReceiptFromCamera(),500);return}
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
document.querySelector("#ocr-button").addEventListener("click",readReceiptFromCamera);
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
