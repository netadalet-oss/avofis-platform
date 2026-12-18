export function fold(value){
 return String(value??'').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('ı','i').replace(/[^\p{L}\d/]+/gu,' ').trim();
}
export function matcher(query){
 const words=fold(query).split(' ').filter(Boolean);
 return (service,group='')=>{
  const id=fold(service.service_id),hay=fold([id,service.service_name,group].join(' '));
  return words.every(w=>/^p\d+\/\d+$/.test(w)?id===w:hay.includes(w));
 };
}