import assert from 'node:assert/strict';
import { menuStorageKey, normalizeMenu, menuGroupId, readWorkspaceMenu, saveWorkspaceMenu, orderMenu, moveMenuItem, moveFavorite } from '../src/utils/workspaceMenu.js';
import { saveWorkspaceFavorites } from '../src/utils/workspaceFavorites.js';
export function runWorkspaceMenuTests(){
 const values = new Map();
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 saveWorkspaceFavorites(storage,'admin:one',['overview','kanban']);
 assert.deepEqual(readWorkspaceMenu(storage,'admin:one'),{favorites:['overview','kanban'],groups:[],tabs:[]});
 const defaultGroups=['rotina','gestao','competicao'].map(id=>({id}));
 const groupOrder=moveMenuItem([],defaultGroups.map(x=>x.id),'gestao',-1);
 assert.deepEqual(orderMenu(defaultGroups,groupOrder).map(x=>x.id),['gestao','rotina','competicao']);
 const order=moveMenuItem(['other'],['overview','kanban','agenda'],'agenda',-1);
 assert.deepEqual(orderMenu(['overview','kanban','agenda','new_page'].map(id=>({id})),order).map(x=>x.id),['overview','agenda','kanban','new_page']);
 assert.deepEqual(orderMenu([{id:'overview'},{id:'training'}],['students','training','overview']).map(x=>x.id),['training','overview'],'Only visible items can be rendered');
 assert.deepEqual(moveFavorite(['overview','students','kanban'],['overview','kanban'],'kanban',-1),['kanban','students','overview']);
 assert.deepEqual(moveMenuItem([],['a','b'],'a',-1),[]);
 assert.deepEqual(moveMenuItem(['b','a'],['a','b'],'not_here',1),['b','a']);
 assert.equal(menuGroupId('Treino e acompanhamento'),'treino_e_acompanhamento');
 const next={favorites:['kanban','overview'],groups:groupOrder,tabs:order};
 saveWorkspaceMenu(storage,'admin:one',next);
 assert.deepEqual(readWorkspaceMenu(storage,'admin:one'),next);
 assert.deepEqual(readWorkspaceMenu(storage,'student:one'),normalizeMenu({}));
 assert.deepEqual(readWorkspaceMenu(storage,'demo:coach'),normalizeMenu({}));
 assert.deepEqual(normalizeMenu({favorites:['a','a',false,'x/y'],groups:['gestao',7,'gestao','bad/path'],tabs:['agenda','agenda','__proto__',null]}),{favorites:['a'],groups:['gestao'],tabs:['agenda','__proto__']});
 values.set(menuStorageKey('admin:one'),'bad JSON');
 assert.deepEqual(readWorkspaceMenu(storage,'admin:one').favorites,['overview','kanban']);
 assert.deepEqual(readWorkspaceMenu({getItem(){throw Error('blocked')}},'admin:one'),normalizeMenu({}));
}
