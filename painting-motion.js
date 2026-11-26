'use strict';

// Coordinates follow each reproduction, from its upper left corner.
window.paintingMotion = (() => {
  const water = (outline, dx, dy, seconds) => ({outline, dx, dy, seconds, flow:true});
  const leaves = (outline, pivot, angle, phase) => ({outline, pivot, angle, phase});
  const scenes = {
    lake: [
      water([[.12,.51],[.48,.50],[.50,.59],[.47,.73],[.25,.76],[.20,.69],[.10,.68]], .0032,.0012,3.8),
      water([[.68,.65],[.96,.68],[.95,.75],[.69,.78],[.62,.73]], .004,.001,4.4)
    ],
    teletskoye: [
      water([[.37,.51],[.93,.48],[.98,.57],[.76,.63],[.45,.62]],-.005,.002,3.3),
      water([[.45,.65],[.83,.61],[.97,.64],[.94,.74],[.80,.79],[.59,.72]],-.008,.005,2.7)
    ],
    rapids: [
      water([[.36,.15],[.57,.14],[.52,.26],[.43,.31],[.34,.27]],-.008,.012,1.7),
      water([[.39,.36],[.65,.40],[.83,.54],[.90,.67],[.80,.70],[.62,.55],[.44,.48]],.018,.011,2.1)
    ],
    fern: [
      leaves([[.17,.25],[.27,.23],[.42,.34],[.39,.42],[.24,.42],[.16,.35]], [.34,.47], .013, .6),
      leaves([[.57,.51],[.75,.45],[.88,.48],[.86,.58],[.74,.72],[.66,.78],[.58,.69]], [.68,.80], .016, 1.4),
      water([[.03,.12],[.44,.11],[.39,.17],[.16,.21],[.04,.24]], .003,.001,4.6)
    ],
    italian: [
      leaves([[.57,.06],[.69,.06],[.76,.15],[.73,.23],[.63,.23],[.55,.16]], [.79,.40], .006, .7),
      leaves([[.78,.12],[.92,.11],[.98,.19],[.97,.33],[.86,.30],[.79,.23]], [.84,.49], .007, 1.6)
    ],
    valley: [
      leaves([[.19,.10],[.24,.05],[.30,.06],[.32,.15],[.29,.24],[.21,.23]], [.32,.66], .0055, .3),
      leaves([[.32,.20],[.35,.16],[.42,.20],[.46,.27],[.43,.34],[.36,.32]], [.32,.64], .007, .9),
      leaves([[.045,.78],[.14,.77],[.26,.83],[.29,.94],[.18,.96],[.06,.90]], [.17,.98], .011, 1.8)
    ]
  };

  function surface(width,height) {
    const c=document.createElement('canvas');
    c.width=width; c.height=height;
    return c.getContext('2d');
  }

  function layer(spec, width, height) {
    const points=spec.outline.map(([x,y])=>[x*width,y*height]);
    const feather=Math.max(2,Math.min(width,height)*.006);
    const left=Math.floor(Math.min(...points.map(p=>p[0]))-3*feather);
    const top=Math.floor(Math.min(...points.map(p=>p[1]))-3*feather);
    const w=Math.ceil(Math.max(...points.map(p=>p[0]))-left+3*feather);
    const h=Math.ceil(Math.max(...points.map(p=>p[1]))-top+3*feather);
    const mask=surface(w,h);
    mask.filter='blur('+feather+'px)';
    mask.beginPath();
    for (const [x,y] of points) mask.lineTo(x-left,y-top);
    mask.closePath();
    mask.fill();
    return {spec,left,top,mask:mask.canvas,ctx:surface(w,h)};
  }

  function renderLayer(target, texture, part, t, gain) {
    const {spec,left,top,ctx,mask}=part;

    ctx.clearRect(0,0,mask.width,mask.height);
    ctx.save();
    ctx.translate(-left,-top);
    const span = mask.height;
    const width = texture.canvas.width;
    const height = texture.canvas.height;
    const pivotY = spec.flow ? 0 : spec.pivot[1] * height;
    // Each horizontal slice samples a slightly different depth or stem height.
    for (let row = 0; row < span; row += 2) {
      const y = top + row;
      const rows = Math.min(2, span - row);
      const depth = row / span;
      if (spec.flow) {
        const speed = 1.22 / spec.seconds;
        const phase = (t * speed + depth * .38) % 1;
        const second = (phase + .5) % 1;
        const alpha = .5 - .5 * Math.cos(phase * Math.PI * 2);
        const swell = Math.sin(depth * 13 - t * speed * 5 + Math.sin(depth * 4)) * height * .0024 * gain;
        const travelX = spec.dx * width * (2.8 + depth) * gain;
        const travelY = spec.dy * height * (2.3 + depth) * gain;
        for (const [offset, opacity] of [[second - .5, 1], [phase - .5, alpha]]) {
          ctx.globalAlpha = opacity;
          ctx.drawImage(texture.canvas, left - offset * travelX, y - offset * travelY - swell,
            mask.width, rows, left, y, mask.width, rows);
        }
      } else {
        const arm = Math.max(0, pivotY - y);
        const bend = Math.min(1.5, arm / Math.max(1, pivotY - top));
        const gust = Math.sin(t * 1.12 + spec.phase - bend * .52)
          + .36 * Math.sin(t * 1.89 + spec.phase * 1.6 - bend * .8);
        const angle = spec.angle * 3.5 * gust * gain;
        const shiftX = arm * angle * bend;
        const shiftY = arm * angle * angle * .52;
        ctx.drawImage(texture.canvas, left - shiftX, y - shiftY, mask.width, rows,
          left, y, mask.width, rows);
      }
    }
    ctx.restore();
    ctx.globalCompositeOperation='destination-in';
    ctx.drawImage(mask,0,0);
    ctx.globalCompositeOperation='source-over';
    target.drawImage(ctx.canvas,left,top);
  }

  function start(canvas,image,key) {
    const scale=Math.min(1,1440/Math.max(image.naturalWidth,image.naturalHeight));
    canvas.width=Math.round(image.naturalWidth*scale);
    canvas.height=Math.round(image.naturalHeight*scale);
    const base=surface(canvas.width,canvas.height);
    base.drawImage(image,0,0,canvas.width,canvas.height);
    const ctx=canvas.getContext('2d');
    const parts=scenes[key].map(spec=>layer(spec,canvas.width,canvas.height));
    const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let previous=performance.now(), elapsed=0, frame;
    ctx.drawImage(base.canvas,0,0);
    canvas.hidden=false;
    function draw(now) {
      const delta=now-previous;
      if(delta>=30) {
        previous=now;
        elapsed+=Math.min(delta/1000,.08);
        const strength=Math.min(1,elapsed/.72)*(calm?.42:1);
        ctx.drawImage(base.canvas,0,0);
        for(const part of parts) renderLayer(ctx,base,part,elapsed,strength);
      }
      frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
    return ()=>{cancelAnimationFrame(frame);canvas.hidden=true;canvas.width=canvas.height=1;};
  }
  return {start,supports:key=>Object.hasOwn(scenes,key)};
})();

