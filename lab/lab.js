{
const $=id=>document.getElementById(id);
const st=(t,err)=>{$('st').textContent=t;$('st').className='st'+(err?' err':'')};
const bar=p=>{$('barI').style.width=Math.round(p*100)+'%'};
const pad=n=>String(n).padStart(2,'0');
const DOW=['Chủ nhật','Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy'];
const KEYS=['project','addr','who'];
try{const s=JSON.parse(localStorage.getItem('checkcam-lab')||'{}');KEYS.forEach(k=>{if(s[k])$(k).value=s[k]})}catch(e){}
KEYS.forEach(k=>$(k).addEventListener('input',()=>{try{const s={};KEYS.forEach(x=>s[x]=$(x).value);localStorage.setItem('checkcam-lab',JSON.stringify(s))}catch(e){}}));

let outBlob=null,outName='',busy=false;
$('rec').onclick=()=>!busy&&$('fRec').click();
$('pick').onclick=()=>!busy&&$('fPick').click();
$('pickF').onclick=()=>!busy&&$('fFile').click();
['fRec','fPick','fFile'].forEach(id=>$(id).addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)run(f)}));

function stats(rows){$('stats').innerHTML=rows.map(([a,b])=>'<tr><td></td><td></td></tr>').join('');
 const tr=$('stats').rows;rows.forEach(([a,b],i)=>{tr[i].cells[0].textContent=a;tr[i].cells[1].textContent=b})}
const mb=b=>(b/1048576).toFixed(1)+' MB';
const mbps=b=>(b/1e6).toFixed(1)+' Mbps';

function descOf(trak){
 const e=trak.mdia.minf.stbl.stsd.entries[0];
 const box=e.avcC||e.hvcC||e.vpcC||e.av1C;if(!box)return undefined;
 const s=new DataStream(undefined,0,DataStream.BIG_ENDIAN);box.write(s);
 return new Uint8Array(s.buffer,8);
}
function audioDesc(trak,at){
 try{const e=trak.mdia.minf.stbl.stsd.entries[0];const dsi=e.esds.esd.descs[0].descs[0];
  if(dsi&&dsi.data&&dsi.data.length)return new Uint8Array(dsi.data)}catch(er){}
 /* dựng AudioSpecificConfig từ mã codec, tần số, số kênh */
 const ot=+(at.codec.split('.')[2]||2),fr=[96000,88200,64000,48000,44100,32000,24000,22050,16000,12000,11025,8000,7350].indexOf(at.audio.sample_rate);
 const v=(ot<<11)|((fr<0?3:fr)<<7)|(at.audio.channel_count<<3);return new Uint8Array([v>>8,v&255]);
}
const wait=()=>new Promise(r=>setTimeout(r,0));

/* khung check-in, vẽ lên lớp riêng, chỉ vẽ lại khi đổi giây */
function makeOverlay(W,H){
 const c=document.createElement('canvas');c.width=W;c.height=H;const ctx=c.getContext('2d');
 let last='';
 return d=>{
  const key=Math.floor(d.getTime()/1000);if(key===last)return c;last=key;
  ctx.clearRect(0,0,W,H);
  const u=Math.min(W,H)/100,fs=u*3.4,lh=fs*1.32,pad0=u*3.2,x=pad0+u*1.6;
  const font=(w,s)=>w+' '+s+'px system-ui,-apple-system,"Segoe UI",sans-serif';
  const lines=[];
  if($('project').value.trim())lines.push({t:$('project').value.trim(),b:true});
  if($('addr').value.trim())lines.push({t:'📍 '+$('addr').value.trim()});
  if($('who').value.trim())lines.push({t:'Người quay: '+$('who').value.trim()});
  const big=u*9,blockH=big*1.15+lines.length*lh,top=H-blockH-pad0*2.2;
  const g=ctx.createLinearGradient(0,top-u*8,0,H);
  g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.35,'rgba(0,0,0,.5)');g.addColorStop(1,'rgba(0,0,0,.75)');
  ctx.fillStyle=g;ctx.fillRect(0,top-u*8,W,H-top+u*8);
  ctx.fillStyle='#ffc21a';ctx.fillRect(pad0,top+pad0*.9,u*.7,blockH);
  ctx.textBaseline='top';ctx.shadowColor='rgba(0,0,0,.6)';ctx.shadowBlur=u*.6;
  let y=top+pad0;
  ctx.font=font(700,big);ctx.fillStyle='#fff';
  const hm=pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds());ctx.fillText(hm,x,y);
  const hw=ctx.measureText(hm).width;
  ctx.font=font(600,fs*1.05);ctx.fillStyle='#ffc21a';ctx.fillText(DOW[d.getDay()],x+hw+u*2.4,y+big*.12);
  ctx.fillStyle='#fff';ctx.font=font(500,fs*1.05);
  ctx.fillText(pad(d.getDate())+'/'+pad(d.getMonth()+1)+'/'+d.getFullYear(),x+hw+u*2.4,y+big*.12+fs*1.3);
  y+=big*1.15;
  for(const l of lines){ctx.font=font(l.b?700:500,fs);ctx.fillStyle='#fff';ctx.fillText(l.t,x,y);y+=lh}
  ctx.shadowBlur=0;return c;
 };
}

async function run(file){
 busy=true;$('rec').disabled=$('pick').disabled=$('pickF').disabled=true;$('save').disabled=true;outBlob=null;
 $('out').style.display='none';bar(0);const t0=performance.now();
 try{
  if(!('VideoEncoder' in window)||!('VideoDecoder' in window))throw new Error('Trình duyệt này chưa có WebCodecs (cần iOS 16.4 trở lên).');
  st('Đang đọc video ('+mb(file.size)+')…');
  const buf=await file.arrayBuffer();buf.fileStart=0;
  const mp4=MP4Box.createFile();
  const info=await new Promise((ok,no)=>{mp4.onReady=ok;mp4.onError=e=>no(new Error('Không đọc được file video: '+e));mp4.appendBuffer(buf);mp4.flush()});
  const vt=info.videoTracks[0],at=info.audioTracks[0];
  if(!vt)throw new Error('File không có hình.');
  const vS=[],aS=[];
  mp4.onSamples=(id,u,s)=>{(u==='v'?vS:aS).push(...s)};
  mp4.setExtractionOptions(vt.id,'v',{nbSamples:1e9});
  if(at)mp4.setExtractionOptions(at.id,'a',{nbSamples:1e9});
  mp4.start();mp4.flush();
  await wait();
  if(!vS.length)throw new Error('Không tách được khung hình.');
  const durS=vt.duration/vt.timescale, fps=vS.length/durS;
  const srcBitrate=vS.reduce((a,s)=>a+s.size,0)*8/durS;
  const W=vt.video.width,H=vt.video.height;
  /* xoay theo ma trận trong file (iPhone lưu video dọc dạng ngang + xoay) */
  const m=vt.matrix||[65536,0,0,0,65536,0,0,0,1<<30];
  const a=m[0]/65536,b=m[1]/65536,c=m[3]/65536,d=m[4]/65536;
  const pts=[[0,0],[W,0],[0,H],[W,H]].map(([x,y])=>[a*x+c*y,b*x+d*y]);
  const minX=Math.min(...pts.map(p=>p[0])),minY=Math.min(...pts.map(p=>p[1]));
  const OW=Math.round(Math.max(...pts.map(p=>p[0]))-minX),OH=Math.round(Math.max(...pts.map(p=>p[1]))-minY);
  /* giờ bắt đầu quay: lấy trong file, nếu không có thì suy từ giờ lưu file */
  let start=info.created instanceof Date&&info.created.getFullYear()>2015?info.created:null,src='giờ ghi trong file';
  if(!start){start=new Date(file.lastModified-durS*1000);src='giờ lưu file trừ thời lượng'}
  const ageMin=(Date.now()-(start.getTime()+durS*1000))/60000;

  const dcfg={codec:vt.codec,codedWidth:W,codedHeight:H,description:descOf(mp4.getTrackById(vt.id))};
  if(!(await VideoDecoder.isConfigSupported(dcfg)).supported)throw new Error('Máy không giải mã được định dạng '+vt.codec+'.');
  const big=OW*OH>1920*1088;
  const bitrate=Math.round(Math.max(srcBitrate,big?20e6:8e6));
  const cands=[
   {codec:big?'hvc1.1.6.L153.B0':'hvc1.1.6.L123.B0',mux:'hevc',extra:{hevc:{format:'hevc'}}},
   {codec:big?'avc1.640033':'avc1.640028',mux:'avc',extra:{avc:{format:'avc'}}}];
  let ecfg=null,mux='';
  for(const k of cands){const cfg={codec:k.codec,width:OW,height:OH,bitrate,framerate:Math.round(fps),...k.extra};
   try{if((await VideoEncoder.isConfigSupported(cfg)).supported){ecfg=cfg;mux=k.mux;break}}catch(e){}}
  if(!ecfg)throw new Error('Máy không nén được video '+OW+'×'+OH+'.');

  const muxer=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),
   video:{codec:mux,width:OW,height:OH,frameRate:Math.round(fps)},
   audio:at?{codec:'aac',numberOfChannels:at.audio.channel_count,sampleRate:at.audio.sample_rate}:undefined,
   fastStart:'in-memory',firstTimestampBehavior:'offset'});
  let encErr=null,decErr=null,done=0,colour='';
  const enc=new VideoEncoder({output:(ch,meta)=>muxer.addVideoChunk(ch,meta),error:e=>encErr=e});
  enc.configure(ecfg);
  const canvas=document.createElement('canvas');canvas.width=OW;canvas.height=OH;
  const ctx=canvas.getContext('2d');const ov=makeOverlay(OW,OH);
  const kEvery=Math.max(1,Math.round(fps));
  const dec=new VideoDecoder({error:e=>decErr=e,output:fr=>{
   try{
    if(!colour&&fr.colorSpace)colour=[fr.colorSpace.primaries,fr.colorSpace.transfer].filter(Boolean).join(' / ');
    ctx.setTransform(a,b,c,d,-minX,-minY);ctx.drawImage(fr,0,0,W,H);ctx.setTransform(1,0,0,1,0,0);
    ctx.drawImage(ov(new Date(start.getTime()+fr.timestamp/1000)),0,0);
    const nf=new VideoFrame(canvas,{timestamp:fr.timestamp,duration:fr.duration||Math.round(1e6/fps)});
    enc.encode(nf,{keyFrame:done%kEvery===0});nf.close();done++;
   }finally{fr.close()}
  }});
  dec.configure(dcfg);
  st('Đang in khung check-in lên '+vS.length+' khung hình…');
  for(let i=0;i<vS.length;i++){
   const s=vS[i];
   dec.decode(new EncodedVideoChunk({type:s.is_sync?'key':'delta',timestamp:Math.round(s.cts*1e6/s.timescale),duration:Math.round(s.duration*1e6/s.timescale),data:s.data}));
   while(dec.decodeQueueSize>4||enc.encodeQueueSize>4){await wait();if(encErr||decErr)break}
   if(encErr||decErr)throw encErr||decErr;
   if(i%5===0){bar(done/vS.length);st('Đang xử lý '+done+'/'+vS.length+' khung hình ('+((performance.now()-t0)/1000).toFixed(0)+' giây)…')}
  }
  await dec.flush();await enc.flush();
  if(encErr||decErr)throw encErr||decErr;
  if(at){const ad=audioDesc(mp4.getTrackById(at.id),at);
   aS.forEach((s,i)=>muxer.addAudioChunkRaw(s.data,'key',Math.round(s.cts*1e6/s.timescale),Math.round(s.duration*1e6/s.timescale),
    i===0?{decoderConfig:{codec:at.codec,numberOfChannels:at.audio.channel_count,sampleRate:at.audio.sample_rate,description:ad}}:undefined))}
  muxer.finalize();dec.close();enc.close();
  outBlob=new Blob([muxer.target.buffer],{type:'video/mp4'});
  const dt=(performance.now()-t0)/1000;
  outName='CheckCam_'+start.getFullYear()+pad(start.getMonth()+1)+pad(start.getDate())+'_'+pad(start.getHours())+pad(start.getMinutes())+pad(start.getSeconds())+'.mp4';
  const v=$('out');if(v.src)URL.revokeObjectURL(v.src);v.src=URL.createObjectURL(outBlob);v.style.display='block';
  bar(1);$('save').disabled=false;
  st('Xong sau '+dt.toFixed(1)+' giây. Xem lại ở trên rồi bấm Lưu.');
  stats([
   ['Video gốc',vt.codec.split('.')[0]+' · '+OW+'×'+OH+' · '+fps.toFixed(1)+' fps'],
   ['Thời lượng',durS.toFixed(1)+' giây · '+mb(file.size)],
   ['Bitrate gốc',mbps(srcBitrate)],
   ['Màu gốc',colour||'không rõ'],
   ['Tiếng',at?at.codec+' · '+at.audio.sample_rate+' Hz (giữ nguyên)':'không có'],
   ['Video đã đóng dấu',mux+' · '+OW+'×'+OH+' · '+mbps(bitrate)],
   ['Dung lượng ra',mb(outBlob.size)],
   ['Thời gian xử lý',dt.toFixed(1)+' giây ('+(dt/durS).toFixed(2)+'× thời lượng)'],
   ['Giờ bắt đầu quay',start.toLocaleString('vi-VN')+' ('+src+')'],
   ['Độ mới',ageMin<5?'vừa quay':'quay cách đây '+Math.round(ageMin)+' phút']]);
 }catch(e){st('Lỗi: '+(e&&e.message||e),true);console.error(e)}
 busy=false;$('rec').disabled=$('pick').disabled=$('pickF').disabled=false;
}

$('save').onclick=async()=>{
 if(!outBlob)return;
 const f=new File([outBlob],outName,{type:'video/mp4'});
 try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f]});return}}catch(e){if(e.name==='AbortError')return}
 try{const dl=window.claude&&await window.claude.use('downloads');if(dl){await dl.save({filename:outName,data:outBlob});st('Đã lưu file.');return}}catch(e){}
 const a=document.createElement('a');a.href=URL.createObjectURL(outBlob);a.download=outName;document.body.appendChild(a);a.click();a.remove();
};
}
