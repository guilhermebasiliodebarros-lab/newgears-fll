import assert from 'node:assert/strict';
import { normalizeVisualTheme, nextVisualTheme } from '../src/utils/visualTheme.js';
import { readFileSync } from 'node:fs';
const css=readFileSync(new URL('../src/components/WorkspaceDesign.css', import.meta.url), 'utf8');
const contrast=(a,b)=>{
 const lum=hex=>hex.slice(1).match(/../g).map(ch=>parseInt(ch,16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((total,c,i)=>total+c*[.2126,.7152,.0722][i],0);
 const [max,min]=[lum(a),lum(b)].sort((x,y)=>y-x); return (max+.05)/(min+.05);
};
export function runVisualThemeTests(){
 assert.equal(normalizeVisualTheme('gold'),'dark');
 assert.equal(normalizeVisualTheme('classic'),'dark');
 assert.equal(normalizeVisualTheme(null),'dark');
 assert.equal(nextVisualTheme('dark'),'light');
 assert.equal(nextVisualTheme('light'),'dark');
 for(const [fg,bg] of [['#f0f6ff','#11243e'],['#b8cbe1','#11243e'],['#a3cfff','#11243e'],['#0c2649','#a3cfff'],['#102846','#ffffff'],['#425a76','#e0ebf8'],['#1b528e','#ffffff'],['#ffffff','#1b528e'],['#146845','#ffffff'],['#85500a','#ffffff'],['#a32843','#ffffff']]){
  assert.ok(css.includes(fg)&&css.includes(bg), 'palette must be defined in CSS');
  assert.ok(contrast(fg,bg)>=4.5, fg+' '+bg+' meets WCAG AA for normal text');
 }
}
