"use client";

import { useEffect, useRef } from "react";

type Vertex={x:number;y:number;seed:number};

/** A perspective mesh of fine grains. The pointer displaces the terrain like sand. */
export function SandField(){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current;if(!canvas)return;
    const ctx=canvas.getContext("2d",{alpha:true});if(!ctx)return;
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w=0,h=0,dpr=1,cols=0,rows=0,grid:Vertex[]=[],pointerX=-1000,pointerY=-1000,clock=0,raf=0;
    const spacing=24;
    const resize=()=>{
      w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,1.5);
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);canvas.style.width=`${w}px`;canvas.style.height=`${h}px`;ctx.setTransform(dpr,0,0,dpr,0,0);
      cols=Math.ceil(w/spacing)+2;rows=Math.ceil(h/spacing)+2;grid=[];
      for(let row=0;row<rows;row++)for(let col=0;col<cols;col++)grid.push({x:(col-1)*spacing,y:(row-1)*spacing,seed:Math.random()});
      if(reduced)draw();
    };
    const onPointerMove=(e:PointerEvent)=>{
      if(e.pointerType==="touch")return;
      pointerX=e.clientX;pointerY=e.clientY;
      const nx=(pointerX/w-.5),ny=(pointerY/h-.5);
      document.documentElement.style.setProperty("--cursor-tilt-x",`${ny*-0.55}deg`);
      document.documentElement.style.setProperty("--cursor-tilt-y",`${nx*0.7}deg`);
      document.documentElement.style.setProperty("--cursor-shift-x",`${nx*-2.5}px`);
      document.documentElement.style.setProperty("--cursor-shift-y",`${ny*-2}px`);
    };
    const onPointerOut=(e:PointerEvent)=>{if(e.relatedTarget)return;pointerX=-1000;pointerY=-1000;document.documentElement.style.setProperty("--cursor-tilt-x","0deg");document.documentElement.style.setProperty("--cursor-tilt-y","0deg");document.documentElement.style.setProperty("--cursor-shift-x","0px");document.documentElement.style.setProperty("--cursor-shift-y","0px");};
    const draw=()=>{
      ctx.clearRect(0,0,w,h);clock+=reduced?0:.014;
      const cx=w*.5,cy=h*.5,perspective=1120,angle=.78,ca=Math.cos(angle),sa=Math.sin(angle),projected:Array<{x:number;y:number;z:number;alpha:number;size:number}>=[];
      for(const p of grid){
        const wx=p.x-w*.5,wy=p.y-h*.5;
        const dx=cx+wx-pointerX,dy=cy+wy-pointerY,dist=Math.sqrt(dx*dx+dy*dy);
        const influence=Math.exp(-(dist*dist)/(2*145*145));
        const wave=dist<520?Math.sin(dist*.055-clock*3.3)*23*Math.exp(-dist/265):0;
        const terrain=Math.sin(wx*.008+clock*.5)*5+Math.sin(wy*.011-clock*.35)*4;
        const z=terrain+influence*72+wave;
        const ry=wy*ca-z*sa,depth=wy*sa+z*ca;
        const scale=perspective/(perspective+depth+610),sx=cx+wx*scale,sy=cy+ry*scale;
        const near=Math.max(0,Math.min(1,(scale-.49)*1.8));
        projected.push({x:sx,y:sy,z,alpha:.19+near*.34+influence*.22,size:.85+p.seed*1.2+influence*1.7});
      }
      ctx.lineWidth=.55;
      ctx.beginPath();
      for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
        const index=row*cols+col,v=projected[index];
        if(col+1<cols){const next=projected[index+1];ctx.moveTo(v.x,v.y);ctx.lineTo(next.x,next.y);}
        if(row+1<rows){const next=projected[index+cols];ctx.moveTo(v.x,v.y);ctx.lineTo(next.x,next.y);}
      }
      ctx.strokeStyle="rgba(92,103,87,.24)";ctx.stroke();
      for(let i=0;i<projected.length;i++){
        const v=projected[i],seed=grid[i].seed;
        const color=seed>.965?"82,103,75":seed>.91?"145,123,82":"90,96,88";
        ctx.fillStyle=`rgba(${color},${v.alpha})`;ctx.fillRect(v.x,v.y,v.size,v.size);
      }
      if(!reduced)raf=requestAnimationFrame(draw);
    };
    resize();if(!reduced)raf=requestAnimationFrame(draw);
    addEventListener("resize",resize);addEventListener("pointermove",onPointerMove,{passive:true});addEventListener("pointerout",onPointerOut);
    return()=>{cancelAnimationFrame(raf);removeEventListener("resize",resize);removeEventListener("pointermove",onPointerMove);removeEventListener("pointerout",onPointerOut);};
  },[]);
  return <canvas ref={ref} className="sand-field" aria-hidden="true"/>;
}
