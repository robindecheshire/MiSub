export function formatTraffic(value, rate = false, precision = 2, locale = 'zh-CN') {
    const n = Math.max(0, Number(value) || 0);
    const units = ['B','KB','MB','GB','TB'];
    const index = Math.min(4, n > 0 ? Math.max(0, Math.floor(Math.log10(n) / 3)) : 0);
    const valueStr = new Intl.NumberFormat(locale, { maximumFractionDigits: precision, useGrouping: false }).format(n / 1000 ** index);
    return valueStr + ' ' + units[index] + (rate ? '/s' : '');
}

// Four evenly spaced, human-readable ticks, with enough headroom for the maximum.
export function niceTrafficMax(max) {
    if (!Number.isFinite(max) || max <= 0) return 4;
    const step = max / 4;
    const magnitude = 10 ** Math.floor(Math.log10(step));
    const normalized = step / magnitude;
    return ([1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(n => n >= normalized) || 10) * magnitude * 4;
}

// Monotone, shape-preserving interpolation of measured samples. The curve passes
// through every measured point, and never overshoots either neighboring value.
export function trafficPath(points, smooth = true) {
    if (!points.length) return '';
    const fmt = n => Number(n).toFixed(2);
    const start = 'M'+fmt(points[0][0])+','+fmt(points[0][1]);
    if (!smooth || points.length < 3) return start + points.slice(1).map(([x,y])=>' L'+fmt(x)+','+fmt(y)).join('');
    const h = [], d = [];
    for (let i = 0; i < points.length - 1; i++) {
        h.push(points[i+1][0]-points[i][0]);
        d.push(h[i] > 0 ? (points[i+1][1]-points[i][1])/h[i] : 0);
    }
    const m = [d[0]];
    for (let i=1;i<points.length-1;i++) {
        if (!h[i-1] || !h[i] || d[i-1]*d[i]<=0) m.push(0);
        else {
            const a=2*h[i]+h[i-1], b=h[i]+2*h[i-1];
            m.push((a+b)/(a/d[i-1]+b/d[i]));
        }
    }
    m.push(d.at(-1));
    let path=start;
    for(let i=0;i<points.length-1;i++) {
        const [x1,y1]=points[i], [x2,y2]=points[i+1], dx=h[i]/3;
        const clamp=v=>Math.max(Math.min(y1,y2),Math.min(Math.max(y1,y2),v));
        if (dx<=0) path+=' L'+fmt(x2)+','+fmt(y2);
        else path+=' C'+fmt(x1+dx)+','+fmt(clamp(y1+m[i]*dx))+' '+fmt(x2-dx)+','+fmt(clamp(y2-m[i+1]*dx))+' '+fmt(x2)+','+fmt(y2);
    }
    return path;
}

export function trafficTicks(start,end,width) {
    const span=end-start;
    if (!(span>0)) return [start];
    const target=Math.max(2,Math.min(8,Math.floor(width/116)));
    const steps=[1,2,5,10,15,30,60,120,180,300,600,900,1800,3600,7200,10800,21600,43200,86400];
    const step=steps.find(s=>s>=span/target)||86400;
    const out=[];
    for(let t=Math.ceil(start/step)*step;t<=end;t+=step)out.push(t);
    return out.length>=2?out:[start,end];
}
