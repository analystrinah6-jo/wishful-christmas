import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { OrbitControls } from "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js";

/*
  Wishful Christmas
  Local mode works immediately with browser storage.
  For cross-device shared rooms, add your Supabase URL and anon key below
  and run the SQL in supabase-setup.sql.
*/
const SUPABASE_URL = "";
const SUPABASE_ANON_KEY = "";

const $ = (id) => document.getElementById(id);
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const storeKey = "wishful-christmas-v1";
const params = new URLSearchParams(location.search);
const sharedRoomId = params.get("room");
let state = loadState();
let currentRoomId = sharedRoomId || state.rooms[0].id;
let isGuestView = Boolean(sharedRoomId);
let supabase = null;

function loadState(){
  try {
    const saved = JSON.parse(localStorage.getItem(storeKey));
    if(saved?.rooms?.length) return saved;
  } catch(e){}
  const room = {id:uid(),name:"The Christmas Living Room",theme:"classic",wishes:[],createdAt:Date.now()};
  return {rooms:[room],activeRoomId:room.id};
}
function persist(){ localStorage.setItem(storeKey, JSON.stringify(state)); }
function room(){ return state.rooms.find(r=>r.id===currentRoomId) || state.rooms[0]; }
function saveRoom(){ persist(); renderAll(); }
function toast(message){ const el=$("toast"); el.textContent=message; el.classList.add("show"); clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove("show"),2600); }

async function connectSupabase(){
  if(!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
  try{
    const {createClient}=await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
    supabase=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
    // Ensure the current room exists in the cloud before its invitation link is shared.
    if(!isGuestView) await cloudSaveRoom(room());
    await syncRoomFromCloud();
  }catch(e){ console.warn("Cloud connection unavailable; using local storage.",e); }
}
async function syncRoomFromCloud(){
  if(!supabase) return;
  const {data,error}=await supabase.from("christmas_rooms").select("*").eq("id",currentRoomId).maybeSingle();
  if(error || !data) return;
  const {data:wishes}=await supabase.from("christmas_wishes").select("*").eq("room_id",currentRoomId).order("created_at",{ascending:false});
  const existing=state.rooms.find(r=>r.id===currentRoomId);
  const cloudRoom={id:data.id,name:data.name,theme:data.theme||"classic",wishes:(wishes||[]).map(w=>({id:w.id,name:w.author_name,message:w.message,emoji:w.emoji||"⭐",createdAt:new Date(w.created_at).getTime()}))};
  if(existing) Object.assign(existing,cloudRoom); else state.rooms.unshift(cloudRoom);
  saveRoom();
}
async function cloudSaveRoom(r){
  if(!supabase) return;
  const {error}=await supabase.from("christmas_rooms").upsert({id:r.id,name:r.name,theme:r.theme});
  if(error) console.warn(error);
}
async function cloudSaveWish(r,w){
  if(!supabase) return;
  const {error}=await supabase.from("christmas_wishes").insert({id:w.id,room_id:r.id,author_name:w.name,message:w.message,emoji:w.emoji});
  if(error) console.warn(error);
}

function renderAll(){
  const r=room();
  $("roomTitle").textContent=r.name;
  $("wishCountLabel").textContent=`${r.wishes.length} ${r.wishes.length===1?"wish":"wishes"}`;
  $("treeList").innerHTML=state.rooms.map(t=>`
    <button class="tree-card ${t.id===currentRoomId?"active":""}" data-room="${t.id}">
      <span class="tree-thumb">🎄</span><span class="tree-meta"><strong>${escapeHtml(t.name)}</strong><small>${t.wishes.length} ${t.wishes.length===1?"wish":"wishes"} · Open tree</small></span>
    </button>`).join("");
  $("treeList").querySelectorAll("[data-room]").forEach(b=>b.addEventListener("click",()=>switchRoom(b.dataset.room)));
  const list=$("wishList");
  if(!r.wishes.length) list.innerHTML=`<div class="empty-state"><span>✧</span><p>Your first Christmas wish is waiting to be written.</p></div>`;
  else list.innerHTML=[...r.wishes].reverse().map(w=>`<article class="wish-card"><div class="wish-card-head"><span class="wish-emoji">${escapeHtml(w.emoji)}</span><strong>${escapeHtml(w.name)}</strong></div><p>${escapeHtml(w.message)}</p></article>`).join("");
  $("addWishMain").textContent=isGuestView?"＋ Leave a Christmas wish":"＋ Add a Christmas wish";
  $("addWishTop").textContent=isGuestView?"＋ Leave wish":"＋ Add wish";
  $("shareTopBtn").style.display=isGuestView?"none":"inline-flex";
  $("editTitle").textContent="Edit your room";
  $("editRoomName").value=r.name;
  $("treeTheme").value=r.theme;
  if(window.updateTreeTheme) window.updateTreeTheme(r.theme);
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function switchRoom(id){currentRoomId=id;isGuestView=false;history.replaceState(null,"",location.pathname);renderAll();toast("Your Christmas tree is ready.");}
function openModal(id){$(id).classList.remove("hidden");}
function closeModal(id){$(id).classList.add("hidden");}
function addWish(name,message,emoji){
  const r=room(); const wish={id:uid(),name:name.trim(),message:message.trim(),emoji,createdAt:Date.now()};
  r.wishes.push(wish); saveRoom(); cloudSaveWish(r,wish); toast("Your wish is now shining on the tree ✨");
}
function showWishModal(){ $("wishForm").reset(); openModal("modalBackdrop"); $("wishName").focus(); }
$("addWishMain").addEventListener("click",showWishModal);
$("addWishTop").addEventListener("click",showWishModal);
$("closeModal").addEventListener("click",()=>closeModal("modalBackdrop"));
$("modalBackdrop").addEventListener("click",e=>{if(e.target.id==="modalBackdrop")closeModal("modalBackdrop")});
$("wishForm").addEventListener("submit",e=>{
  e.preventDefault();
  const name=$("wishName").value.trim(),message=$("wishMessage").value.trim();
  if(!name||!message){toast("Please add your name and wish.");return;}
  addWish(name,message,$("wishEmoji").value);closeModal("modalBackdrop");
});
$("newTreeBtn").addEventListener("click",()=>{
  const name=prompt("Give your Christmas tree a room name:", "My Christmas Wonderland");
  if(name===null)return;
  if(!name.trim()){toast("Please enter a room name.");return;}
  const r={id:uid(),name:name.trim().slice(0,42),theme:"classic",wishes:[],createdAt:Date.now()};
  state.rooms.unshift(r);currentRoomId=r.id;isGuestView=false;history.replaceState(null,"",location.pathname);saveRoom();cloudSaveRoom(r);toast("A new Christmas tree has been planted!");
});
$("closeEdit").addEventListener("click",()=>closeModal("editBackdrop"));
$("editBackdrop").addEventListener("click",e=>{if(e.target.id==="editBackdrop")closeModal("editBackdrop")});
$("editForm").addEventListener("submit",e=>{
  e.preventDefault();const r=room();r.name=$("editRoomName").value.trim().slice(0,42);r.theme=$("treeTheme").value;saveRoom();cloudSaveRoom(r);closeModal("editBackdrop");toast("Your room has been updated.");
});
$("viewBtn").addEventListener("click",()=>{if(window.focusRoom)window.focusRoom();toast("Drag to explore your Christmas room.");});
$("resetView").addEventListener("click",()=>window.resetCamera?.());
$("zoomIn").addEventListener("click",()=>window.zoomCamera?.(0.82));
$("zoomOut").addEventListener("click",()=>window.zoomCamera?.(1.2));
$("shareTopBtn").addEventListener("click",()=>{
  const url=new URL(location.href);url.searchParams.set("room",room().id);$("shareUrl").value=url.toString();openModal("shareBackdrop");
});
$("closeShare").addEventListener("click",()=>closeModal("shareBackdrop"));
$("shareBackdrop").addEventListener("click",e=>{if(e.target.id==="shareBackdrop")closeModal("shareBackdrop")});
$("copyShare").addEventListener("click",async()=>{try{await navigator.clipboard.writeText($("shareUrl").value);toast("Invitation link copied!");}catch(e){$("shareUrl").select();document.execCommand("copy");toast("Invitation link copied!");}});
$("shareTopBtn").addEventListener("click",()=>{ $("shareHint").textContent=supabase?"Cloud sharing is enabled for this room.":"Local preview: configure Supabase to let guests on other devices save wishes to the same room."; });
let audioCtx=null,oscillators=[],musicOn=false;
$("musicBtn").addEventListener("click",()=>{
  if(!audioCtx){audioCtx=new (window.AudioContext||window.webkitAudioContext)();}
  if(musicOn){oscillators.forEach(o=>{try{o.stop()}catch(e){}});oscillators=[];musicOn=false;$("musicLabel").textContent="Play Christmas music";$("musicBtn").querySelector(".music-state").textContent="OFF";return;}
  // A gentle original bell-like arpeggio; no external copyrighted recording.
  const notes=[523.25,659.25,783.99,659.25,587.33,698.46,880,698.46];
  notes.forEach((freq,i)=>{const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.type="sine";osc.frequency.value=freq;gain.gain.value=0;osc.connect(gain);gain.connect(audioCtx.destination);const t=audioCtx.currentTime+i*.34;gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.035*Number($("volumeControl").value),t+.03);gain.gain.exponentialRampToValueAtTime(.001,t+.29);osc.start(t);osc.stop(t+.31);oscillators.push(osc);});
  musicOn=true;$("musicLabel").textContent="Christmas music playing";$("musicBtn").querySelector(".music-state").textContent="ON";setTimeout(()=>{musicOn=false;$("musicLabel").textContent="Play Christmas music";$("musicBtn").querySelector(".music-state").textContent="OFF";},3300);
});
$("volumeControl").addEventListener("input",()=>{});
if(isGuestView){
  const found=state.rooms.find(r=>r.id===currentRoomId);
  if(!found){state.rooms.unshift({id:currentRoomId,name:"A Christmas Wonderland",theme:"classic",wishes:[],createdAt:Date.now()});}
  $("roomTitle").textContent="A Christmas Wonderland";
}
renderAll();
connectSupabase();

// -------------------- Three.js Christmas room --------------------
const mount=$("scene");
const scene=new THREE.Scene();scene.background=new THREE.Color(0x172e38);scene.fog=new THREE.Fog(0x172e38,13,25);
const camera=new THREE.PerspectiveCamera(43,mount.clientWidth/mount.clientHeight,.1,100);camera.position.set(7.3,5.2,9.2);
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(mount.clientWidth,mount.clientHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;mount.appendChild(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,2.1,0);controls.enableDamping=true;controls.dampingFactor=.055;controls.minDistance=6;controls.maxDistance=16;controls.maxPolarAngle=Math.PI*.49;controls.minPolarAngle=.35;
scene.add(new THREE.HemisphereLight(0xc9e4ff,0x5c3925,1.45));
const keyLight=new THREE.DirectionalLight(0xffe1ad,2.5);keyLight.position.set(-4,8,5);keyLight.castShadow=true;keyLight.shadow.mapSize.set(1024,1024);scene.add(keyLight);
const warm=new THREE.PointLight(0xffb45e,24,13);warm.position.set(2.6,3.3,-2.3);scene.add(warm);
const floorMat=new THREE.MeshStandardMaterial({color:0x79543a,roughness:.82});
const floor=new THREE.Mesh(new THREE.BoxGeometry(14,.25,12),floorMat);floor.position.y=-.13;floor.receiveShadow=true;scene.add(floor);
for(let i=0;i<19;i++){const plank=new THREE.Mesh(new THREE.BoxGeometry(13.8,.012,.015),new THREE.MeshStandardMaterial({color:i%2?0x9b704b:0x5c3e2d,roughness:1}));plank.position.set(0,.005,-5.4+i*.6);scene.add(plank);}
const wallMat=new THREE.MeshStandardMaterial({color:0xd7c8a8,roughness:1});
const backWall=new THREE.Mesh(new THREE.BoxGeometry(14,7,.22),wallMat);backWall.position.set(0,3.35,-5.9);scene.add(backWall);
const sideWall=new THREE.Mesh(new THREE.BoxGeometry(.22,7,12),wallMat);sideWall.position.set(-7,3.35,0);scene.add(sideWall);
const trimMat=new THREE.MeshStandardMaterial({color:0x684a36,roughness:.8});
function box(w,h,d,x,y,z,mat){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m;}
const windowFrame=new THREE.MeshStandardMaterial({color:0x523d32,roughness:.8});
box(3.55,2.55,.12,-3.2,3.55,-5.73,windowFrame);box(3.3,2.3,.08,-3.2,3.55,-5.63,new THREE.MeshStandardMaterial({color:0x203c54,emissive:0x18364d,emissiveIntensity:.5}));
box(.07,2.3,.12,-3.2,3.55,-5.52,trimMat);box(3.3,.07,.12,-3.2,3.55,-5.52,trimMat);
const curtainMat=new THREE.MeshStandardMaterial({color:0x1c5144,roughness:.9});
box(.45,3,.35,-5.25,3.6,-5.38,curtainMat);box(.45,3,.35,-1.15,3.6,-5.38,curtainMat);
const snowGroup=new THREE.Group();scene.add(snowGroup);const snowGeo=new THREE.BufferGeometry();const snowPositions=[];for(let i=0;i<420;i++)snowPositions.push((Math.random()-.5)*12,Math.random()*6+1,-5.45+(Math.random()-.5)*.5);snowGeo.setAttribute("position",new THREE.Float32BufferAttribute(snowPositions,3));const snow=new THREE.Points(snowGeo,new THREE.PointsMaterial({color:0xffffff,size:.045,transparent:true,opacity:.9}));snowGroup.add(snow);
const rug=new THREE.Mesh(new THREE.CircleGeometry(2.65,64),new THREE.MeshStandardMaterial({color:0xe9e2d4,roughness:1}));rug.rotation.x=-Math.PI/2;rug.position.y=.012;rug.position.z=.25;rug.receiveShadow=true;scene.add(rug);
const rugRing=new THREE.Mesh(new THREE.RingGeometry(2.45,2.52,64),new THREE.MeshStandardMaterial({color:0xbda779,roughness:1}));rugRing.rotation.x=-Math.PI/2;rugRing.position.set(0,.02,.25);scene.add(rugRing);
// Fireplace at right wall
box(2.5,2.2,.55,4.5,1.1,-5.25,new THREE.MeshStandardMaterial({color:0xbca98b,roughness:1}));
box(1.45,1.05,.15,4.5,.75,-4.94,new THREE.MeshStandardMaterial({color:0x1d2221,roughness:.9}));
box(2.8,.18,.72,4.5,2.25,-5.2,new THREE.MeshStandardMaterial({color:0x634633,roughness:.8}));
const flameMat=new THREE.MeshStandardMaterial({color:0xff8c32,emissive:0xff4b10,emissiveIntensity:2,transparent:true,opacity:.9});
const flames=[];for(let i=0;i<5;i++){const f=new THREE.Mesh(new THREE.ConeGeometry(.17+Math.random()*.08,.7+Math.random()*.4,8),flameMat.clone());f.position.set(4.05+i*.22,.55,-4.82);f.rotation.z=(Math.random()-.5)*.35;scene.add(f);flames.push(f);}
const fireLight=new THREE.PointLight(0xff6b25,5,5);fireLight.position.set(4.5,1,-4.2);scene.add(fireLight);
// Sofa left side
const sofaMat=new THREE.MeshStandardMaterial({color:0x31574a,roughness:.95});
box(3.1,.75,1.15,-4.1,.62,1.1,sofaMat);box(3.1,1.35,.35,-4.1,1.05,1.58,sofaMat);box(.38,1,-1,-5.65,.9,1.1,sofaMat);box(.38,1,1,-2.55,.9,1.1,sofaMat);
const pillowMat=new THREE.MeshStandardMaterial({color:0xb65c45,roughness:1});box(.65,.55,.22,-4.9,1.12,1.1,pillowMat);box(.65,.55,.22,-3.5,1.12,1.1,new THREE.MeshStandardMaterial({color:0xd8bd79,roughness:1}));
// Bookshelf on left wall
box(.22,2.8,2.1,-6.55,1.55,-2.4,trimMat);for(let y=.55;y<2.8;y+=.72)box(.28,.09,2.05,-6.48,y,-2.4,trimMat);
for(let i=0;i<13;i++){const h=.3+Math.random()*.35;const b=box(.12,h,.12,-6.35,.65+Math.floor(i/5)*.72,-3.15+(i%5)*.32,new THREE.MeshStandardMaterial({color:[0x9c5544,0x45685b,0xc6a45f,0x425b70][i%4]}));}
// Tree base and trunk
const treeGroup=new THREE.Group();treeGroup.position.set(.55,0,-.7);scene.add(treeGroup);
const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.16,.24,1.2,10),new THREE.MeshStandardMaterial({color:0x68442b,roughness:1}));trunk.position.y=.65;treeGroup.add(trunk);
const greenMats=[0x164c36,0x1b5b3e,0x236544].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:.9}));
const treeLayers=[];for(let i=0;i<5;i++){const radius=1.5-i*.23,height=1.65;const cone=new THREE.Mesh(new THREE.ConeGeometry(radius,height,12,1),greenMats[i%3]);cone.position.y=1.35+i*.72;cone.castShadow=true;treeGroup.add(cone);treeLayers.push(cone);}
const ornamentGroup=new THREE.Group();treeGroup.add(ornamentGroup);
const ornamentMats=[0xc64c3e,0xe3c36f,0x8da9a2,0xf0e8d5].map(c=>new THREE.MeshStandardMaterial({color:c,metalness:.35,roughness:.25}));
for(let i=0;i<47;i++){const y=.75+Math.random()*4.1;const maxR=1.48-(y/5.3)*1.25;const a=Math.random()*Math.PI*2;const r=maxR*.96;const ball=new THREE.Mesh(new THREE.SphereGeometry(.075+Math.random()*.035,12,12),ornamentMats[i%4]);ball.position.set(Math.cos(a)*r,y,Math.sin(a)*r);ball.castShadow=true;ornamentGroup.add(ball);}
const lightGroup=new THREE.Group();treeGroup.add(lightGroup);const bulbs=[];for(let i=0;i<95;i++){const y=.55+i/95*4.45;const radius=1.42-(y/5.3)*1.2;const a=i*.48;const bulb=new THREE.Mesh(new THREE.SphereGeometry(.035,8,8),new THREE.MeshBasicMaterial({color:i%3===0?0xffdf8a:i%3===1?0xffa6a0:0xb5d9cb}));bulb.position.set(Math.cos(a)*radius,y,Math.sin(a)*radius);lightGroup.add(bulb);bulbs.push(bulb);}
const starMat=new THREE.MeshStandardMaterial({color:0xffd76c,emissive:0xffb51b,emissiveIntensity:2,metalness:.6,roughness:.25});
const star=new THREE.Mesh(new THREE.OctahedronGeometry(.32,0),starMat);star.position.y=5.55;treeGroup.add(star);
const starGlow=new THREE.PointLight(0xffd06a,3,4);starGlow.position.set(0,5.5,0);treeGroup.add(starGlow);
// gifts
const giftColors=[0x9c3e35,0xd4b66b,0x285a48,0xeee2c9];for(let i=0;i<8;i++){const x=(Math.random()-.5)*2.5,z=(Math.random()-.5)*1.7;const w=.35+Math.random()*.32,h=.3+Math.random()*.32;const mat=new THREE.MeshStandardMaterial({color:giftColors[i%4],roughness:.6});const g=new THREE.Mesh(new THREE.BoxGeometry(w,h,w),mat);g.position.set(x,h/2,z);g.castShadow=true;treeGroup.add(g);const ribbon=box(w*.12,h+.02,w+.02,x,h/2,z,new THREE.MeshStandardMaterial({color:0xe9d18e,roughness:.5}));ribbon.rotation.y=Math.PI/2;}
// garland lights on ceiling
for(let i=0;i<15;i++){const bulb=new THREE.Mesh(new THREE.SphereGeometry(.055,8,8),new THREE.MeshBasicMaterial({color:i%2?0xffd77c:0xffe9c1}));bulb.position.set(-5.8+i*.83,6.1,-4.8);scene.add(bulb);}
function updateTreeTheme(theme){
  const palettes={classic:[0xc64c3e,0xe3c36f,0x8da9a2,0xf0e8d5],gold:[0xe6bd5b,0xf5df9d,0xc08b37,0xffedc4],candy:[0xe94f63,0x64b9a4,0xf3d16b,0xf4eee0],winter:[0xc5dbe7,0xf0f4f5,0x91aebd,0xd8c9e8]};
  const colors=palettes[theme]||palettes.classic;ornamentMats.forEach((m,i)=>m.color.setHex(colors[i]));bulbs.forEach((b,i)=>b.material.color.setHex(colors[i%4]));
}
window.updateTreeTheme=updateTreeTheme;
window.focusRoom=()=>{controls.target.set(0,2.1,0);camera.position.set(7.3,5.2,9.2);};
window.resetCamera=window.focusRoom;
window.zoomCamera=(factor)=>{const offset=camera.position.clone().sub(controls.target).multiplyScalar(factor);camera.position.copy(controls.target).add(offset);};
let clock=new THREE.Clock();
function animate(){requestAnimationFrame(animate);const t=clock.getElapsedTime();controls.update();snowGeo.attributes.position.array.forEach((v,i)=>{});const p=snowGeo.attributes.position;for(let i=0;i<p.count;i++){let y=p.getY(i)-.012;if(y<.8)y=7;p.setY(i,y);p.setX(i,p.getX(i)+Math.sin(t+i)*.0008);}p.needsUpdate=true;flames.forEach((f,i)=>{f.scale.y=.8+Math.sin(t*8+i)*.22;f.rotation.z=Math.sin(t*4+i)*.18;});fireLight.intensity=4.5+Math.sin(t*12)*1.3;bulbs.forEach((b,i)=>{b.material.opacity=.55+.45*Math.sin(t*2.5+i*.8);});star.rotation.y=t*.45;star.scale.setScalar(1+.06*Math.sin(t*3));starGlow.intensity=2.6+.8*Math.sin(t*3);renderer.render(scene,camera);}
animate();
const resizeObserver=new ResizeObserver(()=>{const w=mount.clientWidth,h=mount.clientHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);});resizeObserver.observe(mount);
setTimeout(()=>{$("loading").classList.add("done");setTimeout(()=>$("loading").remove(),700);},900);
