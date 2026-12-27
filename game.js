const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W=innerWidth,H=innerHeight,dpr=1;
function resize(){ dpr=Math.min(devicePixelRatio||1,2); W=innerWidth;H=innerHeight;canvas.width=W*dpr;canvas.height=H*dpr;canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(dpr,0,0,dpr,0,0); }
addEventListener('resize',resize);resize();

const keys={}, mouse={x:W/2,y:H/2,down:false};
addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(e.key.toLowerCase()==='r')reload();});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
canvas.addEventListener('mousemove',e=>{mouse.x=e.clientX;mouse.y=e.clientY;document.getElementById('crosshair').style.left=e.clientX+'px';document.getElementById('crosshair').style.top=e.clientY+'px';});
canvas.addEventListener('mousedown',()=>mouse.down=true);addEventListener('mouseup',()=>mouse.down=false);

const world={w:2600,h:1800};
let cam={x:0,y:0},player,enemies=[],bullets=[],particles=[],loot=[],obstacles=[],gameStarted=false,gameOver=false,killCount=0,shake=0,zoneTimer=30,last=0;

const rand=(a,b)=>a+Math.random*(b-a); // replaced below
function random(a,b){return a+Math.random()*(b-a)}

function makeObstacles(){
  obstacles=[];
  const seed=[[420,300,190,90],[780,250,110,140],[1180,320,220,80],[1580,260,120,180],[1940,470,220,100],[340,760,130,190],[620,1050,230,100],[1050,820,130,130],[1450,1000,220,140],[1900,850,150,200],[2150,1300,190,90],[900,1450,160,100],[150,1450,120,120],[1250,1450,260,80]];
  seed.forEach(o=>obstacles.push({x:o[0],y:o[1],w:o[2],h:o[3],type:Math.random()<.25?'crate':'wall'}));
}
function spawnEnemy(){
  let x,y,tries=0; do{x=random(80,world.w-80);y=random(80,world.h-80);tries++;}while(Math.hypot(x-player.x,y-player.y)<500&&tries<100);
  enemies.push({x,y,r:17,hp:45,maxHp:45,angle:0,speed:random(65,95),hit:0,fire:random(.2,1)});
}
function reset(){
  makeObstacles();player={x:world.w/2,y:world.h/2,r:18,hp:100,angle:0,ammo:30,reserve:120,reloading:false};
  enemies=[];bullets=[];particles=[];loot=[];killCount=0;zoneTimer=30;gameOver=false;shake=0;
  for(let i=0;i<10;i++)spawnEnemy();
  document.getElementById('killCount').textContent='0';updateAmmo();updateHealth();
}

function reload(){if(!player||player.reloading||player.ammo===30||player.reserve<=0)return;player.reloading=true;setTimeout(()=>{if(!gameOver&&player){const n=Math.min(30-player.ammo,player.reserve);player.ammo+=n;player.reserve-=n;player.reloading=false;updateAmmo();}},850)}
function updateAmmo(){document.getElementById('ammoCount').textContent=(player?.reloading?'...':player?.ammo)+'/ '+(player?.reserve||0)}
function updateHealth(){document.getElementById('health').style.width=Math.max(0,player?.hp||0)+'%';document.getElementById('hpText').textContent=Math.ceil(player?.hp||0)}

function start(){reset();gameStarted=true;document.getElementById('menu').classList.add('hidden');last=performance.now();}
document.getElementById('play').onclick=start;

function circleRect(cx,cy,r,rect){let x=Math.max(rect.x,Math.min(cx,rect.x+rect.w)),y=Math.max(rect.y,Math.min(cy,rect.y+rect.h));return Math.hypot(cx-x,cy-y)<r}
function collideCircle(o){for(const b of obstacles){if(circleRect(o.x,o.y,o.r,b))return b}return null}

function shoot(){
  if(!player||player.reloading||player.ammo<=0)return;
  player.ammo--;updateAmmo();
  const spread=random(-.025,.025),a=player.angle+spread;
  bullets.push({x:player.x+Math.cos(a)*28,y:player.y+Math.sin(a)*28,vx:Math.cos(a)*760,vy:Math.sin(a)*760,life:1.1,from:'player'});
  for(let i=0;i<4;i++)particles.push({x:player.x+Math.cos(a)*30,y:player.y+Math.sin(a)*30,vx:random(-40,40)+Math.cos(a)*random(30,90),vy:random(-40,40)+Math.sin(a)*random(30,90),life:.12,color:'#ffd66b'});
  shake=3;
  if(player.ammo===0)setTimeout(()=>reload(),150);
}

function update(dt){
  if(!gameStarted||gameOver)return;
  zoneTimer-=dt;if(zoneTimer<0)zoneTimer=30;document.getElementById('zoneTime').textContent='0:'+String(Math.ceil(zoneTimer)).padStart(2,'0');
  let dx=(keys.d?1:0)-(keys.a?1:0),dy=(keys.s?1:0)-(keys.w?1:0);let len=Math.hypot(dx,dy)||1;dx/=len;dy/=len;
  let ox=player.x,oy=player.y;player.x+=dx*210*dt;player.y+=dy*210*dt;player.x=Math.max(player.r,Math.min(world.w-player.r,player.x));player.y=Math.max(player.r,Math.min(world.h-player.r,player.y));if(collideCircle(player)){player.x=ox;player.y=oy}
  const wx=mouse.x+cam.x,wy=mouse.y+cam.y;player.angle=Math.atan2(wy-player.y,wx-player.x);
  if(mouse.down)shoot();

  for(let i=bullets.length-1;i>=0;i--){const b=bullets[i];b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;let hit=false;
    if(obstacles.some(o=>b.x>o.x&&b.x<o.x+o.w&&b.y>o.y&&b.y<o.y+o.h))hit=true;
    if(b.from==='player'){for(let j=enemies.length-1;j>=0;j--){const e=enemies[j];if(Math.hypot(b.x-e.x,b.y-e.y)<e.r){e.hp-=28;e.hit=.12;hit=true;if(e.hp<=0){for(let p=0;p<12;p++)particles.push({x:e.x,y:e.y,vx:random(-120,120),vy:random(-120,120),life:random(.3,.7),color:'#c94242'});loot.push({x:e.x,y:e.y,r:10,type:Math.random()<.35?'ammo':'med'});enemies.splice(j,1);killCount++;document.getElementById('killCount').textContent=killCount;if(enemies.length<12&&Math.random()<.7)setTimeout(()=>{if(gameStarted&&!gameOver&&enemies.length<14)spawnEnemy()},500)}}}}
    else if(Math.hypot(b.x-player.x,b.y-player.y)<player.r){player.hp-=7;hit=true;updateHealth();if(player.hp<=0){gameOver=true;document.getElementById('menuText').textContent=`Eliminated · ${killCount} kills`;document.querySelector('#play').textContent='PLAY AGAIN';document.getElementById('menu').classList.remove('hidden');}}
    if(hit||b.life<=0||b.x<0||b.y<0||b.x>world.w||b.y>world.h)bullets.splice(i,1);
  }
  for(const e of enemies){e.hit=Math.max(0,e.hit-dt);let a=Math.atan2(player.y-e.y,player.x-e.x);e.angle=a;let dist=Math.hypot(player.x-e.x,player.y-e.y);if(dist>170){let ex=e.x+Math.cos(a)*e.speed*dt,ey=e.y+Math.sin(a)*e.speed*dt;let oldx=e.x,oldy=e.y;e.x=ex;e.y=ey;if(collideCircle({...e,r:e.r}))e.x=oldx,e.y=oldy}else{e.fire-=dt;if(e.fire<=0){let spread=random(-.12,.12);bullets.push({x:e.x,y:e.y,vx:Math.cos(a+spread)*520,vy:Math.sin(a+spread)*520,life:1.3,from:'enemy'});e.fire=random(.6,1.1)}}}
  for(let i=loot.length-1;i>=0;i--){const l=loot[i];if(Math.hypot(player.x-l.x,player.y-l.y)<30){if(l.type==='ammo')player.reserve=Math.min(180,player.reserve+30);else player.hp=Math.min(100,player.hp+25);updateAmmo();updateHealth();loot.splice(i,1)}}
  for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;if(p.life<=0)particles.splice(i,1)}
  cam.x+=(player.x-W/2-cam.x)*.12;cam.y+=(player.y-H/2-cam.y)*.12;cam.x=Math.max(0,Math.min(world.w-W,cam.x));cam.y=Math.max(0,Math.min(world.h-H,cam.y));
}

function draw(){
  ctx.clearRect(0,0,W,H);ctx.save();let sx=shake?random(-shake,shake):0,sy=shake?random(-shake,shake):0;shake*=.8;ctx.translate(-cam.x+sx,-cam.y+sy);
  ctx.fillStyle='#7b8a72';ctx.fillRect(0,0,world.w,world.h);
  ctx.globalAlpha=.12;ctx.fillStyle='#4a5b48';for(let x=0;x<world.w;x+=80)ctx.fillRect(x,0,1,world.h);for(let y=0;y<world.h;y+=80)ctx.fillRect(0,y,world.w,1);ctx.globalAlpha=1;
  ctx.strokeStyle='rgba(255,255,255,.06)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(world.w/2,world.h/2,680,0,Math.PI*2);ctx.stroke();
  // road
  ctx.fillStyle='#5d665e';ctx.fillRect(0,620,world.w,180);ctx.fillRect(1050,0,150,world.h);ctx.fillStyle='rgba(220,210,160,.35)';ctx.fillRect(0,708,world.w,4);ctx.fillRect(1123,0,4,world.h);
  for(const o of obstacles){ctx.fillStyle=o.type==='crate'?'#8a663d':'#4b5352';ctx.fillRect(o.x,o.y,o.w,o.h);ctx.strokeStyle='rgba(255,255,255,.14)';ctx.strokeRect(o.x+4,o.y+4,o.w-8,o.h-8);if(o.type==='crate'){ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(o.x,o.y);ctx.lineTo(o.x+o.w,o.y+o.h);ctx.moveTo(o.x+o.w,o.y);ctx.lineTo(o.x,o.y+o.h);ctx.stroke()}}
  for(const l of loot){ctx.fillStyle=l.type==='ammo'?'#ffd21a':'#63d58a';ctx.beginPath();ctx.arc(l.x,l.y,l.r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#222';ctx.font='bold 11px Arial';ctx.textAlign='center';ctx.fillText(l.type==='ammo'?'+':'+',l.x,l.y+4)}
  for(const e of enemies){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.angle);ctx.fillStyle=e.hit?'#f1a0a0':'#b94d4d';ctx.beginPath();ctx.arc(0,0,e.r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#4e2020';ctx.fillRect(8,-5,22,10);ctx.restore();ctx.fillStyle='#351719';ctx.fillRect(e.x-20,e.y-e.r-12,40,5);ctx.fillStyle='#ef5b55';ctx.fillRect(e.x-20,e.y-e.r-12,40*(e.hp/e.maxHp),5)}
  if(player){ctx.save();ctx.translate(player.x,player.y);ctx.rotate(player.angle);ctx.fillStyle='#f2f5ed';ctx.beginPath();ctx.arc(0,0,player.r,0,Math.PI*2);ctx.fill();ctx.fillStyle='#20292d';ctx.fillRect(7,-7,29,14);ctx.fillStyle='#3b87ad';ctx.beginPath();ctx.arc(-3,-2,10,0,Math.PI*2);ctx.fill();ctx.restore();}
  ctx.fillStyle='#fff7b0';for(const b of bullets){ctx.beginPath();ctx.arc(b.x,b.y,2.5,0,Math.PI*2);ctx.fill()}
  for(const p of particles){ctx.globalAlpha=Math.max(0,p.life*3);ctx.fillStyle=p.color;ctx.fillRect(p.x-2,p.y-2,4,4)}ctx.globalAlpha=1;
  ctx.strokeStyle='rgba(58,72,82,.18)';ctx.lineWidth=4;ctx.strokeRect(0,0,world.w,world.h);ctx.restore();
}
function loop(t){let dt=Math.min(.033,(t-last)/1000||0);last=t;update(dt);draw();requestAnimationFrame(loop)}
reset();requestAnimationFrame(loop);
