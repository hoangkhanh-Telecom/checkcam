{
const $=id=>document.getElementById(id);
const KEYS=['project','site','note','who','sTime','sGps','sAddr','sInfo','sWho','sLogo','capClear','sLookup'];
const msg=(t,err)=>{$('msg').textContent=t;$('msg').className='msg'+(err?' err':'')};
let pos=null,addrAuto='',lastBlob=null,lastName='',src=null;

/* nhớ cài đặt */
function load(){try{const s=JSON.parse(localStorage.getItem('checkin')||'{}');
 KEYS.forEach(k=>{if(s[k]===undefined)return;const el=$(k);el.type==='checkbox'?el.checked=s[k]:el.value=s[k]})}catch(e){}}
function store(){try{const s={};KEYS.forEach(k=>{const el=$(k);s[k]=el.type==='checkbox'?el.checked:el.value});localStorage.setItem('checkin',JSON.stringify(s))}catch(e){}}
load();
KEYS.forEach(k=>$(k).addEventListener('input',()=>{store();rerender()}));
$('addr').addEventListener('input',()=>rerender());

/* cỡ chữ, logo */
let opt={size:1,lpos:'tr',lsize:1};
try{Object.assign(opt,JSON.parse(localStorage.getItem('checkcam-opt')||'{}'))}catch(e){}
const saveOpt=()=>{try{localStorage.setItem('checkcam-opt',JSON.stringify(opt))}catch(e){}};
const rerender=()=>{if(src)render(false);else drawLive()};
function seg(id,key,items){
 const box=$(id);
 const draw=()=>{box.innerHTML=items.map(([v,t])=>'<button type="button" data-v="'+v+'" aria-pressed="'+(String(opt[key])===String(v))+'">'+t+'</button>').join('')};
 box.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const v=b.dataset.v;opt[key]=isNaN(v)?v:+v;saveOpt();draw();rerender()});
 draw();
}
seg('sizes','size',[[0.75,'Nhỏ'],[1,'Vừa'],[1.3,'Lớn'],[1.65,'Rất lớn']]);
seg('logoPos','lpos',[['bl','Dưới trái'],['tl','Trên trái'],['tr','Trên phải'],['br','Dưới phải']]);
seg('logoSize','lsize',[[0.7,'Nhỏ'],[1,'Vừa'],[1.4,'Lớn']]);
let logoImg=null;
function showLogo(url){$('logoBox').style.backgroundImage=url?'url("'+url+'")':'none';
 if(!url){logoImg=null;return}const i=new Image();i.onload=()=>{logoImg=i;rerender()};i.src=url}
try{showLogo(localStorage.getItem('checkcam-logo'))}catch(e){}
$('logoPick').onclick=()=>$('fLogo').click();
$('logoDel').onclick=()=>{try{localStorage.removeItem('checkcam-logo')}catch(e){}showLogo(null);rerender()};
$('fLogo').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
 try{const im=await decode(f);const k=Math.min(1,512/Math.max(im.width,im.height));
  const c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);
  c.getContext('2d').drawImage(im,0,0,c.width,c.height);const url=c.toDataURL('image/png');
  try{localStorage.setItem('checkcam-logo',url)}catch(e){msg('Logo quá lớn để lưu lại, chỉ dùng được lần này.',true)}
  $('sLogo').checked=true;store();showLogo(url);
 }catch(e){msg('Không đọc được ảnh logo.',true)}});
/* lịch sử đã nhập */
const HF=['cap','project','site','note','who'];
let hist={};try{hist=JSON.parse(localStorage.getItem('checkcam-hist')||'{}')}catch(e){}
const saveHist=()=>{try{localStorage.setItem('checkcam-hist',JSON.stringify(hist))}catch(e){}};
const esc=t=>t.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function drawHist(f){const box=document.querySelector('.hist[data-for="'+f+'"]');
 box.innerHTML=(hist[f]||[]).map((t,i)=>'<span class="chip"><button type="button" class="use" data-i="'+i+'">'+esc(t)+'</button><button type="button" class="del" data-i="'+i+'" aria-label="Xóa mục này">×</button></span>').join('')}
document.querySelectorAll('.hist').forEach(box=>box.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const f=box.dataset.for,i=+b.dataset.i,list=hist[f]||[];
 if(b.classList.contains('del')){list.splice(i,1);hist[f]=list;saveHist();drawHist(f);return}
 $(f).value=list[i];if(f!=='cap')store();rerender();
}));
function remember(){HF.forEach(f=>{const v=$(f).value.trim();if(!v)return;
 const list=(hist[f]||[]).filter(x=>x!==v);list.unshift(v);hist[f]=list.slice(0,15)});saveHist();HF.forEach(drawHist)}
HF.forEach(drawHist);
/* chú thích nhanh */
const PRESETS=['Trước thi công','Sau thi công','Hiện trạng','Điểm đo'];
$('capPresets').innerHTML=PRESETS.map(t=>'<button type="button">'+t+'</button>').join('');
$('capPresets').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;$('cap').value=b.textContent;rerender()});
$('cap').addEventListener('input',rerender);

/* GPS */
function setGps(state,t){$('dot').className='dot '+state;$('gpsTxt').textContent=t}
function startGps(){
 if(!('geolocation' in navigator)){setGps('','Máy không hỗ trợ GPS');return}
 setGps('wait','Đang lấy vị trí…');
 try{navigator.geolocation.watchPosition(p=>{
  const first=!pos;pos=p.coords;
  setGps('ok','±'+Math.round(pos.accuracy)+' m');
  $('coords').textContent='Tọa độ: '+fmtLL(pos.latitude,pos.longitude)+'  (±'+Math.round(pos.accuracy)+' m)';
  if(first)lookup();
 },e=>{setGps('',e.code===1?'Chưa cho phép vị trí':'Không lấy được vị trí');
  if(!$('addr').value)$('addr').placeholder='Nhập tay địa chỉ';
 },{enableHighAccuracy:true,maximumAge:10000,timeout:20000})}catch(e){setGps('','Không lấy được vị trí')}
}
const fmtLL=(a,b)=>a.toFixed(6)+', '+b.toFixed(6);
async function lookup(){
 if(!pos||!$('sLookup').checked){if(!$('addr').value)$('addr').placeholder='Nhập tay địa chỉ';return}
 try{
  const r=await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=vi&lat='+pos.latitude+'&lon='+pos.longitude);
  const j=await r.json();
  const a=j.address||{};
  const parts=[[a.house_number,a.road].filter(Boolean).join(' '),a.quarter||a.suburb||a.village,a.city_district||a.county||a.town,a.city||a.state].filter(Boolean);
  const t=parts.length?parts.join(', '):(j.display_name||'');
  if(t&&(!$('addr').value||$('addr').value===addrAuto)){$('addr').value=t;addrAuto=t;rerender()}
 }catch(e){if(!$('addr').value)$('addr').placeholder='Không tra được địa chỉ, nhập tay'}
}
$('sLookup').addEventListener('change',()=>{if($('sLookup').checked){addrAuto=$('addr').value;lookup()}});
$('reloc').onclick=()=>{pos=null;addrAuto='';$('addr').value='';startGps()};
startGps();

/* camera trực tiếp */
const pad=n=>String(n).padStart(2,'0');
const DOW=['Chủ nhật','Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy'];
let shotTime=null,stream=null,facing='environment',camOK=false,mode='photo';
const vid=$('vid'),live=$('live'),view=$('view');
async function startCam(){
 if(stream)stream.getTracks().forEach(t=>t.stop());
 stream=null;camOK=false;
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){noCam('Máy không hỗ trợ camera trực tiếp.');return}
 try{
  stream=await navigator.mediaDevices.getUserMedia({audio:false,video:mode==='video'?{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:960},frameRate:{ideal:30}}:{facingMode:{ideal:facing},width:{ideal:4032},height:{ideal:3024}}});
  vid.srcObject=stream;await vid.play().catch(()=>{});
  camOK=true;if(!src)view.classList.add('live');
  const fit=()=>{if(!vid.videoWidth)return;const k=Math.min(1,1280/Math.max(vid.videoWidth,vid.videoHeight));
   live.width=Math.round(vid.videoWidth*k);live.height=Math.round(vid.videoHeight*k);drawLive()};
  vid.onloadedmetadata=vid.onresize=fit;fit();
  if(!src)msg('Thông tin check-in hiện trực tiếp trên khung. Bấm nút vàng để chụp.');
 }catch(e){noCam(e.name==='NotAllowedError'?'Chưa cho phép camera. Vào Cài đặt → Safari → Camera → Cho phép, rồi mở lại app.':'Không mở được camera trực tiếp.')}
}
function noCam(t){view.classList.remove('live');$('emptyTxt').textContent=t+' Bấm nút vàng để chụp bằng camera của máy.';$('flip').disabled=true}
function drawLive(){
 if(!camOK||src||!live.width)return;
 const ctx=live.getContext('2d');ctx.clearRect(0,0,live.width,live.height);
 overlay(ctx,live.width,live.height,new Date());
}
setInterval(drawLive,1000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&(!stream||stream.getVideoTracks().every(t=>t.readyState==='ended')))startCam()});
startCam();

$('cam').onclick=()=>{
 if(mode==='video'){if(rec){stopRec();return}if(vBlob){backToLive();return}startRec();return}
 if(src){backToLive();return}
 if(!camOK){$('fCam').click();return}
 if(!vid.videoWidth){msg('Camera chưa sẵn sàng, thử lại.',true);return}
 const c=document.createElement('canvas');const k=1; // giữ nguyên độ phân giải camera
 c.width=Math.round(vid.videoWidth*k);c.height=Math.round(vid.videoHeight*k);
 c.getContext('2d').drawImage(vid,0,0,c.width,c.height);
 src=c;render(true);
};
$('flip').onclick=()=>{if(rec)return;if(src||vBlob){backToLive();return}facing=facing==='environment'?'user':'environment';startCam()};
function backToLive(){src=null;lastBlob=null;clearVid();$('save').disabled=true;view.classList.remove('has');$('flip').textContent='Đổi camera';$('cam').setAttribute('aria-label','Chụp ảnh');
 if(camOK){view.classList.add('live');drawLive();msg(mode==='video'?'Bấm nút đỏ để bắt đầu quay.':'Bấm nút vàng để chụp.')}else msg('')}
/* video */
let rec=null,vBlob=null,vName='',vType='',mic=null,recT0=0,recRaf=0,recTimer=0;
const outVid=$('outVid');
function clearVid(){vBlob=null;view.classList.remove('vid');if(outVid.src){URL.revokeObjectURL(outVid.src);outVid.removeAttribute('src');outVid.load()}}
$('mode').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||rec)return;
 mode=b.dataset.m;document.querySelectorAll('#mode button').forEach(x=>x.setAttribute('aria-pressed',x===b));
 $('cam').classList.toggle('video',mode==='video');$('save').textContent=mode==='video'?'Lưu video':'Lưu ảnh';$('cam').setAttribute('aria-label',mode==='video'?'Bắt đầu quay':'Chụp ảnh');
 backToLive();startCam();
 if(mode==='video'&&!mic&&navigator.mediaDevices){try{mic=await navigator.mediaDevices.getUserMedia({audio:true})}catch(er){mic=null;msg('Không có quyền micro, video sẽ không có tiếng.')}}
});
function pickType(){if(!window.MediaRecorder)return null;
 return ['video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))||''}
function startRec(){
 if(!camOK||!vid.videoWidth){msg('Camera chưa sẵn sàng.',true);return}
 const type=pickType();const rc=document.createElement('canvas');
 if(type===null||!rc.captureStream){msg('Máy này chưa hỗ trợ quay video trong app.',true);return}
 const k=Math.min(1,960/Math.max(vid.videoWidth,vid.videoHeight));
 rc.width=Math.round(vid.videoWidth*k/2)*2;rc.height=Math.round(vid.videoHeight*k/2)*2;
 const ctx=rc.getContext('2d');
 /* vẽ khung check-in sẵn lên lớp riêng (mỗi 0,5 giây), mỗi khung hình chỉ chồng 2 ảnh cho mượt */
 const ov=document.createElement('canvas');ov.width=rc.width;ov.height=rc.height;const octx=ov.getContext('2d');
 const refresh=()=>{octx.clearRect(0,0,ov.width,ov.height);overlay(octx,ov.width,ov.height,new Date())};refresh();
 const ovTimer=setInterval(refresh,500);
 const loop=()=>{ctx.drawImage(vid,0,0,rc.width,rc.height);ctx.drawImage(ov,0,0);recRaf=requestAnimationFrame(loop)};loop();
 const st=rc.captureStream(30);
 if(mic)mic.getAudioTracks().forEach(t=>st.addTrack(t));
 const chunks=[];
 try{rec=new MediaRecorder(st,type?{mimeType:type,videoBitsPerSecond:3.5e6}:{videoBitsPerSecond:3.5e6})}catch(er){cancelAnimationFrame(recRaf);msg('Không bắt đầu quay được.',true);return}
 vType=rec.mimeType||type||'video/mp4';
 const d=new Date();vName='CheckCam_'+d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+'_'+pad(d.getHours())+pad(d.getMinutes())+pad(d.getSeconds())+(vType.includes('webm')?'.webm':'.mp4');
 rec.ondataavailable=ev=>{if(ev.data&&ev.data.size)chunks.push(ev.data)};
 rec.onstop=()=>{cancelAnimationFrame(recRaf);clearInterval(ovTimer);clearInterval(recTimer);rec=null;view.classList.remove('recording');
  st.getVideoTracks().forEach(t=>t.stop());
  $('cam').classList.remove('recording');$('cam').setAttribute('aria-label','Quay lại');
  document.querySelectorAll('#mode button').forEach(x=>x.disabled=false);
  vBlob=new Blob(chunks,{type:vType.split(';')[0]});
  outVid.src=URL.createObjectURL(vBlob);view.classList.remove('live');view.classList.add('vid');
  $('save').disabled=false;$('flip').textContent='Quay lại';$('flip').disabled=false;
  msg('Đã quay '+fmtDur(Date.now()-recT0)+'. Bấm "Lưu video" để lưu, hoặc "Quay lại".');
 };
 rec.start(1000);recT0=Date.now();
 view.classList.add('recording');$('cam').classList.add('recording');$('cam').setAttribute('aria-label','Dừng quay');
 document.querySelectorAll('#mode button').forEach(x=>x.disabled=true);$('flip').disabled=true;$('save').disabled=true;
 const tick=()=>{const ms=Date.now()-recT0;$('rec').textContent='● '+fmtDur(ms);if(ms>=5*60*1000)stopRec()};tick();
 recTimer=setInterval(tick,500);msg('Đang quay… bấm nút lần nữa để dừng (tối đa 5 phút).');
}
function stopRec(){if(rec&&rec.state!=='inactive')rec.stop()}
const fmtDur=ms=>{const s=Math.floor(ms/1000);return pad(Math.floor(s/60))+':'+pad(s%60)};
/* dự phòng khi không có camera trực tiếp: chỉ nhận ảnh vừa chụp */
$('fCam').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
 if(Date.now()-f.lastModified>3*60*1000){msg('Ảnh này chụp từ trước. CheckCam chỉ nhận ảnh vừa chụp.',true);return}
 try{src=await decode(f)}catch(er){msg('Không đọc được ảnh này.',true);return}
 render(true)});

async function decode(file){
 if('createImageBitmap' in window){try{return await createImageBitmap(file,{imageOrientation:'from-image'})}catch(e){}}
 return await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=URL.createObjectURL(file)});
}
function wrap(ctx,text,max){
 const words=text.split(/\s+/);const lines=[];let cur='';
 for(const w of words){const t=cur?cur+' '+w:w;if(ctx.measureText(t).width>max&&cur){lines.push(cur);cur=w}else cur=t}
 if(cur)lines.push(cur);return lines;
}
function overlay(ctx,W,H,d){
 const u=Math.min(W,H)/100; // đơn vị theo cạnh ngắn
 const lines=[];
 const info=$('sInfo').checked;
 if(info&&$('project').value.trim())lines.push({t:$('project').value.trim(),b:true});
 if(info&&$('site').value.trim())lines.push({t:$('site').value.trim()});
 if($('sAddr').checked&&$('addr').value.trim())lines.push({t:'📍 '+$('addr').value.trim()});
 if($('sGps').checked&&pos)lines.push({t:'GPS '+fmtLL(pos.latitude,pos.longitude)+'  ±'+Math.round(pos.accuracy)+'m'});
 if(info&&$('note').value.trim())lines.push({t:$('note').value.trim()});
 if($('sWho').checked&&$('who').value.trim())lines.push({t:'Người chụp: '+$('who').value.trim()});
 const showTime=$('sTime').checked;
 const S=opt.size||1,fs=u*3.4*S,lh=fs*1.32,pad0=u*3.2,maxW=W-pad0*2-u*2;
 const font=(w,s)=>w+' '+s+'px "Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",sans-serif';
 const wrapped=[];
 for(const l of lines){ctx.font=font(l.b?700:500,fs);for(const x of wrap(ctx,l.t,maxW))wrapped.push({t:x,b:l.b})}
 const big=u*9*S;
 const capT=$('cap').value.trim();
 let capLines=[];const cfs=fs*1.15;
 if(capT){ctx.font=font(700,cfs);capLines=wrap(ctx,capT,maxW-u*3)}
 const capH=capLines.length?capLines.length*cfs*1.3+u*2.4+u*1.6:0;
 const blockH=capH+(showTime?big*1.15:0)+wrapped.length*lh;
 const top=H-blockH-pad0*2.2, x=pad0+u*1.6, m=u*3;
 /* logo */
 let L=null;
 if(logoImg&&$('sLogo').checked){
  const lw0=Math.min(W,H)*0.22*(opt.lsize||1);
  const r=logoImg.width/logoImg.height;let lw=lw0,lh2=lw0/r;
  if(lh2>lw0*0.7){lh2=lw0*0.7;lw=lh2*r}
  let lx=W-lw-m,ly=m;
  if(opt.lpos==='tl')lx=m;
  if(opt.lpos==='br'){ly=H-lh2-m;if(blockH>0)ly=Math.max(m,top-lh2-u*2)}
  if(opt.lpos==='bl'){lx=pad0;ly=blockH>0?Math.max(m,top+pad0*.9-lh2-u*2.4):H-lh2-m}
  L={lx,ly,lw,lh2};
 }
 if(blockH>0){
  let gTop=top-u*8;if(L&&(opt.lpos==='bl'||opt.lpos==='br'))gTop=Math.min(gTop,L.ly-u*6);
  const g=ctx.createLinearGradient(0,gTop,0,H);
  g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.35,'rgba(0,0,0,.55)');g.addColorStop(1,'rgba(0,0,0,.78)');
  ctx.fillStyle=g;ctx.fillRect(0,gTop,W,H-gTop);
  let y=top+pad0;
  ctx.fillStyle='#ffc21a';ctx.fillRect(pad0,top+pad0*.9,u*.7,blockH);
  ctx.textBaseline='top';
  if(capLines.length){
   ctx.font=font(700,cfs);
   const bw=Math.max(...capLines.map(t=>ctx.measureText(t).width))+u*3,bh=capH-u*1.6;
   ctx.fillStyle='#ffc21a';
   if(ctx.roundRect){ctx.beginPath();ctx.roundRect(x,y,bw,bh,u*.8);ctx.fill()}else ctx.fillRect(x,y,bw,bh);
   ctx.fillStyle='#111';capLines.forEach((t,i)=>ctx.fillText(t,x+u*1.5,y+u*1.2+i*cfs*1.3));
   y+=capH;
  }
  ctx.shadowColor='rgba(0,0,0,.6)';ctx.shadowBlur=u*.6;
  if(showTime){
   ctx.font=font(700,big);ctx.fillStyle='#fff';
   const hm=pad(d.getHours())+':'+pad(d.getMinutes());ctx.fillText(hm,x,y);
   const hw=ctx.measureText(hm).width;
   ctx.font=font(600,fs*1.05);ctx.fillStyle='#ffc21a';ctx.fillText(DOW[d.getDay()],x+hw+u*2.4,y+big*.12);
   ctx.fillStyle='#fff';ctx.font=font(500,fs*1.05);
   ctx.fillText(pad(d.getDate())+'/'+pad(d.getMonth()+1)+'/'+d.getFullYear(),x+hw+u*2.4,y+big*.12+fs*1.3);
   y+=big*1.15;
  }
  for(const l of wrapped){ctx.font=font(l.b?700:500,fs);ctx.fillStyle='#fff';ctx.fillText(l.t,x,y);y+=lh}
 }
 ctx.shadowBlur=0;
 if(L)ctx.drawImage(logoImg,L.lx,L.ly,L.lw,L.lh2);
}
function render(fresh){
 if(!src)return;
 if(fresh||!shotTime)shotTime=new Date();
 const W=src.width,H=src.height;
 const c=document.createElement('canvas');c.width=W;c.height=H;
 const ctx=c.getContext('2d');ctx.drawImage(src,0,0,W,H);
 const d=shotTime;
 overlay(ctx,W,H,d);
 c.toBlob(b=>{
  if(!b){msg('Máy hết bộ nhớ khi xử lý ảnh.',true);return}
  lastBlob=b;
  lastName='CheckCam_'+d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+'_'+pad(d.getHours())+pad(d.getMinutes())+pad(d.getSeconds())+'.jpg';
  const o=$('out');if(o.src)URL.revokeObjectURL(o.src);o.src=URL.createObjectURL(b);
  view.classList.remove('live');view.classList.add('has');$('save').disabled=false;
  $('flip').textContent='Chụp lại';$('flip').disabled=false;$('cam').setAttribute('aria-label','Chụp lại');
  msg(fresh?'Đã chụp. Bấm "Lưu ảnh" để lưu vào Ảnh, hoặc "Chụp lại".':'Đã cập nhật ảnh.');
 },'image/jpeg',.95);
}

/* lưu: chia sẻ (iPhone: "Lưu hình ảnh") → tải về → khả năng tải của Claude */
$('save').onclick=async()=>{
 const isV=!!vBlob;const blob=isV?vBlob:lastBlob,name=isV?vName:lastName;
 if(!blob)return;
 const file=new File([blob],name,{type:blob.type||'image/jpeg'});
 try{
  if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file]});msg(isV?'Đã mở menu chia sẻ. Chọn "Lưu video".':'Đã mở menu chia sẻ. Chọn "Lưu hình ảnh".');afterSave();return}
 }catch(e){if(e.name==='AbortError')return}
 try{
  const dl=window.claude&&await window.claude.use('downloads');
  if(dl){await dl.save({filename:name,data:blob});msg('Đã lưu file.');afterSave();return}
 }catch(e){}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();
 msg('Đã tải ảnh. Nếu không thấy, nhấn giữ ảnh ở trên rồi chọn "Lưu vào Ảnh".');afterSave();
};
function afterSave(){remember();if($('capClear').checked)$('cap').value=''}

if('serviceWorker' in navigator&&location.protocol==='https:'){navigator.serviceWorker.register('sw.js').catch(()=>{})}
}
