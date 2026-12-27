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
 // Resolve the actual shared tokens, rather than duplicating color values.
 const tokens=block=>Object.fromEntries([...block.matchAll(/--ng-([\w-]+):\s*(#[0-9a-f]{6}|transparent);/gi)].map(m=>[m[1],m[2]]));
 const dark=tokens([...css.matchAll(/:root\s*\{([^}]+)\}/g)].map(m=>m[1]).join(';'));
 const light={...dark,...tokens(css.match(/html\[data-newgears-theme='light'\]\s*\{([^}]+)\}/)[1])};
 for(const palette of [dark,light]){
   for(const background of ['canvas','surface','surface-raised','field']){
     for(const color of ['text','muted','primary','success','warning','danger']){
       assert.ok(contrast(palette[color],palette[background])>=4.5,color+' on '+background+' meets WCAG AA');
     }
   }
   assert.ok(contrast(palette['primary-ink'],palette.primary)>=4.5,'accent text contrast');
   assert.ok(contrast(palette['action-ink']||palette['primary-ink'],palette.action||palette.primary)>=4.5,'primary button contrast');
   assert.ok(contrast(palette['action-border']||palette.primary,palette.surface)>=3,'primary button outline contrast');
   const logoBacking=palette['logo-backdrop'];
   for(const background of ['canvas','surface','surface-raised','field']){
     assert.ok(contrast(palette['logo-start'],logoBacking && logoBacking!=='transparent'?logoBacking:palette[background])>=4.5,'logo contrast');
   }
   assert.equal(palette['logo-start'],palette['logo-end'],'monochrome identity');
 }
 assert.equal(light.primary,light['brand-navy']);
 assert.equal(light['logo-start'],dark['logo-start'],'same uniform logo in both modes');
 const management=readFileSync(new URL('../src/views/season-management/management.css',import.meta.url),'utf8');
 const competition=readFileSync(new URL('../src/views/CompetitionHubView.css',import.meta.url),'utf8');
 assert.match(management,/--smg-accent:\s*var\(--ng-primary\)/);
 assert.match(competition,/--competition-accent:\s*var\(--ng-primary\)/);
 assert.match(management,/\.smg-text-good\s*\{\s*color:\s*var\(--ng-success\)/);
}
