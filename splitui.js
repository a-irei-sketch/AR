/* Screen split for the AR pages: left of the divider shows one model (no rules / current), right shows the plan.
   SplitUI.mount(opts) builds the divider, labels and buttons; SplitUI.render(...) draws both halves with scissor tests. */
(function(){
  const css=`
.su-line{position:fixed;top:0;bottom:0;width:0;z-index:9;pointer-events:none}
.su-line::before{content:"";position:absolute;top:0;bottom:0;left:-1.5px;width:3px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.25)}
.su-knob{position:absolute;top:42%;left:-26px;width:52px;height:52px;border-radius:50%;border:0;background:#fff;color:#0f4f6c;box-shadow:0 2px 12px rgba(0,0,0,.4);pointer-events:auto;touch-action:none;display:grid;place-items:center;cursor:ew-resize;padding:0;min-height:0}
.su-lab{position:fixed;top:max(12px,env(safe-area-inset-top));z-index:9;padding:6px 12px;border-radius:999px;color:#fff;font-weight:700;font-size:14px;pointer-events:none;white-space:nowrap}
.su-lab.l{left:12px;background:#59626a}.su-lab.l.now{background:#8a7a4e}.su-lab.r{right:12px;background:#3c8a4b}
.su-row{display:flex;gap:6px}
.su-seg{display:flex;flex:1;background:rgba(0,0,0,.45);border-radius:999px;padding:3px}
.su-seg button{flex:1;border:0;background:transparent;color:#fff;font:inherit;font-weight:700;font-size:14px;min-height:44px;padding:6px 4px;border-radius:999px;cursor:pointer}
.su-seg button[aria-pressed=true]{background:#fff;color:#0f4f6c}
.su-seg.small button{font-size:13px;min-height:40px}`;
  const LEFT={none:'ルールなし',now:'現況'};
  window.SplitUI={split:.5,left:'none',
    mount(opts){
      const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
      const line=document.createElement('div');line.className='su-line';
      line.innerHTML='<button type="button" class="su-knob" role="slider" aria-label="比較の境目（左：ルールなし、右：地区計画あり）" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50"><svg width="28" height="18" viewBox="0 0 28 18" aria-hidden="true"><path d="M10 2 3 9l7 7M18 2l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
      const labL=document.createElement('div');labL.className='su-lab l';labL.textContent=LEFT.none;
      const labR=document.createElement('div');labR.className='su-lab r';labR.textContent='地区計画あり（案）';
      document.body.append(line,labL,labR);
      const ctl=opts.controls;
      ctl.innerHTML='<div class="su-seg" role="group" aria-label="表示"><button type="button" data-su-mode="1" aria-pressed="false">左だけ</button><button type="button" data-su-mode="0.5" aria-pressed="true">スライドで比べる</button><button type="button" data-su-mode="0" aria-pressed="false">ありだけ</button></div>'+
        (opts.withNow?'<div class="su-seg small" role="group" aria-label="左側に出すもの"><button type="button" data-su-left="none" aria-pressed="true">左：ルールなし</button><button type="button" data-su-left="now" aria-pressed="false">左：現況</button></div>':'');
      const knob=line.querySelector('.su-knob');
      const set=f=>{this.split=Math.max(0,Math.min(1,f));line.style.left=(this.split*100)+'%';
        line.style.display=(this.split<=0||this.split>=1)?'none':'';labL.style.display=this.split<=0?'none':'';labR.style.display=this.split>=1?'none':'';
        knob.setAttribute('aria-valuenow',Math.round(this.split*100));
        ctl.querySelectorAll('[data-su-mode]').forEach(b=>b.setAttribute('aria-pressed',Math.abs(+b.dataset.suMode-this.split)<.001||(b.dataset.suMode==='0.5'&&this.split>0&&this.split<1)))};
      this.set=set;
      let drag=false;
      knob.addEventListener('pointerdown',e=>{drag=true;knob.setPointerCapture(e.pointerId);e.preventDefault();e.stopPropagation()});
      knob.addEventListener('pointermove',e=>{if(drag)set(e.clientX/window.innerWidth)});
      knob.addEventListener('pointerup',()=>{drag=false});knob.addEventListener('pointercancel',()=>{drag=false});
      knob.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){set(this.split-.05);e.preventDefault()}if(e.key==='ArrowRight'){set(this.split+.05);e.preventDefault()}});
      ctl.querySelectorAll('[data-su-mode]').forEach(b=>b.addEventListener('click',()=>set(+b.dataset.suMode)));
      ctl.querySelectorAll('[data-su-left]').forEach(b=>b.addEventListener('click',()=>{this.left=b.dataset.suLeft;
        ctl.querySelectorAll('[data-su-left]').forEach(x=>x.setAttribute('aria-pressed',x===b));
        labL.textContent=LEFT[this.left];labL.classList.toggle('now',this.left==='now');if(opts.onLeft)opts.onLeft(this.left)}));
      set(.5);
    },
    render(renderer,scene,camera,hA,hB,THREE){
      const v=renderer.getSize(new THREE.Vector2()),w=v.x,h=v.y,sx=Math.round(w*this.split);
      renderer.setScissorTest(true);renderer.setViewport(0,0,w,h);
      if(sx>0){hA.visible=true;hB.visible=false;renderer.setScissor(0,0,sx,h);renderer.render(scene,camera)}
      if(sx<w){hA.visible=false;hB.visible=true;renderer.setScissor(sx,0,w-sx,h);renderer.render(scene,camera)}
      renderer.setScissorTest(false);
    },
    /* same, with several objects per side */
    render2(renderer,scene,camera,A,B,THREE){
      const v=renderer.getSize(new THREE.Vector2()),w=v.x,h=v.y,sx=Math.round(w*this.split),vis=(L,on)=>L.forEach(o=>o.visible=on);
      renderer.setScissorTest(true);renderer.setViewport(0,0,w,h);
      if(sx>0){vis(A,true);vis(B,false);renderer.setScissor(0,0,sx,h);renderer.render(scene,camera)}
      if(sx<w){vis(A,false);vis(B,true);renderer.setScissor(sx,0,w-sx,h);renderer.render(scene,camera)}
      renderer.setScissorTest(false);
    }
  };
})();
