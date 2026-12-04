/** Merchant role detail modes; listing and creation routes are deliberately excluded. */
export function rolePageRoute(path:string):{id:string;readonly:boolean}|undefined {
  const match=/^\/permissions\/roles\/(view|edit|configure)\/([^/]+)(?:\/(?:section\/(?:permissions|stores)|stores))?$/.exec(path);
  if(!match || (match[1]!=='configure' && path.split('/').length!==5))return undefined;
  try{return {id:decodeURIComponent(match[2]),readonly:match[1]==='view'};}catch{return undefined;}
}
