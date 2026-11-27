import { competitionTags, competitionCategoryLabel } from "./competition-categories";
export function searchClubNotices<T extends {title?:string;content?:string;location?:string;kind?:string}>(notices:T[], query:string):T[]{
 const tokens=query.normalize("NFKC").toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
 if(!tokens.length)return notices;
 return notices.filter(n=>{const text=[n.title,n.content,n.location,...competitionTags(n).map(competitionCategoryLabel)].filter(Boolean).join(" ").normalize("NFKC").toLocaleLowerCase();return tokens.every(token=>text.includes(token));});
}
