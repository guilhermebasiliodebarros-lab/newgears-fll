// Public display is an explicitly curated, non-personal projection.
const clean = (value,max) => typeof value === 'string' ? value.trim().slice(0,max) : '';
const safeUrl = (value) => {
  try {
    const url=new URL(value);
    if (url.protocol!=='https:' || url.username || url.password || url.href.length>1000) return '';
    return url.href;
  } catch { return ''; }
};
export function makePublicDisplay(input={}, published=true) {
  return {
    published: published===true,
    projectTitle:clean(input.projectTitle,120),
    projectDescription:clean(input.projectDescription,1200),
    projectImpact:clean(input.projectImpact,600),
    tournamentName:clean(input.tournamentName,120),
    tournamentTarget:clean(input.tournamentTarget,40),
    innovationUrl:safeUrl(input.innovationUrl),
    socialUrl:safeUrl(input.socialUrl),
    socialLabel:clean(input.socialLabel,60),
  };
}
export function toPublicViewProps(raw) {
  const d=makePublicDisplay(raw,raw?.published===true);
  if(!d.published) return {students:[],adminProfile:{},projectSummary:{},outreachEvents:[],galleryPhotos:[],robotVersions:[],attachments:[],teamSeasonStats:{},showcaseSettings:{}};
  return {students:[],adminProfile:{},projectSummary:{title:d.projectTitle,solution:d.projectDescription,impact:d.projectImpact},outreachEvents:[],galleryPhotos:[],robotVersions:[],attachments:[],teamSeasonStats:{},showcaseSettings:{tournamentName:d.tournamentName,tournamentTarget:d.tournamentTarget,innovationUrl:d.innovationUrl,socialUrl:d.socialUrl,socialLabel:d.socialLabel}};
}
