/** Keep short Russian function words and measurements with the following word. */
export function bindWords(text:string){
  return text
    .replace(/(^|[\s«(])(без|для|при|под|над|об|от|до|за|по|из|на|во|со|в|у|к|с|о|и|а|не|№) +(?=\S)/giu,'$1$2\u00a0')
    .replace(/(\d) +(?=мл|минут|руб|₽|%|\d{3}(?!\d))/gu,'$1\u00a0')
}
