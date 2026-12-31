// Paints the 1080 x 1920 share picture from a short list of public fields.
// The rematch question and the student's old answers are never drawn here.
import bo from "./assets/bo-jump.webp";

let ready;
function resources() {
  ready ||= (async () => {
    const robot = new Image();
    robot.src = bo;
    await Promise.all([robot.decode(), ...[550, 700, 800, 890].map((weight) => document.fonts.load(`${weight} 24px BamboDM`))]);
    return robot;
  })().catch((error) => { ready = null; throw error; });
  return ready;
}

export async function makePass(info) {
  const robot = await resources();
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const c = canvas.getContext('2d');
  c.scale(3, 3);
  const blue = '#263ff0', lime = '#daff63', ink = '#101633', muted = '#455077';
  const format = n => n.toLocaleString('en-GB');
  const setFont = (size, weight, space) => {
    c.font = weight + ' ' + size + 'px BamboDM, sans-serif';
    if ('letterSpacing' in c) c.letterSpacing = space + 'px';
  };
  function label(text, x, y, size, weight, color, align = 'left', space = 0, maxWidth = 350) {
    setFont(size, weight, space);
    c.textAlign = align;
    c.fillStyle = color;
    c.fillText(String(text), x, y, maxWidth);
  }
  function panel(x, y, w, h, r, fill) {
    c.fillStyle = fill;
    c.beginPath();
    if (c.roundRect) c.roundRect(x,y,w,h,r);
    else { // older phones
      c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();
    }
    c.fill();
  }
  function star(x, y, r, fill) {
    c.fillStyle = fill;
    c.beginPath();c.moveTo(x,y-r);
    c.quadraticCurveTo(x+r*.08,y-r*.08,x+r,y);
    c.quadraticCurveTo(x+r*.08,y+r*.08,x,y+r);
    c.quadraticCurveTo(x-r*.08,y+r*.08,x-r,y);
    c.quadraticCurveTo(x-r*.08,y-r*.08,x,y-r);c.fill();
  }
  function perforation(y) {
    c.save();
    c.beginPath();c.moveTo(15,y);c.lineTo(345,y);
    c.lineWidth = 1.15;c.strokeStyle='#bcc3d9';c.setLineDash([4,3]);c.stroke();
    c.restore();
    for (const x of [15,345]) {
      c.beginPath();c.arc(x,y,9.5,0,Math.PI*2);c.fillStyle=blue;c.fill();
    }
  }
  c.fillStyle=blue;c.fillRect(0,0,360,640);
  panel(20,21,25,25,7,'white');
  label('B',32.5,39.5,17,900,blue,'center');
  label('Bambo',51,40,19,850,'white','left',-.9);
  label('STUDY PASS',340,38,12,800,'white','right',1.9);
  c.strokeStyle='#95a9ff';c.lineWidth=.95;
  for(let i=0;i<7;i++) {
    c.beginPath();c.moveTo(-20,194+i*7);
    c.bezierCurveTo(105,347+i*4,227,126+i*13,410,92+i*4);c.stroke();
  }
  c.save();c.translate(13,96);c.rotate(-.1047);
  const displayName=info.firstName ? info.firstName.trim()+'’s' : 'My';
  let size=71;
  while(size>22) {
    setFont(size,870,-.069*size);
    if (c.measureText(displayName).width<=164) break;
    size--;
  }
  label(displayName,0,47,size,870,'white','left',-.069*size,164);
  label(info.year,0,115,71,890,lime,'left',-5,174);
  c.restore();
  star(185,70,10,lime);star(40,227,6,'white');star(338,94,7,'white');
  c.save();c.shadowColor='rgba(2,18,114,0.42)';c.shadowBlur=15;c.shadowOffsetY=15;
  c.drawImage(robot,179,51,184,184*robot.naturalHeight/robot.naturalWidth);
  c.restore();
  panel(15,255,330,349,17,'#fffef6');
  setFont(15,800,-.45);
  const badgeWidth=Math.min(285,c.measureText(info.title).width+55);
  panel(180-badgeWidth/2,241,badgeWidth,32,16,lime);
  const checkX=202-badgeWidth/2;
  c.strokeStyle=ink;c.lineWidth=1.8;c.lineJoin='round';c.lineCap='round';
  c.beginPath();c.arc(checkX,257,8,0,Math.PI*2);c.stroke();
  c.beginPath();c.moveTo(checkX-3.5,257);c.lineTo(checkX-1,259.5);c.lineTo(checkX+4,254.5);c.stroke();
  label(info.title,192,262,15,800,ink,'center',-.45,badgeWidth-48);
  label(format(info.questions),180,337,68,850,ink,'center',-4,285);
  label(info.questions===1?'question answered':'questions answered',180,361,16,690,ink,'center',-.4);
  const stats=[[format(info.tests),info.tests===1?'test':'tests'],[format(info.studyDays),info.studyDays===1?'study day':'study days']];
  if (info.scores && info.average != null) stats.push([info.average+'%','average']);
  const step=294/stats.length;
  stats.forEach(([n,t],i)=>{
    const x=33+step*(i+.5);
    label(n,x,400,24,820,ink,'center',-1.1,step-6);
    label(t,x,418,12,550,muted,'center');
    if(i){ c.fillStyle='#c2c8dd';c.fillRect(33+step*i,380,.9,39); }
  });
  perforation(433);
  function topic(text,top) {
    let lines=[],size=15;
    for(;size>=11;size-=.5) {
      setFont(size,745,-.35);
      lines=[''];
      for (const word of text.split(/\s+/)) {
        const next=(lines.at(-1)+' '+word).trim();
        if(lines.at(-1)&&c.measureText(next).width>211) lines.push(word);
        else lines[lines.length-1]=next;
      }
      if(lines.length<=2)break;
    }
    if(lines.length>2) lines=[lines[0],lines.slice(1).join(' ')];
    lines.forEach((str,i)=>label(str,33,top+16*i,size,745,ink,'left',-.35,211));
  }
  const only = !info.mostPractised || !info.bestTopic ? 25 : 0; // one topic sits in the middle
  if (info.mostPractised) {
  c.save();c.translate(0,only);
  label('MOST PRACTISED',33,454,10.4,850,'#324db9','left',1.25);
  topic(info.mostPractised.name,473);
  label(format(info.mostPractised.count),327,469,23,850,blue,'right',-1,75);
  label(info.mostPractised.count===1?'question':'questions',327,485,12,550,muted,'right');
  c.restore();
  }
  if (info.bestTopic) {
  c.save();c.translate(0,-only);
  label('BEST TOPIC',33,512,10.4,850,'#17664b','left',1.25);
  topic(info.bestTopic.name,530);
  if(info.scores) {
    label(info.bestTopic.score+'%',327,529,23,850,blue,'right',-1,75);
    label('score',327,545,12,550,muted,'right');
  }
  else {
    c.save();c.translate(303,505);c.strokeStyle=blue;c.lineWidth=2;
    c.stroke(new Path2D('M6 3H18V10A6 6 0 0 1 6 10ZM6 5H2Q2 12 6 12M18 5H22Q22 12 18 12M12 16V21M7 21H17'));
    c.restore();
  }
  c.restore();
  }
  if (!info.mostPractised && !info.bestTopic) label('Thank you for studying with Bambo.',180,500,16,700,ink,'center',-.4,294);
  perforation(556);
  c.fillStyle=ink;
  let at=33;
  for(let i=0;i<44;i++){
    const width=[1,3,1,2,4,1,1,2,1,3,4,2,1][i%13];
    c.fillRect(at,570,width,21);
    at+=width+[2,3,2,1,2,4,1,1,2][i%9];
  }
  label(info.period.toUpperCase(),327,584,10.5,790,ink,'right',.7,112);
  label('bamboapp.me',180,626,13,700,'white','center',.6);
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG export failed')),'image/png'));
}

