import { ArrowDown, ArrowUp, Settings2, Star } from 'lucide-react';
import { moveFavorite, moveMenuItem } from '../utils/workspaceMenu';
import './MenuCustomizer.css';

function Moves({ label, index, length, move }) {
  return <span className="ng-menu-custom__moves">
    <button type="button" title={`Mover ${label} para cima`} aria-label={`Mover ${label} para cima`} disabled={index===0} onClick={() => move(-1)}><ArrowUp size={16} aria-hidden="true" /></button>
    <button type="button" title={`Mover ${label} para baixo`} aria-label={`Mover ${label} para baixo`} disabled={index===length-1} onClick={() => move(1)}><ArrowDown size={16} aria-hidden="true" /></button>
  </span>;
}
// Receives only the navigation areas already authorized for this profile.
export default function MenuCustomizer({ groups, favorites, prefs, setPrefs, toggleFavorite, error }) {
  return <details className="ng-menu-custom">
    <summary><Settings2 size={16} aria-hidden="true" /> Personalizar menu</summary>
    <div className="ng-menu-custom__body">
      <p>Fixe atalhos e use as setas para mudar a ordem. Preferências salvas neste navegador, por perfil.</p>
      <section aria-label="Organizar favoritos">
        <h3>Meus favoritos</h3>
        {favorites.length===0 && <p>Marque uma estrela abaixo para criar seu primeiro atalho.</p>}
        {favorites.map((tab,index) => <div className="ng-menu-custom__row" key={tab.id}>
          <span>{tab.label}</span><Moves label={`favorito ${tab.label}`} index={index} length={favorites.length}
            move={delta => setPrefs({...prefs,favorites:moveFavorite(prefs.favorites,favorites.map(item=>item.id),tab.id,delta)})} />
        </div>)}
      </section>
      {groups.map((group,index) => <section key={group.id} aria-label={`Organizar ${group.label}`}>
        <div className="ng-menu-custom__row ng-menu-custom__heading"><h3>{group.label}</h3>
          <Moves label={`grupo ${group.label}`} index={index} length={groups.length}
            move={delta => setPrefs({...prefs,groups:moveMenuItem(prefs.groups,groups.map(item=>item.id),group.id,delta)})}/></div>
        {group.items.map((tab,tabIndex) => <div className="ng-menu-custom__row" key={tab.id}>
          <span>{tab.label}</span>
          <button type="button" className="ng-menu-custom__star" aria-label={`Fixar ${tab.label} nos favoritos`} aria-pressed={prefs.favorites.includes(tab.id)} title={prefs.favorites.includes(tab.id)?'Desafixar dos favoritos':'Fixar nos favoritos'} onClick={() => toggleFavorite(tab.id)}><Star size={16} aria-hidden="true" fill={prefs.favorites.includes(tab.id)?'currentColor':'none'}/></button>
          <Moves label={tab.label} index={tabIndex} length={group.items.length} move={delta => setPrefs({...prefs,tabs:moveMenuItem(prefs.tabs,group.items.map(item=>item.id),tab.id,delta)})}/>
        </div>)}
      </section>)}
      <button type="button" className="ng-menu-custom__reset" onClick={() => setPrefs({...prefs,groups:[],tabs:[]})}>Restaurar ordem original</button>
      {error && <p role="status">{error}</p>}
    </div>
  </details>;
}
