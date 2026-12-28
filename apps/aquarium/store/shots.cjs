// 商店截图（真实界面，不加边框）：先在仓库根目录开 python3 -m http.server 8123，再 node shots.cjs phone|wide|pad ocean,river,deep,cave,bay,polar,jelly:breath zh|ja|en
// 存进当前目录的 shots/；phone 是 1320×2868，wide 是横屏 2868×1320，pad 是 2064×2752，正好是商店要的尺寸。需要装 playwright
const { chromium } = require("playwright"); const [,,D,L,G="zh"]=process.argv; const V={phone:[440,956,3],wide:[956,440,3],pad:[1032,1376,2]}[D];
(async()=>{ const b=await chromium.launch({args:["--use-gl=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]}); const p=await b.newPage({viewport:{width:V[0],height:V[1]},deviceScaleFactor:V[2],hasTouch:true,isMobile:true}); p.on("pageerror",e=>console.log("ERR",e.message));
 await p.goto("http://127.0.0.1:8123/worlds/aquarium/index.html?app=1&lang="+G); await p.waitForFunction(()=>window.__ak&&document.querySelector("#title.ready"),null,{timeout:60000}); await p.addStyleTag({content:"#sign,#toast,#turn,#strip{display:none!important}"}); await p.evaluate(()=>{ __ak.S().rep=999; document.querySelector("#title").remove(); document.body.classList.remove("pre"); __ak.stage.home=0; __ak.stop(); __ak.stage.q.setMode&&__ak.stage.q.setMode("sharp"); const m=document.querySelector("#modal"); m.hidden=true; m.innerHTML=""; });
 for(const s of L.split(",")){ const [h,k]=s.split(":"); await p.evaluate(async(h)=>{ if(h!==__ak.S().hall) await __ak.go(h); __ak.stop(); },h); await p.waitForFunction(()=>!__ak.busy,null,{timeout:60000});
  await p.evaluate(()=>{ __ak.stop(); for(let i=0;i<170;i++) __ak.step(1/20); const m=document.querySelector("#modal"); m.hidden=true; });
  if(k==="breath"){ await p.evaluate(()=>{ __ak.run&&__ak.run(); __ak.calm.open(); }); await p.waitForTimeout(400); await p.click("[data-m]"); await p.waitForTimeout(400); await p.click("[data-w=breath] [data-n]"); await p.waitForTimeout(5000); }
  if(k==="book"){ await p.evaluate(()=>__ak.guests.book()); await p.waitForTimeout(500); }
  if(k==="codex"){ await p.evaluate(()=>__ak.codex()); await p.waitForTimeout(1500); }
  await p.evaluate(()=>__ak.stage.render()); await p.screenshot({path:`shots/${G}-${D}-${L.split(",").indexOf(s)+1}-${h}.jpg`,type:"jpeg",quality:92}); console.log(D,s); }
 await b.close(); })();
