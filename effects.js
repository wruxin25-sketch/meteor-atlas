'use strict';
// Decorative screen-space animation. Only the endpoint is a recorded coordinate.
// Direction, duration, sparks and rings do not encode measured physical quantities.
window.MeteorEffects = class MeteorEffects {
  constructor(canvas, options) {
    this.canvas=canvas; this.ctx=canvas.getContext('2d'); this.options=options;
    this.events=[]; this.frame=0; this.width=1; this.height=1; this.ratio=1;
    this.rendered={fall:0,impact:0,found:0};
  }
  resize(width,height,ratio) {
    this.width=width; this.height=height; this.ratio=ratio;
    this.canvas.width=Math.round(width*ratio); this.canvas.height=Math.round(height*ratio);
    this.ctx.setTransform(ratio,0,0,ratio,0,0);
  }
  clear() {
    cancelAnimationFrame(this.frame); this.frame=0; this.events=[];
    this.ctx.clearRect(0,0,this.width,this.height);
    this.rendered={fall:0,impact:0,found:0};
    this.options.onIdle?.();
  }
  emit(records,{preview=false}={}) {
    if(!this.options.enabled())return;
    const now=performance.now(),existing=new Set(this.events.map(e=>e.record.id));
    // Bound visual load; all data remain in the map, counts and export.
    const visible=records.filter(r=>!existing.has(r.id)&&this.options.resolve(r));
    const selected=[...visible.filter(r=>r.fell).slice(0,12),...visible.filter(r=>!r.fell).slice(0,24)];
    for(let i=0;i<selected.length;i++) {
      const record=selected[i],seed=Number(record.id)||1;
      this.events.push({record,preview,start:now+(preview?0:(i%6)*45),seed,impacted:false,
        kind:record.fell?'fall':'found',duration:this.options.reduced?700:record.fell?2450:1150});
    }
    if(this.events.length>64)this.events.splice(0,this.events.length-64);
    if(this.events.length&&!this.frame)this.frame=requestAnimationFrame(t=>this.draw(t));
  }
  draw(now) {
    this.frame=0;
    const c=this.ctx;c.clearRect(0,0,this.width,this.height);
    this.rendered={fall:0,impact:0,found:0};
    if(!this.options.enabled()){this.events=[];return;}
    this.events=this.events.filter(e=>now-e.start<e.duration);
    for(const e of this.events) {
      const age=now-e.start;if(age<0)continue;
      const p=this.options.resolve(e.record);if(!p)continue;
      if(this.options.reduced||e.kind==='found') {
        const u=age/e.duration,alpha=Math.sin(Math.PI*u)*.7;
        this.glow(p.x,p.y,this.options.reduced?14:23,'239,188,116',alpha);
        this.rendered.found++;
        continue;
      }
      const flight=1050;
      if(age<flight) {
        this.rendered.fall++;
        const origin=this.origin(p,e.seed),u=age/flight,v=u*u;
        const head={x:origin.x+(p.x-origin.x)*v,y:origin.y+(p.y-origin.y)*v};
        const tailU=Math.max(0,u-.32),tailV=tailU*tailU;
        const tail={x:origin.x+(p.x-origin.x)*tailV,y:origin.y+(p.y-origin.y)*tailV};
        const gradient=c.createLinearGradient(tail.x,tail.y,head.x+.001,head.y+.001);
        gradient.addColorStop(0,'#79d9ff00');gradient.addColorStop(.5,'#72d5ff77');gradient.addColorStop(.86,'#b1e9ffff');gradient.addColorStop(1,'#fff4dd');
        c.save();c.lineCap='round';c.strokeStyle=gradient;c.shadowColor='#62ceff';c.shadowBlur=16;c.lineWidth=5;
        c.beginPath();c.moveTo(tail.x,tail.y);c.lineTo(head.x,head.y);c.stroke();
        c.shadowBlur=0;c.lineWidth=1.5;c.stroke();c.restore();
        this.glow(head.x,head.y,18,'130,222,255',.85);
        c.fillStyle='#fff9e9';c.beginPath();c.arc(head.x,head.y,3.1,0,Math.PI*2);c.fill();
        for(let j=1;j<=7;j++) {
          const w=Math.max(0,u-j*.032),q=w*w,spread=Math.sin(e.seed+j*17)*j*.55;
          const x=origin.x+(p.x-origin.x)*q+spread,y=origin.y+(p.y-origin.y)*q-spread;
          c.fillStyle=`rgba(160,222,255,${.42*(1-j/8)})`;c.beginPath();c.arc(x,y,1.4-j*.11,0,Math.PI*2);c.fill();
        }
      } else {
        if(!e.impacted){e.impacted=true;this.options.onImpact?.(e.record,e.preview);}
        this.rendered.impact++;
        const u=(age-flight)/(e.duration-flight),fade=(1-u)**1.5;
        c.save();this.options.clip(c);
        this.glow(p.x,p.y,12+30*Math.sin(Math.PI*Math.min(1,u*2)),'178,233,255',fade*.8);
        for(let ring=0;ring<2;ring++) {
          const t=Math.max(0,u-ring*.13);if(t<=0)continue;
          c.strokeStyle=`rgba(161,230,255,${fade*(ring?.4:.85)})`;c.lineWidth=ring?1:1.5;
          c.beginPath();c.ellipse(p.x,p.y,5+t*54,3+t*26,0,0,Math.PI*2);c.stroke();
        }
        for(let j=0;j<14;j++) {
          const angle=j/14*Math.PI*2+e.seed*.1,travel=(10+(j%4)*9)*Math.sin(u*Math.PI/2);
          const x=p.x+Math.cos(angle)*travel,y=p.y+Math.sin(angle)*travel*.65+u*u*9;
          c.fillStyle=`rgba(255,218,161,${fade*.85})`;c.beginPath();c.arc(x,y,Math.max(.4,1.7*(1-u)),0,Math.PI*2);c.fill();
        }
        c.restore();
      }
    }
    if(this.events.length)this.frame=requestAnimationFrame(t=>this.draw(t));
    else this.options.onIdle?.();
  }
  origin(p,seed) {
    const view=this.options.view(),angle=-Math.PI/2+(Math.sin(seed*1.7)*.65);
    if(view.globe) {
      let dx=p.x-view.center[0],dy=p.y-view.center[1],length=Math.hypot(dx,dy);
      if(length<view.radius*.3){dx=Math.cos(angle);dy=Math.sin(angle);length=1;}
      return{x:view.center[0]+dx/length*(view.radius+95),y:view.center[1]+dy/length*(view.radius+95)};
    }
    const length=Math.min(260,Math.max(150,this.height*.42));
    return{x:p.x+Math.cos(angle)*length,y:p.y+Math.sin(angle)*length};
  }
  glow(x,y,r,rgb,alpha) {
    const c=this.ctx,g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,`rgba(${rgb},${alpha})`);g.addColorStop(.25,`rgba(${rgb},${alpha*.4})`);g.addColorStop(1,`rgba(${rgb},0)`);
    c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  snapshot(){return{active:this.events.map(e=>({id:e.record.id,kind:e.kind,year:e.record.year,preview:e.preview})),rendered:{...this.rendered},running:!!this.frame};}
};
