// Axis-aligned 640 mm vehicle footprints cover the body and wheels.
export const half = 3.2;
export const overlaps=(a,b,radius=half*2)=>Math.abs(a[0]-b[0])<radius && Math.abs(a[1]-b[1])<radius;
export function clearOfCars(g,b,p) {
  return Object.values(g.teams).every(team=>[team.tr,team.br].every(car=>car===b||!overlaps(p,car.pos)));
}
export function canStand(g,b,p) {
  const [worldX,z]=p;
  const x=b.side==='red'?worldX:110-worldX;
  if(x<half||z<half||z>110-half) return false;
  if(b.role==='tr'){
    if(x>55-half) return false;
    if(x>25-half && z>25-half && z<85+half) return false;
    if(x>15-half && z>28-half && z<82+half && (x<15+half||x>25-half)) return false;
    if(x<20+half && z<10+half) return false;
    if(z>92-half && z<103+half && x>50-half) return false;
    if(overlaps(p,[55,15],4.6)) return false;
  } else {
    if(x<25+half||z<25+half||z>85-half) return false;
    if(x>55-half && (x>70-half||z<40+half||z>70-half)) return false;
    if(overlaps(p,[55,55],4.6)) return false;
    // Use the side stair to move between L1 and L2.
    if(x>40-half && x<40+half && (z<53.2||z>56.8) && z>40-half && z<70+half) return false;
    if(x>40-half && ((z>40-half&&z<40+half)||(z>70-half&&z<70+half))) return false;
    if(g.towers.some(t=>t.layers.length && overlaps(p,t.point,5))) return false;
  }
  return true;
}

const dist=(p,q)=>Math.hypot(q[0]-p[0],q[1]-p[1]);
export function findPath(g,b,goal,avoid=true) {
  const valid=p=>canStand(g,b,p)&&(!avoid||clearOfCars(g,b,p));
  if(!valid(goal)) return null;
  function segment(a,end){
    const n=Math.ceil(dist(a,end)*2);
    for(let i=1;i<=n;i++){
      if(!valid([a[0]+(end[0]-a[0])*i/n,a[1]+(end[1]-a[1])*i/n])) return false;
    }
    return true;
  }
  if(segment(b.pos,goal)) return [goal];
  const start=b.pos.map(Math.round);
  const queue=[start];
  const parents=new Map([[String(start),null]]);
  for(let i=0;i<queue.length;i++){
    const p=queue[i];
    if(dist(p,goal)<2 && segment(p,goal)){
      const path=[goal];
      for(let q=p;q;q=parents.get(String(q))) path.unshift(q);
      const result=[];
      let anchor=b.pos;
      for(let j=0;j<path.length;){
        let k=path.length-1;
        while(k>j&&!segment(anchor,path[k])) k--;
        result.push(path[k]);anchor=path[k];j=k+1;
      }
      return result;
    }
    for(const delta of [[1,0],[-1,0],[0,1],[0,-1]]){
      const next=[p[0]+delta[0],p[1]+delta[1]];
      if(parents.has(String(next))||!valid(next))continue;
      queue.push(next);
      parents.set(String(next),p);
    }
  }
  return null;
}
